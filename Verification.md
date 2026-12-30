# Tacticals 8.0 verification

[Checks](results/replay8.txt) · [Aim comparison](results/ads8.mp4) · [Elimination replay](results/killcam8.jpg)

## Results

- The production smoke test opened an obsolete map link and checked the six choices, Pine Ridge selection, 15 loaded assets, prefilled invite, countdown and touch hip fire.
- All 45 simulation checks passed during the health and weapon update. The suite includes full bot matches for the six remaining layouts, plus internal regression tests on the retired maps. A separate balance test covers all three HP settings, damage recovery, magazine sizes, rear grips, suppressor changes and replay isolation.
- In the loaded GLB test, both the sight socket and a second point 20 cm along its axis projected to the center for all six weapons and four optic settings. This tests the camera transform. Individual lens edges and every frame of every animation have not been inspected. Magnified scopes use a screen mask and adjusted field of view.
- The replay uses a rolling local history at up to 30 samples per second. Short lives yield shorter clips. Self-eliminations, simultaneous deaths or insufficient history can skip the replay. It uses a reconstructed camera from recorded state. It cannot reproduce another device's exact rendered frames, sound or every transient particle.
- A controlled lethal hit triggered bot playback in Chromium. A three-client local relay test verified the guest received the host's elimination and could read the recorded perspective while the simulation continued. Tests also covered simulated microphone denial, mute and disconnect. Public-internet NAT traversal and physical audio devices remain untested.
- The walking pass adjusts skeletal clip timing and adds torso movement. Lobby operators scan, shift and check their weapons. Full terrain IK, bespoke Mythic characters, selectable emotes, a killcam portrait and additional weapon families remain open. Only the M249 and suppressor from the new uploads were integrated.

## Capture and reproduction

The comparison shows 7.0 on the left and 8.0 on the right. Twelve frames per side were recorded through Chromium at 640 × 360 using a controlled simulation clock and 11 matching pairs with rendered scenes were encoded at 6 fps. Incomplete readbacks were excluded on both sides. These are time-stepped recordings, not real-time performance. The environments used CPU-based SwiftShader and blocking screenshot readbacks. Concurrent tasks differed. The figures cannot establish a rendering speedup. Hardware GPU memory, sustained 60 fps and physical mobile performance were not measured.

Run node tests.js and node balance-test.js. For the browser checks use DEBUG_GAME=1 node build.js, then node server.js. With CHROME set, run node replay-test.js and TEAM=1 node room-test.js. The optional capture8.js expects the prior release's debug HTML in dist/before7.html and a ../recording directory. Always rebuild without DEBUG_GAME before publishing.


The 7.0 run recorded 0.2767144767790435 capture fps
The 8.0 run recorded 0.26788704096439336 capture fps

# 7.0 release verification

[Run log](results/command-tests.txt) · [Before and after](README.md) · [Gunsmith](results/workbench.jpg) · [Switched to reserve](results/reserve.jpg)

The comparison uses the same 960 × 540 touch viewport and Pine Ridge map. The 6.0 lobby comes from the HTML in eb4a3a2. The 7.0 frames come from the instrumented local build with actual GLB assets. The gameplay capture uses controlled simulation time for reproducibility.

- Simulation covered free-for-all and team matches, clear routes, independent slot ammunition, interrupted reloads, modifiers, cooperative bot fill and team damage rules.
- Chromium testing used the local signaling server and relay with three players plus a rejected fourth client. The test exercised the link field, ready gate, default Blue/Red/Blue assignment, input replication, disconnects and seat reuse. Voice used simulated microphone sources. Bot fill was tested in simulation separately. Public matchmaking, real microphones and adverse network conditions need hardware tests.
- Touch tests covered concurrent movement and drag firing, toggle ADS, sensitivity, orientation and HUD position restoration.
- The profile stores completed-match XP, history and weapon eliminations in local storage. It has no online identity or cloud save. Private invite links require the guest to connect. There is no persistent friend directory, public queue, matchmaking rank, new operator skeleton, bespoke Mythic finisher, or objective mode in this release. Dark Matter builds on existing weapon materials. A separate shotgun and sidearm asset set is still needed for those classes.

## Reproduction

Use Node 22, npm ci and Chromium. Set CHROME to the executable path. Run node tests.js, then DEBUG_GAME=1 node build.js and node server.js. In another shell run node command-test.js, TEAM=1 node room-test.js, node touch-test.js and node asset-test.js separately. Run node voice-test.js for the transport test. Stop the local server and run node build.js without DEBUG_GAME before publishing docs. The room regression can block model downloads to reduce the cost of four browser contexts. Asset tests run separately.

## Rendering measurements

Chromium, SwiftShader software WebGL, six forced readbacks after warm-up at 960 × 540, with other browser checks sharing CPU time, averaged **0.126 frames/s**. Three.js reported 51 geometries and 32 textures. The browser estimated a 29.4 MB JS heap. A prior 864 × 486 sample returned 0.245 frames/s. Those samples differ in workload and cannot measure a version-to-version performance change. Synchronous readback blocks the CPU and this machine has no representative graphics hardware. No GPU byte count, phone battery measurement, thermal test or sustained hardware FPS result is available. The 60/90/120 settings are requested caps.

# Tacticals 6.0 verification

[Simulation and browser logs](results/field-tests.txt) · [High preset screenshot](results/forest-high.jpg) · [5.2 comparison](results/pine-ridge.jpg) · [Mobile screenshot](results/arctic-touch.jpg) · [Recorded reload](results/reload.mp4)

- 43 simulation checks passed. Each of nine layouts completed free-for-all and 6v6 matches. The grid checks cover spawn routes and deterministic prop placement. Competitive spawn balance needs human playtesting.
- Chromium rendered all four new maps with 12 combatants. Sampled draw calls at spawn were 57, 63, 61 and 67 in map order. These snapshots precede the final hand and impact edits.
- Browser checks covered independent touch pointers, hip fire, drag aiming, ADS toggle, sensitivity, saved layout and orientation. Hardware gyroscope accuracy is untested.
- The asset tests covered all local slots, procedural fallback, grip sockets, animations, attachment mounting, ADS and empty versus partial bolt motion. The reaction test covered idle motion, hit direction, collapse and effect expiry. These tests ran before the final finger skinning and smoke pass.
- Three browser clients exercised room capacity, seat reuse, state updates, microphone denial, muting and disconnect cleanup. Separate WebRTC loopback tests checked input, state, audio delivery and teardown. This is local testing with synthetic media, not a public network or physical handset test.

## High preset measurement

Chromium with SwiftShader software rendering, Pine Ridge, 12 combatants, fixed 640 × 360 buffer. Eight frames after two warm-ups took 0.47 FPS on average with a synchronous one-pixel readback per frame. Other test jobs shared the host. The last sample used 46 draws, 42 geometries, 36 textures and approximately 29.4 MB reported JS heap. This is a short diagnostic measurement. It cannot establish GPU memory usage, thermal stability or hardware frame rates. The monitor in Graphics measures actual frames on the player’s device. The recording plays 25 frames at the simulation cadence of 75 ms per frame, independent of render time.

To repeat the capture, build with DEBUG_GAME=1, run PORT=8320 node server.js and execute node field-check.js in another terminal with Chromium installed. The script writes frames to frames/ and logs timing data. Encode with the following command, then restore the release build with npm run build.

```sh
ffmpeg -framerate 40/3 -i frames/%02d.jpg -pix_fmt yuv420p -crf 22 -movflags faststart results/reload.mp4
```

## Limits

The shadows are cached directional maps with contact darkening. The post effect samples nearby depth and colour, without cascades, true volumetric scattering or object velocity buffers. The scopes use camera zoom with an overlay. Hands have animated finger joints and authored poses. Universal two-hand collision constraints, full foot IK, new high-resolution texture sets and per-surface fracture simulation remain open. The four new maps use selected elements of the supplied scenes. Only designated structures have interiors.

# Tacticals 5.2 verification

[Run log](results/districts.txt) · [Browser test](district-test.js) · [Reload frame](results/reload.jpg)

- All 35 simulation checks passed, including full free-for-all and 6v6 matches on each of the five maps, spawn navigation, recoil, movement, equipment and streaks.
- Headless Chromium entered both new maps, rendered 12 combatants per match, exercised reloads and returned to the lobby. The sampled Pine Ridge frame used 54 draw calls and 382,506 triangles. Mill Creek used 61 draw calls and 376,635 triangles.
- These counts come from the test camera at spawn. The test environment uses software rendering. A sustained 60 FPS on physical phones and desktops remains unverified.

# Tacticals 5.1 verification

[Run log](results/attachments.txt) · [Reaction regression test](reactions-test.js) · [Model checks](asset-test.js)

- All 31 simulation checks passed, including the controlled Canal match with the MK-62, the five-kill airstrike and thermite. The voice loopback passed mute, denied microphone and stream cleanup checks.
- Headless Chromium loaded all 14 local files, including the 960,468-byte attachment pack. Checks covered the three optic names, both brake styles, NORKO, hand mounting, ADS projection and each weapon's moving reload parts. Forcing corrupt local files with the network disabled still produced a playable procedural roster.
- The reaction test samples the three surface roughness values on each operator, checks idle breathing and tracking, and compares the head and torso rotations before and after hits. It checks the head bone and world position across the transition to physics. After 100 physics steps the head settled at 0.142 m. A burst of 150 impacts and ejections was capped at 64 mist particles, 64 decals and 100 casings. All expired, along with the body.
- The delayed-download test loaded the operator after 30 seconds and entered bot mode. The release build also passed the standalone combat test and the nested `/tacticals/` check with Veteran 6v6 on Canal.

## Rendering budget

Headless Chromium used SwiftShader software WebGL with other browser checks running concurrently. Each sample covers 24 frames of 6v6 after two warmup frames, with an 854 × 480 viewport. The batch check compared every visible gun part to the submitted instances. All three maps passed, including the two jets on an airstrike. The Canal reflection changed in 48,109 pixels when the camera turned.

| Map | Draw calls per frame | Software FPS |
| --- | ---: | ---: |
| Killhouse | 57–58 | 0.87 |
| Highrise Rooftop | 55 | 1.11 |
| Desert Canal Outpost | 41–70 | 1.13 |

No hardware GPU was available. This run does not establish sustained 60 FPS. Use **F3** during a match to measure hardware performance and draw calls. For a 60 FPS target the total frame time needs to stay below 16.7 ms.

---

# Tacticals 5.0 verification

See the [5.0 checks](results/models.txt) and the [previous full suite](results/verify.txt). The suite uses Node 24, headless Chromium 131 and software WebGL 2. Use **npm run verify** to repeat the local tests on an unmodified release. The model tests are regression checks for the supplied defaults. For highly customized replacements, check their clips and sockets separately.

## Models and input

The local browser tests loaded three skinned operators, five weapon models, four cover objects and the HDR light. Each operator has ten clips. The test verified the right-hand attachment, crosshair projection and independent magazine and bolt motion. A separate Gunsmith inspection showed the Ranger, Nikto and Velikan previews and both assault rifle variants. Velikan's forearm was corrected by remapping the auxiliary ulna, wrist and shoulder bones.

The touch test isolates gestures from incoming bot fire. It checks both sensitivity sliders across a restart, HUD placement, tap-to-toggle ADS through a firing cycle, hip-fire, joystick input and cancellation. The simulation checks slide recovery with and without clearance. Live multiplayer on separate phones and hardware GPU performance were not measured.

## Loader and placement

- The browser fetched thirteen local files from the bundled asset folder. The loader checked three actor heights, all five weapon lengths, the ground plane, the muzzle direction and both environment maps.
- The 3.0 fallback test substituted invalid local files to exercise the actual public URLs. All nine GLBs and the Radiance HDR were served with HTTP 200 and wildcard CORS. The public test used the environment’s HTTPS proxy. Separate curl requests checked the binary responses and headers. Browser CORS enforcement stayed enabled.
- The current local test and previous fallback test exercised walk, gun changes and centered aim with both iron and holographic sights. The grip coincided with RightHand in the packaged model and mixamorigRightHand on the public skinned character. The packaged operator has a skinned body and a right-hand bone. The browser selected walking, shooting, reload, crouch, crawl, slide and jump clips. Each of the four viewmodels was inspected at magazine extraction, bolt travel and reset. The MK-62 cover and belt were checked mid-cycle. Completion of all ten asset slots dismissed the startup screen. Death and die keyword detection was checked with synthetic clip names. The supplied operator uses physics for deaths.
- When every request failed or returned corrupt data, a six-player solo round still rendered with procedural models. The production smoke test used a file URL and a nested HTTP path.
- Public checks can be repeated by running **node build.js** with DEBUG_GAME set to 1, starting **npm start**, and running **node asset-test.js** with PUBLIC_ASSETS set to 1 in a second terminal. Run **npm run build** afterwards to restore the production bundle. Third-party asset availability and arbitrary user models cannot be guaranteed.

## Simulation

All 31 simulation checks passed, including six unattended matches. Each team round had six players on each side. The local player slot used bot input for the unattended matches. Test results are from a fixed seed.

| Map | FFA time | Shots | Deaths | 6v6 difficulty | Team time | Score |
| --- | ---: | ---: | ---: | --- | ---: | ---: |
| Killhouse | 151.1 s | 627 | 68 | Recruit | 188.2 s | 42–50 |
| Highrise Rooftop | 108.4 s | 687 | 55 | Regular | 108.0 s | 42–50 |
| Desert Canal Outpost | 194.4 s | 1,680 | 62 | Veteran | 68.0 s | 26–50 |

A separate controlled 6v6 Canal opening exercised sprint, slide, prone, MK-62 recoil compensation, five eliminations against placed targets, the four-impact airstrike and thermite. Bots finished that round after 139.1 simulated seconds at 36–50. Edge tests included corner clearance, frag self-detonation, switching during melee, thermite on moving players and fixed surfaces, and killstreak consumption. Each of the three layouts had eight grounded footprints without overlaps. A flood-fill checked that a standing player has a path from each spawn to the centre.

## Rendering

The browser now compares the visible weapon parts with submitted mesh instances. This replaces a minimum of ten batches, which failed when shared materials and geometry reduced the total to nine.

A short 24-frame benchmark ran after two warmup frames per map at a CSS viewport of 854 × 480 and a software render scale of 0.65. The software renderer shared this machine with another browser check. The benchmark synchronizes GPU completion with a pixel read and includes simulation work. All 11 remote slots were alive. Rigid accessories share instanced geometry. For Killhouse and Highrise the renderer skips actors fully concealed by a solid wall, roof or container. The Canal keeps them available for reflections. The Canal camera change altered 48,113 green-channel pixels on the reflection target. Both strike jets appeared in all three tests.

| Map | Draw calls per frame | Software FPS |
| --- | ---: | ---: |
| Killhouse | 51–52 | 1.06 |
| Highrise Rooftop | 46–50 | 1.68 |
| Desert Canal Outpost | 35–60 | 2.12 |

This environment had no hardware GPU. Sustained 60 FPS remains unverified. F3 toggles an in-game FPS and draw-call counter. Recheck after changing models, especially dense animated rigs.

## Controls and friend rooms

The 5.0 update reran the simulation, voice and touch checks. The room and PeerJS results below are from the previous release. Touch emulation confirmed the upper-left trigger consumes ammunition without zooming, plus simultaneous joystick movement, screen look, short taps and cancellation. The browser verified icon-only touch buttons, accessible names and the matching Fire icon in the layout editor. Chromium touch emulation checked simultaneous joystick movement, six Fire drag steps, gradual ADS, ammo use, release and cancellation without pointer lock. A custom 126% Fire control retained the same bounds to within 0.1 CSS pixels after a page restart. Landscape layout was restored on rotation. Physical phones were not tested.

The room test used four browser clients and local WebSocket fallback for gameplay messages. It covered invalid capacity, a full room, seat reuse, synchronized movement, late join rejection, guest departure and host loss. A simulated microphone and denied permission exercised listening, remote audio creation and the scoreboard buttons. On departure the outgoing track ended, both sender connections closed and the two listeners removed their audio links.

A separate WebRTC loopback used werift and Opus silence to check audio delivery, mute, permission races and cleanup. Two PeerJS loopback tests covered data synchronization, disconnect timeout, all 12 seats and refusal of a thirteenth player. Real phone microphones, mobile GPU frame rates, and a multi-device internet match behind independent routers remain unverified.

## Slow connection

On the previous release, a cold Pages check triggered public fallback once. A repeat used the ten bundled assets. To keep slower local downloads alive, the local fetch deadline is now 60 seconds. A separate production test delayed soldier.glb by 17.5 seconds and verified ten local requests, no backup requests, completed loading, all 11 touch icons and a running solo round. Run `node loading-test.cjs` to repeat this check. The menu can still open after eight seconds or immediately via the skip button.

In the 5.0 test the production build served all 13 assets under the repository subpath, including a delayed Ranger response. The standalone file test used procedural graphics.
