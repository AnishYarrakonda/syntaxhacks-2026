# Curb to Curb

**Live: https://curb-to-curb.vercel.app**

Cross the street as someone with a walker, at their real speed, against a real signal. Then fix the signal.

![A car with a green light, and you still in the lane](docs/images/1-caught-by-the-green.png)

Walk signals are usually timed for someone moving at 3.5 feet per second. The Federal Highway Administration lists the average cane user at 2.62 and the average person with a walker at 2.07. A signal can pass the national guidance and still leave them in the road.

## Use it

1. **Cross as the person with a walker.** First person, real time. Press "Step off" when the walk sign lights, and drag to look around. Pick anyone else from the row under the street.
2. **Change the signal.** In the overview, drag the white grips or the road width and the verdict repaints on the road. "Add 9 s for everyone" finds the fewest whole seconds that get all five people across.
3. **Clock a real crosswalk.** Tap along while you stand there, or give it a phone video of one full cycle. A computer-made sample clip is included.
4. **Send the letter.** It reports the timing you measured, checked against the signal manual.

No account, no server. Video is read in the browser and never uploaded.

## Run it

Needs Node 22 or newer.

```sh
npm install
npm run dev        # local server
npm test           # unit tests
npm run build      # static site in dist/
```

With the site running, `node scripts/e2e.mjs http://localhost:5173/` clicks every control at desktop and phone size. It needs Chrome and a global Playwright install.

## How it works

| File | Job |
|---|---|
| `src/engine.ts` | The crossing model, the manual's checks, the fix, and share links. Pure functions. |
| `src/detect.ts` | Reads WALK and flashing-hand times from video frames. Pure functions. |
| `src/world/` | The street in Three.js: people, cars, textures, lighting and cameras. One unit is one foot. Nothing is downloaded. |
| `src/main.ts` | State, the overview clock, and the first-person run. |
| `src/clock.ts`, `src/pace.ts` | Tap-along timer, video stepping, and timing a person you know. |
| `src/led.ts`, `src/sound.ts` | The signal's lamps and the street sound, both generated. |
| `src/letter.ts` | Builds the letter from the numbers. It is a template, not a language model. |

The overview and first person share one clock and one model, so what you see from the curb is what the numbers say. On slow machines the scene drops resolution and then shadows to stay in real time. Add `?quality=high` to turn that off.

**Reading a signal from video.** The app steps through the clip 10 times a second and looks only inside the box you draw. It scores each frame for white light and orange light in four vertical strips. The countdown digits are the same orange as the hand but sit beside it, so at least one strip sees the hand alone. It then looks for a long white run, followed by an orange lamp that blinks at least three times and settles. If the flashing ends while the hand happens to be lit, the countdown going dark marks the end.

On the included clip, which has camera shake, grain and exposure drift, it recovers the true timing (WALK 6 s, flashing 13 s). `scripts/make_sample_clip.py` generates that clip.

## Sources

- Walking speeds: [FHWA University Course on Bicycle and Pedestrian Transportation, lesson 8](https://www.fhwa.dot.gov/publications/research/safety/pedbike/05085/pptchapt8.cfm).
- Signal timing: MUTCD Section 4I.06, read in the [2026 California edition](https://dot.ca.gov/-/media/dot-media/programs/safety-programs/documents/ca-mutcd/2026/2026-camutcd-2026-4i-a11y.pdf).

## Limits

- The video reader has been tested on generated footage, not yet on a range of real signals. Glare, a box that is too loose, or a hidden signal will make it fail, and it says so when it does.
- The overview assumes a steady pace and one step-off time for everyone. Real people slow down, bunch up and start late.
- Lane counting gives a rough road width. Measure the road if you can.
- The manual's figures are mostly guidance. This is a screening tool, not an engineering study.

## AI tools used

Claude Code (Claude Opus 5.6) was used for research, the idea, code, tests, graphics, the sample clip and documentation. The app itself contains no AI model.

## Credits

Built by Anish Yarrakonda for Syntax Hacks 2026.

Not made for this project: [Three.js](https://threejs.org) (MIT License), the [Overpass](https://github.com/RedHatOfficial/Overpass) typefaces (SIL Open Font License), and the build and test tools Vite, TypeScript, Vitest, Playwright and FFmpeg.
