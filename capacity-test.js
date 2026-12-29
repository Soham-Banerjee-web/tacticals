import os from "node:os";
import { syncBuiltinESMExports } from "node:module";
os.networkInterfaces = () => ({});
syncBuiltinESMExports(); // Test explicitly binds loopback only.
import { RTCPeerConnection } from "werift";
import WebSocket from "ws";
import { Match, kit } from "./src/sim.js";
import { strict as assert } from "node:assert";
Object.assign(globalThis, {
  window: globalThis,
  location: new URL("http://127.0.0.1:8090/?local=1"),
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
const game = new Match(0, kit(), Array.from({ length: 11 }, kit));
const users = [],
  answers = new Set(),
  inputs = [];
const fail = (msg) => {
  console.error(msg);
  process.exit(1);
};
setTimeout(() => fail("Capacity timeout " + answers.size), 55000);
const host = new Room(
  true,
  "SIZE",
  () => {},
  (msg, link) => {
    if (msg.type === "join") link.slot = host.members.length;
    if (msg.type === "input") {
      assert.equal(link.transport, "rtc");
      inputs[link.slot] = msg.u;
      if (inputs.filter(Boolean).length === 11) {
        assert.equal(host.members.length, 11);
        const positions = game.players.map((p) => p.z);
        game.step(inputs, 1 / 90);
        for (let i = 1; i < 12; i++)
          assert.notEqual(game.players[i].z, positions[i]);
        host.send({ type: "state", players: game.players });
      }
    }
  },
  fail,
  () => {
    for (let i = 0; i < 11; i++) {
      const guest = new Room(
        false,
        "SIZE",
        () => {
          guest.send({ type: "join" });
          guest.send({ type: "input", u: { f: 1 } });
        },
        (msg) => {
          if (msg.type !== "state") return;
          assert.equal(guest.transport, "rtc");
          assert.deepEqual(
            msg.players.map((a) => a.z),
            game.players.map((a) => a.z),
          );
          answers.add(i);
          if (answers.size === 11) {
            console.log(
              "PASS Host + 11 guests via loopback WebRTC. All 11 inputs moved unique players and all 11 peers received the 12-player snapshot.",
            );
            const extra = new Room(
              false,
              "SIZE",
              () => extra.send({ type: "join" }),
              () => fail("Unexpected approval"),
              (msg) => {
                assert.match(msg, /Room full/);
                assert.equal(host.members.length, 11);
                console.log("PASS 13th player rejected at capacity");
                host.close();
                users.forEach((g) => g.close());
                process.exit(0);
              },
              () => {},
            );
          }
        },
        fail,
        () => {},
      );
      users.push(guest);
    }
  },
  12,
);
