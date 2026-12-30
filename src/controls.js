// Single source for the live controls, manual and HUD editor.
const symbols = {
  comms:
    '<rect x="11" y="3" width="10" height="17" rx="5"/><path d="M6 15a10 10 0 0 0 20 0M16 25v5M10 30h12"/>',
  listen: '<path d="M3 11h6l8-7v24l-8-7H3zM21 11q6 5 0 10M25 6q10 10 0 20"/>',
  inspectGun:
    '<circle cx="13" cy="13" r="9"/><path d="m20 20 9 9M8 13h10m-5-5v10"/>',
  help: '<rect x="2" y="6" width="28" height="20" rx="4"/><path d="M7 11h1m5 0h1m5 0h1m5 0h.1M7 16h1m5 0h1m5 0h1m5 0h.1M10 21h12"/>',
  stick:
    '<path d="M16 2v28M2 16h28M12 6l4-4 4 4M12 26l4 4 4-4M6 12l-4 4 4 4M26 12l4 4-4 4"/>',
  thip: '<g transform="rotate(32 16 16)" fill="currentColor" stroke="none"><path d="M6 14l2.5-6 2.5 6v10H6zm7-5 3-7 3 7v15h-6zm8 5 2.5-6 2.5 6v10h-5zM6 26h5v3H6zm7 0h6v3h-6zm8 0h5v3h-5z"/></g>',
  tfire:
    '<circle cx="16" cy="16" r="11"/><circle cx="16" cy="16" r="5" fill="currentColor"/><path d="M16 1v7m0 16v7M1 16h7m16 0h7"/>',
  taim: '<circle cx="16" cy="16" r="10"/><path d="M16 1v10m0 10v10M1 16h10m10 0h10"/><circle cx="16" cy="16" r="1"/>',
  tSpace:
    '<circle cx="16" cy="6" r="3" fill="currentColor"/><path stroke-width="3.5" d="M5 5l6 8 5-1 6 1 5-9M16 13v7l-6 2-3 6m9-8 7-1 2 6"/>',
  crouch:
    '<circle cx="19" cy="6" r="3.3" fill="currentColor" stroke="none"/><path d="m17 12-6 7 10 1 3 7M11 19l4 6-10 1M17 12l4 4 7-3" stroke-width="3.8"/>',
  tKeyC:
    '<circle cx="10" cy="7" r="3" fill="currentColor"/><path stroke-width="3.6" d="M11 13l4 8 6-6 6 7M12 14l6 1 4-5M15 21l-8 2"/><path d="M3 27h25M2 17h4"/>',
  tKeyZ:
    '<circle cx="23" cy="11" r="3" fill="currentColor"/><path stroke-width="3.6" d="M2 21l8-4 9-1 4 5 6-4M10 17l-7-2"/><path d="M16 12h14M2 25h28"/>',
  tKeyG:
    '<path d="M13 10V6h7v4m-7-4 9-2 6 10"/><rect x="6" y="10" width="18" height="19" rx="8"/><path d="M8 16h14M7 22h16M13 11v16m5-16v16"/>',
  heat: '<path d="M16 3c5 7 2 9 7 12l2-5c10 22-23 25-20 6 1-4 4-5 5-7l1 6c4-3 5-7 5-12Z"/><path d="M16 18q-10 11 0 11t0-11Z" fill="currentColor"/>',
  tKeyF:
    '<path d="M4 26l9-9 3 3-9 9zM10 14l9 9M13 16L26 3h3l-2 8-10 8M5 25l3 3m0-6 3 3"/>',
  tKeyQ:
    '<path d="M3 10h25l-6-6m6 18H3l6 6" stroke-width="3"/><path d="M25 13v3m-18 0v3"/>',
  tKeyR:
    '<path d="M5 13a11.5 11.5 0 1 1 2 11M4 6v8h8"/><path d="M15 21v-9l2-3 2 3v9zm0 3h4"/>',
  tDigit4:
    '<path d="M14 12l1-8 2-2 2 10 11 8v2l-11-3-1 6 4 3v2l-6-2-6 2v-2l4-3-1-6-11 3v-2z" fill="currentColor"/>',
  tDigit5:
    '<rect x="12" y="13" width="8" height="6" rx="2"/><path d="M6 7l20 18M6 25 26 7"/>' +
    [6, 26]
      .flatMap((x) =>
        [7, 25].map((y) => '<circle cx="' + x + '" cy="' + y + '" r="4"/>'),
      )
      .join(""),
  pause: '<path d="M11 6v20M21 6v20" stroke-width="5"/>',
};
export function glyph(key) {
  return (
    '<svg viewBox="0 0 32 32" aria-hidden="true" class="glyph">' +
    symbols[key] +
    "</svg>"
  );
}
export function buttonIcon(b, key, label) {
  if (!symbols[key]) {
    b.textContent = label;
    return;
  }
  if (b.dataset.icon === key) return;
  b.dataset.icon = key;
  b.title = label;
  b.setAttribute("aria-label", label);
  b.innerHTML = glyph(key);
}
export const actionsList = [
  ["Hip fire", "hip"],
  ["Fire + ADS", "fire"],
  ["Toggle ADS", "aim"],
  ["Jump", "Space"],
  ["Crouch or slide", "KeyC"],
  ["Prone", "KeyZ"],
  ["Frag grenade", "KeyG"],
  ["Melee", "KeyF"],
  ["Switch weapon", "KeyQ"],
  ["Reload", "KeyR"],
  ["Precision airstrike", "Digit4"],
  ["Drone strike", "Digit5"],
];
