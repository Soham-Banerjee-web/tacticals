import os from "node:os";
import { syncBuiltinESMExports } from "node:module";
os.networkInterfaces = () => ({});
syncBuiltinESMExports(); // Test explicitly binds loopback only.
import { RTCPeerConnection } from "werift";
import WebSocket from "ws";
import { strict as assert } from "node:assert";
Object.assign(globalThis, {
  window: globalThis,
  location: new URL(
    "http://127.0.0.1:" + (process.env.PORT || 8090) + "/?local=1",
  ),
  WebSocket,
  RTCSessionDescription: class {
    constructor(o) {
      Object.assign(this, o);
    }
  },
  RTCPeerConnection: class extends RTCPeerConnection {
    constructor() {
      super({
        iceServers: [],
        iceInterfaceAddresses: { udp4: "127.0.0.1" },
        iceAdditionalHostAddresses: ["127.0.0.1"],
        iceUseIpv6: false,
      });
    }
  },
});
const { Room } = await import("./src/network.js");
const users = [];
const fail = (msg) => {
  console.error(msg);
  process.exit(1);
};
setTimeout(() => fail("Open room transport timeout"), 60000);
function participant(host, open = true, limit = 2) {
  return new Promise((ready, reject) => {
    const user = new Room(
      host,
      open ? null : "TEST",
      () => {
        if (!host) user.send({ type: "join" });
      },
      (msg, link) => {
        if (host && msg.type === "join") link.send({ type: "seated" });
        if (!host && msg.type === "seated") ready(user);
        if (host && msg.type === "input")
          link.send({ type: "echo", seq: msg.seq });
        if (!host && msg.type === "echo") user.deliver(msg);
      },
      (msg, type) => reject(new Error(type || msg)),
      () => {
        if (host) ready(user);
      },
      limit,
      () => {},
      open,
    );
    users.push(user);
  });
}
try {
  const host = await participant(true);
  await assert.rejects(participant(true), /unavailable-id/);
  const privateRoom = await participant(true, false);
  assert.notEqual(privateRoom.peer.id, host.peer.id);
  console.log(
    "PASS public host contention and independent private signal names",
  );
  const guest = await participant(false);
  assert.equal(guest.transport, "rtc");
  await assert.rejects(participant(false), /full/);
  assert.equal(host.members.length, 1);
  console.log(
    "PASS public lobby rejects a third participant when transport capacity is two",
  );
  host.lock();
  guest.lock();
  await new Promise((resolve) => setTimeout(resolve, 300));
  const replacement = await participant(true);
  const answer = await new Promise((resolve) => {
    guest.deliver = resolve;
    guest.send({ type: "input", seq: 42 });
  });
  assert.equal(answer.seq, 42);
  assert.equal(replacement.members.length, 0);
  console.log(
    "PASS live WebRTC round-trip survives public ID reuse by a new host",
  );
  for (const room of users) room.close();
  process.exit(0);
} catch (err) {
  fail(err);
}
