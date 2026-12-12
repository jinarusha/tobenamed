# Scenery Hop

A little rabbit hops between passing fence posts, rooftops, road signs, water towers, trees, buoys and trams. The near scenery moves faster than the far scenery, so every landing changes the timing of the next leap.

Open `scenery-hop/index.html` in a browser. No installation, server, or network connection is needed.

## Play

- Pick Country Lane, Cherry Brook, Windmill Bay, Maple Line or Snowcap Lake. Each has its own music and two jump sequences.
- Choose **Let’s hop**, or **Practice** for four hops with unlimited chances. **Express ride** takes a different, faster route with tighter timing.
- Wait for the diamond on the next perch to enter the hollow ring, then tap the window or **Hop**. The ring, label, and button turn green when the jump is safe.
- A center landing earns a carrot and 100 points. Three carrots restore one heart. Other safe landings earn 60. Every three consecutive landings increases the multiplier, up to ×4.
- An early jump or a missed window costs one of three chances. Finish 12 to 18 hops depending on the route.
- Use the pause and sound buttons at the top. Switching tabs or rotating the screen pauses the ride.
- Best score and sound preference save locally when storage is available. The inline Conductor version keeps records only for its current session.

Canvas 2D combines moving platforms with original backdrops from `../arcade/scenery/seasons.jpg`. The game respects the device’s reduced-motion setting and plays music locally with Web Audio.

## Development

`core.js` contains deterministic timing, movement, scoring, and run rules. `scene.js` draws the scenery and character. `sound.js` synthesizes audio. `game.js` connects them to the interface.

```sh
node --test scenery-hop/core.test.cjs
node scenery-hop/scripts/build-artifact.cjs
```

The second command creates the self-contained preview at `.context/artifacts/scenery-hop/index.html`. It disables persistent storage for Conductor’s sandbox. The source game also tolerates unavailable storage and audio.
