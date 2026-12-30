# Operator movement and lighting

[Play Mill Creek](https://soham-banerjee-web.github.io/tacticals/?map=4) · [12-second animation study](results/weight14.mp4) · [Checks](results/motion14.txt) · [Motion sources](CREDITS.md#operator-motion-capture)

Watch Ranger's lead foot while the AK-47 comes up, Nikto's last two steps as he stops and turns, and Velikan's hips as he stands up with the MK-62. The recording uses the game's match rigs and material shaders on a controlled studio floor. It advances in fixed steps and encodes every third sample at 20 fps. It is a movement study, not a frame-rate benchmark or a recording of a live match.

## What changed

- **The stance follows the load.** The lobby operator moves the pelvis over planted boots. A heavy weapon widens the stance, bends the knees and slows the equipment check. Gaze, shoulders and the supporting hand follow the gesture at different times. In party previews each operator starts at a different point in the idle.
- **Footfalls drive travel.** Five CMU performances supply pelvis travel and rotation, chest and head rotations, and foot clearance. Walk, jog and run blend at the same point in a stride. Forward motion comes from the match, so the recorded actor cannot move a player's collision capsule. A planted boot holds a world-space position until lift-off or a necessary corrective step.
- **Starts, stops and landings have weight.** The trunk responds to acceleration and braking with a delay based on weapon weight. The raised foot lands before the recovery step. A pivot unloads each boot in turn. A landing compresses the legs according to downward speed, then the pose recovers.
- **The upper body works independently.** Firing and reload animations run over the current movement. Their clocks follow the shot and magazine timing. Hand constraints run last, after the spine, legs and shoulders move. The aim direction and hit calculations remain under simulation control.
- **Lighting responds to the setting.** The equipment screen uses different face and rim light levels for each operator. Match lighting blends sunlight, sky and ground colour with the indoor fixtures as an operator crosses a doorway. Snow, neon and darker forest backgrounds use different contrast. Shading stays on the original mesh with normal depth testing.

## Visual comparisons

| Lobby before | Lobby after |
| --- | --- |
| ![Earlier Mill Creek framing](results/home13.jpg) | ![Ranger at Mill Creek](results/home14.jpg) |

[Mill Creek 6v6, mobile HUD](results/match14.jpg) · [Portrait lobby](results/portrait14.jpg) · [Operator selection](results/ops14.jpg) · [Lakewatch](results/lake14.jpg) · [Ash Quarter](results/ash14.jpg)

The paired renders use the same character placements. Compare the chest pouches under the Mill Creek ceiling lights and the shoulder edges on Neon Exchange.

![Lighting in Mill Creek, Neon Exchange, Arctic Station and Pine Ridge, before on the left and after on the right](results/actor14.jpg)

## Verification and limits

| Check | Result |
| --- | --- |
| 3 bundled operators × 6 weapon models | All 18 combinations checked in the lobby and locomotion tests |
| Lobby | 7,200 sampled poses. At least 5.8 cm of lateral travel across each test sequence with both ankle targets fixed |
| Movement | 5,292 simulation frames at 30, 60 or 90 steps per second. 1,274 contact checks. Peak landing compression in this exercise was 6.76 cm |
| Upper and lower body | 6,480 paired samples with and without terrain IK. No gait phase divergence during fire or reload |
| First person | 7,680 frames, no exposed sleeve ends detected by the existing arm test |
| Simulations | 45 checks passed, including full six-player and 6v6 matches on all six selectable maps. Historical maps remain regression fixtures only |
| Matched Medium scenes | Draw calls stayed at 113 in Mill Creek, 110 in Neon Exchange, 61 in Arctic Station and 63 in Pine Ridge |

The browser used software WebGL via SwiftShader. Equal draw counts do not establish equal GPU cost or predict frame rate on a phone. The contact and grip checks compare joint targets. They cannot detect every triangle intersection, especially with third-party skins. The new capture data drives movement on the three bundled rigs. Weapon handling, crawling, jumping and sliding use authored clips and procedural motion. This release contains no newly recorded weapon-specific performances.

## Repeat the checks

Use the Node dependencies in the repository and set `CHROME` to a Chromium executable. Run the browser checks from the repository root.

```sh
npm ci
npm run build
npm test
node readiness-test.js
node weight-test.js
node layer-test.js
node sleeve-test.js
node actor-light-test.js
CAPTURE_MATCH=/tmp/tacticals-match.jpg node finalcheck.js
node motion-reel.js
```

The reel export also requires FFmpeg with H.264 encoding. For a test of room setup, voice and input, run `DEBUG_GAME=1 node build.js` in a separate copy, start `node server.js` there and run `node touch-test.js`, `node room-test.js` and `node public-play-test.js` sequentially. The room checks use local signalling and simulated audio devices. Keep the production build free of debug controls.

## Rebuild the motion curves

The game already contains [12,705 bytes of derived data](src/captured.json). No runtime download, Python installation or external motion service is needed for play. To regenerate the file, install NumPy and SciPy in an authoring environment, then run the following from the repository root.

```sh
set -e
dest="$(mktemp -d)"
root=https://raw.githubusercontent.com/una-dinosauria/cmu-mocap/09a07f54f3bbb58797325f009282d0b2048a2871/data
for take in 016/16_15 016/16_36 016/16_55 136/136_09 140/140_06
do
  curl -fsSL "$root/$take.bvh" -o "$dest/${take#*/}.bvh"
done
python motion-capture.py "$dest"
npm run build
```

The pinned sources reproduced the checked-in curves byte for byte in the test environment. For the exact take ranges and conversion credits see [CREDITS.md](CREDITS.md#operator-motion-capture).
