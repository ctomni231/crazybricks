# RAFT 2D → 3D — build a skill that turns a raft sketch into Editor 2.0 parts + loadouts (prompt, 2026-12-07)

Background: the sketches in raft-ideas/ are 250 × 200 front views on a white background. The
red raft spans x 51–190, y 93–108 (140 × 16 sketch px for a 3.4 × 0.5 world raft), so one sketch
px ≈ 0.024–0.031 world ≈ 1 editor px (SIL_PX = 0.03). Only the fire laser (F2) has been
translated by hand so far: dome + barrel + bore + blades (silhouette) + housing hung under the
raft with green ripple windows, plus metal rings at the edges. It is the reference answer.

```
RAFT 2D → 3D: a project skill, calibrated on the fire laser

Goal: a skill at .claude/skills/raft-2d-to-3d/SKILL.md that, given one raft-ideas/*.png sketch,
produces Editor 2.0 parts + a loadout that look like the sketch from the front and look
sensible from the game angle. The output loads in ?raftlab2, so the user can tweak it in the
PARTS / LOADOUTS editors afterwards. A first draft that is "80% right and easy to fix" is the bar,
not pixel perfection.

1. Study first (no skill text yet)
   - Read the Editor 2.0 model in index.html: BUILTIN_PARTS2 / BUILTIN_LOADOUTS2, the primitive
     types and their size fields, silhouette modes (extrude, bevel, row bevel, sharpen, row
     sharpen, revolve) and faces, scaling (sit, hang, wrap, span, fixed), the 7 mounts,
     materials, effects, windows, decorations, motion.
   - Read how raftparts.json is loaded (v1 silhouettes vs v2 parts/loadouts) and how ?raftlab2
     shows a loadout. Find or add a way to open ?raftlab2 straight to one loadout in a straight
     front view at the sketch's framing (e.g. ?raftlab2&loadout=NAME&view=front), so renders
     can be compared with sketches.
   - Compare raft-ideas/F2-I0-M0.png with the built-in fire laser and write down every decision
     that turned pixels into 3D (which pixels became which part, sizes, depth, materials).

2. Write the skill. It must cover:
   a. Measuring: find the raft body in the sketch, derive sketch px → editor px from it, and
      read every feature's position as a share of the raft's length (→ mount + x offset) and
      its height above / below the raft top (→ y offset, sit vs hang).
   b. Segmenting: split the sketch into features by colour region and symmetry (mirror pairs
      → one part on paired mounts, e.g. leftEdge/rightEdge, leftCap/rightCap).
   c. Reading shape from shading (the main source of depth, since there is no side view):
        horizontal light-to-dark gradient across a feature → round → revolve / cylinder / cone /
          dome / sphere (depth = its width)
        flat single colour, sharp outline → thin plate → silhouette extrude (thin)
        light edge + darker middle, or a highlight stripe → bevel / bulge face
        pointed flat-coloured shapes (blades, spikes, wings) → silhouette, sharpen modes
      Primitive first when one fits; silhouette only when the outline matters.
      Default depth for anything ambiguous: no deeper than the raft (0.9 world = 30 px).
   d. Palette → material / effect table, built from the sketches' actual colours: raft red →
      'raft'; greys → aluminum; near-black → charcoal; browns → wood; gold, green, ice-blue →
      raft-tinted or custom colours with a glow effect where the sketch suggests light; solid
      black dots → bores.
   e. Output: v2 parts + one loadout named after the sketch code (e.g. "F3-I2-M0"), written so
      existing parts are reused (metal ring, cap, spiked ring, orbs…) instead of duplicated.
      Never overwrite built-ins or other saved parts; new parts get the sketch code as a prefix.
   f. The verify loop (required, at most 4 rounds): render the loadout in the browser pane in
      the front view at the sketch's framing, screenshot it, put it next to the sketch (and,
      if possible, a pixel overlay / diff of the outline), list the mismatches (position, size,
      colour, missing piece), fix, repeat. Then one game-angle screenshot to check that depth
      choices look reasonable.
   g. A "questions for the user" list for what a front view cannot settle (how deep is it, does
      it stick out toward the camera, does it move) — asked once, at the end, never guessed
      silently. M1 / M2 (motion types) map to Motion settings and should be asked about.
   h. A worked example: the fire laser, step by step, from sketch to loadout.

3. Calibrate (blind test)
   - Without looking at the built-in definition again, run the skill on F2-I0-M0 and F1-I0-M0
     (tiny cannon). Compare the result with the built-in loadouts: positions within ~2 px and
     sizes within ~15% is a pass. Where it fails, fix the skill's rules (not just the output)
     and rerun.

4. Trial on new rafts
   - Run it on F3-I2-M0 (shoulder pieces), then F5-I5-M0 (busy: wings, shoulder guns, under
     pieces). Show me sketch vs render (front + game angle) side by side for each, with the
     questions from 2g. Don't add them to raftparts.json until I've approved them.

5. Housekeeping
   - Record in the skill which sketches are done and where their loadouts live.
   - Keep raftparts.json loadable (if it moves from v1 to v2, the two existing silhouettes,
     LazerBlock and LASER BRACKETS, must survive).
```

## Notes
- Why it's feasible: the sketches are clean pixel art on a fixed scale with a known raft size
  and a small palette, and the Editor 2.0 vocabulary (primitives, silhouettes, mounts, scaling)
  already matches what they show. The render-and-compare loop catches most mistakes.
- What a front view can't settle: depth and how far things stick out toward the camera. The
  skill guesses depth from shading and defaults to "no deeper than the raft". Anything still
  unclear goes into the questions list (step 2g). An optional side-view sketch would remove most
  of this guesswork.
