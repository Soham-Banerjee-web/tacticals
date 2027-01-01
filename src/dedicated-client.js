// Optional authoritative transport; existing PeerJS rooms remain independent.
export function validEndpoint(value) {
  try {
    const u = new URL(value);
    return (
      !u.username &&
      !u.password &&
      !u.hash &&
      (u.protocol === "wss:" ||
        (u.protocol === "ws:" &&
          ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname) &&
          location.protocol === "http:"))
    );
  } catch {
    return false;
  }
}
export class DedicatedClient {
  constructor(endpoint, join, receive, fail, status) {
    this.endpoint = endpoint;
    this.join = join;
    this.receive = receive;
    this.fail = fail;
    this.status = status;
    this.host = false;
    this.dedicated = true;
    this.peer = {
      options: {
        config: { iceServers: [{ urls: "stun:stun.l.google.com:19302" }] },
      },
    };
    this.alive = true;
    this.started = false;
    this.sequence = 0;
    this.retries = 0;
    this.connect();
  }
  connect() {
    if (!this.alive) return;
    const socket = (this.socket = new WebSocket(this.endpoint));
    this.watch = setTimeout(() => socket.close(), 8000);
    socket.onopen = () => {
      clearTimeout(this.watch);
      this.send(this.token ? { type: "resume", token: this.token } : this.join);
    };
    socket.onmessage = (e) => {
      let m;
      try {
        m = JSON.parse(e.data);
      } catch {
        return;
      }
      if (m.type === "welcome") {
        this.token = m.token;
        this.retries = 0;
        this.status(
          m.resumed ? "Reconnected" : "Connected · waiting for players",
        );
      } else if (m.type === "lobby")
        this.status(
          m.count +
            " / 12 players" +
            (m.remaining != null
              ? " · starts in " + Math.ceil(m.remaining / 1000) + "s"
              : " · waiting for opponent"),
        );
      else if (m.type === "error") {
        this.close();
        this.fail(String(m.message || "Server rejected the connection"));
      } else this.receive(m);
    };
    socket.onclose = () => {
      clearTimeout(this.watch);
      if (!this.alive) return;
      if (this.voice) {
        this.voice.off("Disconnected • mic off");
        for (const i of [...this.voice.slots]) this.voice.remove(i, true);
      }
      if (++this.retries > 5) {
        this.close();
        this.fail("Dedicated server disconnected.");
        return;
      }
      this.status("Connection lost · reconnecting…");
      this.timer = setTimeout(() => this.connect(), 900);
    };
    socket.onerror = () => {};
  }
  lock() {
    this.started = true;
  }
  send(m) {
    if (this.socket?.readyState !== WebSocket.OPEN) return;
    if (m.type === "input") m = { ...m, seq: ++this.sequence };
    this.socket.send(JSON.stringify(m));
  }
  close() {
    this.alive = false;
    clearTimeout(this.watch);
    clearTimeout(this.timer);
    this.voice?.close();
    this.socket?.close();
  }
}
