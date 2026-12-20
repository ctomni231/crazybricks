# EDITOR 2.0 — silhouette modes in the part form, colour fix, duplicate (prompt, 2026-10-19)

```
EDITOR 2.0 — FIXES BEFORE STAGE 6

1. Silhouette modes in the part form
   - Silhouette parts show Mode (Extrude, Bevel Inward / Outward, Row Bevel Inward / Outward,
     Sharpen, Row Sharpen, Revolve), Face (Flat / Bulge / Concave; hidden for Revolve) and
     Thickness px in the right-hand part form, without opening the drawing.
   - They stay in the grid editor too; changing either one updates the other and the preview.
   - Silhouettes only (primitives have no outline for these modes to work on).

2. Custom colour fix
   - Loadout overrides: choosing "Custom color" shows the colour swatch straight away, so any
     colour can be picked (today it stays hidden and only gives green).
   - Every colour swatch (part material, window / collar material, overrides) starts at the
     current colour (the part's default for an override) instead of always green.

3. DUPLICATE PART
   - A DUPLICATE button next to SAVE / REVERT / DELETE copies the part being edited (with any
     unsaved edits) as a new unsaved part named "<name> copy" (then "copy 2", …). The original
     keeps its last saved version.

Testing in ?raftlab2: modes / face / thickness change from the form and from the grid editor and
stay in sync; a sharpened and a concave silhouette preview correctly; a custom override colour
other than green shows on the raft; duplicate makes an unsaved copy; no console errors.
```
