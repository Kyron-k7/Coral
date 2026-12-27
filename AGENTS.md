# Instructions for AI agents

Coral is a driving game that runs in the browser. It is plain HTML and JavaScript with a small Python server. **There is nothing to install or build**: no npm, no pip packages, no API keys, no environment file.

If the user says something like "run this" or "set this up", do the steps below for them. Do not hand them the steps to do themselves.

## 1. Check what is needed

- Python 3.8 or newer: `python3 --version` (on Windows: `python --version`)
- Google Chrome or Microsoft Edge
- An internet connection: three.js and the fonts load from the web
- About 400 MB of free disk space

If one is missing, tell the user which one and ask before installing it.

## 2. Get the game

Skip this if you are already in the project folder.

```bash
git clone https://github.com/Kyron-k7/Coral.git coral
cd coral
```

The download is about 210 MB, so allow a few minutes.

## 3. Start it

The command keeps running while the game is open, so **run it in the background**.

| System | Command |
| --- | --- |
| Linux, macOS, WSL | `./run.sh` |
| Windows | `python play.py` |

It picks a free port, prints `Coral is at http://localhost:PORT/` and opens the game in its own window. On WSL the window opens in Windows. If neither Chrome nor Edge is found in the usual place, it opens the default browser.

**No screen, or you want to use your own browser tool?** Serve it without opening a window, then open the address:

```bash
python3 play.py --serve 8123
```

If that port is taken, use another number.

## 4. Check that it works

With the port it printed, these should both answer 200:

```bash
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:PORT/
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:PORT/js/main.js
```

In a browser, the game is ready when the `#play` button appears. The first start can take about a minute, so wait before calling it broken. It needs WebGL 2, so a browser without graphics support is not a fair test.

## 5. Tell the user

Keep it short: the game is open, press **Play**, and these are the main keys.

- **W A S D** walk and drive, **mouse** looks around
- **E** gets in or out of any vehicle
- **Shift** runs, **Space** jumps or pulls the handbrake
- **N** next song, **T** time of day, **R** puts the car back on the road

To stop, close the game window. With `--serve`, stop the server process you started.

## If something goes wrong

| Problem | Do this |
| --- | --- |
| Slow or choppy | Choose **Fast** on the start screen, or open the address with `?fast` (also `?high`, `?ultra`) |
| Start screen says it runs on Intel graphics on a laptop with two graphics chips | See "Graphics" in `README.md`. It is a Windows setting, so let the user change it |
| Stuck on "Loading" | Check the internet connection and the browser console. `cdn.jsdelivr.net` must be reachable |
| Blank page from a `file://` address | Do not open `index.html` directly. Start the server |
| `Address already in use` | Use another port with `--serve` |
| `./run.sh: Permission denied` | `python3 play.py` does the same |

Do not run several copies at once. The game uses the graphics card heavily.

## Changing the code

- There is no build step: edit a file and reload the page.
- `README.md` lists what each file does. Start with `js/main.js`.
- Do not hand-edit `js/*-data.js` or `lib/`. They are generated or third-party files.
- Check a changed file with `node --check` if Node is available, then start the game and drive a little.
- `test/` holds scripts to run in the browser console. They are optional and there is no test command.
- Keep `CREDITS.md`, `LICENSE`, `people/LICENSE.txt`, `lib/rapier-LICENSE.txt` and the credit text on the start screen. The asset licences require them.
