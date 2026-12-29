# Tacticals 2.0 verification

The release was exercised under Node.js 24 and headless Chromium 131. See **results/verify.txt** for the recorded verification run. Run **npm run verify** to repeat it following the setup in the README.

## Friend rooms

- The browser test opened four clients. It rejected a limit of 13 and disabled starting alone. A room set to 3 filled with the host and two guests. The fourth client was refused, then successfully joined after a guest left.
- The second guest’s movement reached the host and the other guest. The running game rejected a late join. A guest disconnect left the other two playing. Losing the host returned the remaining guest to the lobby.
- The browser clients used the local server's WebSocket fallback. Two separate Node tests used PeerJS with werift WebRTC data channels on loopback. The first tested input, state synchronization and disconnect timeout. The second admitted 11 guests, checked that each moved a unique player, delivered a full snapshot to all 11 and rejected a thirteenth player.
- These tests establish the local room logic and transport behavior. A 12-device match across the internet, public signaling uptime, mobile performance and NAT traversal remain unverified.

## Match simulation

All 27 checks passed. Six unattended rounds used bot input for the local slot and ran to the game’s end condition at a fixed 90 Hz step. Free-for-All deaths include self-inflicted damage. Team scores count opposing eliminations.

| Arena | Free-for-All duration | Shots | Deaths | 6v6 difficulty | 6v6 duration | Blue vs Red |
| --- | ---: | ---: | ---: | --- | ---: | ---: |
| Killhouse | 138.3 s | 570 | 59 | Recruit | 173.1 s | 41–50 |
| Highrise Rooftop | 118.9 s | 817 | 66 | Regular | 116.4 s | 43–50 |
| Desert Canal Outpost | 194.9 s | 1,711 | 63 | Veteran | 75.4 s | 35–50 |

A seventh 6v6 round on Canal used a controlled opening. The harness sprinted, slid and went prone, then placed five distinct targets in sequence and compensated the MK-62 recoil while firing. Five eliminations unlocked an airstrike. The test consumed the charge, counted four explosions and checked thermite attachment. It returned all slots to bot control to finish the round in 143.2 simulated seconds at 38–50.

Other cases cover the 20-shot LMG opening and repeating 12-shot segment, front and rear melee, switching during a lunge, ammo persistence, hit multipliers, postures, a corner and blocked prone, landing and fall damage, cooking a frag to zero, bouncing, blast falloff, five-second thermite burns, sticking to players and walls and floors, friendly fire, UAV and drone strikes. The reference still informed the weapon's silhouette and ammunition belt. The recoil curve is an original tuning choice. Fragment particles are visual and damage uses blast distance and occlusion.

## Graphics and deployment

The renderer drew all 11 other combatants and both incoming jets on each map. The 384 × 216 Canal reflection buffer contained 249 different green-channel levels. Turning the camera changed 47,302 pixels by over five levels in that channel. The test rendered 24 timed frames per map at an 854 × 480 browser viewport with adaptive resolution and SwiftShader software WebGL.

| Arena | Sampled draw calls per frame | Software FPS |
| --- | ---: | ---: |
| Killhouse | 27 | 6.20 |
| Highrise Rooftop | 19 | 10.40 |
| Desert Canal Outpost | 18–32 | 5.32 |

The samples include the normal gameplay camera and periodic water passes. Peak effects can cost more. Instancing, static geometry batching, resolution scaling and a reflection refresh every third frame limit rendering work. Sustained 60 FPS on hardware remains unverified.

The production HTML passed a standalone browser check for Gunsmith selections, combat, prone, swapping, grenades, pause and exit. A local HTTP server then served the same bytes at **/tacticals/**. The test set the capacity field to 12, chose Canal and started Veteran 6v6. No separate game assets were requested. No public deployment was performed.

## Key fixes

- The host counts admitted players independently of pending connections. A rejected or departed guest cannot replace another player’s input.
- A lobby departure releases the seat. During a match disconnected slots are marked offline and cleared without renumbering active players.
- Prone clearance now tracks leg space. Rear hitboxes follow the body. Stair navigation respects the character radius and reachable step heights.
- A melee lunge blocks weapon swapping until it finishes. A cooked frag fires one explosion and clears on respawn. Cycling weapons preserves ammunition.
- The production build embeds all assets, writes the Pages entry point and excludes diagnostic hooks.
