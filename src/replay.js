// Client-side history only. A replay holds immutable copies, never simulation actors.
const continuous =
  "x y z yaw pitch h ads roll dip sprint motion seq legYaw vault".split(" ");
export class Replay {
  constructor() {
    this.history = [];
    this.pending = [];
    this.skip();
  }
  skip() {
    this.clip = null;
    this.cursor = 0;
    this.pending.length = 0;
    this.history.length = 0;
  }
  record(sim, id, events) {
    const me = sim.players[id];
    if (this.clip) {
      if (me.hp) this.skip();
      else return;
    }
    const death = events.find((e) => e.type === "death" && e.victim === id);
    if (!me.hp && !death) return;
    this.pending.push(
      ...events.filter((e) =>
        ["shot", "hit", "death", "boom", "throw", "ignite"].includes(e.type),
      ),
    );
    if (!death && sim.t - (this.history.at(-1)?.t ?? -1) < 1 / 30 - 0.001)
      return;
    const frame = {
      t: sim.t,
      players: sim.players.map((p) => ({
        ...p,
        k: { ...p.k },
        slots: undefined,
        reserves: undefined,
        contributors: undefined,
      })),
      bombs: structuredClone(sim.bombs),
      strikes: structuredClone(sim.strikes),
      events: this.pending,
    };
    this.pending = [];
    this.history.push(frame);
    while (this.history[0].t < sim.t - 4.8) this.history.shift();
    if (!death || death.id === id || !frame.players[death.id]?.hp) return;
    let start = this.history.findLastIndex((f) => !f.players[death.id].hp) + 1;
    const samples = this.history.slice(start);
    if (samples.length < 2) return;
    this.clip = {
      samples,
      killer: death.id,
      why: death.why,
      clock: samples[0].t,
      last: -1,
    };
  }
  next(sim, dt) {
    const c = this.clip;
    if (!c) return null;
    const frames = c.samples;
    c.clock += dt;
    const end = frames.at(-1);
    if (c.clock > end.t + 0.22) {
      this.skip();
      return null;
    }
    while (frames[this.cursor + 1]?.t <= c.clock) this.cursor++;
    const a = frames[this.cursor],
      b = frames[this.cursor + 1] || a;
    const f = Math.max(0, Math.min(1, (c.clock - a.t) / (b.t - a.t || 1)));
    const players = a.players.map((p, i) => {
      const q = b.players[i],
        out = { ...p };
      if (p.hp && q.hp)
        for (const key of continuous) {
          let d = q[key] - p[key];
          if (key === "yaw" || key === "legYaw")
            d = Math.atan2(Math.sin(d), Math.cos(d));
          if (Number.isFinite(d)) out[key] += f * d;
        }
      return out;
    });
    const events = [];
    while (c.last < this.cursor) events.push(...frames[++c.last].events);
    return {
      state: Object.assign(Object.create(Object.getPrototypeOf(sim)), {
        m: sim.m,
        teams: sim.teams,
        maxHP: sim.maxHP,
        t: c.clock,
        players,
        bombs: a.bombs,
        strikes: a.strikes,
        events,
      }),
      id: c.killer,
      why: c.why,
    };
  }
}
