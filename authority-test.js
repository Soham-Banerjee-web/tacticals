import assert from "node:assert/strict";
import { WebSocket } from "ws";
import { createAuthority } from "./dedicated-server.js";
import { snapshotFields } from "./src/authority-protocol.js";
import { FrameBudget } from "./src/frame-budget.js";
import { supportPlane, gearMotion } from "./src/pose-quality.js";
import { layout } from "./src/sim.js";
const origin = "http://localhost:8090",
  a = createAuthority({ port: 0, origins: [origin], countdownMs: 80 });
const { port } = await a.ready;
const url = "ws://127.0.0.1:" + port;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sockets = [];
async function open() {
  const ws = new WebSocket(url, { origin });
  sockets.push(ws);
  const inbox = [];
  ws.on("message", (b) => inbox.push(JSON.parse(b)));
  await new Promise((res, rej) => {
    ws.once("open", res);
    ws.once("error", rej);
  });
  return {
    ws,
    send: (m) => ws.send(JSON.stringify(m)),
    take: async (type, check = () => true) => {
      for (let i = 0; i < 200; i++) {
        const n = inbox.findIndex((m) => m.type === type && check(m));
        if (n >= 0) return inbox.splice(n, 1)[0];
        await sleep(20);
      }
      throw new Error("Missing " + type);
    },
  };
}
try {
  const badOrigin = new WebSocket(url, { origin: "https://invalid.example" });
  await new Promise((resolve, reject) => {
    badOrigin.on("error", resolve);
    badOrigin.on("open", () => reject(Error("Origin accepted")));
  });
  const x = await open(),
    y = await open();
  x.send({ type: "join", map: 4, k: { w: 0, operator: 0 }, name: "Ranger" });
  y.send({ type: "join", map: 4, k: { w: 1, operator: 1 }, name: "Ranger" });
  const token = (await x.take("welcome")).token;
  await y.take("welcome");
  const sx = await x.take("start"),
    sy = await y.take("start");
  assert.equal(sx.slot, 0);
  assert.equal(sy.slot, 1);
  assert.equal(sx.map, 4);
  assert.notEqual(sx.names[0], sx.names[1]);
  const state = await x.take("state");
  await y.take("state", (m) => m.t === state.t);
  assert.equal(state.players.length, 12);
  const r = [...a.rooms][0],
    player = r.sim.players[0],
    index = (f) => 1 + snapshotFields.indexOf(f);
  const hp = player.hp;
  const old = player.yaw;
  x.send({ type: "state", players: [{ hp: 9999, x: 9999 }], score: [900, 0] });
  x.send({
    type: "input",
    seq: 1,
    x: 50,
    y: 50,
    u: { f: 99, r: "Infinity", fire: "yes" },
  });
  await sleep(100);
  assert.equal(r.seats[0].seq, 1);
  assert.equal(r.seats[0].u.f, 1);
  assert.equal(r.seats[0].u.r, 0);
  assert.equal(r.seats[0].u.fire, false);
  assert.ok(Math.abs(player.yaw - old) < 3);
  assert.ok(player.hp <= hp);
  x.send({ type: "input", seq: 1, x: -50, y: -50, u: {} });
  await sleep(50);
  assert.equal(r.seats[0].seq, 1);
  await sleep(300);
  assert.equal(r.seats[0].u.f, undefined);
  x.send({ type: "voice", to: 1, data: { type: "test" } });
  assert.equal((await y.take("voice")).from, 0);
  x.ws.terminate();
  await y.take("voiceLeft");
  assert.equal(player.offline, true);
  const z = await open();
  z.send({ type: "resume", token });
  assert.equal((await z.take("welcome")).resumed, true);
  const resumed = await z.take("state");
  assert.equal(resumed.players[0][index("offline")], 0);
  assert.equal(player.offline, false);
  z.send({ type: "input", seq: 2, u: { f: 0.5 } });
  await sleep(80);
  assert.equal(r.seats[0].seq, 2);
  z.send({ type: "leave" });
  await y.take("voiceLeft");
  assert.equal(player.offline, true);
  console.log(
    "PASS dedicated two-client authority, fixed simulation, origin rejection, sanitization, replay rejection, stale input, voice signaling, resume and leave",
  );
  const f = new FrameBudget();
  let scale = 1;
  for (let i = 0; i < 200; i++) {
    const result = f.sample(0.04, 60, scale, true, false);
    scale = result.scale;
  }
  assert.ok(scale < 0.9);
  let prev = scale;
  for (let i = 0; i < 1500; i++)
    scale = f.sample(1 / 60, 60, scale, true, false).scale;
  assert.ok(scale > prev);
  const m = layout(4),
    n = supportPlane(m, 0, 0, 0.3);
  assert.ok(Math.abs(Math.hypot(n.x, n.y, n.z) - 1) < 1e-8);
  const g = {};
  for (let i = 0; i < 60; i++) gearMotion(g, { x: 2, z: 1 }, 1 / 60, 1.2);
  assert.ok(g.x > 0 && g.x < 0.065);
  for (let i = 0; i < 120; i++) gearMotion(g, { x: 0, z: 0 }, 1 / 60);
  assert.ok(Math.abs(g.x) < 1e-5);
  console.log("PASS frame adaptation and bounded animation springs");
} finally {
  for (const ws of sockets) ws.terminate();
  await a.close();
}
