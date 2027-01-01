# Submission packet: Syntax Hacks 2026

Live: https://curb-to-curb.vercel.app

## 1. Project name

```
Curb to Curb
```

## 2. Tagline

```
Cross the street as someone with a walker, at their real speed, against a real signal. Then fix the signal.
```

## 3. Thumbnail

`docs/images/thumbnail.png` (1500 x 1000)

## 4. Project story

```markdown
## What it does

You cross a street as someone else, at their real walking speed, against a real signal.

Press "Cross as the person with a walker". The walk sign comes on, and you step off at 2.07 feet per second. Everyone else passes you. The countdown hits zero with a lane still to go, and then the cars beside you get their green.

That signal passes all three national timing checks.

Then you fix it. From the overview, drag the signal timing and watch who is still in the road. One button finds the fewest extra seconds that get everyone across. For the sample street, it's nine.

To check a crosswalk near you, tap along with its signal or give the app a phone video. You get the same street with your numbers, and a letter to your city's traffic engineer.

## Who it's for

Anyone who has run out of time in a crosswalk, or watched a parent or neighbor do it, and wants the city to fix it. Measurements are harder to ignore than a complaint.

## The problem

Walk signals are usually timed for 3.5 feet per second. The Federal Highway Administration lists the average cane user at 2.62 and the average person with a walker at 2.07.

## How to try it

1. Open the live link and press the orange button. Turn your sound on.
2. Press "Step off" when the walk sign lights. Drag to look around.
3. Back on the street, press "Add 9 s for everyone".
4. Press "Clock a real crosswalk", then "Try a sample video".

No account. Your video never leaves your device.

## How it was built

It's a static TypeScript site. The street is drawn with Three.js, to scale, with one unit per foot. There are no downloaded models or image files. The people, cars, buildings, road paint and sound are all generated in code.

Every person's position is calculated from the signal clock, so the overview can run forward and backward, and first person and the overview always agree.

The video reader doesn't use a trained model. It steps through the clip 10 times a second, scores the boxed area for white and orange light, and looks for the rhythm of a walk signal: a long white run, then an orange lamp that blinks and settles.

## The hardest part

The countdown digits are the same orange as the flashing hand, so total brightness barely shows the blinking. Splitting the box into four vertical strips fixed it, because at least one strip sees the hand without the digits. The flashing can also stop while the hand is lit, which hides the end, so the reader uses the moment the countdown goes dark.

On the sample clip, which has camera shake, grain and changing exposure, it recovers the exact timing: WALK 6 seconds, flashing hand 13 seconds.

## What I learned

The first version was a flat diagram with sliders. It explained the problem and nobody would have felt it. Rebuilding it in first person meant cutting half the controls.

## Limits

The video reader has only been tested on generated footage. Tapping along always works. The app assumes a steady walking pace. It's a screening tool, not an engineering study.

## AI use and outside work

I built this with Claude Code (Claude Opus 5.6). I set the goal, the rules and the quality bar, and sent the first version back. Claude researched and proposed the idea and wrote the code, tests, graphics, sample clip and the first draft of this text.

Not made by me or for this project:
- Three.js, which draws the 3D scene (MIT License)
- Overpass typefaces (SIL Open Font License)
- Vite, TypeScript, Vitest, Playwright and FFmpeg, used to build and test it
- Walking speeds from the Federal Highway Administration
- Timing guidance from MUTCD Section 4I.06, 2026 California edition
```

## 5. Built With

```
typescript, three.js, webgl, web-audio, vite, html5, css3, vitest, playwright, vercel
```

## 6. Try It Out links

```
https://curb-to-curb.vercel.app
https://github.com/AnishYarrakonda/syntaxhacks-2026
```

## 7. Image gallery, in upload order

1. `docs/images/1-caught-by-the-green.png`
2. `docs/images/2-crossing-with-a-walker.png`
3. `docs/images/3-two-still-in-the-road.png`
4. `docs/images/4-reading-a-signal-from-video.png`
5. `docs/images/5-checks-and-letter.png`

## 8. Video

Link: paste after upload. Visibility: Unlisted, unless the form asks for Public.

Title:

```
Curb to Curb: cross the street at someone else's speed
```

Description:

```
Cross the street as someone with a walker, at their real speed, against a real signal. Then fix the signal. Built by Anish Yarrakonda for Syntax Hacks 2026. Walking speeds: Federal Highway Administration. The signal video shown in the demo is computer-made.
```

## 9. Additional info

AI disclosure, if there is a separate box:

```
Built with Claude Code (Claude Opus 5.6). I set the goal, rules and quality bar. Claude proposed the idea and wrote the code, tests, graphics, sample clip and draft text. The app itself contains no AI model: the video reader is color and timing analysis, and the letter is a template.
```
