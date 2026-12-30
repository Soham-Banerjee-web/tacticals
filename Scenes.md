# Animated scenes and player controls

[Play Mill Creek](https://soham-banerjee-web.github.io/tacticals/?map=4) · [Arctic Station](https://soham-banerjee-web.github.io/tacticals/?map=5) · [Neon Exchange](https://soham-banerjee-web.github.io/tacticals/?map=7)

| Previous lobby | Updated lobby |
| --- | --- |
| ![Mill Creek before](results/home15.jpg) | ![Ranger against the helicopter flyover](results/home16.jpg) |
| ![Previous portrait layout](results/portrait15.jpg) | ![Reframed portrait lobby](results/portrait16.jpg) |

## Where the scenes appear

[Mill Creek loading screen](results/loader16.jpg) · [Arctic Station lobby](results/arctic16.jpg) · [Neon Exchange lobby](results/neon16.jpg) · [Operator preview](results/operator16.jpg) · [Gunsmith](results/smith16.jpg)

Choose a map using the tile above **Start**. The loader, lobby and Operator screen follow the selected location. The operators and their equipment remain interactive 3D models. The equipment screens soften Neon Exchange behind the weapon so the attachment labels stay legible. Pine Ridge Airfield, Lakewatch and Ash Quarter retain their 3D scenery.

Each of the three original clips lasts eight seconds and plays silently at 24 fps. The browser uses one video element, prefers H.264 at 1280 × 720 and can use VP9 at 960 × 540. The browser pauses playback in a hidden tab and releases the video when a match or the range starts. The WebGL renderer skips the environment pass while the clip is visible. The normal loading artwork and 3D backgrounds still work with reduced motion, a reported data saver preference, blocked autoplay or unavailable media.

The site serves the clips from [docs/scenes](docs/scenes). Replace both encodings of a clip under the same filenames to change it. Keep the files next to the deployed page in the scenes directory. Opening the standalone HTML via file:// uses the procedural fallback.

## Weapon profiles

![Six side views, previous at left and updated at right](results/weapons16.jpg)

The left column shows the earlier silhouettes. The right shows the updated models at the same length. The following factors apply to the main receiver. Magazines, grip areas, exposed barrel sections and stocks have separate contours. The rail, muzzle and support-hand positions follow the changed geometry. The source GLBs and weapon balance are unchanged.

| Weapon | Receiver width | Receiver height | Overall length |
| --- | ---: | ---: | ---: |
| AK-47 | +34% | +17% | 0.85 m |
| SAK-21 | +28% | +14% | 0.85 m |
| KRISS Vector | +32% | +14% | 0.64 m |
| Locus Demonic | +26% | +21% | 0.85 m |
| MK-62 | +16% | +12% | 0.85 m |
| M249 | +23% | +17% | 0.85 m |

[First- and third-person views](results/handling16.jpg) · [Combat HUD](results/combat16.jpg)

## Controls

- Drag a preview to rotate, pinch or scroll to zoom and double-tap to reset. With the preview focused, the arrow keys rotate, plus and minus zoom, and Home resets.
- Hold Fire while swiping elsewhere to aim, or drag Fire directly. Dragging the ADS button also adjusts aim. Tapping ADS still toggles the sight.
- Small stick movements near the centre no longer cause drift. The sprint indicator changes colour and the stick can come back a short distance before sprint ends.
- Edit the HUD in portrait, rotate and edit landscape, then save once. Both sets of changes persist. Untouched readouts continue adapting to the available space.

## Verification

[Run summaries](results/checks16.txt) cover the local simulations and the browser checks. Chromium used software rendering and emulated touch. These checks establish layout and input behaviour, with no physical-device frame rate claim. Room setup and the public search interface were exercised. Live cross-network play and microphone calls were outside this pass.

To repeat the checks, install the project dependencies with npm ci and point CHROME at a Chromium executable if Playwright has no installed browser. Run the following from the repository root. For touch-test.js, start npm start in a second terminal after the debug build and stop it when the test completes.

```sh
node tests.js
node grip-test.js
node sleeve-test.js
node handling-test.js
DEBUG_GAME=1 node build.js
node lobby-layout-test.js
node scene-test.js
node scene-media-test.js
node touch-test.js
npm run build
CAPTURE_MATCH=results/combat16.jpg node finalcheck.js
```
