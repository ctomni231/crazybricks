# EDITOR 2.0 — STAGE 1: data model + rendering (prompt, 2026-10-18)

Roadmap (one prompt per stage):
1. Data model + rendering (this prompt)
2. Primitives (full set) + windows
3. Part editor (PARTS tab, reusing the Silhouette Editor)
4. Loadout builder (LOADOUTS tab)
5. Rebuild today's built-in pieces as parts + loadouts
6. Retire the old Raft Lab

```
EDITOR 2.0 — STAGE 1: parts, loadouts and the ?raftlab2 viewer

Goal: a new data model where PARTS are single shapes and LOADOUTS combine part instances,
rendered on the three rafts in a new page, ?raftlab2. The old Raft Lab (?raftlab) and the game
stay unchanged.

1. Part (one shape + its defaults)
   { name,
     shape: { kind: 'silhouette', …all current silhouette fields (drawing, rows/shapes, anchor,
                                   mode, face, thickness, scaleFrom) }
          | { kind: 'primitive', type, size… (px) },
     scaling: 'sit' | 'hang' | 'anchor' | 'wrap' | 'span' | 'uniform',
     material, effect: { type: 'none' | 'ripple' | 'pulse', color? },
     windows?:   { count, height (0–100% up the part), width, height px, material, effect },  (stage 2)
     decoration?: { type: 'spikeCollar', …settings },                                       (stage 2+)
     motion?:    { bob: { height px, time s, phase }, spin: { axis, speed turns/s } } }
   Stage 1 primitives (enough for a proof): dome (w × h × d), cylinder (top Ø, bottom Ø,
   height; top Ø 0 = cone), disc (Ø, facing up).

2. Materials (one list everywhere): Raft · Raft sheen · Glossy raft · Aluminum · Charcoal ·
   Wood · Custom color (#rrggbb). The raft finishes follow the raft's squash/stretch tint.
   Effects glow in the material's colour; None = lit material.

3. Loadout (an ordered list of part instances)
   { name, instances: [ { part (name — shared, not copied), mounts: [...],
                          offset: [x, y, z] px, rotation: [x, y, z] degrees,
                          overrides: { material, effect, windowMaterial, windowEffect, … } } ] }
   - Shape comes from the part (editing a part updates every loadout using it). Colours,
     materials (and effects, etc.) can be overridden per instance in the loadout.
   - Offsets and rotations are relative to the mount and scale with the part's scaling rule.
   - Right-side mounts mirror the part, its x offset, and its y/z rotations, so pairs stay
     symmetric.
   - Draw order: the mount's tier, then list order (higher in the list draws in front), as a
     small extra depth bias per position.

4. raftparts.json v2: { version: 2, parts: {…}, loadouts: {…} }
   - A v1 file (silhouettes + loadouts) converts on load: each silhouette becomes a part (kind
     'silhouette', its material and effect defaults kept) and gets a one-instance loadout of the
     same name at its mounts. v1 loadouts naming built-in parts are kept aside until stage 5.
   - Browser-saved silhouettes convert the same way in ?raftlab2.
   - EXPORT in later stages writes v2. Stage 1 only reads.

5. ?raftlab2 page (stage 1 is a viewer)
   - Same three rafts, lighting, camera, drag-rotate, R reset, S squash, marks (M).
   - Right panel with tabs PARTS | LOADOUTS (both read-only lists in stage 1):
       PARTS: pick a part → shown alone at its default mount(s) on the three rafts.
       LOADOUTS: pick a loadout → its instances shown.
   - A built-in sample loadout, "tiny cannon (2.0)": a raft-coloured dome, an aluminium
     cylinder offset to sit on it, and a dark disc for the bore. It should match today's tiny
     cannon.

6. Engine reuse: silhouette/bevel/face geometry, effect material + tier bias, mount layout,
   scaling rules, warm-up. Nothing in the game or old Lab changes.

Testing:
  - your converted silhouettes (LazerBlock, LASER BRACKETS…) render as parts and one-instance
    loadouts;
  - the "tiny cannon (2.0)" sample measures the same as today's tiny cannon on all three rafts;
  - an offset and rotation scale with the raft and mirror at right mounts;
  - list order breaks draw-order ties;
  - a material override on an instance changes only that loadout;
  - no console errors in ?raftlab2, ?raftlab or the game.
Send screenshots.
```
