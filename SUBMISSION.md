# Submission packet: Syntax Hacks 2026

Live: https://curb-to-curb.vercel.app

## 1. Project name

```
Curb to Curb
```

## 2. Tagline

```
Clock a real walk signal, see who is still in the road when cars get a green, and send your city the numbers.
```

## 3. Thumbnail

`docs/images/thumbnail.png` (1500 x 1000)

## 4. Project story

```markdown
## What it does

Curb to Curb checks whether a crosswalk gives people enough time, and shows you who it leaves behind.

You clock a real walk signal by tapping along, or give it a phone video of one full cycle. Five people then cross your road at average walking speeds published by the Federal Highway Administration. When cross traffic gets a green, anyone still in the road is circled with the distance they have left. The result is painted on the asphalt.

Drag the signal timing or the far curb and it updates as you move. One button finds the fewest extra seconds that get everyone across. Below the road, it checks your timing against the national signal manual and writes a letter to your city's traffic engineer with your numbers in it.

## Who it's for

Anyone who has watched a parent, a neighbor or themselves run out of time in a crosswalk and wanted to do something about it. Asking a city to fix a signal is easier with measurements than with a complaint.

## The problem

Walk signals are usually timed for someone moving at 3.5 feet per second. The average cane user moves at 2.62. The average person with a walker moves at 2.07. The sample crossing in the app passes all three national checks, and two of the five people still don't make it. Nine more seconds gets them both across.

## How to try it

1. Open the live link. The sample crossing is already running.
2. Drag a white grip on the timeline, or drag the far curb.
3. Press "Clock a real crosswalk", then "Try a sample video", then "Read the signal".
4. Scroll down for the manual's checks and the letter.

There is no account, and your video never leaves your device.

## How it was built

It's a static TypeScript site with no framework and no server. The road, cars, people and signal are drawn on a canvas, and every frame is calculated from the time on the clock, so you can scrub backward and forward.

The video reader doesn't use a trained model. It steps through the clip 10 times a second, scores the boxed area for white and orange light, and looks for the rhythm of a walk signal: a long white run, then an orange lamp that blinks and settles.

## The hardest part

The countdown digits are the same orange as the flashing hand, so total brightness barely shows the blinking. Splitting the box into four vertical strips fixed it, because at least one strip sees the hand without the digits. The flashing can also stop while the hand is lit, which hides the end. The reader uses the moment the countdown goes dark instead.

On the included test clip, which has camera shake, grain and changing exposure, it recovers the exact timing: WALK 6 seconds, flashing hand 13 seconds.

## Limits

The video reader has been tested on generated footage, not on a wide range of real signals. Tapping along always works. The app assumes a steady walking pace. It's a screening tool, not an engineering study.

## What's next

Testing the reader on real footage from many signal types, and a shared map of crossings people have clocked.

## AI use and outside work

I built this with Claude Code (Claude Opus 5.6). I set the goal and the rules. Claude researched and proposed the idea and wrote the code, the tests, the drawings, the sample clip and the first draft of this text.

Not made by me or for this project:
- Overpass typefaces, used for all text (SIL Open Font License)
- Vite, TypeScript, Vitest, Playwright and FFmpeg, used to build and test it
- Walking speeds from the Federal Highway Administration
- Timing guidance from MUTCD Section 4I.06, 2026 California edition
- Walking speeds of older adults from a 2012 University College London study
```

## 5. Built With

```
typescript, vite, canvas, html5, css3, vitest, playwright, vercel, claude
```

## 6. Try It Out links

```
https://curb-to-curb.vercel.app
https://github.com/AnishYarrakonda/syntaxhacks-2026
```

## 7. Image gallery, in upload order

1. `docs/images/1-still-in-the-road.png`
2. `docs/images/2-reading-a-signal-from-video.png`
3. `docs/images/3-nine-more-seconds.png`
4. `docs/images/4-manual-checks.png`
5. `docs/images/5-letter-to-the-city.png`

## 8. Video

Link: paste after upload. Visibility: Unlisted, unless the form asks for Public.

Title:

```
Curb to Curb: does your crosswalk give people enough time?
```

Description:

```
Clock a real walk signal, see who is still in the road when cars get a green, and send your city the numbers. Built for Syntax Hacks 2026 with Claude Code. Walking speeds: Federal Highway Administration. The signal video shown in the demo is computer-made.
```

## 9. Additional info

AI disclosure, if there is a separate box:

```
Built with Claude Code (Claude Opus 5.6). I set the goal and rules. Claude proposed the idea and wrote the code, tests, drawings, sample clip and draft text. The app itself contains no AI model: the video reader is color and timing analysis, and the letter is a template.
```
