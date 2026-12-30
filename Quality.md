# Mill Creek and the six-map update

[Play Mill Creek](https://soham-banerjee-web.github.io/tacticals/?map=4) · [Raw checks and frame timings](results/quality13.txt) · [Asset credits](CREDITS.md)

Start with **Bot → Start**. A new profile opens on Ranger, the AK-47 and Mill Creek. Existing profiles keep their choices. For a close look at weapon handling, use **Gunsmith → Test in range**. In the match, drag the right fire button to aim and fire, use the upper-left one for hip fire, and tap the sight icon to toggle aim.

![Mill Creek, AK-47, six per team](results/mill13-3-1.jpg)

[Watch Ranger fire and reload the AK-47 on Mill Creek](results/creek13.mp4). These are 48 frames of actual game output sampled at 15 frames per simulated second, with no audio. Playback speed is independent of measured frame rate.

## What changed

- The same palm, wrist and finger geometry drives the close-up and third-person gloves. All 18 operator and weapon pairings use the updated hand targets. Each weapon has a separate magazine path and action travel. The support hand moves with its contact point, and the grip hand can operate a right-side action. The legs transfer weight during changes of direction.
- At a wall the first-person weapon lifts and retracts. Full ADS removes this offset. Each magnified optic has its own reticle and the shadow around the lens moves independently of its aim point. A separate light follows the muzzle flash.
- The lobby frames the operator down to the boots. The three entry points remain **Bot**, **Room** and **Open to all**. In Gunsmith, tap a part label to focus the camera on its mount. Compare base and equipped stats, then try the build before equipping it.
- Bots share recent sightings, break contact for cover, reload and evade grenades. Short fire and jump inputs are buffered. Slides allow limited steering. Hit direction, ejection, muzzle smoke, shot tails and the final slow-motion phase of replays have been revised.
- All six districts have new street or landscape detail, distant landmarks, contact lighting, furnishings and weather. The wet-road and water shaders use planar reflections where enabled and sky reflections on lower settings. The three retired maps remain absent from the menu.
- High and above can stream 2048 × 2048 KTX2 asphalt, forest floor and brick with 12 mip levels. Other surfaces still use the existing art. Embedded WebP remains usable during downloads, with data saver, or without texture support. Meshopt compression reduced the 14 GLBs combined from 9,443,484 to 7,358,376 bytes (22.1%). This excludes the HTML, HDR and optional surface downloads.
- Medium and above can reduce the world framebuffer independently of the weapon. Ultra and Cinematic reuse reprojected colour and depth at or below 4,194,304 world pixels. Resizing invalidates history. Low keeps the direct rendering path.

## Visual checks

| Previous build | Updated build |
| --- | --- |
| ![Previous lobby](results/home12.jpg) | ![Lobby](results/home13.jpg) |
| ![Previous Gunsmith](results/smith12.jpg) | ![Gunsmith](results/smith13.jpg) |
| ![Hand shapes before](results/motion13-before.jpg) | ![Hand shapes after](results/motion13.jpg) |

[Portrait lobby](results/portrait13.jpg) · [Maps](results/map13.jpg) · [Operator](results/ops13.jpg) · [Loadout](results/kit13.jpg) · [Optic](results/optic13.jpg) · [Suppressor](results/muzzle13.jpg)

| Scope | Mid-reload |
| --- | --- |
| ![Scoped view](results/mill13-3-3.jpg) | ![Reload](results/mill13-3-4.jpg) |

The rig inspection sheets show front, side, rear and first-person views for all six weapons with [Ranger](results/rig13-0.jpg), [Nikto](results/rig13-1.jpg) and [Velikan](results/rig13-2.jpg). Separate sheets cover [aim, sprint, crawl, reload and inspect](results/rig13-3.jpg) and [stepping](results/rig13-4.jpg).

The development comparisons below use fixed cameras with the combat HUD hidden. The last landmark and shelf-label edits came after these captures.

![Mill Creek before and after, street, station and interior](results/creek13.jpg)

![Mill Creek, Pine Ridge Airfield, Arctic Station, Lakewatch, Neon Exchange and Ash Quarter](results/world13.jpg)

## Verification

| Check | Result |
| --- | --- |
| Simulation | 45 checks including completed bot matches, slide and prone clearance, cooked frags, sticky thermite, mid-melee switches and all three streaks. Included full free-for-all and team play on the six current maps. |
| Objectives and travel | 12 completed Hardpoint and Domination rounds. Route checks covered 14 spawns, two interiors and three objectives on each current map. |
| Operators | 3,888 motion samples over 144 directional cases, 0.836 mm or less peak measured wrist-target error. 288 palm contacts sampled across 72 reload combinations. |
| First-person camera | 7,680 sampled poses, 15,360 sleeves checked. No exposed upper-arm ends in this test and no measured ADS offset. Close wall, side edge, full ADS and recovery checked for each weapon. |
| Touch | Chromium touch emulation exercised independent aim and joystick contacts, drag fire, hip fire, toggle aim, cancellation, saved layout, sensitivity and orientation changes. |
| Multiplayer | Private and public room tests used a local signalling and relay setup. Direct data and voice ran on loopback. Covered host loss, capacity, state sync, late join, mute, denied microphone access and track cleanup. Voice checks used synthetic audio. |
| Rendering | All six map scenes checked in Chromium. KTX2 tests covered all three surface textures, cache reuse after disposal, abandoned loads and Low. WebGL checks also covered impact pooling, ADS and reload. |
| Production | Standalone startup, a hosted Pages subdirectory, 15 assets, map selection, public and private setup, preferences, Veteran 6v6, HUD, pause and return to the lobby. |

### Performance on the test machine

Chromium ran ANGLE with the SwiftShader software renderer. The benchmark advances the game explicitly. It measures the render call and forced pixel readback, excluding simulation advancement and screenshot capture. The test is deliberately synchronous. The results do not measure frame pacing on a physical display.

| Mill Creek 6v6, 800 × 450 | Low | Ultra |
| --- | ---: | ---: |
| Draw calls, normal view after startup | 88 | 186 |
| Draw calls, scope view | 58 | 131 |
| Geometry / texture counts, normal view | 79 / 53 | 75 / 60 |
| Reported JavaScript heap, normal view | 56.8 MB | 56.8 MB |

In a separate Low run with other browser suites stopped, ten warm samples averaged 4,174.6 ms per frame including readback, or 0.24 frames/s. In the Ultra functional test a single warm normal-view frame took 13,273 ms with concurrent checks running. Those timings come from different conditions. Heap values are coarse browser estimates and exclude GPU allocations. No hardware 60, 90 or 120 FPS claim follows from these measurements.

On a physical device enable stats in Graphics or press **F3**. Use the same map, player count, camera and preset for comparisons. Check frame times over an entire match, including a warm phone and repeated map switches.

### Scope and limits

The game uses authored reload curves, the existing model rigs, procedural joint motion and IK. Socket errors measure contact placement. They cannot rule out all finger, sleeve or weapon intersections, particularly on replacement models. The environments combine original modular scenery, image-based materials and lighting. Reflections update at a reduced cadence. Browser tests cannot establish microphone quality, internet matchmaking reliability, thermal behaviour, physical gyroscope response or performance on a particular handset.

## Reproduce locally

Use Node.js with the locked dependencies, Chromium and a WebGL 2 context. The browser scripts read `CHROME` for the executable path. The developer build exposes test hooks only in `dist`. Always finish with a production build.

```sh
npm ci
npm test
node squad-test.js
node traversal-test.js
node objective-test.js
node world-test.js
node grip-test.js
node action-test.js
node glove-test.js
node sleeve-test.js
node lighting-test.js
node stream-test.js
node report-test.js
DEBUG_GAME=1 node build.js
node bench-test.js
PRESET=0 SAMPLES=10 node quality-test.js
PRESET=3 node quality-test.js
node build.js
node finalcheck.js
```

To capture the Mill Creek sequence, run `node record-match.js` with FFmpeg and the local debug server running. The script advances a controlled clock and captures 15 frames per second of game time.

For the local network and input suites, serve the debug build with `node server.js` on port 8090. Run `node touch-test.js`, `node asset-test.js`, `node room-test.js` and `node public-play-test.js` separately before restoring the production build. Run `node webrtc-test.js`, `node public-rtc-test.js` and `node voice-test.js` for the loopback checks. The optional offline `pack-mesh.js` requires meshoptimizer 0.24.0 and writes smaller verified GLBs in place. The distributed files are already packed.

For GitHub Pages serve the committed `docs` directory, including `assets` and `surfaces`. An offline file opened from `dist/Tacticals.html` uses procedural fallbacks. A local HTTP server or Pages loads the full art.
