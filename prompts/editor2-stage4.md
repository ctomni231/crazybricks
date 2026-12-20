# EDITOR 2.0 — STAGE 4: the loadout builder (prompt, 2026-10-19)

```
EDITOR 2.0 — STAGE 4: making and editing loadouts (LOADOUTS tab)

1. LOADOUTS tab
   - NEW LOADOUT and EXPORT raftparts.json above the list.
   - Picking a loadout opens its builder under the list; it previews live on the three rafts.
   - SAVE (to this browser), REVERT, DELETE (asks first), UNDO (also Ctrl+Z when not typing in
     a text box). Switching loadout with unsaved edits asks before discarding them.

2. The builder
   - Name (unique; renaming just renames the loadout).
   - Instances, in draw order (top = drawn in front). Each row: ▲ ▼ to reorder, the part, its
     mounts, and DUPLICATE / REMOVE. Only the selected instance is expanded; the others show a
     one-line summary.
   - An expanded instance:
       Part (any saved part) · Mounts (the 7 checkboxes)
       Offset x / y / z px · Rotation x / y / z degrees
       Overrides, each "(part default)" or a value: Material (list or Custom colour), Effect,
       and for parts with windows: Window material, Window effect.
   - ADD PART: pick a part and add it (at its preview mounts, to the top of the list).

3. Saving: loadouts saved here win over raftparts.json and the samples; deleting a sample or
   file loadout hides it here. EXPORT writes raftparts.json v2 with all parts and loadouts.

Testing in ?raftlab2:
  - build a loadout from several parts with offsets / rotations / overrides, reorder it, save,
    reload;
  - UNDO / Ctrl+Z step back through add, move, remove and field edits;
  - duplicate and remove instances; rename and delete loadouts; the unsaved prompt works;
  - an override changes only that loadout;
  - no console errors in ?raftlab2, ?raftlab or the game.
Send screenshots.
```
