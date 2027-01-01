# Demo script and brief

Target 1:50. The limit is 3:00. Record at 1440 x 900 or larger, browser zoom 100%. Reload the page right before you start.

| Time | Do this | Say this |
|---|---|---|
| 0:00 | Page open. Let it play. | This is a six-lane crosswalk. The signal passes the national timing guidance. Watch what happens when cars get a green. |
| 0:12 | Wait for the orange circles. | Two of the five people are still in the road. The person with the walker has 18 feet to go. |
| 0:22 | Press the pause button. Drag the blue line back and forth over "Cars go". | These are average walking speeds from the Federal Highway Administration. Signals are usually timed for 3.5 feet a second. A person with a walker averages about 2. |
| 0:36 | Drag the 72 ft tag at the right curb left, then back to 72. | It's all live. Narrow the road and more people make it. Widen it and fewer do. |
| 0:46 | Press "Add 9 s for everyone". | And this finds the fewest extra seconds that get everybody across. Here, nine. |
| 0:58 | Press "Clock a real crosswalk", then "Try a sample video". | To check a real crosswalk, you tap along with the signal, or give it a phone video. This clip is computer-made, with camera shake and grain added. |
| 1:08 | Press "Read the signal". Let the chart fill in. | It reads the clip right here in the browser. White is the walk sign. Orange is the hand, and you can see it start to blink. No video gets uploaded. |
| 1:20 | Press "Use these times", then "See who makes it". | Walk, 6 seconds. Flashing hand, 13. That's exactly how the clip was made. On this road, four of five people get caught. |
| 1:32 | Scroll down to the checks, then the letter. | Then it checks the timing against the signal manual, and writes a letter to the city's traffic engineer with your numbers in it. |
| 1:44 | Scroll back to the top. | I built this with Claude Code. It's called Curb to Curb. Go clock the crosswalk near you. |

## One-page brief

**What it does.** Measures a walk signal, simulates five people crossing at published average speeds, shows who is still in the road, and turns the numbers into a letter.

**How it works.** A person's position is speed times the seconds since they stepped off. Cars are released at WALK plus flashing hand plus solid hand. Anyone short of the far curb at that moment is counted. The fix is the slowest person's arrival minus the release time, rounded up. The video reader samples 10 frames a second and looks for white, then blinking orange, then steady orange.

**Hardest part.** Telling the blinking hand from the countdown digits, which are the same color. Four vertical strips solve it.

**Likely questions**

1. *If the signal meets the standard, is it really a problem?* The standard is mostly guidance built around 3.5 feet per second, and the manual says to consider slower speeds where slower people routinely cross. The 2026 California edition names 2.8. The sample passes the first three checks and misses that one by 4.7 seconds.
2. *Does the video reader work on real footage?* It has been tested on generated footage with shake, grain and exposure drift, where it gets the exact timing. It hasn't been tested across many real signals. When it can't find a full cycle it says why, and tapping along is the fallback.
3. *Why not just give everyone more time?* Longer WALK means longer waits for traffic and for people on the other crossings. That's why the app finds the smallest change and the letter also asks about push buttons that add time and median islands.
