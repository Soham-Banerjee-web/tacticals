import PeerJS from "peerjs";
const Peer = PeerJS.Peer || PeerJS;
export const MAX = 12;
export function capacity(n) {
  const size = Number(n);
  return Number.isInteger(size) && size >= 2 && size <= MAX ? size : 0;
}
export const cleanName = (s, fallback) =>
  String(s || "")
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, "")
    .slice(0, 14) || fallback;
export const code4 = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(4)), (n) =>
    String.fromCharCode(65 + (n % 26)),
  ).join("");
// A single signaling identity owns all host connections. Each remote player has
// an independent data channel, heartbeat, fallback timer and admission state.
export class Room {
  constructor(
    host,
    code,
    onOpen,
    onMessage,
    onStop,
    onReady,
    limit = 4,
    onDeparture = () => {},
    openPlay = false,
  ) {
    if (
      !capacity(limit) ||
      (openPlay ? code !== null : !/^[A-Z]{4}$/.test(code))
    )
      throw new Error("Invalid room configuration");
    this.openPlay = openPlay;
    this.alive = true;
    this.host = host;
    this.limit = capacity(limit);
    this.links = new Set();
    this.started = false;
    const local = new URLSearchParams(location.search).has("local");
    const options = local
      ? {
          host: location.hostname,
          port: +location.port || (location.protocol === "https:" ? 443 : 80),
          secure: location.protocol === "https:",
          path: "/signal",
          config: { iceServers: [] },
        }
      : {};
    // Public matchmaking never reserves or probes a private room code.
    const key = openPlay ? "tacticals-public-tdm-v1" : "tacticals-v4-" + code;
    let peer = (this.peer = new Peer(host ? key : undefined, options));
    const lost = (msg, type) => {
      if (this.alive) {
        this.close();
        onStop(msg, type);
      }
    };
    const watch = (c) => {
      if (!this.alive || this.links.size > MAX + 3) {
        c.close();
        return;
      }
      const link = {
        c,
        transport: "",
        last: performance.now(),
        joined: false,
        send: (data) => {
          if (!this.links.has(link)) return;
          if (link.transport === "relay") {
            if (link.ws?.readyState === 1 && link.ws.bufferedAmount < 256000)
              link.ws.send(JSON.stringify(data));
          } else if (
            link.transport === "rtc" &&
            c.open &&
            c.dataChannel.bufferedAmount < 256000
          )
            c.send(data);
        },
      };
      this.links.add(link);
      const drop = (reason, type) => {
        if (!this.links.delete(link)) return;
        clearTimeout(link.timer);
        link.ws?.close();
        c.close();
        if (!this.alive) return;
        if (!host) lost(reason, type);
        else if (link.joined) onDeparture(link, reason);
      };
      link.drop = drop;
      const ready = (kind) => {
        if (!this.links.has(link) || link.transport) return;
        link.transport = kind;
        link.last = performance.now();
        if (!host) {
          this.c = c;
          this.transport = kind;
        }
        onOpen(link);
      };
      const receive = (msg) => {
        if (!this.links.has(link) || !msg || link.rejected) return;
        link.last = performance.now();
        if (msg.type === "leave")
          return drop(host ? "Guest left." : "Host left the room.");
        if (msg.type === "ping") return;
        if (!host && msg.type === "denied")
          return drop(
            msg.running
              ? "This match is already in progress."
              : "Room full. Ask the host for a free seat.",
            msg.running ? "running" : "full",
          );
        if (host && !link.joined) {
          if (msg.type !== "join") return;
          if (this.started || this.members.length >= this.limit - 1) {
            link.rejected = true;
            link.send({ type: "denied", running: this.started });
            setTimeout(() => drop("Rejected"), 600);
            return;
          }
          link.joined = true;
        } else if (host && msg.type === "join") return;
        onMessage(msg, link);
      };
      c.on("open", () => ready("rtc"));
      c.on("data", (m) => {
        if (link.transport === "rtc") receive(m);
      });
      const closed = () => {
        if (link.transport === "rtc" || !local)
          drop("Data channel disconnected.");
      };
      c.on("close", closed);
      c.on("error", closed);
      if (local && typeof document !== "undefined")
        link.timer = setTimeout(() => {
          if (!this.links.has(link) || link.transport) return;
          const token = c.metadata?.token;
          if (!/^[a-zA-Z0-9-]{22,80}$/.test(token)) return;
          const ws = (link.ws = new WebSocket(
            (location.protocol === "https:" ? "wss://" : "ws://") +
              location.host +
              "/relay/" +
              token,
          ));
          ws.onmessage = (e) => {
            if (e.data === "paired") ready("relay");
            else if (link.transport === "relay") {
              let m;
              try {
                m = JSON.parse(e.data);
              } catch {
                return;
              }
              receive(m);
            }
          };
          ws.onclose = () => {
            if (link.transport !== "rtc") drop("Relay disconnected.");
          };
        }, 5500);
    };
    peer.on("connection", (c) => (host ? watch(c) : c.close()));
    peer.on("open", () => {
      if (!this.alive) return;
      onReady();
      if (!host)
        watch(
          peer.connect(key, {
            reliable: true,
            serialization: "json",
            metadata: {
              token: Array.from(
                crypto.getRandomValues(new Uint8Array(16)),
                (n) => n.toString(16).padStart(2, "0"),
              ).join(""),
            },
          }),
        );
    });
    peer.on("disconnected", () => {
      if (openPlay && host && this.alive && !this.started)
        lost("The public lobby lost its connection.", "disconnected");
    });
    peer.on("error", (e) => {
      if (openPlay && !host && !this.transport && e.type === "peer-unavailable")
        return lost("The lobby just closed.", e.type);
      if (this.links.size && (host || local || this.transport)) return;
      lost(
        e.type === "peer-unavailable"
          ? "Room unavailable. Check the four letters."
          : e.type === "unavailable-id"
            ? "Code in use. Create another room."
            : "Signaling unavailable. Check the network or use the included local server.",
        e.type,
      );
    });
    this.wait = 0;
    this.timer = setInterval(() => {
      if (!peer.open && !this.links.size && ++this.wait > 25)
        return lost("Signaling timed out.");
      for (const link of this.links) {
        if (performance.now() - link.last > (link.transport ? 10000 : 25000))
          link.drop("Connection timed out.");
        else link.send({ type: "ping" });
      }
    }, 1000);
  }
  lock() {
    this.started = true;
    // Established data channels carry all input, state and voice signaling.
    // Release the public lobby identity so the next group can form immediately.
    if (this.host && this.openPlay) this.peer.disconnect();
  }
  get members() {
    return [...this.links].filter((a) => a.joined);
  }
  send(data) {
    if (this.alive)
      for (const a of this.links) if (!this.host || a.joined) a.send(data);
  }
  close() {
    if (!this.alive) return;
    this.alive = false;
    this.voice?.close();
    clearInterval(this.timer);
    for (let a of this.links) a.drop("Closed");
    this.peer.destroy();
  }
}
