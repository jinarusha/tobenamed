# Backseat Arcade

Five games about watching the world go by through a car window. [Play Backseat Arcade](https://jinarusha.github.io/tobenamed/) or open [index.html](index.html) in a browser. Everything runs locally, including the music, artwork and fonts.

One version works on phones, tablets and computers. Tap or click a cover to play, or choose **Long Drive** to visit all five games. On a keyboard, use the arrows to pick a game and Enter to start. To switch games, use the back arrow or the browser’s Back button. Sound and pause are on the car door in Daydream and at the top of the screen in Classic.

**Both portrait and landscape work.** Portrait leaves a long trail to follow in One More Drop. Turn the phone sideways to see more of the road in Scenery Hop. Daydream keeps going through a turn. A timed Classic round pauses so you can adjust your grip before resuming.

## Take it on the road

Put the folder on any static web host, such as GitHub Pages, Netlify or Cloudflare Pages. There is nothing to build. On first visit, the arcade saves all five games on the device and keeps playing with no signal.

Tap the phone icon on the menu to add it to the home screen. Android and desktop Chrome or Edge show an install button. On iPhone and iPad, the card explains how to add it from the Share menu. The home-screen copy opens full screen with its own icon. A long press on the Android icon offers Long Drive as a shortcut.

The phone icon appears only when the browser can install the page. Opening `index.html` straight from a folder still plays, but it can't be installed or saved for offline play because browsers allow that only over `https://` or `localhost`. To try it locally, run `npx serve` or `python3 -m http.server` in this folder.

After changing any game file, run `node tools/offline.cjs` before publishing. It refreshes the file list in `sw.js` and stamps a new version. Installed copies download the update in the background and switch to it the next time they open. `node tools/offline.cjs --check` fails if you forget. The icons in `arcade/icons/` come from `tools/icons.cjs`, which paints them with the menu's pixel brush.

itch.io can host the same folder as an HTML game. Pages there run inside an itch.io frame, so offer your own address too if you want people to install it.

## Daydream

Daydream is the default. Nothing costs you a life or ends your ride. Play as much as you like, or put the controls down and watch the scenery drift by. Choose **[Long Drive](https://jinarusha.github.io/tobenamed/#long-drive)** to travel through all five games and all 26 views in a continuous loop.

| Game | A little thing to try |
| --- | --- |
| [Scenery Hop](https://jinarusha.github.io/tobenamed/#daydream/scenery-hop) | Tap for one hop. Hold to sail over the rooftops on a dandelion. Slide up or down to steer. Gather lights to make little birds follow you. The gold ring marks where you’ll land when you let go. |
| [Backseat Beat](https://jinarusha.github.io/tobenamed/#daydream/backseat-beat) | Tap two bells together for a chord, or sweep across all six. On a wide phone the bells run along the bottom of the window. Listen for two echoes. |
| [One More Drop](https://jinarusha.github.io/tobenamed/#daydream/one-more-drop) | Tap a bead to follow it or drag to steer. Fill eight pearls to pull in nearby drops. Each catch waters the garden. Tap the flowers or brush them with your drop to play them. |
| [Rain Lens](https://jinarusha.github.io/tobenamed/#daydream/rain-lens) | Draw in the mist with your finger. Return to the little star and lift when the outline glows. Tap the glass to blow a round bubble. Tap a bubble to pop it. |
| [Coast Rush](https://jinarusha.github.io/tobenamed/#daydream/rain-lens-astra) | Follow the gold spark, or hold the glass as the lamps pass. The **Star chart** lets you choose any of 24 pictures. A little star marks each one you’ve finished. Pick up an unfinished drawing whenever you like. |

Every minute, a new landscape and song fade in. Keep playing through the four-second dissolve. Your drawing, flowers, notes, glide or constellation will carry over. Pausing stops the timer.

Tap the name on the car door to choose a view or set the interval for all five games to 15, 30, 45, 60, 90, 120 or 180 seconds. **Stay here** holds the current view for this game. Swipe the name or tap the buttons beside it to change views in a second. Tap the paper plane to send it flying across the window. Each game remembers your last view and whether you pinned it. Long Drive starts fresh each time and waits up to six extra seconds for you to finish a gesture before switching games.

The sliders on the door adjust music, road and weather noise, and play sounds independently. Sound starts with a user gesture. The operating system’s reduced motion setting turns off scenery pans, particles and several other effects.

## Photo album

Tap the camera while playing Daydream. The ride keeps moving. Tap the small print that appears or choose **Album** from the pause menu to see your pictures. The photo icon on the arcade menu opens the same album.

Swipe a photo or use the arrows to leaf through up to 24 photos. You can add a caption or play the music and game notes from up to eight seconds before the shot. The album saves the scene and notes locally in your browser when storage is available. The inline preview keeps them for the current session. No microphone or device camera is used.

Both Daydream and Classic have play buttons next to the scenery choices. Turn sound on to sample a song without changing your ride.

## Classic

Choose **Classic** at the top of the picker to play the scored games. The scenery changes partway through each round. Your selected route still determines the music, timing and score. Leaving a game ends the current round.

Select the scenery name in any game to see its routes, music, difficulty or length, and personal records. Swipe the name or use the arrows beside it to preview the next available route.

The collection has 26 named routes. Each has a distinct soundtrack played by Web Audio. New landscapes are available immediately in every game. The original stamp rewards in Backseat Beat and postcard unlocks in Rain Lens still work.

### Earn all five arcade stars

Open **Records** to check your scores and stars. Scores, unlocks and settings are stored in the current browser when storage is available. Each game also has its own start screen and instructions.

| Game | How to play | Star goal |
| --- | --- | --- |
| [Scenery Hop](scenery-hop/) | Tap as the diamond enters the ring. Center three jumps to restore a heart. Try Express for a faster route. | Finish a route outside practice |
| [Backseat Beat](backseat-beat/) | Tap as the ring closes around the sun. The yellow strip marks perfect timing. Five perfect taps refill a heart or earn bonus points. | Reach sunset outside practice |
| [One More Drop](one-more-drop/) | Tap a lane or drag to steer. Slide sideways in portrait and up or down in landscape. Collect gold, avoid red patches and chain eight catches to activate the magnet. | Reach the size goal plus 24 |
| [Rain Lens](rain-lens/) | Tap to catch lights and bring in new instruments. In Drift you can hold to catch several in a row. Precision scores individual taps. | Collect any three different postcards |
| [Coast Rush](rain-lens-astra/) | Tap as the light meets the lens. Start holding as soon as the gold prompt appears and keep holding until the trail clears. | Complete all four gold trails in one sprint |

## Collection notes

Coast Rush grew from the short game on `rain-lens-astra`. Its tap-and-hold charts differ from the longer adaptive arrangements in Rain Lens. Rain Lens shares the coast photograph on the Daybreak route.

`arcade/routes.js` provides the Classic route list and crops the 20 landscape paintings in `arcade/scenery/`. The five image sheets were generated with ImageGen. Canvas layers add moving perches, weather, road markings, lights and glass effects. `arcade/music.js` plays 21 original compositions. Rain Lens uses the five adaptive scores in `rain-lens/rides.js` and `rain-lens/sound.js`. Keep the game folders together with `arcade/` when copying the collection.

The picker draws its own pixel art in `arcade/art.js`. In Daydream, `arcade/daydream.js` runs the ride and loads each game's interactions from its own `daydream.js`. The five games share a window, weather effects and Web Audio mixer. In Classic the picker loads one game at a time in an iframe. `arcade/game.js` connects that game to the picker for navigation, sound and records. Each game can still run from its own index page. The bundled Jersey 10 and Space Grotesk fonts are licensed under the SIL Open Font License. License files are in `arcade/`.

## Verification

Run the simulation tests with Node.js.

```sh
node --test */core.test.cjs
```

The browser checks need Google Chrome and Playwright Core. They use a deterministic frame clock. Daydream covers each interaction, pauses, music, saved settings, reduced motion, automatic changes during play, pinned views, a 26-stop tour, and saving and reopening the album. Classic plays through all 26 routes and checks scenery changes, saved records, unlocks and stars.

```sh
npm install --prefix .context/tmp --no-save playwright-core
NODE_PATH=.context/tmp/node_modules node tests/daydream.cjs
NODE_PATH=.context/tmp/node_modules node tests/arcade.cjs
NODE_PATH=.context/tmp/node_modules node tests/mobile.cjs
NODE_PATH=.context/tmp/node_modules node tests/offline.cjs
```

The mobile check sends touch events, switches views and photos with swipes, checks tap targets and rotates every game mid-ride. To run the Classic suite in WebKit as well, install its Playwright browser locally.

```sh
export PLAYWRIGHT_BROWSERS_PATH="$PWD/.context/tmp/webkit-bin"
.context/tmp/node_modules/.bin/playwright-core install webkit
NODE_PATH=.context/tmp/node_modules node tests/arcade.cjs --webkit
```

The offline check serves the game under `/tobenamed/` to match GitHub Pages and confirms that Chrome can install it. It then switches the network off, plays every Daydream game, Long Drive and each Classic game, and checks that an update takes over at the next launch. It also tests the install card on Android and iPhone.
