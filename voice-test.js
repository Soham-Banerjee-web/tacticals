import os from "node:os";
import { syncBuiltinESMExports } from "node:module";
os.networkInterfaces = () => ({});
syncBuiltinESMExports();
import assert from "node:assert/strict";
import { RoomVoice } from "./src/voice.js";
import {
  RTCPeerConnection,
  MediaStream,
  MediaStreamTrack,
  RtpPacket,
  RtpHeader,
} from "werift";
const snooze = (t) => new Promise((r) => setTimeout(r, t));
async function wait(fn) {
  for (let i = 0; i < 420; i++) {
    if (fn()) return;
    await snooze(60);
  }
  throw new Error("voice timeout");
}
const track = new MediaStreamTrack({ kind: "audio" });
const fixture = new MediaStream([track]);
let get = () => Promise.resolve(fixture);
Object.defineProperty(globalThis, "navigator", {
  value: { mediaDevices: { getUserMedia: () => get() } },
  configurable: true,
});
Object.assign(globalThis, {
  MediaStream,
  Audio: class {
    play() {
      return Promise.resolve();
    }
    pause() {
      this.paused = true;
    }
    remove() {
      this.removed = true;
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
const pair = [0, 1].map(
  (i) =>
    new RoomVoice(
      i,
      2,
      (to, data) => {
        console.log("signal", i, to, data.kind);
        return pair[to].receive(i, data);
      },
      () => {},
    ),
);
const [speaker, listener] = pair;
try {
  await speaker.toggle();
  setTimeout(
    () =>
      console.log(
        pair.map((p) => [
          p.message,
          p.sends.size,
          p.receives.size,
          p.sends.get(1)?.pc.connectionState,
          p.receives.get(0)?.pc.connectionState,
        ]),
      ),
    11500,
  ).unref();
  await wait(
    () =>
      speaker.sends.get(1)?.pc.connectionState === "connected" &&
      listener.receives.get(0)?.audio,
  );
  const tx = speaker.sends.get(1),
    rx = listener.receives.get(0),
    audio = rx.audio;
  let packet = false;
  rx.track.onReceiveRtp.subscribe((p) => {
    if (p.payload.equals(Buffer.from([0xf8, 0xff, 0xfe]))) packet = true;
  });
  for (let i = 0; !packet && i < 40; i++) {
    track.writeRtp(
      new RtpPacket(
        new RtpHeader({
          payloadType: 96,
          sequenceNumber: i,
          timestamp: i * 960,
          ssrc: 1,
        }),
        Buffer.from([0xf8, 0xff, 0xfe]),
      ),
    );
    await snooze(50);
  }
  assert(packet && audio.srcObject);
  listener.mute(0);
  assert(audio.muted);
  listener.mute(0);
  assert(!audio.muted);
  console.log(
    "PASS WebRTC loopback delivered Opus silence RTP to the remote track with no listener mic. Audio sink mute/unmute passed.",
  );
  speaker.close();
  listener.remove(0);
  assert(
    track.stopped &&
      rx.track.stopped &&
      audio.paused &&
      audio.removed &&
      !audio.srcObject,
  );
  assert(!speaker.sends.size && !listener.receives.size);
  await wait(() =>
    [rx.pc, tx.pc].every((pc) => pc.connectionState === "closed"),
  );
  console.log(
    "PASS peer connections closed, capture and incoming tracks stopped, audio detached",
  );
  get = async () => {
    throw Object.assign(Error("denied"), { name: "NotAllowedError" });
  };
  await listener.toggle();
  assert.match(listener.message, /denied/);
  assert.equal(listener.stream, null);
  let resolve;
  get = () => new Promise((r) => (resolve = r));
  const pending = listener.toggle();
  listener.close();
  const late = new MediaStreamTrack({ kind: "audio" });
  resolve(new MediaStream([late]));
  await pending;
  assert(late.stopped);
  console.log("PASS denied permission and late permission result after leave");
} finally {
  speaker.close();
  listener.close();
}
