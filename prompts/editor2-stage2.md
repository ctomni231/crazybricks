# EDITOR 2.0 — STAGE 2: full primitives + windows (prompt, 2026-10-18)

```
EDITOR 2.0 — STAGE 2: the full primitive set, and windows

1. Primitives (sizes in px; 1 px = 0.03). Every primitive's origin is the centre of its base,
   so with 'sit' it rests on the raft's top; flip one with an instance rotation (e.g. 180° on x
   to hang it under the raft with 'hang').
     dome      w × h × d             half-ellipsoid, flat side down
     cylinder  top Ø, bottom Ø, height   (top Ø 0 gives a cone)
     cone      Ø, height              point up
     sphere    Ø                      resting on its base
     box       w × h × d
     disc      Ø                      flat, facing up
     ring      radius, tube           a torus around the raft's long axis, centred on its centre
                                      line ('wrap' scaling: only its width follows the raft)
     cap       radius, profile, overhang   the blunt superellipse cap (closed back), from its
                                      mount out over the raft's tip ('span' scaling)
     rod       Ø, taper, to           a rod along the raft from its mount to the mark `to`
                                      (a share of the raft's length, e.g. −0.1 = 10% past the
                                      left tip), its outer `taper` share narrowing to a point
                                      ('span' scaling)
   Span primitives are defined for the left side (pointing outward to the left); right mounts
   mirror them like every part.

2. Windows (on round primitives: cylinder, cone, dome, sphere; not silhouettes)
   windows: { count, at (0–100% up the part), width px, height px, material, effect }
   - A band of `count` windows evenly around the part at that height, flush on its surface and
     following its slope.
   - Window material: the same list (incl. Custom colour). Window effect: None (lit material) /
     Ripple (travels around the part) / Pulse, glowing in the window material's colour.
   - Loadout instances can override them: overrides.windowMaterial, overrides.windowEffect.

3. Viewer samples (read-only until stage 3):
   - "primitives (2.0)": every primitive on the three rafts.
   - "fire laser housing (2.0)": a charcoal cylinder hung under the raft (rotated 180°) with
     16 windows rippling in the raft colour, matching today's fire laser housing.
   PARTS / LOADOUTS info lines show sizes and windows.

Testing: in ?raftlab2, check:
  - each primitive's size measures to its px values (× the raft's scale);
  - ring and cap behave like today's metal ring and caps on all three rafts, and rod points
    land on their mark;
  - windows: the count, height band, size, flush placement and effects work, and an instance
    override changes only that loadout;
  - the fire laser housing sample matches today's;
  - no console errors in ?raftlab2, ?raftlab or the game.
Send screenshots.
```
