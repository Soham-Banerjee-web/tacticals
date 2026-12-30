let inside = false;
export function acoustics(m, p) {
  inside = m.boxes.some(
    (b) =>
      b.kind === "roof" &&
      Math.abs(b.x - p.x) < b.w / 2 &&
      Math.abs(b.z - p.z) < b.d / 2 &&
      p.y < b.base,
  );
}
let ctx,
  noise,
  muted = false;
export function unlock() {
  if (!window.AudioContext) return;
  if (!ctx) {
    ctx = new AudioContext();
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    let y = noise.getChannelData(0);
    for (let i = 0; i < y.length; i++) y[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === "suspended") ctx.resume();
}
export function toggle() {
  muted = !muted;
  return muted;
}
export function sound(key, v = 1, pan = 0, gun = 0) {
  if (!ctx || muted) return;
  let output = ctx.destination;
  if (pan && ctx.createStereoPanner) {
    const channel = ctx.createStereoPanner();
    channel.pan.value = Math.max(-1, Math.min(1, pan));
    channel.connect(output);
    output = channel;
  }
  function voice(f, to, len, amp, delay = 0, n = false) {
    let t = ctx.currentTime + delay,
      g = ctx.createGain(),
      s = n ? ctx.createBufferSource() : ctx.createOscillator(),
      a = n ? ctx.createBiquadFilter() : s;
    if (n) {
      s.buffer = noise;
      a.type = "bandpass";
      s.connect(a);
    }
    a.frequency.setValueAtTime(f, t);
    a.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(amp * v, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    a.connect(g);
    g.connect(output);
    s.start(t);
    s.stop(t + len + 0.01);
  }
  switch (key) {
    case "eject":
      voice(2600, 400, 0.123, 0.46, 0, true);
      voice(432, 81, 0.08, 0.11);
      break;
    case "insert":
      voice(230, 48, 0.12, 0.28);
      voice(3240, 510, 0.105, 0.62, 0.014, true);
      break;
    case "rack":
      voice(1100, 4600, 0.112, 0.43, 0, true);
      voice(4500, 320, 0.117, 0.52, 0.08, true);
      break;
    case "litter":
      voice(122, 42, 0.14, 0.08);
      voice(1200 + Math.random() * 800, 220, 0.19, 0.15, 0, true);
      voice(4200, 430, 0.13, 0.085, 0.064, true);
      break;
    case "step":
      voice(126, 41, 0.125, 0.065);
      voice(770, 170, 0.13, 0.118, 0, true);
      break;
    case "land":
      voice(121, 31, 0.24, 0.16);
      voice(650, 90, 0.26, 0.32, 0, true);
      break;
    case "shot":
      {
        if (inside)
          for (let i = 1; i <= 5; i++)
            voice(1550 / i, 190, 0.16, 0.15 / i, 0.027 * i, true);
        const rate = [1, 1.31, 0.69, 0.84, 1.12][gun] || 1;
        voice(165 * rate, 35, 0.18 / rate, 0.27);
        voice(3800 * rate, 135, 0.22 / rate, 0.59, 0, true);
        voice(415 * rate, 72, 0.35 / rate, 0.43, 0.018, true);
        voice(3100, 500, 0.07, 0.17, 0.049, true);
        voice(920 * rate, 226, 0.39 / rate, 0.093, 0.119, true);
      }
      break;
    case "boom":
      voice(90, 26, 0.79, 0.58);
      voice(1400, 63, 0.98, 1.1, 0, true);
      break;
    case "ignite":
      voice(3500, 500, 0.86, 0.46, 0, true);
      break;
    case "slash":
      voice(440, 4400, 0.21, 0.51, 0, true);
      voice(2600, 1140, 0.14, 0.047, 0.035);
      break;
    case "clang":
      voice(1240, 790, 0.3, 0.17);
      voice(2670, 2540, 0.37, 0.092);
      voice(355, 56, 0.12, 0.3);
      break;
    case "hit":
      voice(870, 337, 0.085, 0.09);
      break;
    case "tick":
      voice(1720, 1100, 0.075, 0.15);
      break;
    case "inbound":
      voice(1240, 126, 0.94, 0.1);
      voice(180, 1470, 1.22, 0.67, 0, true);
      voice(2600, 141, 1.72, 0.85, 0.84, true);
      voice(220, 56, 1.67, 0.18, 0.75);
      break;
    case "award":
      voice(560, 570, 0.23, 0.12);
      voice(970, 990, 0.38, 0.12, 0.14);
      break;
    case "reload":
    case "swap":
    case "pin":
      voice(6400, 1300, 0.16, 0.41, 0, true);
      voice(2500, 430, 0.18, 0.46, 0.2, true);
      break;
    default:
      voice(830, 440, 0.08, 0.064);
  }
}
