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
      this.iceGatheringStateChange.subscribe((s) => console.log("gather", s));
      this.connectionStateChange.subscribe((s) => console.log("connection", s));
      this.onIceCandidate.subscribe((c) =>
        console.log("candidate", c?.candidate),
      );
    }
  },
});
const { Room } = await import("./src/network.js");
const sim = new Match(1, kit(), kit()),
  start = sim.players[1].z;
let guest,
  delivered = false;
function fail(reason) {
  console.error("failed:", reason);
  process.exit(1);
}
setTimeout(() => fail("timeout"), 30000);
let host = new Room(
  true,
  "TEST",
  () => console.log("Host connected"),
  (msg) => {
    if (msg.type !== "input") return;
    sim.step([{}, msg.u], 1 / 90);
    assert.notEqual(sim.players[1].z, start);
    host.send({ type: "state", players: sim.players, t: sim.t });
  },
  fail,
  () => {
    console.log("Room ready");
    guest = new Room(
      false,
      "TEST",
      () => {
        console.log("Guest connected");
        guest.send({ type: "join" });
        guest.send({ type: "input", u: { f: 1 } });
      },
      (msg) => {
        if (msg.type !== "state") return;
        assert.equal(guest.transport, "rtc");
        assert.equal(msg.players[1].z, sim.players[1].z);
        delivered = true;
        console.log(
          "Received synchronized state on",
          guest.c.dataChannel.readyState,
          "data channel",
        );
        guest.close();
      },
      fail,
      () => console.log("Joining room"),
    );
  },
  2,
  (link, reason) => {
    console.log(reason);
    assert(delivered);
    assert(host.alive && host.members.length === 0);
    host.close();
    console.log("PASS WebRTC room handshake, input, state sync and disconnect");
    process.exit(0);
  },
);
