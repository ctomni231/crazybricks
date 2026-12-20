# PARKED PROMPT — Material menu in the Lab parts panel (on hold pending the Editor 2.0 decision)

Saved 2026-10-18. Not implemented. Decisions below were agreed with the user.

```
RAFT LAB: "Color" becomes "Material" (primary + secondary), editor Material removed

1. Every part gets a Material menu (replacing Color) for its MAIN surface:
     tiny cannon → dome · caps → whole cap · floating orbs → each orb · fire laser → charcoal body
     metal ring → ring · cap spike → rod · cap knob → (main: knob ball) · crossbow → head
     silhouettes → whole piece
   And a SECONDARY menu for the part's other pieces where it has them
   (e.g. tiny cannon barrel, fire laser blades, crossbow stick, cap knob rod, collar spikes).

2. Material list (all of them, both menus):
   Raft · Raft sheen (today's caps) · Glossy raft (today's knobs/orbs) · Aluminum · Charcoal ·
   Wood · Custom color (color picker; a plain colour of your choosing).
   The three raft finishes follow the raft's squash/stretch tint.
   Every part defaults to what it uses today, so nothing changes until something is picked.

3. With Effect:
   - Effect None: the surface uses the chosen Material (lit).
   - Effect on (ripple / pulse): the surface glows in that Material's colour.
   - Always-glowing surfaces (fire laser windows, ring lights): Material only sets the glow colour.

4. Silhouette Editor: its Material menu is removed. The preview uses Aluminum for a new drawing,
   or the part's panel Material when editing a saved silhouette.

5. Saved silhouettes keep their `material` as the default in the panel; raftparts.json keeps
   working unchanged. A Material picked in the panel is saved with the Lab setup and loadouts.
```
