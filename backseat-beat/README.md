# Backseat Beat

A tiny, one-tap game about lining up streetlights through a car window. Original Canvas 2D scenery and a synthesized Web Audio soundscape. No packages, network requests, or build step are needed to play.

Open `backseat-beat/index.html` in a browser, or from the repository root run `python3 -m http.server 8000` and visit `http://localhost:8000/backseat-beat/`.

## Play

- Select **Let’s ride**, then tap anywhere in the game window as a streetlight enters the sun sticker.
- Perfect taps earn 20 points, close taps earn 10. Five perfect taps restore one heart or grant 50 bonus points at full health. Every five consecutive hits raises the multiplier, up to ×4.
- Missing a light or tapping outside its timing window costs one of three hearts. Survive 60 seconds to reach sunset. The 14-second tutorial and **Practice full route** both let you play without losing hearts or changing records. Full practice is available after the tutorial or a failed ride.
- Use the pause and sound buttons at the top. Switching tabs or rotating the screen pauses the ride.
- Catch at least five lights to earn one stamp. Finish the ride for two. Coastal Blue unlocks at three stamps and After Hours at eight. Stamps stay in your collection.
- The seven routes range from 84 to 120 BPM. Start with Sunflower Hill for wider timing, then try the syncopated patterns at Red Canyon, Lavender Rise and Boardwalk.
- Best score, stamps, scenery, and sound preference save locally when browser storage is available. The Conductor preview keeps progress only for its current session.

## Development

`core.js` contains deterministic course generation, timing, scoring, and run rules. `scene.js` combines canvas layers with the illustrations in `../arcade/scenery/highway.jpg`. `sound.js` keeps the lights, percussion and music on the same beat. `game.js` connects controls and state.

Run gameplay checks with `node --test backseat-beat/core.test.cjs`. Build the self-contained Conductor preview with `node backseat-beat/scripts/build-artifact.cjs`.

The prototype has no ads, purchases, analytics, accounts, or backend. Monetization should follow playtesting the core interaction.
