# EDITOR 2.0 — STAGE 3: the part editor (prompt, 2026-10-18)

```
EDITOR 2.0 — STAGE 3: making and editing parts (PARTS tab)

1. PARTS tab
   - NEW PART and EXPORT raftparts.json buttons above the list.
   - Picking a part opens its form under the list; the part previews live on the three rafts at
     its preview mounts while you edit.
   - SAVE commits it (to this browser); REVERT drops unsaved edits; DELETE removes it. Switching
     part or making a new one with unsaved edits asks before discarding them.

2. The form
   - Name (unique). Renaming updates every loadout that uses the part.
   - Shape: Primitive or Silhouette.
       Primitive: type (dome, cylinder, cone, sphere, box, disc, ring, cap, rod) and its size
       fields in px (defaults per type).
       Silhouette: EDIT DRAWING opens the Silhouette Editor's grid on the left with every
       drawing tool, Drawing, Mode, Face, Scale from and Thickness. Its old name / material /
       mounts / save controls are hidden here (the form has them).
   - Scaling: sit / hang / anchor / uniform. Ring is always wrap; cap and rod are always span;
     a silhouette's comes from its Scale from.
   - Material: the list (Raft, Raft sheen, Glossy raft, Aluminum, Charcoal, Wood) or Custom colour.
   - Effect: None / Ripple / Pulse.
   - Windows (round primitives only: cylinder, cone, dome, sphere): on/off, count, at %,
     width × height px, window material, window effect.
   - Preview mounts: where it shows while editing (and as a part on its own).

3. Saving and files
   - Saved parts live in this browser (they win over raftparts.json and the built-in samples on
     a name clash). Deleting a built-in or file part hides it here.
   - EXPORT downloads raftparts.json v2 ({ version: 2, parts, loadouts }) with everything
     currently in the editor, to drop into the game folder.
   - The old Lab (?raftlab) only reads v1 files; once the file is v2 it won't see silhouettes.
     That's expected, since it is being retired in stage 6.

Testing in ?raftlab2:
  - make a primitive part, change its type, sizes, material, effect and windows, with a live
    preview, then save; it survives a reload;
  - make a silhouette part with the grid (point drawing + a bevel mode), then save;
  - rename a part used by a loadout: the loadout follows;
  - delete a used part: you get a warning;
  - REVERT and the unsaved-changes prompt work;
  - no console errors in ?raftlab2, ?raftlab or the game.
Send screenshots.
```
