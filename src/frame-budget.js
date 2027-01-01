// Frame-time distribution rather than average FPS alone. Slow frames reduce
// world resolution; recovery is intentionally slower to avoid oscillation.
export class FrameBudget {
  constructor() {
    this.reset();
  }
  reset() {
    this.samples = [];
    this.elapsed = 0;
    this.good = 0;
    this.cooldown = 0;
  }
  sample(seconds, target, scale, auto, lite) {
    if (!(seconds > 0 && seconds <= 5)) {
      this.samples = [];
      this.elapsed = 0;
      this.good = 0;
      return { scale };
    }
    this.samples.push(seconds * 1000);
    this.elapsed += seconds;
    this.cooldown = Math.max(0, this.cooldown - seconds);
    if (this.elapsed < 1.25) return { scale };
    const a = this.samples.sort((x, y) => x - y),
      n = a.length;
    const q = (p) => a[Math.min(n - 1, Math.max(0, Math.ceil(n * p) - 1))];
    const result = {
      fps: n / this.elapsed,
      p95: q(0.95),
      median: q(0.5),
      scale,
    };
    this.samples = [];
    this.elapsed = 0;
    const budget = 1000 / target,
      floor = lite ? 0.45 : 0.55;
    const slow =
      result.median > budget * 1.17 ||
      (result.p95 > budget * 1.65 && result.fps < target * 0.9);
    const good = result.p95 < budget * 1.14 && result.fps >= target * 0.94;
    this.good = good ? this.good + 1 : 0;
    if (!auto) result.scale = 1;
    else if (!this.cooldown && slow) {
      result.scale = Math.max(floor, scale - 0.08);
      this.cooldown = 1.8;
    } else if (!this.cooldown && this.good >= 3) {
      result.scale = Math.min(1, scale + 0.025);
      this.good = 0;
      this.cooldown = 2.8;
    }
    return result;
  }
}
