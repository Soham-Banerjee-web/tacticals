# Field presentation update

The Mill Creek / Ranger / AK-47 slice was used for the high-quality renderer check, then the shared changes were exercised on every active map and all six weapon / three operator assets. The game remains an original Three.js browser FPS. No additional licensed character, environment, animation or music assets were imported in this release.

## Changes

- Grounded, deterministic low-profile weathered fragments use a single instanced PBR draw per map, with a different palette for ice, forest floor, brick, gravel and asphalt. Placement excludes collision objects, roof footprints, spawn points and Lakewatch water. Low preset uses 420 pieces; other presets use 1,240.
- Facades receive finer plaster variation and tangent-space depth parallax in window rooms. Screen-space occlusion now uses camera near/far and projection-derived metric sampling, suppresses flat-plane artefacts and fades distant contacts. Existing baked lighting, HDR environment, shadow, depth and temporal pipeline remain in place.
- Shared frame-rate-independent motion response adds upper-body balance and counter-rotation during acceleration, lateral movement and deceleration; first-person motion uses each weapon's grip mass. It is suppressed in ADS and reduced in sliding/reloading. Existing hand IK, scope alignment, magazine and bolt motion and recorded animation curves remain intact.
- Guest presentation interpolates remote actor position and orientation with a maximum positional lag of 0.28 m. Death/teleport/disconnect snaps; locally controlled camera, authoritative snapshots, hit detection, gameplay and replay records remain unchanged.
- The host capacity is now a mobile-friendly native selector (2–12 including the host), with strict whole-number validation still enforced before connecting. This avoids a browser text-editing failure in which a filled capacity could retain its old value.
- Temporary Web Audio graphs now disconnect each finished source, filter and gain and the shared per-event graph after all layers finish. The persistent acoustic and reflection buses are retained.

## Real captures

| Previous Mill Creek (same quality test) | Updated Mill Creek |
|---|---|
| ![Previous](results/mill13-3-1.jpg) | ![Updated](results/polish-mill-ultra.jpg) |

[Scope](results/polish-mill-ads.jpg) · [Reload](results/polish-mill-reload.jpg) · [Production mobile HUD](results/polish-mobile.jpg)

| Mill Creek | Pine Ridge Airfield | Arctic Station |
|---|---|---|
| ![Mill Creek](results/polish-4.jpg) | ![Pine Ridge](results/polish-3.jpg) | ![Arctic](results/polish-5.jpg) |
| Lakewatch | Neon Exchange | Ash Quarter |
| ![Lakewatch](results/polish-6.jpg) | ![Neon](results/polish-7.jpg) | ![Ash](results/polish-8.jpg) |

## Verification

- `node tests.js`: 45 simulation checks passed; completed FFA and 6v6 bot matches across all maps, including legacy regression maps.
- `node world-test.js`: 14 spawns, two interiors and three objectives accessible on each of the six active maps.
- `node polish-test.js`: every surface layout deterministic, grounded and clear of spawns/obstacles; motion sampled at 30, 60 and 120 Hz; bounded remote presentation tested against angle wrapping, teleport and death.
- `node handling-test.js`: 18 operator/weapon pairs, 2,658 frames, 3,705 captured pose samples; measured maximum grip fit error below 0.000001 m, zero numerical sight-alignment error. These are geometric solver checks, not proof of visually perfect motion.
- `node grip-test.js`: 3,888 checks, 144 directions, 144 thumb checks; zero reported grip failures across idle, walk, run, sprint, jump, slide, prone/crawl, crouch, shooting, reload, aiming and inspection.
- `node quality-test.js`: all 15 local assets loaded, 800×450 Ultra/temporal test, reduced render resolution, scope and reload; all GL errors zero.
- `node polish-browser-test.js`: six scenes rendered with local assets and 1,240 fragments each; no WebGL errors.
- `node touch-test.js`: saved Fire layout, independent simultaneous joystick/hip-fire/aim drag, ADS toggling, sensitivity, cancellation, resize while holding grenade, orientation and 2/3/4-finger layouts passed.
- `node room-test.js`: four-browser relay-backed room test passed capacity enforcement, seat reuse, synchronized guest input, replay snapshots, microphone denial, simulated microphone, scoreboard mute, leave and host disconnect.
- `node voice-test.js`: real local WebRTC Opus RTP loopback (via werift), mute/unmute, denied and late mic permission, and track/connection cleanup passed.
- Production `finalcheck.js`: standalone loadout, repository-subpath hosted build, animated scene loop, six maps, room capacity 12, public opt-in, saved settings/Gunsmith, Veteran 6v6 entry, combat HUD, pause and leave passed. The text assertions use DOM text content rather than headless-shell-dependent rendered innerText.
- `node audio-lifecycle-test.js`: simulated completion of 1,900 sources and 6,067 temporary nodes; every temporary connection disconnected, shared buses intact.

### Measured rendering diagnostics (software GPU)

Chromium ANGLE/SwiftShader, 720×405 viewport, Medium, 70% world resolution, two warmed frames with synchronous pixel readback. This is a deliberately constrained software-rendering environment, not a representative gaming GPU benchmark; timings include CPU and GPU synchronization and concurrent test workloads.

| Map | Mean frame + sync (ms) | Draw calls | Geometry objects | Textures |
|---|---:|---:|---:|---:|
| Mill Creek | 1131 | 169 | 81 | 56 |
| Pine Ridge Airfield | 2003 | 81 | 72 | 47 |
| Arctic Station | 824 | 80 | 71 | 46 |
| Lakewatch | 5339 | 157 | 74 | 48 |
| Neon Exchange | 2244 | 155 | 74 | 46 |
| Ash Quarter | 590 | 87 | 78 | 48 |

Ultra Mill Creek: warmed 800×450 frame + sync 7,151 ms, 199 draws, 81 geometries, 60 textures; 544×306 reduced world resolution 5,733 ms; no GL errors. These measurements do **not** establish 60 FPS on real devices, nor a performance improvement compared to the prior release. Physical device and desktop GPU benchmarking remains required.

Build using `npm ci` / `npm run build`; for browser diagnostics use `DEBUG_GAME=1 node build.js` before the debug-only tests. A normal production build removes the diagnostic hooks and writes identical standalone and Pages HTML artifacts. Existing public rooms are peer-hosted; a dedicated authoritative service, backend matchmaking infrastructure, cross-network stress tests, newly authored motion-capture takes, and production-grade material/animation assets remain future work.
