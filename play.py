"""Starts a small local server for Coral and opens the game in its own Chrome or Edge window, on the fast graphics card.

    python3 play.py               play
    python3 play.py --serve 8123  only serve, open the address yourself
Works on Windows, on WSL (the game opens in your Windows browser), on Linux and on macOS.
"""
import functools, http.server, os, pathlib, platform, shutil, subprocess, sys, tempfile, threading, time, webbrowser
ROOT = pathlib.Path(__file__).resolve().parent
WSL = 'microsoft' in platform.release().lower()


class H(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript', '.webp': 'image/webp', '.mp3': 'audio/mpeg'}
    def log_message(self, *a): pass
    def end_headers(self): self.send_header('Cache-Control', 'no-cache'); super().end_headers()


def browser():
    """Path of Chrome or Edge, or None."""
    apps = ('Google/Chrome/Application/chrome.exe', 'Microsoft/Edge/Application/msedge.exe')
    if os.name == 'nt': roots = [os.environ[v] for v in ('ProgramFiles', 'ProgramFiles(x86)', 'LOCALAPPDATA') if v in os.environ]
    elif WSL: roots = ['/mnt/c/Program Files', '/mnt/c/Program Files (x86)']
    else: return next((p for p in map(shutil.which, ('google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'microsoft-edge')) if p), None)
    return next((str(pathlib.Path(r) / a) for a in apps for r in roots if (pathlib.Path(r) / a).exists()), None)


def profile():
    """A browser profile of its own, so the graphics card setting applies even when the browser is already open."""
    if WSL:
        t = subprocess.run(['/mnt/c/Windows/System32/cmd.exe', '/c', 'echo %TEMP%'], capture_output=True, text=True, errors='replace', cwd='/mnt/c').stdout.strip()
        return t + '\\coral-play-wsl'
    return str(pathlib.Path(tempfile.gettempdir()) / 'coral-play')


def wait():
    try:
        while True: time.sleep(3600)
    except KeyboardInterrupt: pass


serve = '--serve' in sys.argv
port = next((int(a) for a in sys.argv[1:] if a.isdigit()), 8123 if serve else 0)
srv = http.server.ThreadingHTTPServer(('127.0.0.1', port), functools.partial(H, directory=str(ROOT)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
url = f'http://localhost:{srv.server_port}/' + ('?' + os.environ['CORAL'] if os.environ.get('CORAL') else '')
print(f'Coral is at {url}', flush=True)
exe = None if serve else browser()
if serve:
    print('Ctrl+C stops it.', flush=True); wait()
elif not exe:
    print('Opening your default browser. Ctrl+C stops the server.', flush=True); webbrowser.open(url); wait()
else:
    print('Close the game window to stop.', flush=True); t = time.time()
    subprocess.run([exe, '--force-high-performance-gpu', '--no-first-run', '--no-default-browser-check', '--start-maximized', f'--user-data-dir={profile()}', f'--app={url}', *os.environ.get('CORAL_FLAGS', '').split()], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    if time.time() - t < 5: print('The game opened in a window that was already running. Ctrl+C stops the server.', flush=True); wait()
