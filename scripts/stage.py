"""Validate the public index and stage only files served by GitHub Pages."""
import argparse
import datetime
import hashlib
import json
import re
import shutil
import subprocess
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit


ROOT = Path(__file__).resolve().parents[1]
FILES = (
    "i18n.js", "archive.en.json", "postbox.js",
    "riverside.js", "river-mesh.js", "quay.js", "boats.js", "dial.js", "ledger.js", "globe-stand.js",
    "studio-gl.js", "studio-light.js", "studio-view.js", "studio-worker.js", "assets/riverside.webp",
    "archive-models.js", "exhibit.js", "accounts.js", "mechanism.js", "screening.js", "reading-desk.js", "atlas.css",
    ".nojekyll", "404.html", "index.html", "studio.css", "archive.css", "edition.css", "library.js", "main.js", "scene.js", "room.js", "renderer.js", "model.js",
    "illustration.js", "atmosphere.js", "travel-map.js", "travel-globe.js", "assets/travel-atlas.svg", "assets/travel-height.png",
    "life.json", "portrait.png", "assets/workshop-diorama.webp", "assets/workshop-diorama-760.webp", "assets/workshop-diorama.glb",
    "assets/roam-operator.webp", "assets/roam-operator.glb", "assets/vendor/three/LICENSE",
    "assets/vendor/three/build/three.core.js", "assets/vendor/three/build/three.webgpu.js",
    "assets/vendor/three/build/three.tsl.js",
    "assets/vendor/three/examples/jsm/loaders/GLTFLoader.js",
    "assets/vendor/three/examples/jsm/utils/BufferGeometryUtils.js",
    "assets/vendor/three/examples/jsm/utils/SkeletonUtils.js",
    "assets/vendor/three/examples/jsm/tsl/display/BloomNode.js",
    *(f"assets/window-{room}-{width}.webp" for room in ("works", "books", "spend", "milestones", "trips", "study", "mail") for width in (720, 1440)),
)
MONTH = re.compile(r"\d{4}-(?:0[1-9]|1[0-2])")
PUBLIC_PHOTO = re.compile(r"assets/(?:trips|projects)/[0-9a-f]{64}\.(?:jpg|png|webp)")


def fields(value, expected, path):
    if not isinstance(value, dict) or set(value) != set(expected):
        raise ValueError(f"{path}: expected only {', '.join(expected)}")


def month(value):
    if not isinstance(value, str) or not MONTH.fullmatch(value):
        raise ValueError("Report and archive months must use YYYY-MM")


def labels(entry, keys):
    for key in keys:
        if not isinstance(entry[key], str) or not entry[key].strip():
            raise ValueError(f"{key}: expected nonempty text")


def validate_trip_events(events):
    if not isinstance(events, list) or not events:
        raise ValueError("到访事件需要至少一条记录。")
    for event in events:
        keys = ("date", "place", "latitude", "longitude", "note")
        fields(event, keys, "trip event")
        labels(event, ("date", "place", "note"))
        if not MONTH.fullmatch(event["date"]):
            if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", event["date"]):
                raise ValueError("到访日期须为 YYYY-MM 或 YYYY-MM-DD。")
            datetime.date.fromisoformat(event["date"])
        for coordinate, limit in (("latitude", 90), ("longitude", 180)):
            value = event[coordinate]
            if type(value) not in (int, float) or not -limit <= value <= limit:
                raise ValueError(f"无效的到访坐标：{coordinate}")


def validate_detail(blocks, asset_folder):
    if not isinstance(blocks, list) or not blocks:
        raise ValueError("Detail must contain paragraphs or photos")
    for block in blocks:
        if isinstance(block, dict) and "text" in block:
            fields(block, ("text",), "detail paragraph")
            labels(block, ("text",))
        else:
            fields(block, ("src", "caption"), "detail photo")
            if (not isinstance(block["caption"], str) or not isinstance(block["src"], str)
                    or not PUBLIC_PHOTO.fullmatch(block["src"])
                    or not block["src"].startswith(f"assets/{asset_folder}/")):
                raise ValueError("Invalid public detail photo")


COLLECTIONS = {
    "milestones": ("公开里程碑", ("阶段目标", "进行中", "已达成", "阶段报告")),
    "study": ("公开书房", ("文章", "感悟")),
}


def validate(public):
    optional = [key for key in COLLECTIONS if key in public]
    fields(public, ("updated", "period", "dispatch", "projects", "finance", "expenses", "trips", *optional), "life.json")
    for key in optional:
        if not isinstance(public[key], list):
            raise ValueError(f"{key} 须为列表")
        for entry in public[key]:
            fields(entry, ("period", "kind", "title", "body"), key)
            labels(entry, ("period", "kind", "title", "body"))
            month(entry["period"])
            if entry["kind"] not in COLLECTIONS[key][1]:
                raise ValueError(f"{key} 栏目类型错误")
    datetime.date.fromisoformat(public["updated"])
    month(public["period"])
    labels(public, ("dispatch",))
    for key in ("projects", "finance", "expenses", "trips"):
        if not isinstance(public[key], list):
            raise ValueError(f"{key}: expected an array")
    for project in public["projects"]:
        keys = ("title", "kind", "stage", "summary", "performance", "updated")
        optional = ("gallery",) if isinstance(project, dict) and "gallery" in project else ()
        fields(project, (*keys, *optional), "project")
        labels(project, ("title", "kind", "summary", "performance"))
        if type(project["stage"]) is not int or not 1 <= project["stage"] <= 4:
            raise ValueError("Project stages must be integers between 1 and 4")
        month(project["updated"])
        if "gallery" in project:
            validate_detail(project["gallery"], "projects")
    for section in ("finance", "expenses"):
        periods = set()
        for report in public[section]:
            fields(report, ("period", "rows"), section)
            month(report["period"])
            if report["period"] in periods or not isinstance(report["rows"], list):
                raise ValueError(f"{section}: expected one array of rows per month")
            periods.add(report["period"])
            for item in report["rows"]:
                keys = ("category", "item", "status")
                fields(item, keys, section)
                labels(item, keys)
    for trip in public["trips"]:
        keys = ("period", "region", "status", "note")
        optional = tuple(key for key in ("detail", "events") if isinstance(trip, dict) and key in trip)
        fields(trip, (*keys, *optional), "trip")
        month(trip["period"])
        labels(trip, ("region", "note"))
        if trip["status"] not in ("计划", "已到访"):
            raise ValueError("Trips must be marked 计划 or 已到访")
        if "events" in trip:
            validate_trip_events(trip["events"])
        if "detail" in trip:
            validate_detail(trip["detail"], "trips")


def public_photos(public):
    return sorted({
        block["src"]
        for section, field in (("trips", "detail"), ("projects", "gallery"))
        for entry in public[section]
        for block in entry.get(field, [])
        if "src" in block
    })


def translations(public):
    """Never ship stale translations of records removed from the public archive."""
    english = json.loads((ROOT / "archive.en.json").read_text(encoding="utf-8"))
    active = {}

    def visit(value):
        if isinstance(value, dict):
            for item in value.values():
                visit(item)
        elif isinstance(value, list):
            for item in value:
                visit(item)
        elif isinstance(value, str) and value in english:
            active[value] = english[value]

    visit(public)
    return json.dumps(active, ensure_ascii=False).encode()


class PreviewHandler(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, ".glb": "model/gltf-binary"}

    def send_head(self):
        route = unquote(urlsplit(self.path).path)
        relative = "index.html" if route == "/" else route[1:]
        source = ROOT / relative
        if relative == "archive.en.json" and source.is_file() and source.resolve() == source:
            from io import BytesIO
            payload = translations(json.loads((ROOT / "life.json").read_bytes()))
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(payload)))
            self.end_headers()
            return BytesIO(payload)
        allowed = relative in FILES
        if not allowed and PUBLIC_PHOTO.fullmatch(relative):
            public = json.loads((ROOT / "life.json").read_bytes())
            allowed = relative in public_photos(public)
        if not allowed or not source.is_file() or source.resolve() != source:
            self.send_error(404)
            return None
        return super().send_head()

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


def serve(port):
    handler = partial(PreviewHandler, directory=ROOT)
    with ThreadingHTTPServer(("127.0.0.1", port), handler) as server:
        print(f"公开预览 http://127.0.0.1:{server.server_port}/#now", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path, nargs="?")
    parser.add_argument("--previews", action="store_true", help="用 cwebp 为公开项目 PNG 生成阅读版")
    parser.add_argument("--serve", action="store_true", help="启动本机只读公开预览")
    parser.add_argument("--port", type=int, default=4173)
    args = parser.parse_args()
    if args.previews and (args.serve or not shutil.which("cwebp")):
        parser.error("--previews 需要发布输出目录和 cwebp。")
    if args.serve == (args.output is not None):
        parser.error("请指定发布输出目录或使用 --serve。")
    public_bytes = (ROOT / "life.json").read_bytes()
    public = json.loads(public_bytes)
    validate(public)
    if args.serve:
        serve(args.port)
        return
    photos = public_photos(public)
    files = (*FILES, *photos)
    assets = [ROOT / filename for filename in files]
    for source in assets:
        if not source.is_file() or source.resolve() != source:
            raise ValueError(f"Missing or out-of-tree public file: {source}")
    for name in photos:
        source = ROOT / name
        if hashlib.sha256(source.read_bytes()).hexdigest() != source.stem:
            raise ValueError(f"Public photo changed after import: {name}")
    args.output.mkdir(parents=True, exist_ok=True)
    if any(args.output.iterdir()):
        raise ValueError("Choose an empty staging directory")
    for filename, source in zip(files, assets):
        destination = args.output / filename
        destination.parent.mkdir(parents=True, exist_ok=True)
        if filename == "life.json":
            destination.write_bytes(public_bytes)
        elif filename == "archive.en.json":
            destination.write_bytes(translations(public))
        else:
            shutil.copyfile(source, destination)
    previews = 0
    if args.previews:
        # Convert only the hash-verified public copies. The gallery keeps the originals.
        for name in photos:
            if name.startswith("assets/projects/") and name.endswith(".png"):
                original = args.output / name
                subprocess.run(["cwebp", "-quiet", "-metadata", "none", "-q", "82",
                                str(original), "-o", str(original.with_suffix(".preview.webp"))], check=True)
                previews += 1
        index = args.output / "index.html"
        html = index.read_text(encoding="utf-8")
        index.write_text(html.replace("<html ", "<html data-previews ", 1), encoding="utf-8")
    print(f"Staged {len(files)+previews} public files in {args.output}")


if __name__ == "__main__":
    main()
