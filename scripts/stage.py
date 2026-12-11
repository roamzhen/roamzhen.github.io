"""Validate the public index and stage only files served by GitHub Pages."""
import argparse
import datetime
import json
import re
import shutil
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit


ROOT = Path(__file__).resolve().parents[1]
FILES = (
    ".nojekyll", "404.html", "index.html", "studio.css", "archive.css", "main.js", "scene.js", "room.js", "renderer.js", "model.js",
    "illustration.js", "atmosphere.js",
    "life.json", "portrait.png", "assets/workshop-diorama.webp", "assets/workshop-diorama-760.webp", "assets/workshop-diorama.glb", "assets/lingnan-sky.webp",
    "assets/roam-operator.webp", "assets/roam-operator.glb", "assets/vendor/three/LICENSE",
    "assets/vendor/three/build/three.core.js", "assets/vendor/three/build/three.webgpu.js",
    "assets/vendor/three/build/three.tsl.js",
    "assets/vendor/three/examples/jsm/loaders/GLTFLoader.js",
    "assets/vendor/three/examples/jsm/utils/BufferGeometryUtils.js",
    "assets/vendor/three/examples/jsm/utils/SkeletonUtils.js",
    "assets/vendor/three/examples/jsm/tsl/display/BloomNode.js",
    *(f"assets/window-{room}-{width}.webp" for room in ("works", "books", "spend", "trips") for width in (720, 1440)),
)
MONTH = re.compile(r"\d{4}-(?:0[1-9]|1[0-2])")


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


def validate(public):
    fields(public, ("updated", "period", "dispatch", "projects", "finance", "expenses", "trips"), "life.json")
    datetime.date.fromisoformat(public["updated"])
    month(public["period"])
    labels(public, ("dispatch",))
    for key in ("projects", "finance", "expenses", "trips"):
        if not isinstance(public[key], list):
            raise ValueError(f"{key}: expected an array")
    for project in public["projects"]:
        keys = ("title", "kind", "stage", "summary", "performance", "updated")
        fields(project, keys, "project")
        labels(project, ("title", "kind", "summary", "performance"))
        if type(project["stage"]) is not int or not 1 <= project["stage"] <= 4:
            raise ValueError("Project stages must be integers between 1 and 4")
        month(project["updated"])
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
        fields(trip, ("period", "region", "status", "note"), "trip")
        month(trip["period"])
        labels(trip, ("region", "note"))
        if trip["status"] not in ("计划", "已到访"):
            raise ValueError("Trips must be marked 计划 or 已到访")


class PreviewHandler(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, ".glb": "model/gltf-binary"}

    def send_head(self):
        route = unquote(urlsplit(self.path).path)
        relative = "index.html" if route == "/" else route[1:]
        source = ROOT / relative
        if relative not in FILES or not source.is_file() or not source.resolve().is_relative_to(ROOT):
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
    parser.add_argument("--serve", action="store_true", help="启动本机只读公开预览")
    parser.add_argument("--port", type=int, default=4173)
    args = parser.parse_args()
    if args.serve == (args.output is not None):
        parser.error("请指定发布输出目录或使用 --serve。")
    validate(json.loads((ROOT / "life.json").read_text(encoding="utf-8")))
    if args.serve:
        serve(args.port)
        return
    assets = [ROOT / filename for filename in FILES]
    for source in assets:
        if not source.is_file() or not source.resolve().is_relative_to(ROOT):
            raise ValueError(f"Missing or out-of-tree public file: {source}")
    args.output.mkdir(parents=True, exist_ok=True)
    if any(args.output.iterdir()):
        raise ValueError("Choose an empty staging directory")
    for filename, source in zip(FILES, assets):
        destination = args.output / filename
        destination.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(source, destination)
    print(f"Staged {len(FILES)} public files in {args.output}")


if __name__ == "__main__":
    main()
