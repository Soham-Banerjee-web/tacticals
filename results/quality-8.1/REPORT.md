# Tacticals 8.1 — six-phase quality pass

Baseline: a7c8ccba774f724c96227f6b52f6af7646257afa.
The first reference case was Mill Creek, Ranger and AK-47; shared systems are
used by all six active maps, three operators and six weapon variants. The
retired maps remain in simulation regression tests, not the map picker.

## Changes

- Terrain-facing ankle alignment on the inclined Pine Ridge terrain, bounded
  spring residual motion for torso weight transfer, and the existing leg lock
  and weapon IK system retained. No new external motion-capture recording,
  finger rig or unrigged equipment deformation was produced.
- Reload exit resets translated magazine, belt, bolt, cover and arm transforms
  before the next action. Existing weapon-specific firing, sprint and swap
  profiles are preserved.
- Shared interior trim, mats and floor grilles; tile tone variation and
  ceiling-bounded baked-style local lighting. No collision changes.
- Pooled short moving tracer streaks replace individual long-lived per-shot
  mesh allocations. Spatial audio uses bounded alternate paths near openings
  rather than abrupt full obstruction when a path is nearby.
- Adaptive frame budget considers median and P95, uses asymmetric recovery
  and slowdown thresholds, and displays P95. High-refresh frame scheduling
  avoids simply dropping every alternate frame on mismatched display rates.
- Optional, separate Node authority: fixed-step simulation, input-only
  protocol, capacity/origin/rate guards, sequence checks, input timeout,
  reconnection, voice signaling. Pages remains static; no public authority
  instance is provisioned. Default public queue and friend rooms remain P2P.

## Evidence

- [45/45 simulation checks](simulation.txt), including full bot matches on
  all active maps, plus legacy maps, equipment and room capacity.
- [18 operator/weapon pairs / 2658 controlled frames](handling.txt), exact
  sight transform in diagnostic test; not a guarantee against all visual
  clipping.
- [All six active maps](render.txt), native loaded assets, zero WebGL errors.
- [Two real WebSocket clients](authority.txt), server-owned state, bounded
  inputs, stale/replayed input, origin rejection, voice signaling and resume.
- [World and audio](world-audio.txt), routes, cover, shared decor, and 1900
  transient source / 6067 temporary audio node disposal check.
- WebRTC loopback: actual Opus silence RTP, listener without microphone,
  mute/unmute, capture/stream cleanup, denial and late permission results.

## Render measurements

Chromium 140 / ANGLE SwiftShader, software renderer, 720×405 viewport,
Medium quality, 70% configured scale. Mean of two timed synchronized frames
after two warmups (one-pixel GPU readback per frame); other tests were running.
These timings represent diagnostic CPU/software rendering, **not** hardware
GPU performance or sustained FPS.

| Map | Frame + sync ms | Draw calls | Geometries | Textures |
|---|---:|---:|---:|---:|
| Mill Creek | 2062 | 169 | 81 | 56 |
| Pine Ridge Airfield | 3362 | 81 | 72 | 47 |
| Arctic Station | 1284 | 80 | 71 | 46 |
| Lakewatch | 10636 | 157 | 74 | 48 |
| Neon Exchange | 5417 | 155 | 74 | 46 |
| Ash Quarter | 8387 | 87 | 78 | 48 |

Captures: [before](mill-creek-before.jpg) · [Mill Creek](map-4.jpg) ·
[Pine Ridge](map-3.jpg) · [Arctic](map-5.jpg) · [Lakewatch](map-6.jpg) ·
[Neon Exchange](map-7.jpg) · [Ash Quarter](map-8.jpg).

Physical mobile thermal/frame pacing tests, real motion capture, complete
environment interiors, all-perspective manual animation review, public NAT
voice tests and managed internet-authoritative hosting are still outstanding.
