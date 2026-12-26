# Copy-Paste Prompts — *STORM VS. STRAY* (20s · 16:9 Anime Short)

> **Why this file is here:** The built-in image generator hit a temporary `503` server capacity error and your connected Kling AI account currently has `0.0` credits. Since you already have a **Gemini Pro** plan, you can paste these prompts straight into **Gemini / Google Flow** (browser), save outputs to `keyframes/` or `clips/`, and run `python assemble_anime.py` to stitch everything into the final 20s 16:9 letterboxed anime short with impact flashes, camera shake, and outlined subtitles!

---

## Step 1 — Character Reference Sheets (Generate First, Save to `refs/`)

### `refs/kurokami_ref.png`
```text
16:9 anime character reference model sheet on a clean light-gray background. High-budget modern 2D cel-shaded Japanese TV anime style with crisp dark-inked lineart and sharp flat 2-tone cel shading. No 3D CGI, no photorealism, no text, no watermarks. Original character Kurokami (thunder warrior, early 20s): tall lean build, sharp jawline, spiky jet-black hair swept upward with vivid electric-cyan tips, glowing electric-blue eyes. Dark navy cropped haori/trenchcoat with metallic-gold geometric trim over a white sleeveless high-collar inner shirt, dark baggy battle trousers, dark combat boots, long dark scarf with cyan underside lining, glowing electric-cyan rune cloth wraps coiled around both forearms. Three views side-by-side: front full-body standing pose (left), three-quarter action stance with cyan sparks on fist (center), side-profile close-up bust (right). Consistent proportions and colors across all views.
```

### `refs/mochi_ref.png`
```text
16:9 anime character reference model sheet on a clean light-gray background. High-budget modern 2D cel-shaded Japanese TV anime style with crisp dark-inked lineart and sharp flat 2-tone cel shading. No 3D CGI, no photorealism, no fuzzy painterly fur, no text, no watermarks. Original character Mochi (adorable stray cat): very plump round chubby tiny white cat with short stubby legs and cute pink toe beans, solid creamy-white coat with one soft tangerine-orange patch over the forehead and left ear and an orange tail tip, crisp bright red collar with a small shiny spherical gold bell. Half-lidded sleepy completely unbothered smug anime eyes and a calm tiny mouth. Four views across the sheet: sitting front view (left), sitting side profile (center-left), raising one tiny stubby paw showing pink toe beans (center-right), lazy sleepy yawn (right). Consistent markings across all views.
```

---

## Step 2 — Eight 16:9 Shot Keyframes (Attach Both Character Sheets as References!)

Save each as `keyframes/shot_01.png` ... `keyframes/shot_08.png`.
*(Add this style suffix to every prompt if generating individually: `Modern 2D cel-shaded Japanese TV anime, crisp dark lineart, flat 2-tone cel shading, 16:9 widescreen, zero text, zero subtitles, zero watermarks.`)*

- **`keyframes/shot_01.png`** *(Daylight Establishing)*
  > Wide low-angle 16:9 shot across a sunlit emerald-green hilltop under towering white cumulus clouds and cerulean sky. Wind sweeps through tall grass. On the left foreground edge, Kurokami (from ref 1) stands in side/back profile with dark navy gold-trimmed haori and cyan-lined scarf whipping dramatically. Far ahead on a sunlit rocky outcrop sits tiny plump white cat Mochi (from ref 2) calmly unbothered. Modern 2D cel-shaded Japanese TV anime, crisp lineart, flat 2-tone cel shading, zero text.

- **`keyframes/shot_02.png`** *(Smug Eye Ignition)*
  > Tight heroic side-profile close-up of Kurokami (from ref 1) against bright cerulean sky and crisp white clouds. Spiky black-and-cyan hair whips upward, electric-cyan lightning sparks crackle off his cheek, intense eyes blazing glowing cyan with sharp anime lens glint, confident fierce smirk. Modern 2D cel-shaded Japanese TV anime, crisp lineart, flat 2-tone cel shading, zero text.

- **`keyframes/shot_03.png`** *(Thunder Orb Charge)*
  > Dynamic low-angle Dutch-tilt medium-wide shot. Hovering above cracked grassy hillside, Kurokami (from ref 1) thrusts both glowing rune-wrapped hands upward conjuring a gigantic blinding cyan-and-white thunder orb with jagged lightning bolts tearing up into darkening swirling storm clouds. Radial anime wind speed lines, flying grass blades and dirt pebbles. Modern 2D cel-shaded Japanese TV anime, intense additive glow, crisp lineart, zero text.

- **`keyframes/shot_04.png`** *(Valley Trench Shockwave)*
  > Explosive wide side-angle tracking shot (left-to-right). A massive spiraling electric cyan-and-violet lightning energy comet rockets horizontally across a bright sunlit emerald valley, carving a huge dirt trench through the meadow. Concentric translucent white air-pressure shockwave rings surround the comet while billowing beige dust clouds and flying grass blades explode upward. Modern 2D cel-shaded Japanese TV anime, crisp lineart, zero text.

- **`keyframes/shot_05.png`** *(Mochi Deadpan Close-Up)*
  > Extreme front close-up of tiny plump white cat Mochi (from ref 2) sitting calmly on sunlit green grass facing camera. Blinding cyan wind and glowing storm light blast past behind its ears flattening the grass, yet Mochi keeps half-lidded sleepy smug eyes, tiny gold collar bell swaying gently, completely unbothered. Modern 2D cel-shaded Japanese TV anime, crisp lineart, zero text.

- **`keyframes/shot_06.png`** *(HARD CUT — Cosmic Void Paw Deflect)*
  > Dramatic medium-wide shot inside a pitch-black starry cosmic void filled with subtle glowing cyan-violet nebulae and distant stars. Floating calmly on the right, tiny plump white cat Mochi (from ref 2) raises one stubby white paw emitting a razor-sharp concentric magenta-and-gold ripple ring, effortlessly stopping the colossal roaring electric-cyan thunder orb inches from its paw. High-contrast rim light on white fur and red collar. Modern 2D cel-shaded Japanese TV anime, crisp lineart, zero text.

- **`keyframes/shot_07.png`** *(Shocked Reaction in Cosmic Void)*
  > Tight reverse dramatic close-up inside a pitch-black starry cosmic void. Rim-lit in cold cyan and magenta light, Kurokami (from ref 1) stares in total disbelief with eyes blown painfully wide open, shrunken pupils, sharp gleaming sweat drop on temple, jaw dropped open, hair pushed backwards by rebound shockwave pressure. Modern 2D cel-shaded Japanese TV anime, crisp lineart, zero text.

- **`keyframes/shot_08.png`** *(Cosmic Flick Finale)*
  > Wide epic comedic finale shot inside a pitch-black starry cosmic void. On the right foreground, tiny plump white cat Mochi (from ref 2) casually finishes flicking one stubby paw upward while yawning lazily with golden sparkles around its paw; streaking across the void toward the far-left background, the gigantic blazing cyan-violet thunder orb hurtles like a comet straight toward a tiny panicked flailing silhouette of Kurokami (from ref 1). Modern 2D cel-shaded Japanese TV anime, crisp lineart, zero text.

---

## Step 3 — Video Prompts (Save Generated Clips as `clips/shot_01.mp4` ... `clips/shot_08.mp4`)

If you animate each keyframe in **Google Flow / Veo / Gemini / Kling**, upload the matching `keyframes/shot_0X.png` as the first frame and copy the matching **AI Video Generation Prompt** from `storyboard.md`!

> **Hinglish Voice & Audio Tip:** Since we'll finalize Hinglish voiceover + SFX + music together later, it's usually cleanest to generate your Flow/Veo clips with **SFX only / no spoken dialogue** so voices stay 100% consistent across all 8 shots—we can layer crisp Hinglish anime VO + bass drops + bell chime during final assembly!

*(Or in Gemini/Flow text-to-video / multi-shot, paste the full `storyboard.md` shot prompts as 3-second clips, then drop `shot_01.mp4`–`shot_08.mp4` into `clips/` and run:)*
```powershell
python d:\sheriyans2.0\abhiyas\vrtrace\anime_short_01\assemble_anime.py --mode clips
```
*(Or if you only have keyframes so far and want a quick 20s animated animatic preview with zoom, camera shake, impact flashes, letterboxing & subtitles:)*
```powershell
python d:\sheriyans2.0\abhiyas\vrtrace\anime_short_01\assemble_anime.py --mode keyframes
```
