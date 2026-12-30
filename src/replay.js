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
    this.overlay = null;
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
      ...events
        .filter((e) =>
          [
            "shot",
            "hit",
            "death",
            "boom",
            "throw",
            "ignite",
            "inbound",
          ].includes(e.type),
        )
        .map((e) => ({
          ...e,
          o: e.o ? { ...e.o } : undefined,
          pos: e.pos ? { ...e.pos } : undefined,
        })),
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
      elapsed: 0,
      duration: samples.at(-1).t - samples[0].t,
      hitCount: 0,
      hitUntil: -1,
      victim: id,
    };
  }
  next(sim, dt) {
    const c = this.clip;
    if (!c) return null;
    const frames = c.samples;
    // Accelerate the approach slightly and resolve the decisive frames in
    // slow motion. Even a full 4.8s rolling clip fits the 5.15s respawn.
    const end = frames.at(-1);
    const approach = Math.max(0, c.duration - 0.44);
    const elapsedApproach = approach / 1.14;
    c.elapsed += dt;
    const playback =
      c.elapsed < elapsedApproach
        ? c.elapsed * 1.14
        : approach + (c.elapsed - elapsedApproach) * 0.58;
    c.clock = Math.min(end.t, frames[0].t + playback);
    if (playback > c.duration + 0.16 && c.last === frames.length - 1) {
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
    for (const e of events) {
      if (e.type === "hit" && e.id === c.killer && e.victim === c.victim) {
        c.hitCount++;
        c.hitUntil = c.elapsed + 0.14;
      }
    }
    const overlay = (this.overlay ??=
      globalThis.document?.getElementById("replay"));
    if (overlay) {
      overlay.style.setProperty(
        "--tape",
        Math.min(1, playback / (c.duration || 1)),
      );
      overlay.classList.toggle("contact", c.elapsed < c.hitUntil);
      const phase = c.elapsed < elapsedApproach ? "Replay" : "Slow motion";
      const label =
        phase +
        (c.hitCount
          ? "  ·  " + c.hitCount + (c.hitCount === 1 ? " hit" : " hits")
          : "");
      if (overlay.dataset.phase !== label) overlay.dataset.phase = label;
    }
    // A grenade's authoritative position is sampled less often than the
    // camera. Interpolate only between matching entities and never respawn one.
    const bombs = a.bombs.map((bomb) => {
      const next = b.bombs.find((q) => q.key === bomb.key);
      if (!next) return bomb;
      const out = { ...bomb };
      for (const key of ["x", "y", "z", "age", "life"])
        out[key] += f * (next[key] - out[key]);
      return out;
    });
    return {
      state: Object.assign(Object.create(Object.getPrototypeOf(sim)), {
        m: sim.m,
        teams: sim.teams,
        maxHP: sim.maxHP,
        t: c.clock,
        players,
        bombs,
        strikes: a.strikes,
        events,
      }),
      id: c.killer,
      why: c.why,
    };
  }
}
