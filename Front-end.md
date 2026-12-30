# Tacticals • Lobby and combat update

[Play Mill Creek](https://soham-banerjee-web.github.io/tacticals/?map=4) · [Test output](results/front12.txt) · [Portrait layout](results/portrait12.jpg)

![Mill Creek showing the equipped operator and rifle, three game types, map card and equipment navigation](results/home12.jpg)

## Start a game

| Game type | How it works |
|---|---|
| Bot | Tap the map tile to choose a map, difficulty and match rules. Select Start to play locally. |
| Room | Choose Room menu to host or join with a four-letter code. The host sets the capacity from 2 to 12, including their seat. |
| Open to all | Select Find match and confirm to enter an open peer-to-peer lobby. The first host supplies the map. The 10-second countdown begins when at least two people are connected. Bots fill the remaining seats for 6v6. |

Open play uses one queue per compatible version. If the host leaves before launch the remaining players can seek a new host. Losing the host during a match ends it. Voice starts off. If you enable your microphone, everyone in the match can hear you. Public signaling and peer connectivity depend on your network. Open play has no dedicated game server, skill ranking or identity verification.

## Equipment and settings

| [Loadout](results/kit12.jpg) | [Operator](results/ops12.jpg) |
|---|---|
| ![Two weapon slots](results/kit12.jpg) | ![Three operator previews](results/ops12.jpg) |
| [Gunsmith](results/smith12.jpg) | [Fitting an optic](results/optic12.jpg) |
| ![Category controls, live weapon and performance comparison](results/smith12.jpg) | ![Optic selection](results/optic12.jpg) |
| [Settings](results/options12.jpg) | [Sensitivity](results/sense12.jpg) |
| ![Graphics](results/options12.jpg) | ![Optics and movement sliders](results/sense12.jpg) |

Select a weapon slot, tap a category, rotate the weapon to check the mount and compare the highlighted stats. Choose **Equip loadout** to save. The gear opens Graphics, Camera, Sensitivity and Controls. Sensitivity shares its saved values with the HUD editor. Per-optic values multiply the ADS setting.

## First person and world rendering

![Touch HUD in a Veteran team match on Mill Creek, Low preset at 60% render scale](results/play12.jpg)

The support sleeve continues around a moving elbow to an upper arm behind the first-person camera. This addresses the exposed end of the forearm when the hand rises to the feed cover or reaches for a magazine. The six weapons have separate mounting surfaces. Changes to barrel length, muzzle device, optic and foregrip are resolved from the equipped build. Sights mounted to a hinged feed cover follow it during the reload.

| [Earlier reload frames](results/sleeves-before.jpg) | [Revised reload frames](results/sleeves0.jpg) |
|---|---|
| ![Earlier sleeves](results/sleeves-before.jpg) | ![Connected sleeves](results/sleeves0.jpg) |

Team markings use separate materials for allies and opponents. The original uniform textures are shared. A close-range fabric pass and terrain-aligned boot shadows help operators stand out. Street markings, signs, surface wear, building details, vegetation and lighting vary by location. [Compare operators and surroundings](results/players12.jpg).

![Mill Creek, Pine Ridge Airfield, Arctic Station, Lakewatch, Neon Exchange and Ash Quarter](results/arenas12.jpg)

## What the checks cover

- Simulation tests cover complete bot matches, movement, damage, equipment, streaks, traversal and objectives. The retired levels still run as regression fixtures. Only [six maps](results/map12.jpg) appear in the game.
- Chromium touch checks cover concurrent joystick and aim input, hip-fire, toggle ADS, orientation, sensitivity persistence and resizing. The production check runs against the standalone HTML and the static site under a subdirectory.
- The first-person harness samples 7,680 poses at four aspect ratios. It projects each arm end against the camera and measures sight alignment. The separate grip checks exercise three operators and six weapons. Neither test proves collision-free fingertip contact in every frame. [Macro view of the gloves](results/glove-closeup0.jpg).
- Multiplayer checks use isolated local signaling, WebRTC peers, relay clients and simulated microphone permission states. They cannot predict availability on a particular mobile network.
- The screenshots use software WebGL in Chromium. The test controls frame stepping for repeatable poses. These checks do not establish a hardware frame rate or thermal budget.

## Reproduce key checks

Run from the repository root with Node 22 or later and Playwright Chromium installed. Set CHROME if using a different Chromium executable. The public matchmaking tests use the local test server.

```sh
npm ci
npx playwright install chromium
node tests.js
node world-test.js
node traversal-test.js
node objective-test.js
node balance-test.js
node sleeve-test.js
DEBUG_GAME=1 node build.js
node lobby12-test.js
node server.js &
server_pid=$!
sleep 2
node public-play-test.js
node public-rtc-test.js
node touch-test.js
node asset-test.js
kill "$server_pid"
node build.js
node finalcheck.js
```

GitHub Pages serves **docs/**. Keep its assets directory next to index.html. Always rebuild without DEBUG_GAME before publishing.
