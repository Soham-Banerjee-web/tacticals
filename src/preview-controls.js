// Only the exposed part of the 3D preview owns these pointers. Equipment
// lists keep native scrolling, and strokes never reach the combat bindings.
export function previewControls(view, $, click) {
  const held = new Map();
  let lastTap,
    movedAt = -Infinity;
  function zoom(z) {
    view.zoom = Math.min(1.65, Math.max(0.6, z));
    movedAt = performance.now();
  }
  function turn(delta) {
    view.angle = (view.angle || 0) + delta;
    movedAt = performance.now();
  }
  function reset() {
    view.angle = 0;
    zoom(1);
    lastTap = null;
  }
  function cancel() {
    lastTap = null;
    for (const [id, p] of held)
      if (p.el.hasPointerCapture(id)) p.el.releasePointerCapture(id);
    held.clear();
  }
  const spread = () => {
    const [a, b] = held.values();
    return Math.max(12, Math.hypot(a.x - b.x, a.y - b.y));
  };
  click("out7", () => zoom((view.zoom || 1) - 0.1));
  click("in7", () => zoom((view.zoom || 1) + 0.1));
  for (const el of [$("rotate"), $("studioTurn")]) {
    el.onpointerdown = (e) => {
      if (e.button !== 0 || held.size >= 2) return;
      el.setPointerCapture(e.pointerId);
      held.set(e.pointerId, {
        el,
        x: e.clientX,
        y: e.clientY,
        travel: 0,
        start: e.timeStamp,
      });
      if (held.size > 1) {
        lastTap = null;
        for (const p of held.values()) p.travel = Infinity;
      }
    };
    el.onpointermove = (e) => {
      const p = held.get(e.pointerId);
      if (!p) return;
      const d = held.size === 2 ? spread() : 0;
      const dx = e.clientX - p.x,
        dy = e.clientY - p.y;
      p.travel += Math.hypot(dx, dy);
      p.x = e.clientX;
      p.y = e.clientY;
      if (d) zoom(((view.zoom || 1) * spread()) / d);
      else turn(dx * Math.min(0.016, 6.28 / Math.min(570, innerWidth)));
    };
    el.onpointerup =
      el.onpointercancel =
      el.onlostpointercapture =
        (e) => {
          const p = held.get(e.pointerId);
          if (!p) return;
          held.delete(e.pointerId);
          if (
            e.type !== "pointerup" ||
            p.travel > 8 ||
            e.timeStamp - p.start > 300
          ) {
            lastTap = null;
            return;
          }
          if (
            lastTap?.el === el &&
            e.timeStamp - lastTap.t < 340 &&
            Math.hypot(p.x - lastTap.x, p.y - lastTap.y) < 32
          )
            reset();
          else lastTap = { el, x: p.x, y: p.y, t: e.timeStamp };
        };
    el.onwheel = (e) => {
      if (e.ctrlKey || !e.deltaY) return;
      e.preventDefault();
      const d = e.deltaY * (e.deltaMode ? 20 : 1);
      zoom(
        (view.zoom || 1) * Math.exp(-Math.max(-120, Math.min(120, d)) * 0.0012),
      );
    };
    el.onkeydown = (e) => {
      switch (e.key) {
        case "ArrowLeft":
          turn(-0.12);
          break;
        case "ArrowRight":
          turn(0.12);
          break;
        case "=":
        case "+":
          zoom((view.zoom || 1) + 0.1);
          break;
        case "-":
          zoom((view.zoom || 1) - 0.1);
          break;
        case "Home":
        case "0":
          reset();
          break;
        default:
          return;
      }
      e.preventDefault();
      e.stopPropagation();
    };
  }
  window.addEventListener("blur", cancel);
  document.addEventListener("visibilitychange", cancel);
  return {
    cancel,
    get moving() {
      return held.size > 0 || performance.now() - movedAt < 160;
    },
  };
}
