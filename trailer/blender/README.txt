Blender part of the Coral trailer.
1. The game exports the old road, the Marea and the plants to scene.json + data.bin.
2. build.py turns that into road.blend (finer road surface, wet materials, sunset sky, haze, rain).
3. shots.py animates and renders each shot. Every tyre is placed on the road surface under it; the body rides on springs.
