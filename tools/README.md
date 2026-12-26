# Asset tools

These scripts made the files in `js/*-data.js`, `tex/`, `people/` and `trailer/`. The game does not need them. They are kept as a record and expect the original downloads in sibling folders (`../av`, `../car`, `../ph`), which are not in this repository.

| Script | Makes |
| --- | --- |
| `fbx.mjs`, `bake.mjs` | `people-data.js` from Microsoft Rocketbox models |
| `car.mjs` | `car-data.js` from the Khronos Car Concept model |
| `sky.mjs`, `tex.py` | `tex/` from Poly Haven downloads |
| `rockwav.mjs` | WAV files of the radio tracks: copy `rock.js` (the old synthesised rock tracks) to `rock.mjs`, then `node rockwav.mjs "$PWD/rock.mjs" out.wav 0` |
| `cdp.mjs` | Runs a script in headless Chrome on Windows, on the fast graphics card |
| `recv.py`, `mix.py`, `enc.sh` | Trailer: receives frames from `test/trailer.js`, masters the sound, encodes with ffmpeg |

The `.mjs` asset scripts need `npm install three@0.180 meshoptimizer`; the Python ones need numpy and Pillow.
