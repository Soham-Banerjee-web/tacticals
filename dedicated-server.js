import http from "node:http";
import { randomBytes } from "node:crypto";
import { pathToFileURL } from "node:url";
import { WebSocketServer, WebSocket } from "ws";
import { Match, maps, clamp } from "./src/sim.js";
import {
  cleanKit,
  cleanInput,
  edgeFields,
  snapshot,
} from "./src/authority-protocol.js";
import { publicRules } from "./src/public-play.js";

export function createAuthority({
  port = 8091,
  host = "127.0.0.1",
  origins = [
    "https://soham-banerjee-web.github.io",
    "http://localhost:8090",
    "http://127.0.0.1:8090",
  ],
  countdownMs = 10000,
  maxRooms = 4,
  graceMs = 15000,
} = {}) {
  const rooms = new Set(),
    tokens = new Map();
  const server = http.createServer((req, res) => {
    res.setHeader("Content-Type", "application/json");
    res.writeHead(req.url === "/health" ? 200 : 404);
    res.end(
      JSON.stringify(
        req.url === "/health"
          ? { ok: true, rooms: rooms.size }
          : { error: "Not found" },
      ),
    );
  });
  const wss = new WebSocketServer({
    server,
    maxPayload: 32768,
    perMessageDeflate: false,
    verifyClient: (info) =>
      origins.includes(info.origin) && wss.clients.size < maxRooms * 12 + 12,
  });
  const send = (ws, m) => {
    if (ws?.readyState === WebSocket.OPEN) {
      if (ws.bufferedAmount > 262144) {
        ws.close(1013, "Slow connection");
        return;
      }
      ws.send(JSON.stringify(m));
    }
  };
  const broadcast = (r, m) => r.seats.forEach((s) => send(s.ws, m));
  const remove = (s) => {
    tokens.delete(s.token);
    s.ws?.close();
    s.ws = null;
  };
  function disconnect(s, explicit = false) {
    if (!s) return;
    const r = s.room;
    s.ws = null;
    s.u = {};
    s.lastInput = 0;
    if (!r.sim) {
      r.seats = r.seats.filter((a) => a !== s);
      tokens.delete(s.token);
      if (r.seats.length < 2) r.startAt = 0;
    } else {
      r.sim.players[s.slot].offline = true;
      s.until = explicit ? 0 : Date.now() + graceMs;
      broadcast(r, { type: "voiceLeft", slot: s.slot });
      if (explicit) tokens.delete(s.token);
    }
  }
  function start(r) {
    const names = r.seats.map((s) => s.name),
      kits = r.seats.map((s) => s.k),
      rules = publicRules(kits.length);
    r.sim = new Match(r.map, kits[0], kits.slice(1), rules);
    r.seats.forEach((s, i) => {
      s.slot = i;
      r.sim.players[i].name = s.name;
    });
    r.launch = {
      type: "start",
      map: r.map,
      k: kits[0],
      guests: kits.slice(1),
      names,
      rules,
    };
    r.seats.forEach((s) => send(s.ws, { ...r.launch, slot: s.slot }));
  }
  wss.on("connection", (ws) => {
    let seat = null,
      allowance = 100,
      rateAt = Date.now(),
      alive = true;
    ws.on("pong", () => {
      alive = true;
    });
    ws.on("error", () => {});
    ws.on("close", () => {
      if (seat?.ws === ws) disconnect(seat);
    });
    ws.on("message", (buf) => {
      const now = Date.now();
      allowance = Math.min(100, allowance + (now - rateAt) * 0.075);
      rateAt = now;
      if (--allowance < 0) {
        ws.close(1008, "Rate limit");
        return;
      }
      let m;
      try {
        m = JSON.parse(buf.toString());
      } catch {
        return;
      }
      if (!m || typeof m !== "object") return;
      if (!seat) {
        if (m.type === "resume") {
          const s = tokens.get(m.token);
          if (!s || s.ws || s.until < now || !s.room.sim || s.room.sim.over) {
            send(ws, { type: "error", message: "Match expired" });
            ws.close();
            return;
          }
          seat = s;
          s.ws = ws;
          s.room.sim.players[s.slot].offline = false;
          send(ws, { type: "welcome", token: s.token, resumed: true });
          send(ws, snapshot(s.room.sim, []));
          send(ws, {
            type: "voiceRoster",
            slots: s.room.seats
              .filter((a) => a.ws && a !== s)
              .map((a) => a.slot),
          });
          broadcast(s.room, { type: "voiceReady", slot: s.slot });
          return;
        }
        if (m.type !== "join") return;
        let r = [...rooms].find((a) => !a.sim && a.seats.length < 12);
        if (!r) {
          if (rooms.size >= maxRooms) {
            send(ws, { type: "error", message: "All match servers are busy" });
            ws.close();
            return;
          }
          r = {
            map:
              Number.isInteger(m.map) && m.map >= 3 && maps[m.map] ? m.map : 4,
            seats: [],
            startAt: 0,
            events: [],
          };
          rooms.add(r);
        }
        let base =
            String(m.name || "OP")
              .toUpperCase()
              .replace(/[^A-Z0-9_-]/g, "")
              .trim()
              .slice(0, 14) || "OP",
          name = base,
          n = 1;
        while (r.seats.some((a) => a.name === name))
          name = base.slice(0, 10) + "-" + n++;
        seat = {
          room: r,
          ws,
          k: cleanKit(m.k),
          name,
          token: randomBytes(24).toString("hex"),
          seq: 0,
          u: {},
          lastInput: 0,
          until: 0,
          turnBudget: 2,
          turnAt: now,
        };
        r.seats.push(seat);
        tokens.set(seat.token, seat);
        send(ws, { type: "welcome", token: seat.token });
        if (r.seats.length >= 2 && !r.startAt) r.startAt = now + countdownMs;
        return;
      }
      if (seat.ws !== ws) return;
      const r = seat.room;
      if (m.type === "leave") {
        disconnect(seat, true);
        ws.close();
        return;
      }
      if (!r.sim || r.sim.over) return;
      if (
        m.type === "input" &&
        Number.isSafeInteger(m.seq) &&
        m.seq > seat.seq
      ) {
        seat.seq = m.seq;
        seat.lastInput = now;
        const u = cleanInput(m.u);
        for (const f of edgeFields) u[f] = u[f] || seat.u[f] === true;
        seat.u = u;
        // Bound total angular displacement across packets, not just per packet.
        seat.turnBudget = Math.min(
          2,
          seat.turnBudget + (now - seat.turnAt) * 0.014,
        );
        seat.turnAt = now;
        const x = Number.isFinite(m.x) ? m.x : 0,
          y = Number.isFinite(m.y) ? m.y : 0;
        const norm = Math.hypot(x, y),
          factor = norm > seat.turnBudget ? seat.turnBudget / norm : 1;
        seat.turnBudget = Math.max(
          0,
          seat.turnBudget - Math.min(norm, seat.turnBudget),
        );
        const p = r.sim.players[seat.slot];
        p.yaw = (p.yaw + x * factor) % (2 * Math.PI);
        p.pitch = clamp(p.pitch + y * factor, -1.48, 1.48);
      } else if (
        m.type === "voice" &&
        Number.isInteger(m.to) &&
        m.to !== seat.slot &&
        m.data &&
        JSON.stringify(m.data).length < 24000
      ) {
        send(r.seats[m.to]?.ws, {
          type: "voice",
          from: seat.slot,
          data: m.data,
        });
      }
      // Client snapshots, hit reports, ammo, health and positions are never accepted.
    });
    ws.checkAlive = () => {
      if (!alive) ws.terminate();
      else {
        alive = false;
        ws.ping();
      }
    };
  });
  let last = performance.now(),
    acc = 0,
    nextSend = 0;
  const timer = setInterval(() => {
    const now = Date.now(),
      mono = performance.now();
    acc += Math.min(0.1, (mono - last) / 1000);
    last = mono;
    for (const r of rooms) {
      if (!r.sim) {
        if (!r.seats.length) {
          rooms.delete(r);
          continue;
        }
        if (r.seats.length >= 12 || (r.startAt && now >= r.startAt)) {
          start(r);
        } else if (mono >= nextSend)
          broadcast(r, {
            type: "lobby",
            count: r.seats.length,
            remaining: r.startAt ? Math.max(0, r.startAt - now) : null,
          });
      } else {
        for (const s of r.seats)
          if (!s.ws && s.until && s.until < now) tokens.delete(s.token);
        if (
          !r.seats.some((s) => s.ws || s.until > now) ||
          (r.finished && now - r.finished > 30000)
        ) {
          r.seats.forEach(remove);
          rooms.delete(r);
          continue;
        }
      }
    }
    while (acc >= 1 / 90) {
      for (const r of rooms)
        if (r.sim && !r.sim.over) {
          for (const s of r.seats) if (now - s.lastInput > 250) s.u = {};
          r.sim.step(
            r.seats.map((s) => s.u),
            1 / 90,
          );
          for (const s of r.seats) for (const f of edgeFields) s.u[f] = false;
          r.events.push(...r.sim.events);
          r.sim.events.length = 0;
        }
      acc -= 1 / 90;
    }
    if (mono >= nextSend) {
      nextSend = mono + 1000 / 30;
      for (const r of rooms)
        if (r.sim && !r.finished) {
          broadcast(r, snapshot(r.sim, r.events));
          r.events = [];
          if (r.sim.over) r.finished = now;
        }
    }
  }, 10);
  const heart = setInterval(() => {
    for (const ws of wss.clients) ws.checkAlive();
  }, 5000);
  const ready = new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, host, () => resolve(server.address()));
  });
  return {
    ready,
    rooms,
    close: () =>
      new Promise((resolve) => {
        clearInterval(timer);
        clearInterval(heart);
        for (const ws of wss.clients) ws.terminate();
        wss.close();
        server.close(resolve);
      }),
  };
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const a = createAuthority({
    port: Number(process.env.PORT) || 8091,
    host: process.env.HOST || "127.0.0.1",
    ...(process.env.ORIGINS ? { origins: process.env.ORIGINS.split(",") } : {}),
  });
  console.log("Authority listening", await a.ready);
  for (const sig of ["SIGINT", "SIGTERM"])
    process.on(sig, async () => {
      await a.close();
      process.exit(0);
    });
}
