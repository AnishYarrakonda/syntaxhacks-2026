# Curb to Curb

**Live: https://curb-to-curb.vercel.app**

Does your crosswalk give people enough time? Clock a real walk signal, see who is still in the road when cars get a green, and send your city a letter with the numbers.

![Two people still in the crosswalk as cars are released](docs/images/1-still-in-the-road.png)

Walk signals are usually timed for someone moving at 3.5 feet per second. The Federal Highway Administration lists the average cane user at 2.62 and the average person with a walker at 2.07. A signal can pass the national guidance and still leave them in the road.

## Use it

1. The page opens on a sample six-lane crossing, already running. Drag the white grips on the timeline, or drag the far curb, and the result repaints on the road.
2. **Clock a real crosswalk** gets real numbers in. Tap along while you stand there, or give it a phone video of one full cycle. A computer-made sample clip is included.
3. **Add 9 s for everyone** finds the fewest whole seconds that get all five people across.
4. Scroll down for the signal manual's checks and a letter to the traffic engineer. The letter reports the timing you measured, not the fix.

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
| `src/clock.ts` | Tap-along timer, video stepping, and the confirm form. |
| `src/scene.ts`, `figures.ts`, `led.ts` | The road, cars, people and signal, drawn on a canvas. Every frame is a function of time, so the timeline scrubs both ways. |
| `src/letter.ts` | Builds the letter from the numbers. It is a template, not a language model. |
| `src/main.ts` | State, controls and playback. |

**Reading a signal from video.** The app steps through the clip 10 times a second and looks only inside the box you draw. It scores each frame for white light and orange light in four vertical strips. The countdown digits are the same orange as the hand but sit beside it, so at least one strip sees the hand alone. It then looks for a long white run, followed by an orange lamp that blinks at least three times and settles. If the flashing ends while the hand happens to be lit, the countdown going dark marks the end.

On the included clip, which has camera shake, grain and exposure drift, it recovers the true timing (WALK 6 s, flashing 13 s). `scripts/make_sample_clip.py` generates that clip.

## Sources

- Walking speeds: [FHWA University Course on Bicycle and Pedestrian Transportation, lesson 8](https://www.fhwa.dot.gov/publications/research/safety/pedbike/05085/pptchapt8.cfm).
- Signal timing: MUTCD Section 4I.06, read in the [2026 California edition](https://dot.ca.gov/-/media/dot-media/programs/safety-programs/documents/ca-mutcd/2026/2026-camutcd-2026-4i-a11y.pdf).
- Older adults' walking speed: [University College London, 2012](https://www.ucl.ac.uk/news/2012/jun/most-older-pedestrians-unable-cross-road-time).

## Limits

- The video reader has been tested on generated footage, not yet on a range of real signals. Glare, a box that is too loose, or a hidden signal will make it fail, and it says so when it does.
- It assumes a steady pace and one step-off time for everyone. Real people slow down, bunch up and start late.
- Lane counting gives a rough road width. Measure the road if you can.
- The manual's figures are mostly guidance. This is a screening tool, not an engineering study.

## Credits and AI use

Built for Syntax Hacks 2026 by Anish Yarrakonda with Claude Code. Claude Code (Claude Opus 5.6) researched and proposed the idea, wrote the code, tests and documentation, and made the sample clip and drawings. Anish set the goals and rules. See [CREDITS.md](CREDITS.md).

Not made for this project: the [Overpass](https://github.com/RedHatOfficial/Overpass) typefaces (SIL Open Font License), and the build and test tools Vite, TypeScript, Vitest, Playwright and FFmpeg.
