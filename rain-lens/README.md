# Rain Lens

Rain Lens is a one-tap music game set in the back seat on a rainy night. Start with Lakeside, a 72-second ride with wide gaps between lights. Finish it to open Underpass, a 40-second ride with quicker pairs. Clear Underpass to reach Daybreak, a 48-second coastal route with syncopated keys and quick runs of lights.

Forest Mist and Neon River are available from the start. Forest Mist has a relaxed pulse at 72 BPM over 40 seconds. Neon River runs at 108 BPM and packs 44 lights into just under 36 seconds. The first three distinct postcards earn the arcade star.

Open `index.html` in a browser. The game runs locally with no install or server.

- Tap the glass when a light crosses the drop. A thin ring shows the catch window.
- Each catch chimes and pulls in a bead. On the third catch, the drop spills and a new instrument enters the arrangement. Passing lights leave saved beads in the drop.
- **Drift** gives you wider timing and a quiet ride. Switch to **Precision** from the route screen for tighter timing, a score, and a personal best for each route.
- Finishing a route saves its postcard and opens **Window Seat** for that route. Window Seat loops the ride with music and rain.
- Tap the pause button to take a break. Use the sound button to mute the game. The browser saves your postcards, precision scores, and preferences locally.

The scenery in `assets/blue-hour.jpg` and `assets/underpass.jpg` was created with the built-in ImageGen tool. Forest Mist and Neon River use the shared `../arcade/scenery/rain.jpg` image sheet. Daybreak shares the coastal photograph from `../rain-lens-astra/assets/coast.jpg`. The moving lights, beads, and refraction are drawn on canvas. The routes in `rides.js` specify both the lamp charts and the harmonies used by the browser synth.

<details>
<summary>Lakeside scenery prompt</summary>

Create a wide cinematic landscape background for the indie game Rain Lens. Naturalistic moody film still, side-on view across a wet rural road toward a lake and soft layers of mountains and fir trees at rainy blue hour. The camera is looking directly sideways at the landscape from a low back-seat eye level, with the road running flat from left to right along the very bottom, never receding toward a vanishing point. Layered distant silhouettes, deep petrol blue and ink navy, a soft teal overcast sky, and a little dim cool light reflected in the asphalt. The middle is low contrast and softly out of focus so crisp moving game elements can be layered over it. Wide panoramic composition, subtle fine film grain, restrained cinematic exposure with visible shadow detail. Exterior scenery only. No people, cars, car frame, railings, raindrops on glass, streetlights, signs, prominent points of light, typography, logos, or interface. Landscape 16:9.

</details>

<details>
<summary>Underpass scenery prompt</summary>

Create a wide cinematic background asset for Rain Lens, a quiet interactive music game seen from a car's back seat. A low side-on view of a rain-soaked urban underpass at night, straight across a wet road toward broad concrete columns and the recessed wall of a bridge. The wet road runs horizontally across the bottom quarter. The camera faces squarely across the road, as in a side-scrolling game; the road never converges toward a central vanishing point. Naturalistic moody film still, dark slate, muted moss and graphite, with subtle warm amber bounce grazing the ceiling and wet asphalt. Let the concrete catch soft patches of reflected light and give the scene a little air and grain, like an actual place. Keep the central third low contrast, dark and open so glowing game objects will be easy to read over it. No visible individual light sources, strong hotspots, people, cars, signs, lettering, frame, markings on the glass, or interface. Wide landscape 16:9.

</details>
