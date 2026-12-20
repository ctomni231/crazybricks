# EDITOR 2.0 — STAGE 5: today's pieces as 2.0 parts + loadouts (prompt, 2026-10-19)

```
EDITOR 2.0 — STAGE 5: rebuild the built-in pieces, plus motion and the spike collar

1. New part features (in the part form)
   - Motion: Bob (height px, time s, phase °) and Spin (axis x / y / z, turns per second,
     clockwise / counter-clockwise). They animate in the Lab (and the game, once weapons exist).
   - Decoration (ring primitives): Spike collar with all of today's settings: style
     (spikes / lights), count, length, thickness, rotation, direction, spin + speed, plus a
     material (spikes default wood) and an effect (for lights). It stays the same size on every
     raft, like today.
   - Cone: a Sides setting (default round; 4 = a four-sided pyramid).
   - Scaling "fixed": the part keeps its size on every raft, but its x offset follows the raft's
     length (for knobs and orbs sitting on marks past the tips).
   - Face (Flat / Bulge / Concave) already works for silhouettes in the grid editor.

2. Built-in parts, rebuilt to match today's (the stage 1–2 samples are replaced):
     metal ring · spiked ring (ring + spike collar) · tiny cannon dome / barrel / bore ·
     fire laser dome / barrel / bore (raft-colour ripple) / blades (a silhouette) / housing
     (16 rippling windows) · cap · cap spike · cap knob rod + knob · orb large / orb small
     (bobbing half a cycle apart) · crossbow stick / head (4-sided cone)
   Loadouts: tiny cannon, fire laser, crossbow (with the spiked ring), caps, cap spikes,
   cap knobs, floating orbs, metal rings — each matching today's look on all three rafts.

3. Old loadouts saved by the old Lab in this browser convert to 2.0: each old part name maps to
   its new parts; its colour / effect / decoration choices become overrides (or the spiked ring)
   where they can. Converted loadouts show up in the LOADOUTS list.

Testing in ?raftlab2: each rebuilt loadout measures the same as today's piece on all three
rafts; motion and the collar's settings work and animate; a converted old loadout shows; no
console errors in ?raftlab2, ?raftlab or the game. Send screenshots.
```
