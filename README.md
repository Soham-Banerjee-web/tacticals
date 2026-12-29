# Tacticals 2.0

Open **docs/index.html** in a WebGL 2 browser. The game, artwork, shaders, fonts and sound effects are bundled together. Solo play works offline. For friend rooms use the same version and connection method on every device.

## Host a friend room

1. Choose the map. Open Gunsmith to equip a weapon, optic, attachments, camo and grenade.
2. Select **Create Room**. Enter an optional callsign and set **Room capacity** to a whole number from **2 through 12**. The default is 4. Your own seat counts, so 6 lets five guests join.
3. Select **Create Room** again. Share the four letters with your friends privately. Each guest selects **Join Room**, enters their callsign and code, then selects **Connect**.
4. Watch the roster and occupied seats. Select **Start match** once everyone you want is in the room. Two players are enough, even if you set a higher limit.
5. Keep the host tab active. Leaving before launch frees a seat. Once play begins the roster locks. Remaining players can keep playing after a guest leaves, provided the host and at least one guest remain. Closing the host ends the room. Start a new room to change capacity or play another round.

Rooms use human-only Free-for-All, with a five-minute limit and a target of 15 eliminations. Fewer deaths break tied scores. Friends can choose their own loadouts. Names are limited to 14 letters, digits, hyphens or underscores. Duplicate callsigns receive a suffix.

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

Select **Free-for-All** for one player against five bots, or **Team Deathmatch** for six per side including you. The team target is 50 eliminations with friendly fire disabled. Both modes have a five-minute clock. Select Recruit, Regular or Veteran and choose **Instant Play**. Difficulty affects reaction delay, hearing, spread, damage and grenade use. Bots investigate noise, flank, seek cover, strafe and crouch.

Killhouse has close lanes around cargo. Highrise Rooftop has staircases and an elevated crossing. Desert Canal Outpost has long sightlines, three crossings and reflective water. Select a map to change the flythrough.

## Controls

Click inside the game to capture the mouse. On touch devices use landscape orientation.

| Control | Action |
| --- | --- |
| WASD, Shift | Move, sprint |
| C, Z, Space | Tap C to crouch or slide while sprinting forward. Hold C or press Z for prone. Space jumps or stands. |
| Left mouse, right mouse | Fire with automatic aiming down sights, hold manual aim |
| Mouse | Look and correct recoil |
| R, Q | Reload, cycle weapons |
| F or V | Melee within 2.2 m. A frontal hit deals 100 damage and a backstab is lethal. |
| G | Hold a frag to cook its 3.5 s fuse, release to throw. Thermite ignites on contact for five seconds. |
| 4, 5 | Aim at the intended area and call a precision airstrike or tactical drone strike |
| Esc or P | Open the menu. Only solo matches pause. |

Three consecutive kills activate 18 seconds of UAV radar. Five award four airstrike impacts and seven award five drone impacts. Explosions and thermite can hurt the thrower. The muzzle brake reduces kick, the foregrip reduces horizontal movement and spread, the extended magazine adds 50% capacity, and Quickdraw speeds up aiming. The three optics have different fields of view. Head, upper torso and limb multipliers are 2, 1.15 and 0.85.

On touch screens use the left stick, drag on open space to look, and use the controls on the right. Push the stick fully forward to sprint. Buttons for streaks appear when ready.

## Rebuild and verify

```sh
npm run build
npm test
npx playwright install chromium
npm run verify
```

The first command bundles scripts, artwork, fonts and notices into one HTML file. The second runs the simulation suite. The last two are optional browser and networking checks. Stop the local server before verification so port 8090 is free. Set CHROME to a local Chromium executable to override the Playwright default. The full check creates temporary diagnostic hooks, restores a release build, and captures local screenshots during the standalone smoke test.

## Implementation

- **src/sim.js** holds the match rules, arena geometry, bot navigation and collision queries. The simulation advances at 90 Hz with a bounded accumulator.
- **src/scenery.js** builds the arenas with merged static geometry, cached shadows and a mirrored water camera. The reflection target is 384 × 216 and updates every third frame.
- **src/models.js** and **src/render.js** handle procedural weapons, camos, shared character geometry, first-person optics, instanced effects and six-part constraint ragdolls. Splatter and fragment particles are visual effects. Radial damage uses distance and line of sight.
- **src/app.js** manages input, menus, match state and the HUD. **src/audio.js** synthesizes effects with Web Audio. **src/network.js** and **server.js** handle rooms.
- **src/index.html** is a build template. Use the bundled file in dist to play.
- Software rendering selects a lower detail mode. Append ?lite=1 to the standalone URL or &lite=1 after an existing query to force it. The game reduces pixel density under load. The actual frame rate depends on the device.

See **Verification.md** for the measured results and limits of testing. Third-party notices are embedded at the end of the HTML.

## Publish on GitHub Pages

1. Extract the archive and open the **Tacticals** folder. Confirm that **docs/index.html** is present. The release build is ready to publish.
2. On [GitHub](https://github.com/new) create a public repository named **tacticals** under the chosen account. Use **main** as the default branch.
3. Use **uploading an existing file** in the new repository or **Add file → Upload files**. Drag the contents of the extracted Tacticals folder into the uploader. Commit to **main**. Verify that **docs/index.html** is directly under the repository’s docs folder.
4. Open **Settings → Pages**. Under **Build and deployment**, choose **Deploy from a branch**, then **main** and **/docs**. Select **Save**.
5. Check **Actions** for the Pages deployment. When it succeeds open **Settings → Pages → Visit site**. For the Soham-Banerjee-web account the expected project address is [the Tacticals project site](https://soham-banerjee-web.github.io/tacticals/).
6. Launch a solo game. Then test a two-seat room using two devices on the published site. Use the same project URL on both. Leave off the local query parameter.
7. After editing source, run **npm run build** and commit the refreshed **docs/index.html** with your changes. GitHub Pages serves the committed build.

See [GitHub’s guide to publishing from a branch](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).
