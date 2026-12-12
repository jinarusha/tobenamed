# One More Drop

Race a raindrop down a car window. Each ride follows a different course.

Open `one-more-drop/index.html` directly in Chrome, Safari, Firefox, or Edge. No installation, network connection, or build step is required. Alternatively, from the repository root:

```sh
python3 -m http.server 4173 --bind 127.0.0.1
```

Then visit http://127.0.0.1:4173/one-more-drop/.

## Play

- Tap a lane or drag anywhere in the window. Slide left or right in portrait. In landscape the drops move across the window, so slide up or down.
- Collect beads to grow. Golden beads add three size. A bigger drop slides faster.
- Chains increase the score multiplier at 6, 12, and 18 consecutive catches. Every eight consecutive catches trigger a 2.5-second magnet that pulls in nearby beads. A gap of more than 1.45 seconds breaks the chain.
- Dry patches remove up to four size and break the chain. They never end the ride outright.
- Reach size 24 before the sill to win the first ride. Exceed the goal by 12 or 24 for two or three stars.
- Choose Blue Hour, Fern Valley, Cape Light, Night River or Polar Sound. Follow the dots for a reliable path to the sill. Each route has its own melody and pattern of beads. Beat Polar Sound to open ride six, then keep winning to unlock new variations.
- Use the pause and sound buttons at the top. Switching apps or rotating the screen pauses the ride.

Personal best, unlocked rides, and sound preference are saved locally when storage is available. The game remains playable with storage disabled. Audio starts only after user interaction. Canvas 2D draws the beads and scenery with backgrounds from `../arcade/scenery/rain.jpg`. Web Audio synthesizes the music and merge sounds. There are no remote assets or dependencies. Reduced-motion preferences suppress decorative animation and merge sparkles.

The route list remembers your last selection and shows your best score for each ride.

## Validation

```sh
node --test one-more-drop/core.test.cjs
```

The simulation is separate from rendering and covers course generation, playable routes, scoring, collisions, finish/retry behavior, bounds, and chains.

To rebuild the self-contained Conductor preview, run `node one-more-drop/scripts/build-preview.cjs`. It writes `.context/artifacts/one-more-drop/index.html`. The preview keeps records only during that session because Conductor's artifact sandbox blocks persistent storage.

This is a playable prototype, not a monetized release. It has no ads, purchases, analytics, accounts, or network requests. Retention and acquisition economics still need testing with real players before investing in monetization or native packaging.
