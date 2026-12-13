"""Local server for the switch comparison project.

Run:  python server.py   (or double-click start.bat)

Serves the project files and the /api/switches endpoint, which scans the
switches/ folder on every reload: a new folder is a new switch, with no
configuration. The server is needed because a browser opening index.html
from disk (file://) will not export a canvas with loaded images to PNG.
"""

import json
import sys
import webbrowser
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import quote, urlparse

ROOT = Path(__file__).resolve().parent
SWITCHES = ROOT / "switches"
IMG_EXT = {".png", ".jpg", ".jpeg", ".webp", ".svg", ".gif", ".avif"}
ROLE_KEYS = {
    "avatar": ("avatar", "awatar", "switch", "foto", "photo"),
    "chart": ("chart", "wykres", "graph", "force", "curve"),
}


def image_url(folder: Path, file: Path) -> str:
    version = int(file.stat().st_mtime)
    return f"switches/{quote(folder.name)}/{quote(file.name)}?v={version}"


def find_image(folder: Path, role: str, taken: set) -> Path | None:
    images = sorted(
        (p for p in folder.iterdir() if p.is_file() and p.suffix.lower() in IMG_EXT),
        key=lambda p: p.name.lower(),
    )
    for key in ROLE_KEYS[role]:
        for p in images:
            if p not in taken and key in p.stem.lower():
                return p
    return None


def read_switch(folder: Path) -> dict:
    item: dict = {}
    meta_file = folder / "switch.json"
    if meta_file.is_file():
        try:
            item.update(json.loads(meta_file.read_text(encoding="utf-8-sig")))
        except Exception as exc:  # one broken JSON must not break the whole list
            item["error"] = f"switch.json: {exc}"
    item["folder"] = folder.name
    item.setdefault("name", folder.name)
    item.setdefault("specs", {})

    taken: set = set()
    for role in ("avatar", "chart"):
        img = find_image(folder, role, taken)
        if img:
            taken.add(img)
        item[role] = image_url(folder, img) if img else None
    return item


def list_switches() -> list:
    if not SWITCHES.is_dir():
        return []
    items = [
        read_switch(d)
        for d in SWITCHES.iterdir()
        if d.is_dir() and not d.name.startswith((".", "_"))
    ]

    def sort_key(s):
        order = s.get("order")
        return (order if isinstance(order, (int, float)) else 1e9, str(s["name"]).lower())

    return sorted(items, key=sort_key)


class Handler(SimpleHTTPRequestHandler):
    def do_GET(self):
        if urlparse(self.path).path == "/api/switches":
            body = json.dumps(list_switches(), ensure_ascii=False).encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        super().do_GET()

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_message(self, fmt, *args):
        pass  # keep the console quiet


def main():
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8765
    handler = partial(Handler, directory=str(ROOT))
    for p in range(port, port + 20):
        try:
            server = ThreadingHTTPServer(("127.0.0.1", p), handler)
            break
        except OSError:
            continue
    else:
        sys.exit("No free port.")
    url = f"http://127.0.0.1:{server.server_port}/"
    print(f"Switch comparison: {url}  (Ctrl+C to stop)")
    if "--no-browser" not in sys.argv:
        webbrowser.open(url)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
