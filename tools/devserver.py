"""Local dev server for Poopman Surfer: like `python -m http.server`, but tells the browser never to cache,
so every reload picks up the latest JS/CSS. Usage: python tools/devserver.py [port]

Dev-only extra: POST /__save?name=<file>.jpg[&dir=renders] saves the request body into assets/thumbs/ (or renders/) (used to capture
card thumbnails for the arcade homepage straight from the game's canvas). Only listens on 127.0.0.1."""
import http.server, sys, os, re
from urllib.parse import urlparse, parse_qs

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))

class NoCache(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store, must-revalidate')
        super().end_headers()

    def do_POST(self):
        u = urlparse(self.path)
        name = (parse_qs(u.query).get('name') or [''])[0]
        folder = (parse_qs(u.query).get('dir') or ['thumbs'])[0]
        if u.path != '/__save' or folder not in ('thumbs', 'renders') or not re.fullmatch(r'[a-z0-9-]+\.(jpg|png|webp)', name):
            self.send_error(400); return
        data = self.rfile.read(int(self.headers.get('Content-Length', 0)))
        # thumbs ship with the site; renders are review pictures and stay out of git
        out = os.path.join(ROOT, 'assets', 'thumbs') if folder == 'thumbs' else os.path.join(ROOT, 'renders')
        os.makedirs(out, exist_ok=True)
        with open(os.path.join(out, name), 'wb') as f: f.write(data)
        self.send_response(200); self.end_headers(); self.wfile.write(b'saved')

os.chdir(ROOT)
port = int(sys.argv[1]) if len(sys.argv) > 1 else 8765
http.server.ThreadingHTTPServer(('127.0.0.1', port), NoCache).serve_forever()
