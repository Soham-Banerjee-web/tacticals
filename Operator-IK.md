# Operator IK development build

This branch extends Tacticals 8.0. The production site remains on the released version.

[Before](results/lobby8.jpg) · [After](results/grip-lobby.jpg) · [In-game sight picture](results/grip-ads.jpg) · [Six-second rig capture](results/handling.mp4)

## Changes

- The three bundled rigs use the same two-link solver after animation blending. Outward elbow poles determine bend direction. The dominant hand carries the model. The stock moves inward as the supporting arm approaches full reach. The solver never lengthens the bones.
- Each weapon has a calibrated grip, stock height, support point, weight and rake in src/grips.js. Mounting the angled grip moves the support target. Attachment changes invalidate the carried mesh. The magazine socket follows the moving magazine, and the bolt geometry supplies the charging target.
- First-person gloves have four moving digit groups per hand and a separately skinned sleeve pivot. Their virtual elbows use the same geometric solver. The hands are authored in weapon space. First-person arms are shared across skins.
- Lobby inspections and adjustments vary between cycles. Match characters and replay actors share the same carry code.

## Inspection sheets

[Soldier](results/grip0.jpg) · [Nikto](results/grip1.jpg) · [Velikan](results/grip2.jpg) · [Movement samples](results/grip3.jpg)

Read rows from AK-47 through SAK-21, Vector, Locus, MK-62 and M249. Each operator sheet shows front oblique, side, rear oblique and first-person rig views. The movement sheet shows aim, sprint, crawl, reload and inspect. It rotates between operators by row. The video uses 96 rendered frames sampled at 16 Hz in a neutral rig scene. Playback speed is independent of benchmark performance.

## Reproduce

Run npm ci, then npm run build and npm start. Open http://localhost:8090/. The docs folder contains the static Pages build. In another terminal set CHROME to a Chromium executable and run node grip-test.js. For the clip, set CAPTURE to a temporary filename prefix and run that test again. Encode its numbered JPEG frames at 16 Hz. For instrumented game tests run DEBUG_GAME=1 node build.js before starting the server. Rebuild without that flag afterwards.

## Verification and limits

The rig lab samples three actors, six guns, two foregrip states, twelve poses and nine times per pose. All 3,888 samples had wrist error below 1 mm. The largest reach correction was 40.1 mm. No additional yaw was applied at aim. All 24 optic and weapon pairs projected onto the centre line. These checks measure target tracking. They cannot certify skin contact, clipping or wrist comfort.

The bundled characters have single hand bones with no individual finger joints. Their third-person glove meshes move with the wrist. The viewmodel curls grouped fingers and has no separate moving thumb. Foot planting, cheek contact, glove intersections and every blended transition still need detailed review. Other imported skeletons may require axis and grip calibration. The solver targets the bundled proportions. There is no claim of release readiness.

The simulation passed 45 checks including full bot matches. Mobile emulation covered simultaneous movement and aiming, hip-fire, ADS toggling, sensitivity and HUD persistence. Browser tests covered the six-map list, loadouts, local assets and replay. Performance was 0.38 FPS across six synchronous readbacks at 960 × 540 on shared Chromium SwiftShader with concurrent tests. That run reported 39.6 MB JS heap, 51 geometries and 32 textures. This is a software-rendering diagnostic. Physical mobile and desktop GPU measurements are outstanding.

A multi-page Chromium room test passed relay seat limits, invitations, seat reuse, movement synchronisation, elimination history, microphone denial, simulated audio, muting and disconnect cleanup. Separate loopback WebRTC tests covered host plus eleven guests and late microphone permission. They do not establish wide-area latency, NAT traversal or physical microphone quality.
