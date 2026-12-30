# Mill Creek update

[Start at Mill Creek](https://soham-banerjee-web.github.io/tacticals/?map=4) · [Original test output](results/mill-checks.txt) · [Sampled match clip](results/mill-creek.mp4)

New profiles start at Mill Creek. Returning players keep their selected active map and HUD. The previous three maps remain available to historical simulations only. All players in a room should refresh their tabs before joining.

![Mill Creek before and after, top to bottom](results/mill-comparison.jpg)

## Movement, weapons and controls

- Move forward and jump against eligible cover to vault or climb. The simulation checks overhead clearance and the landing area. Tap fire during a sprint to queue the shot. A loaded weapon can interrupt a reload to fire. Empty weapons must finish loading.
- Tap the weapon cards to swap or reload. Use the movement area around the joystick to start moving from the current touch. The upper-left shot uses hip fire. The right fire button allows simultaneous aim drag. Tap the sight to toggle aiming.
- The HUD editor includes two-, three- and four-finger starting layouts. Adjust the controls individually and save. The map rotates with the player, with a location label and more visible space ahead. The new score panel, damage direction, ammo, hit markers and [elimination awards](results/field11-medal.jpg) keep the centre of the screen clear.
- The six weapons share the same grip and posture system across all three operators. Hand travel, bolt motion, magazine exchange and LMG feed motion vary by weapon. First-person gloves have articulated fingers. The original third-person gloves use weighted flex groups on the existing surfaces. Step turns shift the planted foot and arm targets blend during posture changes.
- Impacts and footsteps vary by surface. Weapon reports, nearby bullet passes, occlusion and indoor reverberation respond to position. Optional spoken announcements use an installed English voice under **Graphics → Radio**. The game continues without a voice.

## Six active maps

Each map has two accessible interiors with cover, signage and furnishings. Some exterior buildings and windows are decorative. Lighting adjustments include map-specific grading, improved edge filtering, light shafts at High and above, and two shadow cascades on supported Ultra and Cinematic settings. The graphics menu keeps render size, quality, dynamic resolution and frame limit independent.

| Mill Creek | Pine Ridge Airfield |
|---|---|
| ![Mill Creek](results/field11-4.jpg) | ![Pine Ridge](results/field11-3.jpg) |
| Arctic Station | Lakewatch |
| ![Arctic Station](results/field11-5.jpg) | ![Lakewatch](results/field11-6.jpg) |
| Neon Exchange | Ash Quarter |
| ![Neon Exchange](results/field11-7.jpg) | ![Ash Quarter](results/field11-8.jpg) |

[Interior and street views](results/districts11.jpg) · [Grip captures and methods](Operator-IK.md)

## Verification

- 45 simulation checks passed, including full free-for-all and 6v6 matches, collision, damage, equipment and streaks. The historical checks also exercise the three retired maps. Twelve short objective matches exercised Hardpoint and Domination across the six active maps. Routes to 18 objectives and 12 interiors and clearance at 84 spawn points passed the map checks.
- The operator test sampled 3,888 poses across 18 operator and weapon combinations. Maximum measured wrist target error was 0.833 mm, rounded up. This measures joint alignment. It cannot exclude all visible mesh intersections. Other checks covered 606 reload samples, 360 turn samples, all 30 third-person flex groups, hit reactions and the transition to ragdoll motion.
- Chromium touch emulation covered simultaneous movement and fire drag, hip fire, aim toggle, layout and sensitivity persistence, orientation, cancellation, weapon cards and presets. The production build also launched from the project subdirectory with local assets.
- Local WebRTC tests covered three-player objective sync, voice with synthetic input and denied access, mute, leave, disconnect, seat reuse and cleanup. A separate host and 11 guest loopback run checked input, snapshots and capacity. Physical microphones and public internet traversal across devices were outside these tests.
- The browser rendered on SwiftShader. The six Low captures at 624 × 351 used 51–61 draw calls, 46–55 geometries and 38–47 textures. The harness timed two frames per map, forcing a GPU readback per frame, at 0.3–0.5 FPS on this shared software renderer. Three Medium captures at 960 × 540 gave 0.1–0.2 FPS. Reported JS heap was 33–50 MB across the runs. This excludes GPU memory. A separate reduced-scale Mill Creek frame used both cascades and 79 draws. All returned zero WebGL error codes.
- The clip samples the running simulation at 15 frames per simulated second. It is silent and does not demonstrate wall-clock speed. Captures use scripted inputs and include development frames taken during HUD tuning. Physical mobile and desktop GPU measurements are outstanding. The 60, 90 and 120 options are limits, not measured throughput.

## Local checks

Install dependencies with `npm ci` and set `CHROME` to the Chromium executable for browser tests. Run `npm test`, `node world-test.js`, `node objective-test.js`, `node traversal-test.js` and `node action-test.js`. For scripted match captures build with `DEBUG_GAME=1 node build.js`, start `node server.js` and run `node playcheck.js` in a second terminal. The capture command writes to results. Set `PREFIX` to avoid replacing existing images. Run `npm run build` before publishing to rebuild the production HTML without debug hooks.
