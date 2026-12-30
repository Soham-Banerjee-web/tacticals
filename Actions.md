# Weapon handling and deployment

[Play Mill Creek](https://soham-banerjee-web.github.io/tacticals/?map=4) · [Watch the paired cameras](results/handling15.mp4) · [Test output](results/actions15.txt) · [Capture credits](CREDITS.md#weapon-motion-capture)

## From the lobby to the first shot

| Previous Mill Creek lobby | Current Mill Creek lobby |
| --- | --- |
| ![Ranger with two hands on the rifle](results/home14.jpg) | ![Ranger carrying the AK upright against Mill Creek's main street](results/home15.jpg) |

Ranger holds the selected weapon upright in the right hand. The free hand rests near the belt. Breathing, weight shifts and occasional checks move the shoulders and hands independently. A separate combat pose takes over at deployment. Each of the six maps has a camera path that frames the operator against a recognisable part of the actual level. The depth pass keeps nearby structures in focus.

[Portrait layout](results/portrait15.jpg) · [Weapon coming up](results/equip15.jpg) · [First playable frame](results/play15.jpg)

| Asset loading | Match countdown |
| --- | --- |
| ![Streaming the last asset](results/boot15.jpg) | ![Aerial approach to the spawn](results/deploy15.jpg) |

The initial loader uses layered artwork, the chosen map, moving light and airborne particles. Progress counts settled asset requests, including fallbacks. Players can continue while the remaining assets stream. The three-second match introduction uses the 3D level, then raises the player's selected weapon. Reduced motion skips the moving approach. The clock and interactive HUD start after the countdown.

## How the actions work

The AK-47 established the hand targets and the timing of the raise, recoil, magazine change and weapon exchange. Two recorded rifle performances supply movement for all six weapons. Each weapon has separate raise, fire, lower and draw intervals. Six sets of timing markers adapt a shared reload reach. The belt-fed guns also use a second equipment-check track. The two cameras use the same action data with different placement constraints.

| Weapon | Running carry | Action details |
| --- | --- | --- |
| AK-47 | High, muzzle up | Strong rise and shoulder return |
| SAK-21 | Lower and more diagonal | Shorter recovery and earlier magazine return |
| KRISS Vector | Compact and across the chest | Shortest recovery and quick draw |
| Locus Demonic | Low and angled across the body | Longer shoulder recovery and full bolt stroke |
| MK-62 | Braced, lower two-handed hold | Dampened stride and heavier reload |
| M249 | Flatter than the MK-62 | Separate belt, cover and magazine timing |

The motion data drives deviations around authored poses. The game still animates the magazines, belts, bolts and hand contacts. Full ADS centres the sight axis and leaves aim under player control. Switching lowers the outgoing mesh before drawing the incoming mesh. Replay cuts, respawns and long gaps clear stale exchanges. These are retargeted performances. The original sessions did not record someone handling each of the six exact models.

The [recording](results/handling15.mp4) pairs the match rig on the left with the first-person rig on the right. It cycles through Ranger with the AK-47, Nikto with the Vector and Velikan with the Locus. It uses a controlled camera, a plain background and 15 encoded frames per second sampled from a fixed 30 Hz animation clock. This isolates motion for review. It cannot measure live frame rate.

The rows below follow the weapon order in the table. Each row shows sprint, aim and magazine change.

![Six weapons in third and first person](results/handling15.jpg)

## Grenades

The glove raises a marked canister, pulls the pin and follows the throw. Flight uses a tumbling model. A frag retains more momentum on metal than grass or snow. A settled frag continues counting down. Thermite aligns to the impact and follows a moving target during its five-second burn. The effects include a hot core, sparks, drifting smoke, fragments and directional sounds.

![Frag in hand, thermite released, blast and burn on Mill Creek](results/ordnance15.jpg)

## Verification

| Exercise | Coverage |
| --- | --- |
| Paired handling | 18 combinations, 2,658 simulation samples and 18 changes of weapon slot. Checks include finite poses, wrist targets and projected sight alignment. |
| Lobby | 7,200 samples across all three operators and six weapons, including boot contact, hand fit and weight transfer |
| Rig and sleeves | 3,888 grip poses, 6,480 layered animation samples and 7,680 sleeve samples. The sleeve test checks the cut ends against the camera frustum. |
| Mill Creek throws | 1,440 steps, one frag explosion, one thermite ignition, 15 burn sound events and no active effects at the end |
| Interface | Ten viewport sizes from 320 × 560 to 1366 × 768, saved sensitivity, simultaneous touch, hip-fire, ADS toggle, cancellation and rotation |
| Match and networking | 45 simulation checks including complete bot matches, plus separate browser tests for private rooms, open matchmaking, simulated voice, muting, disconnects and cleanup |
| Production | Standalone fallback, hosted assets, map picker, loadout persistence and a Veteran 6v6 launch, pause and exit |

The Chromium runs used SwiftShader and simulated touch and microphone input. Physical phones, real headset acoustics, long-distance internet connections and hardware frame rates remain unverified. The positional checks measure specific targets. They cannot rule out every possible mesh intersection with arbitrary replacement assets.

## Reproduce

Use Node 24, install the project dependencies and set `CHROME` to a Chromium executable if Playwright has no managed browser. The optional sheet and video use ImageMagick montage and FFmpeg. Run the UI checks on a local debug build, then regenerate production without the debug flag.

```sh
npm ci
npm test
node readiness-test.js
node layer-test.js
node grip-test.js
node sleeve-test.js
node weight-test.js
node ordnance-test.js
SHOTS=results/handling15.jpg REEL=results/handling15.mp4 node handling-test.js
DEBUG_GAME=1 node build.js
node intro-test.js
node lobby-layout-test.js
node server.js &
server_pid=$!
node touch-test.js
node room-test.js
node public-play-test.js
kill "$server_pid"
node build.js
CAPTURE_MATCH=results/local-check.jpg node finalcheck.js
```
