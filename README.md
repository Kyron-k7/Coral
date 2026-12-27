# Coral

A free-roam driving game in the browser, built with three.js. Start on the beach, take the dirt bike or any car you see, and drive a looping coast road past the beachfront hotels and through a city of skyscrapers, from morning to night.

![Driving through the city](docs/drive.jpg)

| | |
| --- | --- |
| ![Beachfront](docs/sunset.jpg) | ![Skyline](docs/skyline.jpg) |

Videos: [city drive](trailer/coral-city-drive.mp4), [trailer](trailer/coral-trailer.mp4).

## Run it

**Using an AI agent?** Give it the link to this repository and say "run this". [AGENTS.md](AGENTS.md) tells it what to do.

You need Python 3.8 or newer, a current Chrome or Edge, and an internet connection (three.js and the fonts load from the web). There is nothing to build or install.

```bash
git clone https://github.com/Kyron-k7/Coral.git coral
cd coral
./run.sh
```

On Windows without WSL, double-click `Play Coral.cmd` instead. On WSL, `./run.sh` opens the game in your Windows browser, so it uses the Windows graphics card.

The game opens in its own window. Close the window to stop it. To only serve it and open the address yourself, in any current browser: `./run.sh --serve 8123`.

Opening `index.html` directly does not work, because browsers block modules on `file://` pages.

## Controls

| Key | Does |
| --- | --- |
| W A S D | Walk, drive |
| Mouse | Look |
| E | Get in or out, interact |
| Shift | Run |
| Space | Jump, handbrake (with W: rev the engine) |
| C | Camera distance |
| H | Horn |
| M / N | Radio on or off / next song |
| T | Time of day |
| J | Start or stop the optional beach day |
| G | Drive the old road |
| R | Put the car back on the road |

## Graphics

Pick the quality on the start screen, or start with `CORAL=fast ./run.sh`, `CORAL=high ./run.sh` or `CORAL=ultra ./run.sh`.

| Setting | For |
| --- | --- |
| Fast | Built-in graphics |
| High | Most graphics cards |
| Ultra 4K | Strong graphics cards |

**Laptop with two graphics chips?** The launcher asks for the fast one. If the start screen still says the game runs on Intel graphics, go to Windows Settings, System, Display, Graphics, add your browser, choose High performance and restart the browser.

Measured in an automated test drive: about 80 fps on High at 1080p on a laptop with a fast NVIDIA graphics card, 40 to 50 fps on Fast at reduced resolution with built-in Intel graphics.

## What is where

| Path | Contents |
| --- | --- |
| `index.html` | Page, start screen, HUD |
| `js/main.js` | Rendering, controls, driving, traffic, camera, sound mix |
| `js/world.js`, `strip.js`, `metro.js`, `towers.js`, `palm.js`, `storm.js` | Land and road loop, beachfront, city, skyscrapers, palms, weather |
| `js/actors.js`, `body.js`, `citizens.js` | The player, walking and running, the people |
| `js/cars/`, `sedan.js` | Vehicles |
| `js/physics.js`, `smash.js`, `lib/rapier.mjs` | Physics and breakable things |
| `js/engine.js`, `sfx.js`, `dj.js`, `music/` | Engine sound, effects, radio |
| `js/*-data.js`, `scan/`, `tex/`, `people/` | Baked models, plants, surfaces, people |
| `test/` | Play tests and filming scripts, run from the browser console |
| `trailer/`, `docs/` | Videos, Blender scripts and pictures |
| `tools/` | How some assets were made (not needed to play) |

## Credits

See [CREDITS.md](CREDITS.md). The supercar and three of the songs are CC BY 4.0, so their credits must stay with the game.

The game's own code is under the [MIT licence](LICENSE). Downloaded assets keep their own licences.
