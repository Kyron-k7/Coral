# Coral

A free-roam driving game in the browser, built with three.js. Walk out of the beach house, get into any car you see, and drive a looping coast road past the shop, over the bridge, through the city and down to the beach and the club.

![Driving through the city](docs/drive.jpg)

| | |
| --- | --- |
| ![Skyline](docs/skyline.jpg) | ![Sunset](docs/sunset.jpg) |
| ![Coral Club](docs/club.jpg) | [Watch the 40-second trailer](trailer/coral-trailer.mp4) |

## Run it

You need Python 3, a current Chrome, Edge or Firefox, and an internet connection (three.js and the fonts load from the web). There is nothing to build or install.

```bash
git clone <your repository URL> coral
cd coral
./run.sh
```

Open <http://localhost:8123>. On WSL the same address works in your Windows browser. For another port: `./run.sh 9000`.

Opening `index.html` directly does not work, because browsers block modules on `file://` pages.

## Controls

| Key | Does |
| --- | --- |
| W A S D or arrows | Walk, drive |
| Mouse | Look |
| E | Get in or out, interact |
| Shift | Run |
| Space | Jump, handbrake |
| C | Camera distance |
| H | Horn |
| M / N | Radio on or off / next song |
| T | Afternoon, sunset, night |
| J | Start or stop the optional beach day |
| R | Put the car back on the road |

To take a car out of traffic, step onto the road: it stops for you. Touch screens get a stick and a button.

## Graphics

Pick the quality on the start screen, or add it to the address: `?fast`, `?high` or `?ultra`.

| Setting | For | Notes |
| --- | --- | --- |
| Fast | Built-in graphics | Lower resolution, lighter effects |
| High | Most graphics cards | Full window resolution |
| Ultra 4K | Strong graphics cards | Draws at about 3840 × 2160 on any screen |

**Laptop with two graphics chips?** Windows often gives the browser the weaker one. Go to Settings, System, Display, Graphics, add your browser, choose High performance, then restart the browser. The start screen says so if the game is on Intel graphics.

Measured on a laptop with a fast NVIDIA graphics card at Ultra 4K: 18 to 22 ms a frame outdoors (about 45 to 55 fps), 29 ms in the club.

## What is where

| Path | Contents |
| --- | --- |
| `index.html` | Page, start screen, HUD |
| `js/main.js` | Rendering, controls, driving, traffic, missions, camera, sound mix |
| `js/world.js` | Terrain, road loop, tunnels, buildings, plants, water |
| `js/actors.js` | People, cars, wheels, bike, tiger |
| `js/engine.js` | Engine sound |
| `js/rock.js` | The radio: two original rock tracks, played by synthesised guitars, bass and drums |
| `js/util.js` | Shared helpers, photo loading |
| `js/car-data.js`, `js/people-data.js` | Baked 3D models |
| `tex/`, `people/` | Sky, surface and people images |
| `trailer/`, `docs/` | Video and pictures |
| `test/` | Play-test and trailer scripts |
| `tools/` | How the assets were made (not needed to play), see `tools/README.md` |

## Test

Start the game, open the browser console on the start screen, and run one of these. Reload the page between tests.

```js
(await import('/test/roam.js')).lap(1, 1)    // one lap of the loop; read the result with (await import('/test/roam.js')).L
(await import('/test/roam.js')).jack()       // takes cars from traffic
(await import('/test/bot.js')).default       // plays the whole beach day
(await import('/test/perf.js')).default      // frame times in six places
```

## Credits

See [CREDITS.md](CREDITS.md). The supercar's CC BY 4.0 licence requires its credit line to stay with the game.
