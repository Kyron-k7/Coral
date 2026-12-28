# Coral

A free-roam driving game in the browser, built with three.js. Start on the beach, take the dirt bike or any car you see, and drive a looping coast road past the beachfront hotels and through a city of skyscrapers, from morning to night.

![Driving through the city](docs/drive.jpg)

| | |
| --- | --- |
| ![Beachfront](docs/sunset.jpg) | ![Skyline](docs/skyline.jpg) |

Videos: [city drive](trailer/coral-city-drive.mp4), [trailer](trailer/coral-trailer.mp4).

## Run it

You need Python 3.8 or newer, a current Chrome or Edge, and an internet connection (three.js and the fonts load from the web). There is nothing to build.

**Using an AI agent?** Give it the link to this repository and say "run this". [AGENTS.md](AGENTS.md) tells it what to do.

### Windows

1. Install Python from [python.org](https://www.python.org/downloads/). If the installer offers **Add Python to PATH**, turn it on.
2. On this page, click **Code**, then **Download ZIP**. Right-click the downloaded file and choose **Extract All**.
3. Open the extracted folder and double-click `Play Coral.cmd`. Windows may ask before it runs a downloaded file.
4. Press **Play** when the button appears.

If you use git, this does the same in a terminal:

```powershell
git clone https://github.com/Kyron-k7/Coral.git coral
cd coral
python play.py
```

### Linux

1. Install git and Python if you do not have them. On Ubuntu or Debian: `sudo apt install git python3`.
2. Install Chrome, Chromium or Edge. Without one of these, the game opens in your default browser.
3. Get the game and start it:

   ```bash
   git clone https://github.com/Kyron-k7/Coral.git coral
   cd coral
   ./run.sh
   ```

4. Press **Play** when the button appears.

The same commands work on WSL, where the game opens in your Windows browser and uses the Windows graphics card. On macOS they open the game in your default browser.

### Good to know

- The first start can take about a minute.
- The game usually opens in its own window. Close that window to stop it. If it opened in your normal browser instead, press Ctrl+C in the terminal.
- To only serve the game and open the address yourself, use `./run.sh --serve 8123`, or `python play.py --serve 8123` on Windows.
- Opening `index.html` directly does not work, because browsers block modules on `file://` pages.
- If it is slow, choose **Fast** on the start screen.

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

Pick the quality on the start screen, or, on Linux, macOS and WSL, start with `CORAL=fast ./run.sh`, `CORAL=high ./run.sh` or `CORAL=ultra ./run.sh`.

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
