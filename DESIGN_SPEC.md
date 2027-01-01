# Design spec

## Why the first version wasn't enough

It was a flat diagram with 15 controls around it. It explained the problem. It didn't make anyone feel it, and a judge could close the tab after one loop.

## Core mechanic

Cross the street as someone else, in first person, at their real walking speed, against the real signal. One click from load: **Cross as the person with a walker**. Faster people pass you, the countdown runs out ahead of you, and the cars get their green while you are still in the lane. Then add the seconds and cross again.

## Supporting pieces

1. An overview of the same street, where dragging the signal timing changes who is caught.
2. Clocking a real signal, by tapping along or from a phone video.
3. A letter to the city with the numbers.

Cut: median island, four number steppers, the speed switch, the separate list of people.

## Tokens

| Role | Value |
|---|---|
| Background | `#ECE8DD` concrete |
| Surface | `#FFFDF7` paper |
| Text | `#16181A` asphalt ink |
| Muted text | `#5C584E` |
| Accent | `#FF7A1A` signal orange |
| Error | `#B3261E` |

Type: Overpass, drawn from US road sign lettering, and Overpass Mono for times. Radius: 4px everywhere. Surfaces are flat with 1px borders and no shadows. Left aligned. One primary action per zone.

The scene is dusk on a mid-block crossing, lit by low sun and headlights. All geometry is procedural. Units are feet, so the street is to scale.
