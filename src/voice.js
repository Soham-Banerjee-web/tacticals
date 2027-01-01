// Each speaker sends an audio-only stream directly to each listener. Signaling
// travels over the existing game channel. A listener never needs microphone access.
const stop = (stream) => stream?.getTracks().forEach((t) => t.stop());
export class RoomVoice {
  constructor(self, size, signal, change, config = { iceServers: [] }) {
    this.self = self;
    this.signal = signal;
    this.change = change;
    this.config = config;
    this.slots = new Set(
      Array.from({ length: size }, (_, i) => i).filter((i) => i !== self),
    );
    this.muted = new Set();
    this.sends = new Map();
    this.receives = new Map();
    this.serial = 0;
    this.alive = true;
    this.pending = false;
    this.stream = null;
    this.message = "Listening • mic off";
  }
  tell(msg) {
    if (this.alive) {
      this.message = msg;
      this.change();
    }
  }
  async toggle() {
    if (!this.alive) return;
    if (this.stream || this.pending) {
      this.off();
      return;
    }
    const rev = ++this.serial;
    this.pending = true;
    this.tell("Waiting for mic permission");
    let stream;
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error("Unavailable");
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video: false,
      });
      if (!this.alive || rev !== this.serial) {
        stop(stream);
        return;
      }
      const track = stream.getAudioTracks()[0];
      if (!track || track.readyState === "ended")
        throw new Error("No audio track");
      this.pending = false;
      this.stream = stream;
      track.onended = () => {
        if (this.stream === stream) this.off("Mic disconnected • listening");
      };
      this.tell("Mic live • everyone in this room");
      for (const slot of this.slots) this.offer(slot, rev, track);
    } catch (e) {
      stop(stream);
      if (this.alive && this.serial === rev) {
        this.pending = false;
        this.stream = null;
        this.tell(
          e.name === "NotAllowedError"
            ? "Mic permission denied • listening only"
            : "Mic unavailable • listening only",
        );
      }
    }
  }
  off(message = "Listening • mic off") {
    ++this.serial;
    this.pending = false;
    const old = this.stream;
    this.stream = null;
    stop(old);
    for (const [slot, link] of this.sends) {
      this.drop(this.sends, slot);
      if (this.alive) this.signal(slot, { kind: "off", rev: link.rev });
    }
    this.tell(message);
  }
  create(slot, out, rev) {
    const map = out ? this.sends : this.receives;
    this.drop(map, slot);
    const pc = new RTCPeerConnection(this.config),
      link = { pc, rev, early: [], waiting: [], sent: false };
    map.set(slot, link);
    const current = () => this.alive && map.get(slot) === link;
    link.current = current;
    const send = (data) => {
      if (current()) this.signal(slot, { ...data, rev });
    };
    pc.onicecandidate = ({ candidate }) => {
      if (!candidate || !current()) return;
      const packet = {
        kind: "ice",
        out,
        candidate: candidate.toJSON?.() || candidate,
      };
      if (link.sent) send(packet);
      else link.early.push(packet);
    };
    link.publish = () => {
      const { type, sdp } = pc.localDescription;
      send({ kind: type, sdp });
      link.sent = true;
      for (const msg of link.early) send(msg);
      link.early = [];
    };
    pc.onconnectionstatechange = () => {
      if (!current()) return;
      if (pc.connectionState === "failed" || pc.connectionState === "closed") {
        this.drop(map, slot);
        this.tell("Voice link lost • toggle the sending mic to retry");
      }
    };
    if (!out)
      pc.ontrack = ({ track, streams }) => {
        if (!current() || track.kind !== "audio" || link.audio) {
          track.stop();
          return;
        }
        const audio = (link.audio = new Audio());
        link.track = track;
        audio.autoplay = true;
        audio.playsInline = true;
        audio.muted = !!this.silent || this.muted.has(slot);
        audio.srcObject = streams?.[0] || new MediaStream([track]);
        track.onended = () => {
          if (current()) this.drop(map, slot);
        };
        this.play(link);
        this.change();
      };
    return link;
  }
  play(link) {
    if (!link.audio) return;
    link.audio.play()?.catch(() => {
      if (link.current()) this.tell("Tap Enable audio on the scoreboard");
    });
  }
  resume() {
    for (const link of this.receives.values()) this.play(link);
    if (this.message.includes("Enable audio"))
      this.tell(
        this.stream
          ? "Mic live • everyone in this room"
          : "Listening • mic off",
      );
  }
  async offer(slot, rev, track) {
    let link;
    try {
      link = this.create(slot, true, rev);
      const pc = link.pc;
      pc.addTransceiver(track, {
        direction: "sendonly",
        streams: [this.stream],
      });
      const desc = await pc.createOffer();
      if (!link.current()) return;
      await pc.setLocalDescription(desc);
      if (link.current()) link.publish();
    } catch {
      this.failed(this.sends, slot, link);
    }
  }
  failed(map, slot, link) {
    if (!this.alive || (link && !link.current())) return;
    this.drop(map, slot);
    this.tell("Voice link unavailable • match still live");
  }
  async receive(slot, msg) {
    if (
      !this.alive ||
      !this.slots.has(slot) ||
      !msg ||
      !Number.isSafeInteger(msg.rev)
    )
      return;
    const { kind, rev } = msg;
    const map =
      kind === "answer" || (kind === "ice" && !msg.out)
        ? this.sends
        : this.receives;
    let link = map.get(slot);
    if (kind === "off") {
      if (link?.rev === rev) this.drop(map, slot);
      return;
    }
    if (kind === "ice") {
      if (link?.rev !== rev || !msg.candidate) return;
      if (!link.remote) {
        if (link.waiting.length < 64) link.waiting.push(msg.candidate);
        return;
      }
      try {
        await link.pc.addIceCandidate(msg.candidate);
      } catch {}
      return;
    }
    if (
      !["offer", "answer"].includes(kind) ||
      typeof msg.sdp !== "string" ||
      msg.sdp.length > 24000 ||
      !/^m=audio /m.test(msg.sdp) ||
      /^m=(?!audio )/m.test(msg.sdp)
    )
      return;
    try {
      if (kind === "offer") {
        if (link && rev <= link.rev) return;
        link = this.create(slot, false, rev);
      } else if (link?.rev !== rev || link.remote) return;
      const pc = link.pc;
      await pc.setRemoteDescription({ type: kind, sdp: msg.sdp });
      if (!link.current()) return;
      link.remote = true;
      for (const c of link.waiting) await pc.addIceCandidate(c).catch(() => {});
      link.waiting = [];
      if (kind === "offer" && link.current()) {
        const desc = await pc.createAnswer();
        if (!link.current()) return;
        await pc.setLocalDescription(desc);
        if (link.current()) link.publish();
      }
    } catch {
      this.failed(map, slot, link);
    }
  }
  mute(slot) {
    if (!this.slots.has(slot)) return;
    if (this.muted.has(slot)) this.muted.delete(slot);
    else this.muted.add(slot);
    const link = this.receives.get(slot);
    if (link?.audio) {
      link.audio.muted = !!this.silent || this.muted.has(slot);
      if (!link.audio.muted) this.play(link);
    }
    this.change();
  }
  drop(map, slot) {
    const link = map.get(slot);
    if (!link) return;
    map.delete(slot);
    const { pc, audio, track } = link;
    pc.ontrack = pc.onicecandidate = pc.onconnectionstatechange = null;
    if (track) {
      track.onended = null;
      track.stop();
    }
    if (audio) {
      audio.pause();
      audio.srcObject = null;
      audio.remove();
    }
    pc.close();
    if (this.alive) this.change();
  }
  add(slot) {
    if(!this.alive || slot===this.self || this.slots.has(slot)) return;
    this.slots.add(slot);
    const track=this.stream?.getAudioTracks()[0];
    if(track?.readyState==="live") this.offer(slot,this.serial,track);
    this.change();
  }
  remove(slot, preserveMute=false) {
    this.slots.delete(slot);
    if(!preserveMute) this.muted.delete(slot);
    this.drop(this.sends, slot);
    this.drop(this.receives, slot);
  }
  close() {
    if (!this.alive) return;
    this.alive = false;
    this.off();
    for (const slot of this.slots) this.remove(slot);
  }
}
