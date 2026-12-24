# TonePuppet — handover

Music visualizer app for Jesse. Audio-reactive and MIDI falling-note visuals, live preview, live WebM recording (browser) and frame-perfect offline MP4 render (Electron + FFmpeg).

## Layout
- `renderer/core.js` — engine, no DOM/Web Audio: FFT analyzer, palettes, MIDI parse/synth, WAV, onsets + BPM estimate, beat info, HUD (title/artist/BPM), look registry, `createRenderer`.
- `renderer/looks-midi.js` — MIDI engine: orientation transforms, key layouts, registries `BG`, `NOTE`, `FX`, `SKIN`; 20 original MIDI looks composed from them (+ custom `orbit`).
- `renderer/looks-scenes.js` — 11 more MIDI looks: scenes (Block Pals, Piano Cats, Bouncing Ball, Harp, Music Box, Record Player) and plain/mono (Sketchbook, Dot Matrix, Piano Roll, Swiss Print, Risograph). Adds note shapes, backgrounds, skins, fx and the actor layer. Also tags every MIDI look `scene|plain|glow` for the gallery filter.
- `renderer/looks-nature.js` — 11 non-piano MIDI looks, each a `custom` full-canvas function: xylophone, raindrops, leaffall, birdwire, bubblepop, constellation, windchime, frogs, dominoes, fireflies, zengarden. Pure functions of (T, notes); pitch maps to x via `layoutFor(...,'chromatic')`, `S.fall` is the lead time. Helpers `each`, `ncol`, `backdrop` (cached) at the top; copy one to add another.
- `renderer/looks-vintage.js` — 7 vintage machines, also `custom` functions using the helpers exported as `R.NATURE_H`: playerroll, typewriter, telegraph, reelreel, silentfilm, marquee, radiodial. No keyboard drawn; pitch is position, time is travel. Load order: core, midi, scenes, nature, vintage, audio.
- `renderer/looks-audio2.js` — 12 more audio looks (nightdrive, lanterns, ocean, jellyfish, boombox, thunderstorm, crowd, skyshow, planet, invaders, aquarium, campfire). Onsets are dense (~9/s on the demo), so event-driven ones use `thin(F,t0,t1,pBass,pOther,fn)`, a deterministic hash filter that keeps most bass hits. Strengths are normalised (most are ~1.0), so don't threshold on them.
- `renderer/looks-audio.js` — 22 audio-reactive looks.
- `renderer/app.src.html` — UI source of truth. Never edit the generated files.
- `build.js` — writes `renderer/index.html` (desktop), `dist/resonance-web.html` (artifact fragment), `dist/resonance-standalone.html`.
- `main.js` / `preload.js` — Electron; IPC `file:save`, `render:start|frame|finish|cancel`; FFmpeg via `ffmpeg-static`.
- `test/core.test.js` (13), `test/looks.test.js` (925 look x palette x orientation x key-layout renders, onset/BPM test, logo + title card frames, track-mode labels). `npm test`.

## Features added in the second round
- **Bundled fonts**: `renderer/fonts/*.woff2` (latin subsets from @fontsource, SIL OFL) + `fonts.css`. `build.js` links them for desktop, inlines them as base64 for `dist/resonance-standalone.html`, and keeps the Google Fonts link (`renderer/fonts-google.html`) only for the published artifact, whose sandbox allows nothing else. Verified loading with the network blocked.
- **Presets**: "My presets" card. Style choices only (look, palette, direction, keys, text style, logo settings, export res/fps); never title/artist/BPM/offsets. Stored in `localStorage` (`resonance.presets.v1`), last settings auto-restored (`resonance.last.v1`, applied after the demo loads so MIDI looks work). Share code = `RS1:` + base64 JSON. Add a new setting to a preset by adding its key to `PRESET_KEYS` and validating it in `applyPreset`.
- **Track-aware characters**: `S.actors` = auto | track | register. Block Pals/Piano Cats follow the three biggest MIDI tracks (colour = track colour, labelled with the track name via `midi.tracks[].index`) or the low/mid/high pitch range. `auto` uses tracks when the file has 2+.
- **Logo / cover art**: `S.logo = {img: canvas, w, h}` set by the app (downscaled to 1024px). Drawn by the engine (`paintLogo`, `drawLogoMark`) so live, recording and offline render all match: watermark (corner, size, opacity, shape), large on the title card, and as the Record Player label. The HUD text steps aside when it shares a corner with the watermark. Thumbnails pass `logo: null`.

## UI (fourth round)
- Minimalist black/white tokens at the top of `app.src.html`. Light/dark button in the header (`resonance.theme`; follows the system until used). The app starts on the `mono` palette with `palTouched = true`, so choosing a look no longer swaps in that look's suggested colours until the user resets nothing: to bring suggestions back, start `palTouched` as false.
- Search: `#preset-search` filters saved presets (shown once any exist); `#style-search` filters the gallery by name, id or description and overrides the tag filter.

## Layout (fifth round)
- App shell: on desktop (>920px) the page itself does not scroll. The preview + transport stay on the left (canvas sized from `100dvh`), and the right rail is a tab bar (Source, Style, Tune, Text, Presets, Export) over one scrolling panel. Each `.card` has `data-tab`; JS toggles `.off`. Style tab: type/filter/search pinned on top (`.pin-top`), colours + frame pinned at the bottom (`.pin-bot`), gallery scrolls between (sticky). On mobile `.rail-body` must stay `overflow: visible` (an auto-overflow box with `overscroll-behavior: contain` swallows touch scrolls) and `.pin-bot` is static. Sliders are custom slim ranges (hairline track filled via `--p`, set by `paintRange`; call `paintRanges()` after programmatic value changes). Last tab in `resonance.tab.v1`. Wordmark: Pixelify Sans (bundled woff2 + Google link) with an original pixel equalizer-block mark (inline SVG in `.brand`). Under 920px the preview is `position: sticky` at the top and the tabs scroll beneath it.
- Add a setting: put it in a card with the right `data-tab` (or add a tab button + cards).

## Round 6: new styles, tones and finishing effects (94 styles)
- `looks-audio3.js` (meterbridge, desk, orrery, transit, splitflap, signal) and `looks-midi3.js` (highway, plinko, abacus, inkbrush, highrise). Audio ones use a `theme(F)` helper that follows `look.light` and fits accents to the ground, so they work in every tone. In the MIDI file note `vel` can be 0..127 or 0..1: use the local `vel(n)`. `U.rrx` needs both radii (use the local `rr`).
- **Tone** (`S.tone`: auto | light | dark | vintage): `core.js` `applyTone(pal, tone)` re-skins the palette (bg, paper, ink, accents) and `frame()` swaps in a copy of the look with `light` flipped, so no look needs tone code as long as it reads `look.light` / `pal.paper` / `pal.ink` and does not hard-code a ground colour.
- **Finishing effects** (`S.fx` = grain, crt, glitch, vignette, 0..100): `drawFx(F)` in `core.js`, run last in `frame()`. Pure functions of the clock and onset times (glitch uses bass hits), so scrubbing and offline render match. Vintage tone forces a minimum of grain and vignette. Thumbnails pass `noFx`. Tests skip effects in node (no `document`); the browser check is manual. Software-rendered canvases show CRT at about 10 ms/frame; real GPU canvases are far cheaper.
- UI: Tune tab has a "Finish" card. `tone` and `fx` are saved in presets.

## Key concepts
- Drawing is a function of (t, dt, history): same frames live and offline. Effects are computed from note/onset times (stateless), so scrubbing matches playback.
- Orientation: scene is drawn "notes fall onto keys at bottom", then transformed (down, up, left = DAW roll keys-left, right). `vtext()` keeps text upright.
- Key layouts: piano (real geometry), lanes, pads, strip, none. Non-piano use equal-width chromatic geometry.
- Palette = 2 backgrounds + 3 accents; 21 built-ins plus `custom` (`S.custom`). Looks suggest a palette until the user picks one (`palTouched`).
- Audio looks get events from `computeOnsets` (3-band spectral flux); MIDI from `eventsFromNotes`.
- BPM: user input (`S.bpm`) > MIDI > detection; `S.beatOffset` in ms. Detection refines tempo by scanning near the autocorrelation estimate and picking the sharpest folded beat phase.
- Adding a look: `registerLook({id,name,kind,...})`; MIDI looks pick a BG/NOTE/FX/SKIN, optionally an `act` (scene actor, `ACT[id](F, env)` drawn after the keys; needs `keys:'none'` + `reserve` fraction if it replaces the keyboard) or `custom: fn` for a full-canvas look (Orbit, Record Player; these hide direction/keys controls).
- Actors must be pure functions of (T, notes): walkers/ball compute position from the chord-merged note lists (`bandLists`), cached on `midi._scn`. Never keep per-frame state. In looks-scenes.js, `record()` has a local `R` (radius) that shadows the module `R`: use the aliases at the top (`FONTS`, `paintLogo`).
- Look ids must be unique across audio and MIDI (audio has `sketch`, `vinyl`, so the MIDI ones are `sketchbook`, `record`). Rebuild and run `npm test`.

## Scenes: notes
- Roll orientations rotate the actors with the scene, so they stay standing on the keys (sideways on screen).

## Performance (third round)
- `tick()` only draws when playing, or when `stateSig` (time + view size + JSON of `S` + logo revision) changed, or `forceDraw` is set. Paused idle CPU went from ~58% to ~4.5%. Anything that changes pixels without touching `S` (a new renderer, fonts loading) must set `forceDraw = true`.
- Gallery thumbnails render only while visible (IntersectionObserver), one per frame, never during playback. `markThumbsDirty('midi')` for layout settings, no argument for palette. Audio thumbnails use a 16-frame pre-roll.
- Startup: the demo synth uses a decay recurrence instead of `Math.exp` per sample; thumbnail synth is 19 s. Ready in ~1 s.
- Cards are collapsible (state in `resonance.cards.v1`); Source and Style open by default.
- Hot looks: Kaleidoscope batches strokes per band, Sketchbook clips its hatching analytically, Embers uses a cached glow sprite, Scope and Paper Hills replaced `shadowBlur` with stepped/translucent passes.
- Measuring: canvas work is deferred, so time frames with a `getImageData(0,0,1,1)` readback and pause playback first (the app's own loop skews the numbers). Software-render worst case at 720p is now Kaleidoscope ~23 ms, everything else under ~16 ms.

## Fixed this session
- Tube notes were dropped in thin lanes (size guard too strict).
- BPM estimate was 0.5% off and the beat phase drifted up to a beat on long clips; now exact on a synthetic 124 BPM click track.

## Unverified
- Electron app has never been launched (no display in the build environment).
- Real audio through `decodeAudioData`, real-music analyzer tuning, and live Record with real audio output.
- Preset storage in the artifact viewer depends on the viewer allowing localStorage; the preset code is the fallback.
- Artifact viewer blocks downloads, so Save only works in the standalone file or desktop app.

## Run
`npm install`, `npm start` (desktop), `npm run dist` (installer). Or open `dist/resonance-standalone.html` in a browser.

## Round 7: 40 more styles (134 total)
- `renderer/looks-kit.js` exports `R.KIT` (theme/ground/stopAt/soft/audio/midi wrappers). Tone-aware via `look.light`. Must load before the files below.
- Audio: `looks-audio4.js` (lavalamp, neonsign, cassette, gramophone, mixer, seismo, ecg, snowglobe, pixelskyline, lissajous) and `looks-audio5.js` (dna, clockwork, rainwindow, discoball, ticker, harmonograph, ridgelines, lowpoly, lighthouse, metronome).
- MIDI: `looks-midi4.js` (pincylinder, bumpers, stacker, padgrid, stringwall, bells, ribbons, sandpile, blossom, galaxy) and `looks-midi5.js` (drumpads, dialpad, ferris, sushi, sonar, chordclock, neontubes, papercut, fountain, festoon).
- Gotchas: look ids must be unique (registerLook silently overwrites; `musicbox`, `launchpad`, `harp` already existed, hence pincylinder/padgrid/stringwall). `an.hist` is empty after a seek, so derive history from `F.chs`. File order is set in `build.js` FILES, package.json files, and test/looks.test.js.

## Round 8: TonePuppet restyle (UI only)
- Renamed to TonePuppet by presspray audio. Engine, looks, `window.Resonance`, and localStorage keys (`resonance.*`, so saved presets survive) are unchanged on purpose.
- Style: Nothing-like monochrome with Doto (dot matrix) and Space Mono, one red LED, plus toy parts: keycap tabs and buttons with hard shadows, rocker switches, fader caps on dotted grooves, a screwed bezel with name plate and play LED, LED-segment progress bar, and a head mark whose mouth animates and sways while playing (CSS `:has(.btn-play[aria-label="Pause"])`, no JS).
- All styling lives in the `<style>` block of `renderer/app.src.html`; fonts added in `renderer/fonts` and `fonts-google.html`. Layout rules and media queries were kept as they were.

## Round 9: puppet show and toys (153 styles: 73 audio, 80 MIDI)
- `looks-audio6.js` (14): marionette, handpuppets, shadowtheatre, papertheatre, audience, marblerun, newtonscradle, windup, jackbox, pinart, dominorun, litebrite, kaleido, spirograph.
- `looks-midi6.js` (6): puppetbooth, stringpuppets, shadowplay, chimedrops, pendulums, pinboard.
- All characters are original geometric puppets. `dominoes` already existed (nature file), hence `dominorun`. Plain looks only; the component-based visuals system is a separate v2 project.
- Added the 4:3 frame (preview 960x720, export 1440x1080). Saved-settings keys renamed `resonance.*` to `tonepuppet.*`.

## Round 10: export presets and Surprise me
- Export tab: Platform presets (TikTok/Reels/Shorts 9:16 1080p30, YouTube 1080p30, YouTube 60, Instagram post 1:1, Retro 4:3 720p, Quick draft). They set frame, resolution and fps together. A preview-only safe-area guide (`#safe-guide`, never burned into exports) is toggled by `#safe`; it ticks on when a preset is picked. Preset definitions: `XPRESETS` in app.src.html.
- Surprise me (header button or press S): random look in the current family (no repeats for a while), palette (55%) or the look's own, tone, and finish effects.
- CSS gotcha fixed: the multi-line button group class is `.seg.multi`; it used to be `.seg.wrap`, which collided with the page layout class `.wrap` and forced a full-viewport height.

## Round 11 – faster style previews
Gallery thumbnails are live canvases (not images). `processThumbs()` now: time-slices (14 ms/tick idle, 4 ms and one tile per 400 ms while playing, never while recording/rendering), renders the selected look then visible tiles top-to-bottom, pre-renders 360px beyond the viewport, and keeps a 100-entry cache keyed by look + palette/tone signature (`THUMB_SKIP` lists fields that don't affect thumbnails). Engine and looks untouched.

## Round 12 – title offset
Text tab: `hudY` (0–45% of height, away from top/bottom edge) and `hudX` (0–30% of width, in from the side) on top of the 6 anchor positions. Core `drawHud` applies them; saved in presets, validated and clamped.

## Round 13: robot puppets (169 styles: 81 audio, 88 MIDI)
Files `looks-audio7.js` (8) and `looks-midi7.js` (8), built after `looks-midi6.js`. `R.KIT.bot` (defined in audio7) draws the TonePuppet logo head and is used by both. Audio: tonepuppet, robotchoir, speakerbot, tellybot, botparade, dotmouth, hangingbars, eyewall. MIDI: tonepuppetm (named TonePuppet; ids are global so it cannot share `tonepuppet`), robotkeys, botchoir, dotroll, robotxylo, controlpanel, eyegrid, noteparade. Gotcha: `an.level` is an array, use `band(an,0,1)` for overall level.

## Round 14: style sorting
Style tab has a Default / A to Z / Z to A switch (`#seg-sort`, `gallerySort`, remembered in localStorage `tonepuppet.sort`). Default keeps the old order (MIDI grouped by Scenes/Plain/Glow). Sort uses locale compare on the style name and works with search and filters.

## Round 15: bass bump
Tune > Finish: `S.bump` switch and `S.bumpAmt` (5-100). In `core.js` frame(): on bass events (band 0, for audio and MIDI) the whole picture incl. text and logo is scaled up to 7% around the centre with a fast attack and ~80 ms decay constant; applied before grain/CRT so those stay unscaled. Skipped when `S.noFx` (thumbnails). Saved in presets.

## Fix: play/pause icon
SVG elements have no `.hidden` property, so `icon.hidden = x` did nothing and the icons never toggled. Use `toggleAttribute("hidden", x)` on SVG nodes.

## About overlay
Click (or Enter on) the logo to open `<dialog id="about">`: mark, name, version badge, developer, style count, build type, shortcuts, privacy note, credits. `APP_VERSION` in app.src.html (and package.json) is 1.0.0; bump both together. Keyboard shortcuts are ignored while it is open.

About overlay mobile fix: the @media block must come after the base .about rules (order bug); grid needs minmax(0,1fr); checked at 320 and 360 css px.

Bass bump moved from Finish to its own Motion card at the top of Tune. Gotcha: when moving CSS blocks, check brace balance (an orphan brace unstyled the whole page on desktop in one build).

## Resizable panels (desktop)
Drag the handle between the preview and the settings rail (`#split`, only >920px). Rail width 340 to 760px (max 62% of the layout), saved in localStorage `tonepuppet.railw`; arrow keys nudge, double-click or Home resets. The gallery is now `auto-fill, minmax(140px,1fr)` so it gains columns as the rail widens.

## Text alignment
Text tab: `hudAlign` auto/left/center/right (`#seg-hudalign`). The title block stays anchored by `hudPos` (+ offsets); the lines inside are aligned per hudAlign. Core: hudBlock measures the block width and places each row; BPM dot is now a fixed-size slot (no jitter). Title card stays centred.

## Speed and pitch (audio)
`renderer/stretch.js` (`R.stretch.process`): WSOLA time-stretch + cubic resampling, or Tape mode (resample only). Source tab > Speed and pitch card (`#speed-card`, visible only with audio loaded and no MIDI): Independent/Tape, speed 0.5-2x, pitch +-12 st, quick buttons, progress bar. The processed audio replaces `src.audio` (original kept in `src.orig`), so visuals, recording and MP4 export all use it; the playhead keeps its place. Because the tempo estimator only searches 80-160 BPM, the app scales S.bpm and S.beatOffset itself after processing (restored on reset). Transport got restart, -10 s, +10 s and loop buttons. New `test/stretch.test.js`.

Mobile transport: at <=640px the transport stacks (buttons row, then scrub and time). Gotcha: the later @media (max-width:920px) .transport rule wins on order, so the mobile override uses `.app .transport`; grid children need minmax(0,1fr) or the Doto time text widens the page.

## Kick-aware bass bump
computeOnsets scores every low-band onset 0..1 as a kick (`events.k`): short thump that decays fast (0.74), click in the mids (0.14), strength (0.12). MIDI: drum kicks (pitch<=36) = 1; with no drum track the low notes count (0.8), otherwise 0.25. Motion card: Bump on = Kick only (default) / Kick and bass (old behaviour), Kick sensitivity (threshold = 0.9 - 0.008*sens, default 50), and in kick mode one bump per 160 ms cluster (stateless, from the event list). Verified on synthetic kick+bass only; kicks ~0.85 vs bass ~0.25 there, but a bass note starting inside a kick tail can score ~0.5, so real tracks may need the slider. test/kick.test.js.

## Games, players and watches (looks-audio8.js / looks-midi8.js)
20 new styles (10 audio, 10 MIDI): Dash Runner/Note Runner, Hoop Shot/Hoop Notes, Turntable/Record Grooves, Wavetable (x2), Now Playing/Up Next, Pocket Player/Pocket LCD, Ping Pong (x2), Watch Trio/Register Watch (three analog dials: bass/snare/hat, or low/mid/high register), Pocket Band (x2), Patch Bay (x2). Total 189 (91 audio, 98 MIDI).
Original designs only: no Dino, named player, or Spotify/iPod branding. `K.thin/eachThin/countThin` (audio8) give statically thinned onset lists.

## Preset favourites and collections
Presets tab: star = favourite (`tonepuppet.presetfav.v1`, array of names), `+` = collections picker (`tonepuppet.collections.v1`, {name:[preset names]}). "Show" dropdown filters All / Favourites / a collection; favourites sort first in All. Collections can be created, renamed (type the new name in the box, press Rename) and deleted (two taps); deleting a collection never deletes presets, deleting a preset removes it from favourites and collections.

## Favourite styles and style collections
Style tab: star and + overlay on each tile (top right of the thumbnail), "Favourite" button next to the style description, a "Show" dropdown (All / Favourites / collections, counts are per current type) that combines with search and the MIDI tag filter, and a "Collections" panel (create, rename, delete). Storage: `tonepuppet.stylefav.v1` (array of look ids), `tonepuppet.stylecols.v1` ({name:[ids]}). Ids are global, so a favourite in audio stays when you switch to MIDI.

## Doodles, pixel art and stained glass (looks-audio9.js / looks-midi9.js)
11 new styles bring the total to 200 (100 audio, 100 MIDI). Audio: Doodle Bars, Scribble Sun, Stained Glass, Rose Window, Pixel Night, Pixel Zoo, Pixel Wave, Crayon Hills, Mosaic. MIDI: Glass Notes, Pixel Notes.
Hand-drawn looks use `boil(t)` (jitter that changes ~8x a second, pure function of time). Stained glass uses a cached coarse Voronoi (`K.glassCells`, `K.paintGlass`, `K.archPath`, exported by looks-audio9.js and reused by looks-midi9.js, so midi9 must load after audio9).

## Layout: three panes, presets popover, bottom navigation
- >=1360px: Source/Style tabs in a left rail, Tune/Text/Export in a right rail, preview in the middle. Both rails resize (`tonepuppet.lrailw`, `tonepuppet.railw`; arrows nudge, double-click or Home resets). 921-1359px: one right rail with all five tabs. <=920px: the same tab buttons move into a fixed bottom bar (`#bnav`); preview stays pinned on top.
- One tab script (`.tab[data-tab]` + `.rail .card[data-tab]`) relocates tabs and cards between `#tabs-l/#tabs-r/#bnav` and `#body-l/#body-r` when the breakpoint changes. Control ids are unchanged. Tab state: `tonepuppet.tab.v2`.
- Presets are no longer a tab: header button opens `#presets-pop` (non-modal dialog; bottom sheet on phones). Focus mode (`F` or header button) hides the side rails.

## Metronome bump
Tune > Motion > "Bump on" now has Kick / Kick + bass / Metronome (`S.bumpMode` 'metro'). Metronome uses `F.beat` (S.bpm, the MIDI file's tempo or the estimate, plus beat offset), one pulse per beat, the first beat of each bar stronger. Sensitivity applies to Kick only.

## Speed and pitch card
Always visible on the Source tab; greyed out (and disabled) until an audio file is loaded, and while a MIDI file is loaded.

## Open option (not implemented, waiting on desktop testing)
On desktop, a 16:9 or 4:3 preview is limited by the width of the middle column, so the preview and transport sit at the top with spare space below (about 200px at 1500x860). Portrait and square frames already fill the height. Fix option: centre the preview and transport vertically in the middle column so the spare space splits above and below. Other levers: slimmer side rails, or Focus mode.

## Bump step sequencer (Pattern mode)
Tune > Motion > Bump on > Pattern. One channel, LED-dot grid (Nothing style, `.led-grid`), three states per step ('0' off, '1' hit, '2' accent). State: `S.bumpPat` (64-char string), `S.bumpBars` (1/2/4), `S.bumpGrid` (steps per beat: 2 = 1/8, 4 = 1/16); all in presets. Core: step = beat.idx*grid + floor(phase*grid), wrapped to the pattern length; so it follows S.bpm, the MIDI tempo map, the estimate and the beat offset. The previous step's tail is included so fast patterns do not clip. The renderer exposes `seqPos` (current step) for the playhead ring in the UI. Starters: four on the floor, half-time, offbeat, clear.

## Autopilot for the bump sequencer ("Auto-fill from song", click only)
`R.autoPattern(S, midi, est, events)` in core.js (pure; test/autopilot.test.js). It takes band-0 events judged against the song's own p90 kick score, merges clusters within 0.16 s, snaps kicks to the tempo grid, optionally nudges `beatOffset` by up to half a step (only when clearly tighter), counts how often each step repeats over 1/2/4 bars and keeps steps present in at least half the cycles (shortest bar count unless a longer one scores 0.06 better). Accents mark the strongest steps. The UI shows "% matched" and has Undo (restores pattern, bars and offset). Known limit: punchy bass plucks inside a kick's tail can still score as kicks (see the adversarial kb.wav case, where a clean pattern is not recovered); real songs are untested.

## Open ideas (not implemented)
- Pattern library: save a bump pattern on its own (name, bars, step size, steps), apply it to any style without touching other settings, and file patterns into collections. Today a pattern is only saved inside a whole preset (and its preset code).
- Export/import everything (presets, favourites, collections, style favourites and collections, patterns) as one .json file, since all of it lives in one browser's local storage.
- Per-style options (small settings that belong to one style), tap-to-record for the bump pattern, collapsible sections in the Tune tab.
- Hardening pass: lighten Peg Board, Paper Cut and Kaleidoscope, auto quality mode, test on real songs, phones, Firefox and the Electron app.

## Tap-to-record (bump pattern)
- Pattern mode > "Record taps". Tap K/Z (hit) or L/X (accent), matched by physical key, or use the on-screen pads (phones). Starts playback if paused.
- Taps snap to the nearest step using the song's beat grid (BPM + beat offset) and loop over the pattern length, so each pass overdubs. A hit never downgrades an accent. "Undo take" restores the pattern from before recording.
- "Tap latency" slider (-100..300 ms) compensates for output delay (Bluetooth); stored per device in `tonepuppet.seqlat`, not in presets.
- Logic is `seqTapAt(t, v)`; exposed as `window.__resonance.seqTapAt` / `setRec` for tests. No count-in (song already plays). Leaving Pattern mode stops recording. Esc stops recording.

## Volume control
Transport volume is a round speaker button (click = mute/unmute, remembers the previous level). Hovering or focusing it opens a small popover above with the slider and a number. Hidden on phones (hardware volume), as before.

## Splash screen
`#splash` in app.src.html: the puppet head drops in on its strings, mouth bars talk, wordmark fades in, then it lifts after ~2.2 s and removes itself. Uses theme tokens (light/dark), is pointer-events:none so it never blocks the UI, and shortens under prefers-reduced-motion.

## Kick detector vs upright bass (investigation, no code change)
Tested on a real boom-bap track with upright bass (Jesaii - Zyra, ~140 BPM detected, feels like 70 half-time). Autopilot matched only 21% of kicks at 140 and 34% at 70; the detector reports ~294 "kicks", far too many, because plucked bass looks like kicks, and the swung feel misses a straight grid.
Tried a pitch-stability feature (zero-crossing frequency drop after the attack). On the synthetic kick+bass test it separated only weakly (ratio 0.90 vs 1.05), and on Zyra the values showed no clear two-group split, so it was NOT shipped.
Ideas that would actually help: swing amount on the sequencer grid; learn kick vs bass from the user's own taps (tap-to-record gives ground truth); a strictness control for Auto-fill. For swung tracks use Metro or tap the pattern.

## Backup and Help
- Presets window > "Back up everything": Export file / Copy as text / Import file / Import pasted text. Collects every localStorage key starting `tonepuppet.` (except the `.t` probe) into `{app:'tonepuppet', kind:'backup', version:1, exported, data:{key:string}}`. Import validates, shows a summary, waits for "Replace my data with this backup", then replaces all `tonepuppet.*` keys and reloads. Tested in a browser (round trip, bad file).
- Header "Help" button opens the manual in a dialog. `build.js` embeds `docs/TonePuppet-manual.html` as `window.__MANUAL` (JSON string, `<` escaped) at the `<!--MANUAL-->` marker, so it works offline in every build. Rebuild the manual (`/home/claude/manual/build.py` here) and copy it to `docs/` before `npm run build` when the manual changes.

## Electron version
package.json now targets electron ^45 and electron-builder ^26 (was 33 / 25, which are out of support). main.js only uses stable APIs (BrowserWindow, ipcMain, dialog, app.whenReady). Not launched yet: if `npm start` fails, send the error.

## Keeping dependencies current
Policy: stay on the latest Electron, electron-builder and ffmpeg-static, except when a release is known to break a feature (then hold back and note why here). `npm run update-deps` installs the latest of all three and rewrites package.json. After updating, run `npm test` and `npm start`, then render a short MP4 to confirm export still works.

## Hardening pass (performance)
- `__resonance.bench(ids, n)` times each style (median/p90 ms per frame at the current canvas size). Headless Chromium software rendering, so use it for ranking, not absolute numbers. Baseline across 200 styles: median of medians about 2.9 ms.
- Fixed: Stained Glass 41 -> 5 ms and Glass Notes 39 -> 4 ms (panes are now drawn as cached runs and one lead-line path instead of a fill per grid cell); Paper Cut 17 -> 4 ms (stacked offset fills instead of shadowBlur). Visuals checked against before/after screenshots.
- Peg Board and Kaleidoscope measured about 9 ms, so left alone. Heaviest remaining: Lite Brite about 15 ms.
- Preview quality (Tune > Tuning): Auto / Full / Medium / Low, stored in `tonepuppet.quality` (device setting). Auto lowers preview resolution 1 > 0.75 > 0.5 when the smoothed frame time stays above 26 ms for 90 frames while playing; a new style resets to full; live recording forces full; offline render is unaffected.

## Collapsible Tune cards and manual print styles
- Tune cards (Notes layout, Motion, Finish, Tuning) fold when their title is clicked (real button, aria-expanded, keyboard friendly). Folded titles are stored per device in `tonepuppet.fold.v1`. Done at runtime by an IIFE before `window.__resonance`; all cards default to open.
- The manual has a `@media print` stylesheet (light colours forced, contents list and theme button hidden, tables and figures avoid splitting). Printing the manual to PDF gives about 20 A4 pages.

## Bar grid on the pattern sequencer
`paintSeq` marks the first row of each bar (`.led-row.bar-start`, `data-bar`) with a rule and a "BAR n" label, and tags beat LEDs with `data-beat` (1-4, drawn by `.led[data-beat]::before`). Mid-bar rows get a faint dashed rule. Pure CSS/markup, no engine change. Planned next: optional section breaks (off by default) that switch bump settings by bar.

## Section breaks (opt-in)
`S.bumpSecOn` (default false) and `S.bumpSecs` = `[{t seconds, mode off|kick|all|metro|pattern, amt 0-100 (0 = use base)}]`, sorted, max 32, saved in presets/backups (`PRESET_KEYS`, sanitised in `applyPreset`). Before the first break the normal bump settings apply. Engine: the bump block in `core.js` picks `bMode`/`bAmt`/`bRamp` (0.2 s fade-in) from the active break, so previews, scrubbing and offline render agree. UI: IIFE before `window.__resonance` (waveform canvas with coloured bands, bar ticks, drag/dblclick/click, list of sections). Test hooks: `__sec.addAt/snapT/secs`, `__resonance.renderer` (check `renderer.seqPos`: -1 in an Off/Metro section). Not built: per-section patterns, bar ticks on the main seek bar.

## Section breaks: zoom, grid, snap, nudge
Waveform view = `vs` (start s) and `vd` (visible s, 0 = whole song). Zoom: + / − buttons, Ctrl+wheel, pinch; pan: slider `#bsec-pan`, drag when zoomed, Shift+wheel; view follows playhead while playing. Peaks are computed per draw for the visible slice (global max for stable height). Grid: bar lines + numbers when wide enough, beat lines when zoomed in; dashed line shows the snap target while dragging. Snap mode Bar/Beat/Free in `tonepuppet.secsnap` (device setting, not in presets). Per-section nudge buttons (beat / 50 ms). Hooks: `__sec.snapT(t, mode)`, `nudge`, `zoomAt`, `view`. Not yet tested on real devices or long tracks.

## Help dialog: Fullscreen and Download
`#help-full` toggles `dialog.help.full` (100vw x 100dvh) and also requests browser fullscreen when allowed (falls back to the expanded dialog). `#help-dl` saves `window.__MANUAL` as a standalone `TonePuppet-manual.html` (downloads are blocked inside the artifact viewer, so it only works in the browser build or Electron).

## Manual in-page links fix
In the Help dialog the manual runs in a `srcdoc` iframe, where a plain `href="#section"` resolves against the parent URL and navigates the frame to the app (splash and app appeared inside the manual). `manual/page.js` now intercepts `a[href^="#"]` clicks and scrolls to the target itself (smooth unless reduced motion, focus moved to the section). Same script is used by the standalone manual artifact.

## Collection picker is now a floating sheet
`#style-manage` (style + button) and `#preset-manage` (preset + button) were inline panels above the gallery / below the list, so they were off-screen after scrolling. They are now `position: fixed` bottom sheets (above the bottom nav on phones), closed by Done or Esc; the tile being edited gets `.managing` (yellow outline). The preset one shares the CSS but is untested inside the Presets dialog.

## Manual refresh
Manual now covers: collection picker sheet, Help Fullscreen/Download, section breaks with zoom/snap/nudge, bar grid, fold cards, Preview quality, backup/import. Rebuild: `python3 /home/claude/manual/build.py`, copy to `docs/TonePuppet-manual.html`, then `npm run build`.

## App icon (default: off-white tile, no outline)
`build/icon.svg` (full art) and `build/icon-small.svg` (simplified for 16-32 px) are the sources; `icon.png` (1024), `icon-512.png`, `icon.ico` (16-256, small art for 16/24/32) and `icon.icns` were generated from them (Playwright render + Pillow). Wired in `package.json` (`build.win/mac/linux.icon`, `directories.buildResources`), `main.js` (`BrowserWindow.icon`) and as an SVG favicon in the app head. Yellow tile + dark puppet head + red bar so it reads on light and dark taskbars. Not verified on a real Windows/macOS taskbar yet.

### Icon alternatives
The default in `build/` is the off-white tile with no outline (chosen by Jesse). `build/alt/yellow/` is the yellow tile and `build/alt/bare/` is the no-tile version with a cream halo; each has a full file set. To switch, copy the files from the chosen folder over `build/` (yellow also has its SVG sources). Note the white tile has low contrast on light taskbars by design.

## Splash smoothness fix
The splash looked frozen on desktop because (1) the whole app script ran synchronously before the first paint, and (2) the SVG animations (stroke draw, per-element head/mouth transforms) run on the main thread, so they stalled during startup. Now: the app script is a function (`__tpBoot`) started after two animation frames plus 60 ms, so the splash paints first; the splash animates only `transform` and `opacity` on the whole mark (`will-change`, compositor-driven, no mouth/string-draw animation); the saved light/dark theme is applied by a tiny head script so the splash never flashes the wrong theme; Electron's window uses `show: false` + `ready-to-show` (with a 4 s fallback) so there is no blank frame first. Total splash is about 1.9 s. Keep any new splash animation to transform/opacity.

## Logo position (nine spots) and launch sound
`S.logoPos` is now vertical `t|m|b` + horizontal `l|c|r` (nine values; `core.js` `drawLogoMark`). If the HUD text shares the same centred edge as the logo, the text stacks beside it. Launch sound: optional `assets/presspray-tag.(mp3|wav|ogg|m4a)` is embedded by `build.js` as `window.__TAG` and played once from `__tpBoot` while the splash shows; the switch in Tune > Tuning (`tonepuppet.tagsound`) only appears when a file is present. Electron sets `autoplay-policy=no-user-gesture-required`; in a plain browser the sound may be blocked until the first click. No sound file is committed yet.

## Export progress chip and completion toast
`renderOffline` drives `xShow/xProg` (progress bar with a percentage on the Export tab plus a floating `#xchip` visible on every tab with percentage, time left and Cancel) and `exportToast(title, path, name, note)` (`#xtoast`: name, full path, Show in folder / Open / Copy path, auto-hides after 20 s). Electron side: `file:reveal` (`shell.showItemInFolder`) and `file:open` (`shell.openPath`) in `main.js`, exposed as `revealFile/openFile` in `preload.js`. Browser recordings show the toast with a "saved to your downloads folder" note. Tested with a mocked desktop bridge (chip across tab switch, cancel, toast actions); not yet with a real FFmpeg render.

## Export region and fades
`XP` (in `app.src.html`, next to `secPaint`) holds `on, a, b, fi, fo, curve, black, run`. Fades (`fi`, `fo`, curve smooth/linear, `black`) persist in `tonepuppet.xport.v1`; the region is per song and resets when a new song loads. Helpers: `xRegion()`, `fadeAt(rel, len)` (gain 0..1), `xSchedule()` (audio ramps on the new `fadeGain` node that sits between each source and `master`, so speakers and recordings both hear them), `xOverlay()` (black fade on the live canvas), `xPreview()`, `xEnd()`/`xClear()`. Offline render: slices the audio to the region, applies the gain per sample, renders frames from `rg.a`, overlays black per frame, passes `duration: dur` to FFmpeg. Live record: seeks to the region start, auto-stops at its end. UI is the IIFE "export region editor". Hooks: `__xr.{XP, fadeAt, xRegion, paint}`. Tested with a mocked desktop bridge: 90 frames for a 3 s region, first and last frame black, audio ramps at both ends, live record auto-stops. Not yet tested with real FFmpeg. Not built: per-region platform presets, Auto export quality.

## Advanced export dialog
The Export tab now holds only the quick settings plus `#xr-row`: a summary line (`#xr-sum`) and `#adv-open` ("Advanced export…"). The region/fades controls moved into `<dialog class="adv" id="adv-dlg">` (full-screen sheet on phones, two columns above 820 px). Main column: `canvas#adv-prev` (mirrors the main `view` canvas every tick through `xrMirror()`, so no engine change), Preview export, and the zoomable waveform `#xr-wrap` (zoom/pan via `vs`/`vd`, buttons, Ctrl+wheel, pinch, numbered bar grid, region handles only when `XP.on`). Side column: Region, Fades, Output. Footer `.adv-foot`: summary plus `#adv-rec` / `#adv-render`, which proxy to `#rec` / `#render` (the dialog closes first so the progress chip is visible). Closing the dialog stops a running preview. `outputs()` keeps the summary and button states in sync. Hooks: `__xr`. Next phases: audio/video options and estimates (normalise, mute, bitrate, CRF, size/time estimates), then Auto export quality.

Live preview: `xSchedule(rel0)` can be re-run mid-playback; `xResync(t)` (called each tick) compares `xSig()` with `XP.run.sig` and, on a change, updates `run.a/b`, seeks into the new region if needed, ends if past the new end, and reschedules the audio ramps from the current position. `seek()` clears the sig so a seek mid-preview re-aligns the fades.

## Advanced export: output options and estimates
`XO` (next to `XP`) holds `q` (draft/std/high/best -> CRF 26/21/18/15 via `XQ`), `abr` (128/192/256/320), `mute`, `norm`, `name`; persisted in `tonepuppet.xout.v1`. UI is the Output card in the Advanced export dialog. `renderOffline` normalises the region audio to -1 dBFS peak when `XO.norm` (gain capped at 8x), sends `wav = null` when muted, and passes `{crf, abr, mute, name}` to `startRender`. `main.js` validates these (CRF 10-30, abr from the list, name stripped of path characters), omits the audio input and uses `-an` when muted, and uses the name for the Save dialog default. Record uses the name for the download only. Estimates (`estimate()` in the region IIFE): size from a bits-per-pixel table (`XQ[...].bpp`) plus the audio bitrate; render time from `tonepuppet.rspeed` (seconds per megapixel-frame, saved after each render). Shown as "After your first render" until then. Not yet tested with real FFmpeg.

## Settings dialog and Quick export rename
"Render MP4" is now "Quick export" everywhere in the UI and manual (the progress chip still says "Rendering MP4"). Settings: header gear button `#set-btn` opens `<dialog class="setd" id="set-dlg">`, built by the "settings dialog" IIFE (before the region editor). `PREF` (`toast`, `dir`, `pat`) persists in `tonepuppet.prefs.v1`. Theme seg writes `tonepuppet.theme` (system = key removed). Splash toggle writes the raw string `tonepuppet.splash` ('0' = off) because the early head script reads it before the app loads and adds `html.nosplash`. The launch-sound checkbox (`#tag-row`) moved here from the Tuning card (same ids). `autoName(pattern)` builds default file names from `{song} {style} {date} {time}` and is used by Record (download name) and Quick export (`opts.name`). Save folder: `PREF.dir` is passed as `opts.dir` to `render:start` and as a third argument to `file:save`; `main.js` checks it is a real directory (`goodDir`); `pickFolder` is a new IPC (`settings:pickFolder`) and only shown in the desktop app. `__xr.reset()` restores export options. "Reset app settings" removes the preference keys (not presets, favourites, collections or the last-used style) and reloads. Not tested with the real Electron dialogs.

## Style picker
Button `#pick-open` ("Browse all styles") in the Style card opens `<dialog class="pick" id="pk-dlg">`, built by the "style picker" IIFE (before the settings IIFE). It has its own filter state `pk` (query, family, MIDI tag, view all/fav/collection, sort) and does not touch the sidebar gallery filters. Tiles reuse the shared preview canvases from `thumbCanvas(id)`, so the canvases are moved out of the sidebar gallery while the picker is open; on close, `galleryFamily` is reset and `syncControls()` rebuilds the sidebar gallery. `processThumbs()` uses `pkOpen`/`pkFamily` to render previews for the picker grid (and renders at the faster not-playing rate while it is open). Favourite stars write `tonepuppet.stylefav.v1` directly (not `toggleStyleFav`, which would rebuild the sidebar). Picking a MIDI style with no MIDI loaded stores it in `lastLook.midi` instead of switching. Hook: `__pk`.

## Auto quality, mobile Advanced export, preset fix
Auto quality: `xBench()` (above `renderOffline`) draws and JPEG-encodes 12 timed frames at 720p like a real export and returns seconds per megapixel-frame (x1.3 for IPC/encode overhead); the Output card button `#xo-test` stores it in `tonepuppet.rspeed` (the same key real renders update, so it sharpens over time). `autoPaint()` lists 720p/1080p at 30/60 with estimated times for the current region, marks the highest pixel-rate option inside the chosen budget (`XO.bud` = 2/5/10/30 min, seg `seg-xbud`) as suggested, and `Use` sets `exportRes`/`exportFps`. Desktop only (`native.startRender`). Advanced export on phones (max-width 820px): `.adv-main/.adv-side` become `display: contents`, `.adv-sticky` (preview + Preview export) is sticky, and the Region/Fades/Output cards fold by tapping their h3 (`.coll`); all but Region start folded each time the dialog opens. Bug fix: `setAspect` only resizes the canvas when the size changes and always sets `forceDraw`, so re-clicking a social preset no longer leaves a black preview while paused; the duplicate `setAspect` was removed.

## Manual as PDF
`docs/TonePuppet-manual.pdf` (A4, 28 pages) is the manual in the same look as the web file, made from the manual's print stylesheet with backgrounds on. It is listed in `package.json` `build.files`, so the desktop app ships it. Help dialog: `#help-pdf` ("PDF") only shows when `window.resonance.saveManualPdf` exists; it calls the `manual:savePdf` IPC in `main.js`, which shows a Save box and copies the bundled PDF (so it works offline and the fonts are already embedded). To rebuild the PDF after editing the manual, run `npm run manual:pdf` (`tools/make-manual-pdf.js`, Electron `printToPDF` of `docs/TonePuppet-manual.html`; needs internet once so the Google Fonts load). The copy in the repo was made with headless Chromium and the real fonts. The Electron script and the IPC are not tested here.

Splash look restored to the subtler original: smaller puppet, lighter (weight 500) Doto wordmark, one small muted line "BY PRESSPRAY AUDIO" (the `.by` span is hidden and `em::before` adds the word), no red underline. The transform/opacity-only animation and deferred boot are unchanged.

Advanced export scrolling (desktop): `.adv-body` no longer scrolls. `.adv-main` (preview, timeline) is the fixed left column and `.adv-side` (Region, Fades, Output) scrolls on its own (`overflow-y: auto`, `grid-auto-rows: max-content` so rows do not collapse). If the window is very short the left column scrolls too. On phones (max-width 820px) the columns become `display: contents` and `.adv-body` scrolls with the sticky preview, as before.
