// One open queue for the active game version. The first browser to acquire
// its PeerJS identity waits as host. The other browsers join that identity.
// No room listing service, invite code or permanent account is involved.
export const OPEN_LIMIT = 12;
export const COUNTDOWN = 10000;
export function publicRules(size) {
  return {
    mode: "team",
    party: true,
    fill: OPEN_LIMIT,
    sides: Array.from({ length: size }, (_, i) => i % 2),
    difficulty: 1,
    maxHP: 125,
    duration: 300,
    limit: 50,
    regen: 16,
    regenDelay: 4,
  };
}

export class PublicSearch {
  constructor(dial, showStatus, fail) {
    this.dial = dial;
    this.status = showStatus;
    this.fail = fail;
    this.running = true;
    this.attempts = 0;
    this.stop = () => {
      this.running = false;
      this.clearTimers();
      window.removeEventListener("pagehide", this.stop);
    };
    window.addEventListener("pagehide", this.stop);
  }
  clearTimers() {
    clearInterval(this.clock);
    clearTimeout(this.retry);
    clearTimeout(this.timeout);
    this.deadline = 0;
  }
  seek(host = true) {
    if (!this.running) return;
    this.clearTimers();
    this.host = host;
    this.timeout = setTimeout(() => {
      if (!this.running) return;
      this.stop();
      this.fail(
        "No response from the public lobby. Check your connection and try again.",
      );
    }, 19000);
    this.dial(host, this);
  }
  // Losing the race to reserve the lobby is routine. When the host left before
  // starting, the next remaining client can claim the available identity.
  lost(type) {
    if (!this.running) return;
    this.clearTimers();
    if (this.host && type === "unavailable-id") {
      this.status("Joining a public lobby…");
      this.retry = setTimeout(() => this.seek(false), 80);
      return;
    }
    if (++this.attempts > 4) {
      this.stop();
      this.fail("Unable to join an open match. Try again or play solo.");
      return;
    }
    this.status(
      type === "full" || type === "running"
        ? "That match filled up. Finding another…"
        : "Connection interrupted. Searching again…",
    );
    this.retry = setTimeout(
      () => this.seek(),
      // A full room may still have all ten countdown seconds remaining.
      (type === "full" ? COUNTDOWN / 3 : Math.min(3000, 460 * this.attempts)) +
        Math.random() * 550,
    );
  }
  roster(size, start, remaining) {
    if (!this.running) return;
    clearTimeout(this.timeout);
    clearInterval(this.clock);
    this.attempts = 0;
    if (size < 2) {
      this.deadline = 0;
      this.status("Waiting for another player. Starts with two.");
      return 0;
    }
    const now = performance.now();
    if (this.host) {
      // New arrivals must not continually reset the countdown.
      this.deadline ||= now + COUNTDOWN;
    } else {
      this.deadline =
        now + Math.max(0, Math.min(COUNTDOWN, Number(remaining) || 0));
    }
    let last;
    const tick = () => {
      if (!this.running) return;
      const left = Math.ceil((this.deadline - performance.now()) / 1000);
      if (left === last) return;
      last = left;
      if (left > 0) {
        this.status("Match starts in " + left + " s");
        return;
      }
      clearInterval(this.clock);
      this.status("Starting match…");
      if (this.host) start();
      else
        this.timeout = setTimeout(() => {
          this.stop();
          this.fail("The host did not start the match. Please search again.");
        }, 15000);
    };
    this.clock = setInterval(tick, 160);
    tick();
    return Math.max(0, this.deadline - now);
  }
}

// Public peers have no prior trust relationship. Discard malformed updates
// before they can partially overwrite actors or reach the rendering code.
// This validates shape only. Simulation remains authoritative on the host.
const actor = (i) => Number.isInteger(i) && i >= 0 && i < OPEN_LIMIT;
const point = (v) =>
  v && Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z);
const surfaces = new Set([
  "metal",
  "glass",
  "wood",
  "water",
  "concrete",
  "snow",
  "grass",
]);
function validEvent(e) {
  if (!actor(e?.id) || typeof e.type !== "string") return false;
  if (e.pos !== undefined && !point(e.pos)) return false;
  if (e.type === "hit" || e.type === "death")
    return (
      actor(e.victim) &&
      typeof e.why === "string" &&
      (e.type === "death" || point(e.pos))
    );
  if (e.type === "shot")
    return (
      point(e.o) &&
      point(e.pos) &&
      (!e.wall ||
        (["x", "y", "z"].includes(e.axis) &&
          (e.sign === 1 || e.sign === -1) &&
          surfaces.has(e.material)))
    );
  if (e.type === "boom" || e.type === "inbound" || e.type === "ignite")
    return point(e.pos);
  return true;
}
export function validPublicState(m) {
  return (
    Number.isFinite(m.t) &&
    Array.isArray(m.score) &&
    m.score.length === 2 &&
    m.score.every(Number.isFinite) &&
    Array.isArray(m.bombs) &&
    m.bombs.length <= 128 &&
    m.bombs.every(point) &&
    Array.isArray(m.strikes) &&
    m.strikes.length <= 128 &&
    m.strikes.every(point) &&
    Array.isArray(m.events) &&
    m.events.length <= 256 &&
    m.events.every(validEvent) &&
    Array.isArray(m.players) &&
    m.players.length === OPEN_LIMIT &&
    m.players.every(
      (row) =>
        Array.isArray(row) &&
        row.every((v) => typeof v === "boolean" || Number.isFinite(v)),
    ) &&
    Array.isArray(m.vaults) &&
    m.vaults.length === OPEN_LIMIT &&
    m.vaults.every(Number.isFinite) &&
    Array.isArray(m.sites) &&
    m.sites.length === 0
  );
}
