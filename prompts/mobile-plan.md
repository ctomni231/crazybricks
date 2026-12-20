# MOBILE — plan for playing Crazy Bricks Mayhem on phones and tablets (rev 3, 2026-12-15: all stages built; real-device checks pending)

Test devices: iPhone 13, iPad Pro 11, Fire HD 10 (Silk browser, the weakest of the three).
Testing: XAMPP over home Wi-Fi for Stages 1–5 (the device opens http://<PC address>/…); Stage 6
also runs from XAMPP, and is checked for install and offline play on GitHub Pages (https).
Every stage keeps desktop play exactly as it is today: mouse, keys and the drawn cursor behave
the same, and the desktop look doesn't change. Raft Lab and the level editor stay desktop-only.

Each stage below is one prompt, done and checked before the next.

---

## Stage 0 — Level renames (small, do first)

```
MOBILE STAGE 0 — LEVEL RENAMES

All levels stay, in today's order (the one-colour walls are a challenge of their own, since
power-ups are gated by colour). Only names change. Back up levels.json to old/ first.

1. Rename in levels.json:
   - "Test Lab" (6) → "Brick Lab"
   - "Red Test (temporary)" … "Purple Test (temporary)" (8–13) → "Red Wall", "Orange Wall",
     "Yellow Wall", "Green Wall", "Blue Wall", "Purple Wall"
   - "Teleport Frenzy" (7) keeps its name.
2. Survival's skip rule matches the level name (CONFIG MAYHEM.survivalSkip = /purple test/):
   change it to /purple wall/ so Survival still never picks that level.
3. Nothing is cut: all 83 levels together are about 57 KB, so dropping levels saves no space
   or speed worth having. Speed depends on how many bricks are on screen at once, which
   Stage 4 handles (Grand Finale, 189 bricks, is the stress test).

Testing: the level banner shows the new names; Survival's random pick still never lands on
Purple Wall (1000 draws); no "skipped" messages in the console.
```

## Stage 1 — Touch steering and launching

```
MOBILE STAGE 1 — TOUCH INPUT

1. Stop the browser's own touch handling over the game: no scrolling, pinch-zoom, double-tap
   zoom, pull-to-refresh, text selection or long-press menu. Menus, Options and the initials
   screen keep working by tap.
2. Two steering styles, chosen in Options under "Touch steering" (touch devices only):
   - DRAG (default): drag anywhere on the play area; the raft moves by how far the finger
     moves, not to where it is, so the thumb never covers the raft. Lifting the finger leaves
     the raft where it is. 1 finger-width of drag = 1 raft-width of travel (a CONFIG value).
   - FOLLOW: the raft goes under the finger's left-right position, the same way the mouse
     steers today; the finger can be anywhere up or down the screen.
   - Void cube (flipped controls): both styles flip direction.
3. Tap (a touch that barely moves and lifts quickly) = launch / fire / release a held ball, like
   a click or Space. A drag never fires.
4. FIRE button: a round on-screen button in the bottom-right corner, shown during play on
   touch screens. Pressing it = Space. Touches on it never steer.
5. A second finger tapping anywhere while the first steers also fires.
6. Touch never shows the drawn cursor or its hover glow; the mouse brings it back.

Testing: browser pane at phone size with touch emulation; both steering styles; no console
errors; desktop mouse and keys unchanged. Then iPhone, iPad and Fire HD 10 over XAMPP.
```

## Stage 2 — On-screen buttons for keyboard-only actions

```
MOBILE STAGE 2 — TOUCH BUTTONS

1. A PAUSE button (top corner, clear of the HUD) on touch screens. The pause screen gets
   RESUME and QUIT buttons (today it relies on P / Esc).
2. Auto-pause: switching apps, a call or locking the device pauses the game and silences sound
   and music; coming back shows the pause screen (no auto-resume).
3. High Score Removal by touch: press and hold the "C" of the 3D logo for 3 seconds. The C
   lights up while held so it's clear something is happening; letting go early cancels. Then the
   same two confirmations as the keyboard route (P ×3).
4. The title's hint lines and the start prompt say "Tap" / "Drag to move" on touch screens and
   keep today's keyboard text on desktop.
5. Initials entry and mode / toughness arrows: at least 44 px to tap; enlarged on touch screens
   if not.
6. Raft Lab and editor buttons/keys are hidden on touch-only devices.

Testing: every screen reachable and leavable by touch alone (title → game → pause → quit →
game over → initials → board, and High Score Removal); desktop unchanged.
```

## Stage 3 — Phone and tablet layout, portrait and landscape

```
MOBILE STAGE 3 — LAYOUT

Portrait (the main layout):
1. HUD on narrow screens (under ~500 px wide): score and level on one row, bonus bar and
   hearts on a second; the twist tag stays small under the level. Nothing overlaps at an
   8-digit score.
2. HUD and buttons clear of notches, rounded corners and the home bar (safe areas).
3. Options panel fits a 375 × 667 screen without scrolling; the five mode buttons wrap to two
   rows if needed; sliders and toggles are big enough to tap.
4. Title screen: logo, mode picker, prompt and gear all fit without overlapping.
5. High-score board, DEMO tag, level banner, reel and popups readable at phone size.
5b. Tablets (iPad Pro 11, Fire HD 10) use this same phone layout, scaled up to fit — not the
   desktop HUD.

Landscape (squashed, not redesigned):
6. The court is fitted to the screen height and centred; the gameplay is unchanged.
7. The HUD moves into the side space: score and level on the left, bonus bar and hearts on
   the right (stacked). PAUSE top-right; FIRE in the bottom corner of its side.
8. On a phone the court is small; that's accepted. The title logo, Options, board and initials
   get landscape-friendly placement (smaller logo, Options scrolls if it must).
9. Turning the device mid-game re-lays out without restarting or losing the ball's position.

Testing: browser pane at 375 × 667, 390 × 844 (iPhone 13), 834 × 1194 (iPad Pro 11), 800 × 1280
(Fire HD 10) in both orientations, with screenshots of title, play, pause, Options, board and
initials; desktop unchanged.
```

## Stage 4 — Running smoothly

```
MOBILE STAGE 4 — PERFORMANCE

1. A Graphics option on every device, desktop included: AUTO (default), HIGH (today's look),
   MEDIUM, LOW.
   - AUTO picks by device and steps down by itself if the frame rate stays low for a few
     seconds (never steps back up mid-game).
   - MEDIUM: render resolution capped at 1.5×, ball lights to "first ball only", softer
     shadows at a smaller size.
   - LOW: 1× resolution, no ball-light shadows, half the sparkles and particles, simple shadows.
   - Picking anything other than AUTO shows a one-line note: "AUTO is recommended if you don't
     want stuttering."
   - On a desktop that keeps up, AUTO stays at HIGH, so the look doesn't change.
2. An on-screen frame-rate readout with ?fps for testing.
3. Memory: no growth over 10 minutes of play (warm-up rules from the asset-warmup skill still
   apply).

Testing: ?fps on desktop at each setting; then each device — 10 minutes of Mayhem including
Grand Finale with no stutter you can feel on AUTO. The Fire HD 10 is the bar to clear.
```

## Stage 5 — Sound and vibration

```
MOBILE STAGE 5 — AUDIO AND VIBRATION

1. Sound and music start on the first tap (iPhone, iPad, Fire HD 10).
2. Pausing (or leaving the app) suspends audio; resuming restores it.
3. On iPhone / iPad, a note in Options that the silent switch / Silent Mode mutes the game.
4. Vibration option (Android only, hidden where the browser can't vibrate — iPhone, iPad, and
   any tablet without a motor): a short buzz on losing a life and on the Black Hole.
   Default ON.

Testing: real devices only (desktop can't show these).
```

## Stage 6 — Installable and offline

```
MOBILE STAGE 6 — HOME-SCREEN APP

1. three.js r160 downloaded into the game's own folder (about 1.2 MB, approved) and loaded from
   there instead of the internet.
2. App manifest: name, icons (from the title art), full-screen, portrait preferred (landscape
   allowed), theme colour.
3. Offline cache: the game, levels.json, audio.js, raftparts.json and art load with no signal; a
   new version replaces the old one on the next launch.
4. High scores and options stay in the device's storage as today.
5. A publish list: which files go to GitHub Pages (the game only — not old/, prompts/,
   raft-drafts/, testimage/ or the draft pages), and a short how-to for putting them in a
   GitHub repository and turning Pages on. You create the repository yourself.
6. XAMPP: pointed straight at this folder (or a copy of it); no copy script needed. The
   publish list is only for GitHub Pages.
   Over Wi-Fi the phone can't install or go offline (plain http); that part is only checked on
   GitHub Pages and on http://localhost on the PC itself.

Testing: on GitHub Pages, install to the home screen on each device, turn on airplane mode, play
a full game.
```

---

## Decided

- Steering: both DRAG and FOLLOW, in Options. Sensitivity as planned, tuned in testing.
- Fire: on-screen FIRE button (bottom-right) and second-finger tap, both.
- High Score Removal: hold the logo's "C" for 3 s, then the same two confirmations.
- Landscape: squashed layout, portrait stays the main design.
- Tablets: the phone layout, scaled up.
- Graphics: AUTO / HIGH / MEDIUM / LOW on every device, with the "AUTO is recommended" note.
- Hosting: GitHub Pages for https; XAMPP pointed at this folder for testing; Stage 6 is in.
- three.js download: approved.
- Devices: iPhone 13, iPad Pro 11, Fire HD 10.
- Vibration: an option, Android only.
- Raft Lab and editor: desktop-only.
- Levels: all kept in order; the test levels renamed (Stage 0).

- Rotating mid-game auto-pauses (no life lost to a rotation).
- Vibration ships untested (no Android phone to hand).
- Home-screen name "Crazy Bricks"; icon = the logo's ball, bricks and arrow.

No open gaps.
