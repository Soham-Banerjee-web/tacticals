// A single composited video lives behind the operator canvas. The decoder is
// released on deployment. The world renderer is also the offline fallback.
const locations = { 4: "mill-creek", 5: "arctic-station", 7: "neon-exchange" };
export function sceneryFilm(layer) {
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let selected,
    active,
    playing = false;
  const body = document.body;
  function clear() {
    playing = false;
    delete body.dataset.film;
    if (!active) return;
    const old = active;
    active = null;
    old.onplaying = old.onerror = null;
    old.pause();
    old.removeAttribute("src");
    old.load();
    old.remove();
  }
  function load(name, retry = false) {
    clear();
    if (
      !name ||
      motion.matches ||
      navigator.connection?.saveData ||
      !/^https?:$/.test(location.protocol) ||
      document.hidden
    )
      return;
    const clip = document.createElement("video");
    const mp4 = clip.canPlayType('video/mp4; codecs="avc1.64001F"');
    const webm = clip.canPlayType('video/webm; codecs="vp9"');
    if (!mp4 && !webm) return;
    const first = mp4 ? "mp4" : "webm";
    const format = retry ? "webm" : first;
    active = clip;
    clip.muted = clip.defaultMuted = clip.loop = clip.playsInline = true;
    clip.disablePictureInPicture = true;
    clip.disableRemotePlayback = true;
    clip.tabIndex = -1;
    clip.onplaying = () => {
      if (active !== clip || !clip.videoWidth) return;
      playing = true;
      body.dataset.film = name;
    };
    clip.onerror = () => {
      if (active !== clip) return;
      if (!retry && mp4 && webm && [2, 3, 4].includes(clip.error?.code))
        load(name, true);
      else clear();
    };
    layer.append(clip);
    clip.src = "./scenes/" + name + "." + format;
    clip.play().catch(() => {
      if (active === clip && !document.hidden && !clip.error) clear();
    });
  }
  function refresh() {
    load(locations[selected]);
  }
  motion.addEventListener("change", refresh);
  let reducedData = !!navigator.connection?.saveData;
  navigator.connection?.addEventListener?.("change", () => {
    if (reducedData === !!navigator.connection.saveData) return;
    reducedData = !reducedData;
    refresh();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) active?.pause();
    else if (active) {
      const clip = active;
      clip.play().catch(() => {
        if (clip === active) clear();
      });
    } else refresh();
  });
  window.addEventListener("pagehide", clear);
  window.addEventListener("pageshow", (e) => {
    if (e.persisted) refresh();
  });
  return {
    select(id, bench = false) {
      layer.classList.toggle("studio", bench);
      if (selected === id) return;
      selected = id;
      refresh();
    },
    background(r) {
      if (!playing) return false;
      // Only the menu's empty pixels reveal the movie. Do not change the
      // alpha of any world, depth, reflection or post-processing target.
      r.setClearAlpha(0);
      r.clear();
      r.setClearAlpha(1);
      return true;
    },
  };
}
