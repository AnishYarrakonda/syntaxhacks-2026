# Demo script and brief

Target 2:20. The limit is 3:00. Record the browser tab with its sound on, at 1440 x 900 or larger. Reload right before you start.

| Time | Do this | Say this |
|---|---|---|
| 0:00 | Page open. Press the orange "Cross as the person with a walker" button. | This is a crosswalk. I'm about to cross it as someone who uses a walker. |
| 0:05 | The walk sign lights. Press "Step off". | Same signal as everyone else. Their speed, in real time. |
| 0:10 | Keep walking. Say nothing until people have passed you. | Everybody's ahead of me already. |
| 0:16 | Keep walking. | Signals are usually timed for three and a half feet a second. The average person with a walker does about two. |
| 0:26 | The countdown nears zero. | The countdown's almost out, and I still have more than a lane to go. |
| 0:33 | The light turns green. You stop and turn to face a driver. Stop talking for three seconds. | (Let the horn land.) |
| 0:38 | Result card is up. | And this signal passes all three national timing checks. |
| 0:43 | Press "Cross again with 9 more seconds". Press "Step off" as soon as the walk sign lights. | So let's give it nine more seconds. Same street, same speed. |
| 0:52 | Keep walking. | Most people never notice this, because the average adult walks at four feet a second. |
| 1:00 | Keep walking. | The street is drawn to scale in the browser. One unit is one foot, and every person here walks at a published average speed. |
| 1:12 | The countdown nears zero. Stop talking. | (Let it get close.) |
| 1:21 | You reach the curb and turn around. The cars go. | Made it. Nine seconds did that. |
| 1:27 | Press "Back to the street", then "Undo the extra 9 s". | From above you can see everybody at once. Take the nine seconds away, and two people are back in the road. |
| 1:38 | Press "Clock a real crosswalk", then "Try a sample video". | For a crosswalk near you, tap along with the signal or give it a phone video. This clip is computer-made, with camera shake added. |
| 1:47 | Press "Read the signal". It takes a few seconds. | White is the walk sign. Orange is the hand, and there's the blinking. |
| 1:54 | Press "Use these times", then "See who makes it". | About six seconds of walk, thirteen flashing. On this street that catches four out of five people. |
| 2:04 | Scroll down slowly. | Then it checks the signal manual and writes the letter to your city, with your numbers in it. |
| 2:14 | Scroll back to the top. | I'm Anish, and this is Curb to Curb. Go cross your street at someone else's speed. |

Both times, press "Step off" within two seconds of the walk sign. Later than that and the numbers on screen change.

## One-page brief

**What it does.** Puts you in a crosswalk at someone else's walking speed, shows who a signal leaves in the road, finds the fewest seconds that fix it, and turns a real signal's timing into a letter.

**How it works.** Position is speed times the seconds since stepping off. Cars are released at WALK plus flashing hand plus solid hand. The fix is the slowest person's arrival minus the release time, rounded up. The 3D scene is Three.js with everything generated in code. The video reader samples 10 frames a second and looks for white, then blinking orange, then steady orange.

**Hardest part.** Telling the blinking hand from the countdown digits, which are the same color. Four vertical strips solve it.

**Likely questions**

1. *If the signal passes, is it really a problem?* The national checks are built around 3.5 and 3 feet per second. The manual says to consider slower speeds where slower people routinely cross, and the 2026 California edition names 2.8. The sample misses that one by 4.7 seconds.
2. *Does the video reader work on real footage?* It's been tested on generated footage with shake, grain and exposure drift, where it is right to a tenth of a second. It hasn't been tested on real signals yet. When it can't find a full cycle it says why, and tapping along is the fallback.
3. *Why not give everyone more time?* Longer WALK means longer waits for traffic and for people on the other crossings. So the app finds the smallest change, and the letter also asks about push buttons that add time and median islands.
