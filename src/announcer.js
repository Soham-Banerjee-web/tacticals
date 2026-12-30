// Optional local-only match calls. No player-provided text reaches speech APIs.
// One slot with a timeout prevents late alerts after pause or match exit.
let active = null,
  current = null,
  timeout,
  priority = 0,
  muted = false,
  last = 0;
let sites = [],
  objective = -1;
function clear() {
  clearTimeout(timeout);
  if (current) {
    current.onend = current.onerror = null;
    current = null;
    try {
      globalThis.speechSynthesis?.cancel();
    } catch {}
  }
}
function say(line, level = 0) {
  if (!active || muted || globalThis.document?.hidden || !line) return;
  if (
    (current && level <= priority) ||
    (!level && performance.now() - last < 2300)
  )
    return;
  try {
    const engine = globalThis.speechSynthesis;
    if (!engine || !globalThis.SpeechSynthesisUtterance) return;
    // Never enqueue behind another browser utterance or select a remote voice.
    if (!current && (engine.speaking || engine.pending)) return;
    const voice = engine
      .getVoices()
      .find((v) => v.localService === true && /^en([-_]|$)/i.test(v.lang));
    if (!voice) return;
    clear();
    const msg = new SpeechSynthesisUtterance(line);
    msg.voice = voice;
    msg.lang = voice.lang;
    msg.volume = 0.65;
    msg.rate = 1.12;
    msg.pitch = 0.88;
    current = msg;
    last = performance.now();
    priority = level;
    msg.onend = msg.onerror = () => {
      if (current === msg) {
        current = null;
        clearTimeout(timeout);
      }
    };
    timeout = setTimeout(clear, 3300);
    engine.speak(msg);
  } catch {
    clear();
  }
}
const alerts = {
  "Recon UAV": "Recon online.",
  "Precision Airstrike": "Airstrike ready.",
  "Tactical Drone Strike": "Drone ready.",
};
export const radio = {
  update(sim, id, enabled) {
    if (!enabled || sim.range || muted || globalThis.document?.hidden) {
      if (active) this.stop();
      return;
    }
    if (sim.over) return;
    const first = active !== sim;
    if (first) {
      this.stop();
      active = sim;
      last = -Infinity;
    }
    const me = sim.players[id];
    if (!me) return;
    if (sim.mode === "hardpoint") {
      const i = sim.sites.findIndex((s) => s.active);
      if (i !== objective && i >= 0)
        say("Move to " + ["Alpha", "Bravo", "Charlie"][i] + ".", 1);
      objective = i;
    }
    for (const [i, s] of (sim.sites || []).entries()) {
      const old = sites[i];
      if (s.active && i < 3 && old !== undefined && old !== s.owner) {
        const point =
          sim.mode === "hardpoint"
            ? "Hardpoint"
            : ["Alpha", "Bravo", "Charlie"][i];
        if (s.owner === me.team) say(point + " secured.");
        else if (old === me.team) say(point + " lost.");
      }
      sites[i] = s.active ? s.owner : undefined;
    }
    if (first && sim.t < 3 && sim.mode !== "hardpoint")
      say(
        sim.mode === "domination"
          ? "Capture the sectors."
          : sim.teams
            ? "Team deathmatch."
            : "Free for all.",
      );
  },
  event(e, sim, id) {
    if (sim !== active) return;
    if (e.type === "award" && e.id === id && Object.hasOwn(alerts, e.text))
      say(alerts[e.text], 2);
    if (
      e.type === "inbound" &&
      e.id !== id &&
      (!sim.teams || sim.players[e.id].team !== sim.players[id].team)
    )
      say(e.drone ? "Enemy drone inbound." : "Incoming airstrike.", 3);
  },
  end(sim, id) {
    if (sim !== active) return;
    let result;
    if (sim.teams) {
      const team = sim.players[id].team;
      result = sim.score[team] - sim.score[1 - team];
    } else {
      const [leader, next] = [...sim.players].sort(
        (a, b) => b.kills - a.kills || a.deaths - b.deaths,
      );
      result =
        next && leader.kills === next.kills && leader.deaths === next.deaths
          ? 0
          : leader.id === id
            ? 1
            : -1;
    }
    say(result > 0 ? "Victory." : result === 0 ? "Draw." : "Match over.", 4);
    active = null;
  },
  stop() {
    active = null;
    sites = [];
    objective = -1;
    clear();
  },
  mute(value) {
    muted = value;
    if (muted) this.stop();
  },
};
globalThis.document?.addEventListener("visibilitychange", () => {
  if (document.hidden) radio.stop();
});
