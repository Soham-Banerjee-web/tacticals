# Tacticals • movement and objectives development build

This extends the operator IK branch. The earlier [operator report](Operator-IK.md) describes the first pass. No Pages promotion is included.

## Changes

- The AK-47, SAK-21, KRISS Vector, Locus Demonic, MK-62 and M249 now share the same finish and extended magazine selection in the equipment preview and the instanced match renderer. The hand target changes with the foregrip and barrel. Weapon weight affects first-person inertia, recoil animation, inspection and sprint pose. Sight alignment uses the equipped sight socket.
- All three bundled operators have hip rotation, a counter-rotating torso and distance-driven lower body IK. The two feet use independent contact phases. Each frame restores the authored pose before blending the next one. Grounded movement uses the map height under the boots. Slide, prone and airborne poses retain their own clips. First-person sleeves have operator-specific colour grading and the gloves have thumb pivots in addition to the four finger groups.
- Hardpoint rotates every 30 seconds. A single team in the circle gets one point per second. Domination has three control points. Capture takes two seconds from neutral, or four from enemy control. Contested points stop scoring. Kills still count for streaks. Choose either mode in Match setup or the host room rules. The host synchronises score and capture state. The radar, compass and ground rings indicate the objectives.
- Open Rules to change recovery speed or delay. Zero recovery disables healing. Open Graphics for vertical field of view, head bob, shake, motion and optional touch slowdown while aiming at visible opponents. This only scales manual look input. The Cinematic preset increases the ambient occlusion and bloom sample count. In the HUD editor, Mirror reverses horizontal placement for the current orientation. Save HUD commits the layout.

## Checks

[Recorded checks](results/field-checks.txt) include 3,888 pose samples, 144 directional trials, 45 simulation checks and 12 short objective matches across the six selectable maps. The largest measured moving wrist error was 0.833 mm. A three-client Domination test confirmed host capture propagation. The production subpath test loaded 15 local assets and restored the saved FOV. [Domination HUD](results/domination.jpg) · [Updated lobby](results/field-lobby.jpg)

[All operator and weapon pairings in motion](results/grip4.jpg). Rows show Soldier, Nikto and Velikan. Columns follow the weapon list above. The sheet is a set of sampled poses. Full-speed blending and collision against every piece of cover are outside this test.

Run npm ci, npm run build and npm start. The game is served at http://localhost:8090/. Set CHROME to your Chromium executable for browser tests. Run node grip-test.js with the server active. Run node tests.js and node objective-test.js for simulation checks. Use node pages-test.js to test the production docs build at the project subpath. Room tests require DEBUG_GAME=1 node build.js and the local server. TEAM=1 OBJECTIVE=domination node room-test.js exercises a host and guests. Rebuild with npm run build before publishing.

The browser used software rendering. A six-frame synchronous readback during concurrent checks measured 0.61 FPS at 960 × 540, 39.6 MB JS heap, 51 geometries and 33 textures. This measurement cannot establish GPU performance or a sustained frame rate.

## Remaining limits

The operator models have wrist bones and no individual third-person finger joints. The additional thumb articulation belongs to the first-person gloves. The motion solver targets the three supplied skeletons. Contact errors measure joint targets, not the distance of every skin vertex to a weapon or surface. The tests do not guarantee absence of clipping, foot sliding on all slopes or correct hand alignment on arbitrary replacement models. The wider overhaul still has outstanding work including more weapon classes, final-kill replay, spectator and rejoin support, Search and Destroy, gun progression, detailed vaulting, further environment artwork and physical-device profiling.
