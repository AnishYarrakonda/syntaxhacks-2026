# Demo script and brief

Target 1:45. The limit is 3:00. Record the browser tab with its sound on, at 1440 x 900 or larger. Reload right before you start.

| Time | Do this | Say this |
|---|---|---|
| 0:00 | Page open. Press the orange "Cross as the person with a walker" button. | This is a crosswalk. I'm about to cross it as someone who uses a walker. |
| 0:05 | The walk sign lights. Press "Step off". | Same signal as everyone else. Their speed, in real time. |
| 0:10 | Keep walking. Say nothing until people have passed you. | Everybody's ahead of me already. |
| 0:16 | Keep walking. | Signals are usually timed for three and a half feet a second. The average person with a walker does about two. |
| 0:26 | The countdown nears zero. | The countdown's almost out, and I still have more than a lane to go. |
| 0:33 | The light turns green. You stop and turn to face a driver. Stop talking for three seconds. | (Let the horn land.) |
| 0:38 | Result card is up. | And this signal passes all three national timing checks. |
| 0:43 | Press "Back to the street". Drag the white grip between "Walk" and "Flashing hand" left and right. | From above, I can change the signal and see who gets caught. |
| 0:52 | Press "Undo" if it shows, then "Add 9 s for everyone". Let it play. | Or ask for the fewest extra seconds that get everybody across. Nine. |
| 1:02 | Press "Clock a real crosswalk", then "Try a sample video". | For a crosswalk near you, tap along with the signal or give it a phone video. This clip is computer-made, with camera shake added. |
| 1:11 | Press "Read the signal". It takes a few seconds. | White is the walk sign. Orange is the hand, and there's the blinking. |
| 1:18 | Press "Use these times", then "See who makes it". | Six seconds of walk, thirteen flashing. On this street that catches four out of five people. |
| 1:28 | Scroll down slowly. | Then it checks the signal manual and writes the letter to your city, with your numbers in it. |
| 1:38 | Scroll back to the top. | I'm Anish, and this is Curb to Curb. Go cross your street at someone else's speed. |

Step 0:43: after dragging, put the grip back at 7 s, or reload before step 0:52, so the button says 9.

## One-page brief

**What it does.** Puts you in a crosswalk at someone else's walking speed, shows who a signal leaves in the road, finds the fewest seconds that fix it, and turns a real signal's timing into a letter.

**How it works.** Position is speed times the seconds since stepping off. Cars are released at WALK plus flashing hand plus solid hand. The fix is the slowest person's arrival minus the release time, rounded up. The 3D scene is Three.js with everything generated in code. The video reader samples 10 frames a second and looks for white, then blinking orange, then steady orange.

**Hardest part.** Telling the blinking hand from the countdown digits, which are the same color. Four vertical strips solve it.

**Likely questions**

1. *If the signal passes, is it really a problem?* The national checks are built around 3.5 and 3 feet per second. The manual says to consider slower speeds where slower people routinely cross, and the 2026 California edition names 2.8. The sample misses that one by 4.7 seconds.
2. *Does the video reader work on real footage?* It's been tested on generated footage with shake, grain and exposure drift, where it is right to a tenth of a second. It hasn't been tested on real signals yet. When it can't find a full cycle it says why, and tapping along is the fallback.
3. *Why not give everyone more time?* Longer WALK means longer waits for traffic and for people on the other crossings. So the app finds the smallest change, and the letter also asks about push buttons that add time and median islands.
