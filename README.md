# Tacticals

[Field presentation update · captures, verification and measured diagnostics](Field-polish.md)

[Animated backgrounds, weapon profiles, touch controls and verification](Scenes.md)

[Weapon motion, lobby, deployment and grenade tests](Actions.md)

[Operator motion capture, lighting, footage and verification](Motion.md)

[Mill Creek to all six maps · gameplay, visual comparisons and test results](Quality.md)

[Earlier lobby, equipment, public play and reload checks](Front-end.md)

Choose **Bot → Start**, **Room → Room menu** or **Open to all → Find match**. The map tile above the yellow action opens map selection. Select Bot to change the rules and difficulty. Public search requires another human and uses the host’s map.

[Play Mill Creek](https://soham-banerjee-web.github.io/tacticals/?map=4) · [Mill Creek release notes and measurements](Mill-Creek.md) · [Before and after](results/mill-comparison.jpg)

[Movement and objectives development build](Field-update.md)

[Operator IK development notes and test captures](Operator-IK.md)

[Play](https://soham-banerjee-web.github.io/tacticals/) · [Verification](Verification.md) · [Mobile screenshot](results/arctic-touch.jpg) · [Captured reload](results/reload.mp4) · [Credits](CREDITS.md)

## Field update

Six maps are available. Pine Ridge Airfield, Mill Creek, Arctic Station, Lakewatch, Neon Exchange and Ash Quarter retain their existing IDs 3–8. New profiles and retired selections open Mill Creek. Legacy layouts remain in the source for regression tests and historical match records.

- Select **Gunsmith → Weapon → M249** or keep the MK-62. The M249 carries 80 rounds and uses a separately animated belt, magazine, bolt and cover.
- Choose **Gunsmith → Muzzle** for Ported, Compact or Suppressor. The suppressor lowers sound and bot hearing distance, with a shorter effective range and slower ADS. Rubber and stippled rear grips trade movement or recoil for stability or faster aim. Rear grips use the existing grip mesh.
- Open the map tile under **Bot** and choose **Match rules → Health per life** before creating a room. The default is 125 HP. Hosts can also select 100 or 150.
- Eligible eliminations show up to 4.8 seconds of the opponent’s recorded view. Use **Space** or **Skip** to leave playback. The respawn clock continues.

| Six-map lobby | M249 |
|---|---|
| ![Lobby](results/home13.jpg) | ![M249](results/aim8.jpg) |

[Before and after capture](results/ads8.mp4) · [Killcam](results/killcam8.jpg) · [Checks](results/replay8.txt)

## Previous lobby releases

| 6.0 lobby | 7.0 lobby |
|---|---|
| ![Before](results/lobby6.jpg) | ![After](results/command.jpg) |
| ![Gunsmith](results/workbench.jpg) | ![Secondary equipped](results/reserve.jpg) |

## From lobby to match

1. **Loadout** opens ten named presets. Choose a primary and a compact KRISS Vector reserve. **Overkill** opens all reserve classes at a 5% movement penalty. Both guns share the operator and grenade selection.
2. **Gunsmith** compares the selected build with the base weapon. Hover a part to compare with the equipped build, or tap to change the draft. Scroll through the options. Each weapon can take five upgrades. Speed, recoil, spread, handling, damage falloff and reload timing use the simulation formulas. Accuracy is a spread index, not a predicted hit rate. Barrel and equipment choices update the 3D preview. Perks only affect gameplay.
3. **Arsenal** changes finishes. Dark Matter responds to shots and streaks. **Operator** previews the three existing characters. **Test in range** starts an unranked trial on the selected map. **Equip loadout** saves your changes in this browser.
4. **Match rules** sets the score, clock, bot count or team size. **Bot → Start** opens a solo flyover countdown. Press **Q** or the swap icon to switch. Switching cancels a reload. Each slot keeps its ammunition until respawn. Select your level to review recent completed matches and weapon eliminations. XP and builds are local to this origin and browser profile.
5. **Room → Room menu** opens private play. Refresh every client to the current build before joining. The invite URL contains the room code, so only share it with invited players.

[Operator preview](results/operator.jpg) · [7.0 test log](results/command-tests.txt)

## Earlier comparisons

| Pine Ridge in 5.2 | Pine Ridge in 6.0 on High |
|---|---|
| ![Original](results/pine-ridge.jpg) | ![Updated](results/forest-high.jpg) |

Open the map tile, choose a mode and press **Bot → Start**. These maps include paired buildings with pass-through interiors. The skyline is scenery. The layouts use selected objects from the supplied scenes.

| [Arctic Station](https://soham-banerjee-web.github.io/tacticals/?map=5) | [Lakewatch](https://soham-banerjee-web.github.io/tacticals/?map=6) |
|---|---|
| ![Polar labs](results/map5.jpg) | ![Timber trail](results/map6.jpg) |
| [Neon Exchange](https://soham-banerjee-web.github.io/tacticals/?map=7) | [Ash Quarter](https://soham-banerjee-web.github.io/tacticals/?map=8) |
| ![Night towers](results/map7.jpg) | ![Ruined road](results/map8.jpg) |

## Graphics and controls

Use the gear icon in the lobby. Apply saves preferences on this device. Low renders directly with ACES. Medium and above use depth-based shading and scale the world separately from the weapon. High and above stream compressed 2K materials when supported. Ultra and Cinematic reproject prior colour and depth for eligible frame sizes. Camera blur is optional.

Native uses the display pixel ratio. The fixed sizes target the short edge at 720, 1080, 1440 or 2160 pixels at 100% scale. The renderer preserves aspect ratio and limits the buffer to 9 million pixels and the device texture limit. Dynamic resolution can lower this during play. The frame limit controls scheduling. Actual performance depends on the browser, display and GPU. Start on Low at 720p for constrained devices. Use F3 or the performance monitor in Graphics.

Press I or tap the magnifier to inspect. The HUD editor saves individual opacity, size and position, with per-optic multipliers applied over the ADS setting. Enable the gyroscope separately on a compatible device over HTTPS. Voice buttons appear during multiplayer. Speaker mute preserves individual mute choices.


[Play the game](https://soham-banerjee-web.github.io/tacticals/) · [Browse the deployed assets](https://github.com/Soham-Banerjee-web/tacticals/tree/main/docs/assets)

The loading screen counts completed asset slots. **Continue while loading** opens the menu immediately. The menu also opens automatically after eight seconds on slow networks. Choose a map and select **Bot → Start**. The first frame uses the built-in models. Each downloaded model replaces its own fallback as soon as it is ready. A missing file, failed network request or denied microphone permission does not block solo play.

## Field maps

- [Pine Ridge Airfield](https://soham-banerjee-web.github.io/tacticals/?map=3) opens on the access road. The wooded ridges on either side provide flanking routes. Tree trunks, boulders, log piles and ranger buildings provide cover. The tower and hangars are outside the perimeter.
- [Mill Creek](https://soham-banerjee-web.github.io/tacticals/?map=4) is a street fight between two gas stations. Use the trucks, pumps and side alleys to break lines of sight. Two buildings have accessible interiors.
- Both maps have original layouts. Select a map before starting Bot or hosting a room. Everyone in the room should use the current build. The map query overrides the saved map selection on load. The three earlier arenas are retired.
- The compass shows heading and sector. Desktop team matches show squad health and distance when space permits. Motion follows camera turns with damped lag that fades out during ADS. Reloads rock the magazine, seat it and cycle the bolt. Headphones make it easier to hear where footsteps and shots are coming from.

| Pine Ridge Airfield | Mill Creek |
|---|---|
| ![Pine Ridge access road](results/pine-ridge.jpg) | ![Mill Creek main street](results/mill-creek.jpg) |

## Attachments and reactions

Open **Gunsmith → Optic** for **Mini Red Dot**, **PSO-1** or **Bullseye**. Select **Equipment** for the **NORKO foregrip**. **Muzzle** has the suppressor and two brakes, **Ported** and **Compact**. These two versions have the same recoil effect. The attachments appear on the six supplied guns in the preview, first person and other players’ hands.

The supplied operators breathe at rest and turn toward visible threats. Shoulder highlights and surface properties are estimated from the packed textures and mesh regions. A hit adds a short impulse to the active pose. At elimination a joint solver takes over that same skeleton, with gravity and contacts against terrain and cover. The three supplied rigs support this transition. Other rigs may use the simpler fallback body.

## Controls and animations

In **Customize HUD**, adjust **Look sensitivity** for normal movement and **ADS sensitivity** for aiming. Both sliders range from 20% to 250% of the original sensitivity and apply to touch and mouse. **Save HUD** keeps them across restarts and rotations. **Reset** restores both to 100% and resets the current layout. **Cancel** discards edits.

Tap the ADS icon or right-click once to aim, then again to release. A completed slide automatically returns the operator to standing when clear of low cover. Holding crouch to go prone still interrupts a slide.

Open the **keyboard icon** in the lobby for the field manual and HUD editor. Touch controls use the same SVGs in the manual, editor and game. Hold the upper-left three-round icon to hip-fire without automatic zoom. Drag that button or swipe the screen with your other thumb to look around. The large amber target on the right still fires with automatic ADS. Both buttons can be moved and resized in the HUD editor. Tap the circular arrow with the cartridge to reload. On desktop press **R**. Reloading starts automatically at zero rounds if you have reserve ammunition.

- In **Operator**, select **Ranger**, **Nikto** or **Velikan**. Drag the preview to rotate. The selected outfit is visible to friends. Bots cycle through all three, with the same hitboxes and ten animation clips. First-person arms use the shared glove and sleeve rig.
- Choose **Gunsmith → Weapon** for the AK-47 or SAK-21. Both use the same rifle stats. SMG equips the KRISS Vector and Sniper Rifle equips Locus Demonic. Choose MK-62 or M249 for the LMG. Choose Matte for the model's supplied colors. Click any gun or attachment option to return to the weapon preview. **Equip loadout** returns to the lobby.
- Each weapon reload uses the simulation clock. The left hand travels to the magazine, the magazine comes out and goes back, then the bolt cycles. The MK-62 opens its feed cover and changes the belt. Switching guns cancels the action.
- Friends should refresh to the same version before joining. The new room protocol sends airborne state. The existing saved HUD layouts still work.

## Swap a model without rebuilding

Replace one or more files in **docs/assets/** on the main branch. Keep the lowercase names and commit. After the Pages deployment finishes, reload the game. For other static hosts copy the **assets**, **surfaces** and **scenes** directories next to **index.html**. The game includes fallback surfaces and runs without the optional high-resolution tiles and their decoder.

| File | Purpose | Normalization |
| --- | --- | --- |
| soldier.glb, nikto.glb, velikan.glb | Ranger, Nikto, Velikan | 1.80 m standing, feet at ground level |
| ar.glb, sak.glb | AK-47, SAK-21 | 0.85 m long |
| smg.glb | KRISS Vector | 0.64 m long |
| sniper.glb | Locus Demonic | 0.85 m long |
| lmg.glb, minimi.glb | MK-62 and M249 | 0.85 m long |
| attachments.glb | Optics, brakes and grip | Six mesh nodes named MiniDot, PSO, Bullseye, Ported, Compact and Norko plus the optional Suppressor. Use metres, Y up and −Z forward with origins at the mounts. |
| crate.glb, barrier.glb | Static cover | Fitted to the game's collision boxes |
| barrel.glb, vehicle.glb | Static cover | Fitted to the game's collision boxes |
| environment.hdr | Image-based lighting in combat and Gunsmith | Radiance equirectangular HDR, 1K preferred |

**Formats.** Use a self-contained binary glTF 2.0 file with embedded textures, Y up and a standing rest or idle pose. Meshopt works. Convert Draco, KTX2, loose texture folders and other formats to standard GLB before dropping them in. Keep guns and props rigid, use an unarmed operator and use in-place clips. The game uses the pose in the first idle frame for its size measurements. Local requests have a 60-second timeout and public fallbacks have 15 seconds. Large models and high-resolution maps can increase loading time and reduce the frame rate.

**Alignment.** The loader detects the forward axis from limb names, named sockets or the relative thickness of the two ends of a gun. It places the grip at the animated right hand, falling back to a shoulder mount. Optional nodes named Grip, Muzzle and Rail improve alignment. Without these, the game estimates the grip and sight line. A node with a glTF extras property called forwardAxis can specify +X, -X, +Z or -Z for an ambiguous model. No configuration changes are needed for the supplied models. The size of a gun excludes added attachments. The game uses its own first-person sleeves, optic frames and scope overlay. Existing optics baked into replacement meshes remain visible.

**Moving gun parts.** For separate reload motion use nodes named **Magazine**, **Bolt**, **Cover** and **Belt**. The supplied rigs use metres, Y up and −Z toward the muzzle. Put the cover pivot at the hinge. One-piece overrides still get the weapon tilt and hand motion.

**Animation.** Idle, walk, run, sprint, shoot or fire, reload, crouch, crawl or prone, slide, jump, and death or die are matched by clip name. Missing clips fall back to available movements, aiming effects or the physics ragdoll. The game cannot create missing rigging or recover positions that are ambiguous in an unlabelled model. The stance, hit regions, gun stats and cover collision stay under simulation control. Each map uses the same deterministic cover positions on every device.

**Loading.** The first script in the deployed HTML contains ASSET_MANIFEST, generated from **src/manifest.js**. The custom attachment pack is local and falls back to procedural fittings. Each of the other entries independently tries the relative file, the public binary, then a procedural model or light. The included local files prevent missing-file probes on the published build. Intentionally deleting one may show a local 404 in developer tools before the remote fallback loads. The delivered page also works if opened directly from disk, using procedural graphics so a file URL never needs network or filesystem permissions. Serve over HTTPS or localhost for local model replacements and microphone access. Append **?procedural=1** to force the offline graphics on a web server.

## Art and sources

See [model credits](CREDITS.md) for the seven adapted operator and weapon GLBs, the attachment pack and their original creators. The MK-62 and four cover props use the original procedural designs. **node export-defaults.js** regenerates the earlier procedural set in **generated/**, leaving the supplied files in **docs/assets/** intact. Serve the **docs** folder over HTTP or HTTPS to use the GLBs. Opening the standalone HTML as a file uses procedural graphics.

- [Three.js Soldier](https://threejs.org/examples/webgl_animation_skinning_blending.html) is the remote skinned character fallback, credited to Mixamo. It is fetched from Three.js only when needed.
- [Shooter Asset Library](https://github.com/Touhid-HZ/shooter-asset-library/tree/1009454e3be1490de7e25a14191a3f3248b06a6d) distributes the CC0 Quaternius and Kenney conversions used as remote backups for the cover objects and weapons. The manifest pins the raw distribution files to that revision. These are third-party conversions.
- [Venice Sunset](https://polyhaven.com/a/venice_sunset) by Greg Zaal via Poly Haven supplies the CC0 environment light.
- Search [downloadable operators](https://sketchfab.com/search?type=models&features=downloadable&q=rigged%20soldier), [weapons](https://sketchfab.com/search?type=models&features=downloadable&q=low%20poly%20rifle), [cover](https://polyhaven.com/models?q=crate) or [HDRIs](https://polyhaven.com/hdris). Check the individual licence, format and attribution requirements before publishing a replacement.

## Multiplayer voice and touch

Press **Tab** or tap the score to open the scoreboard. Enable the microphone there or press **M**. Capture starts only on request and the entire room can hear you. Each Mute teammate button changes your own playback. You can listen without sharing your microphone. If autoplay is restricted, use **Enable audio**. Guest departure and match closure release local and incoming media. Voice uses direct WebRTC and can be unavailable on networks that block peer connections, including when local game data is relayed.

Drag **Fire** with one finger while steering with another. **Controls → Customize HUD** and the pause menu both open the layout editor. Move controls, select their size and press **Save HUD**. Landscape and portrait layouts are stored separately in this browser. Press **F3** during play to inspect frame rate and draw calls on your device.

## Host a friend room

1. Choose the map. Open Gunsmith to equip a weapon, optic, attachments, camo and grenade.
2. Select **Room → Room menu → Create Room**. Enter an optional callsign and set **Room capacity** to a whole number from **2 through 12**. The default is 4. Your own seat counts, so 6 lets five guests join.
3. Select **Create Room** again. Share the four letters with your friends privately. Each guest selects **Join Room**, enters their callsign and code, then selects **Connect**.
4. Use **Invite link** to prefill the guest code, or **Copy code**. Watch the roster and occupied seats. Select **Start match** once everyone you want is in the room. Two players are enough, even if you set a higher limit.
5. Keep the host tab active. Leaving before launch frees a seat. Once play begins the roster locks. Remaining players can keep playing after a guest leaves, provided the host and at least one guest remain. Closing the host ends the room. Start a new room to change capacity or play another round.

Select Free-for-All or Team Deathmatch. Toggle bot fill to occupy spare seats. In team rooms the host can switch a guest between Blue and Red before launch. A group can play on Blue against bots by leaving extra seats. All humans must be ready. The host’s score and duration settings apply. Fewer deaths break tied scores. Friends can choose their own loadouts. Names are limited to 14 letters, digits, hyphens or underscores. Duplicate callsigns receive a suffix.

### Connecting over the internet

When served as a static page the game uses public PeerJS signaling to set up WebRTC. The host simulates the match at 90 Hz and sends compact snapshots up to 30 times a second. The four letters identify a room. Anyone who has the code can attempt to join. Use this build with trusted friends. It has no accounts, host migration, anti-cheat or saved matches.

The public service and network conditions affect connection success. Try creating a new room if a code is busy. If a connection times out, check that both devices use the same version, have Internet access and can use WebRTC. Restrictive networks can prevent a connection. GitHub Pages serves the game files and cannot run the optional Node relay.

### Connecting on a shared local network

Install Node.js 22 or later. In the extracted Tacticals directory run the following commands.

```sh
npm ci
npm start
```

Open [the local lobby](http://localhost:8090/) on the host. On each other device, replace localhost with the host computer’s LAN address and keep port 8090. Use the local lobby on every device. It adds the local query parameter and connects to the included signaling server. A same-server WebSocket relay can take over after about six seconds if a direct connection fails during setup. A lost connection can take ten seconds to register. The sample server is intended for a trusted LAN.

## Bot Mode

Default settings use **Free-for-All** for one player against five bots, or **Team Deathmatch** for six per side including you. The team target is 50 eliminations with friendly fire disabled. Both modes have a five-minute clock. Select Recruit, Regular or Veteran and choose **Bot → Start**. Difficulty affects reaction delay, hearing, spread, damage and grenade use. Bots investigate noise, flank, seek cover, strafe and crouch.


## Controls

Click inside the game to capture the mouse. On touch devices use landscape orientation.

| Control | Action |
| --- | --- |
| WASD, Shift | Move, sprint |
| C, Z, Space | Tap C to crouch or slide while sprinting forward. Hold C or press Z for prone. Space jumps or stands. |
| Left mouse, right mouse | Fire with automatic aiming down sights, toggle manual aim |
| Mouse | Look and correct recoil |
| R, Q | Reload, swap equipped slots |
| F or V | Melee within 2.2 m. A frontal hit deals 100 damage and a backstab is lethal. |
| G | Hold a frag to cook its 3.5 s fuse, release to throw. Thermite ignites on contact for five seconds. |
| 4, 5 | Aim at the intended area and call a precision airstrike or tactical drone strike |
| Esc or P | Open the menu. Only solo matches pause. |

Three consecutive kills activate 18 seconds of UAV radar. Five award four airstrike impacts and seven award five drone impacts. Explosions and thermite can hurt the thrower. The muzzle brake reduces kick, the foregrip reduces horizontal movement and spread, the extended magazine adds 50% capacity, and Quickdraw speeds up aiming. The three optics have different fields of view. Head, upper torso and limb multipliers are 2, 1.15 and 0.85.

On touch screens use the left stick, drag on open space to look, and use the controls on the right. Push the stick fully forward to sprint. Buttons for streaks appear when ready.

## Rebuild and verify

Use Node.js 22 or later.

```sh
npm ci
npm run build
npm test
npx playwright install chromium
npm run verify
```

The build command bundles scripts, artwork, fonts and notices into one HTML file. The test command runs the simulation suite. The last two are optional browser and networking checks. Stop the local server before verification so port 8090 is free. Set CHROME to a local Chromium executable to override the Playwright default. The full check creates temporary diagnostic hooks, restores a release build, and captures local screenshots during the standalone smoke test.

## Implementation

- **src/districts.js** defines six field layouts and the forest height function. **src/highlands.js** draws the terrain, foliage and architecture. The build embeds the WebP files in **src/terrain/**.
- **src/sim.js** holds the match rules, arena geometry, bot navigation and collision queries. The simulation advances at 90 Hz with a bounded accumulator.
- **src/scenery.js** builds the arenas with merged static geometry, cached shadows and a mirrored water camera. The reflection target is 384 × 216 and updates every third frame.
- **src/models.js** and **src/render.js** handle procedural weapons, camos, shared character geometry, first-person optics, instanced effects and six-part constraint ragdolls. Splatter and fragment particles are visual effects. Radial damage uses distance and line of sight.
- **src/app.js** manages input, menus, match state and the HUD. **src/audio.js** synthesizes effects with Web Audio. **src/network.js** and **server.js** handle rooms.
- **src/index.html** is a build template. Use the bundled file in dist to play.
- Software rendering selects a lower detail mode. Saved graphics preferences override automatic selection. The game reduces pixel density under load. The actual frame rate depends on the device.

See **Verification.md** for the measured results and limits of testing. Third-party notices are embedded at the end of the HTML.

## Publish on GitHub Pages

1. For a new deployment, extract the archive and open its project folder. Confirm that **docs/index.html** is present. The release build is ready to publish.
2. On [GitHub](https://github.com/new) create a public repository named **tacticals** under the chosen account. Use **main** as the default branch.
3. Use **uploading an existing file** in the new repository or **Add file → Upload files**. Drag the contents of the extracted project folder into the uploader. Commit to **main**. Verify that **docs/index.html** is directly under the repository’s docs folder.
4. Open **Settings → Pages**. Under **Build and deployment**, choose **Deploy from a branch**, then **main** and **/docs**. Select **Save**.
5. Check **Actions** for the Pages deployment. When it succeeds open **Settings → Pages → Visit site**. For the Soham-Banerjee-web account the expected project address is [the Tacticals project site](https://soham-banerjee-web.github.io/tacticals/).
6. Launch a solo game. Then test a two-seat room using two devices on the published site. Use the same project URL on both. Leave off the local query parameter.
7. After editing source, run **npm run build** and commit the refreshed **docs/index.html** with your changes. GitHub Pages serves the committed build.

See [GitHub’s guide to publishing from a branch](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).

## Optional dedicated authoritative matchmaking (development)

The Pages game still works without a backend. Friend rooms and the default
Open to All queue retain their peer-to-peer transport. An additional **Open to
All → Optional dedicated server** field accepts the URL of a separately run
server. This server runs the same 90 Hz simulation on Node, not in a player's
browser, and sends snapshots at approximately 30 Hz. It accepts bounded input
only; client-written health, positions, scores, and hit reports are ignored.
It handles stale and out-of-order controls, bounded lobby capacity, origin
checks, rate limits, short rejoin tokens, and voice signaling.

Local development (two browser tabs):

1. Run `npm ci`, then `npm run build`.
2. Start the website with `npm start` (localhost:8090).
3. In a second terminal run `npm run start:authority` (localhost:8091).
4. Open the game in two tabs. Select Open to All and enter
   `ws://localhost:8091` in the dedicated server field. Choose callsigns and
   connect. Two players start the countdown; bots fill the remaining 6v6 seats.
5. Run `node authority-test.js` for a real two-socket integration test.

For a public deployment, run the Node process on an independently hosted
service behind authenticated administrative access and a TLS reverse proxy
with WebSocket upgrade support. Set `HOST`, `PORT`, and comma-separated
`ORIGINS` to match the proxy and intended website origins. Enter the resulting
`wss://` endpoint in the game. GitHub Pages cannot execute the Node service.
No server URL is hardcoded. This is a small-match development server, not a
production anti-cheat system: account authentication, distributed matchmaking,
lag compensation, client movement prediction, persistence, monitoring, DDoS
protection and a managed TURN service remain separate deployment work.
Voice is peer-to-peer and may require TURN across restrictive networks;
a reconnect turns the disconnected user's microphone off for privacy.
