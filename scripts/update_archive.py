"""Merge the local Markdown manuscript into the public life.json."""
import argparse
import datetime
import fcntl
import hashlib
import json
import os
import re
import sys
import tempfile
from pathlib import Path
from urllib.parse import unquote
from zoneinfo import ZoneInfo

sys.dont_write_bytecode = True
from stage import COLLECTIONS, ROOT, validate

MANUSCRIPT = ROOT.parents[1] / "workspace" / "叶记经营所" / "公开档案.md"
SECTIONS = ("本期近况", "项目", "财务", "开销", "旅途")
PROJECT_COLUMNS = ("项目", "类型", "阶段", "公开近况", "已验证的结果", "更新月份")
REPORT_COLUMNS = ("分类", "公开说明", "状态")
TRIP_COLUMNS = ("月份", "地区", "状态", "公开记录")
EVENT_COLUMNS = ("日期", "地点", "纬度", "经度", "事件")
STAGES = ("设定", "样件", "内部可玩", "公开试玩")


def headings(text, marker):
    intro, *parts = re.split(rf"(?m)^{marker}[ \t]+([^\n]+)\n?", text)
    return intro.strip(), [(title.strip(), body.strip()) for title, body in zip(parts[::2], parts[1::2])]


def table_cells(line):
    if not line.startswith("|"):
        raise ValueError("每行表格需要以竖线开头。")
    content = line[1:]
    matches = list(re.finditer(r"((?:\\[\\|]|[^\\|]|\\(?![\\|]))*)\|", content))
    if not matches or matches[-1].end() != len(content):
        raise ValueError("每行表格需要以竖线结尾，正文里的竖线请写成 \\|。")
    return tuple(re.sub(r"\\([\\|])", r"\1", match[1].strip()) for match in matches)


def table(text, columns, location):
    try:
        lines = [table_cells(line.strip()) for line in text.splitlines() if line.strip()]
        if len(lines) < 2:
            raise ValueError("缺少表头或分隔线。")
        header, divider, *rows = lines
        if header != columns or len(divider) != len(columns) or any(
            not re.fullmatch(r":?-{3,}:?", cell) for cell in divider
        ):
            raise ValueError("请保留原来的表头和分隔线。")
        if any(len(row) != len(columns) or not all(row) for row in rows):
            raise ValueError("请填写每一列，正文里的竖线请写成 \\|。")
        return rows
    except ValueError as error:
        raise ValueError(f"{location}：{error}") from error


def reports(text, section):
    intro, months = headings(text, "###")
    if intro:
        raise ValueError(f"{section}：请把表格放在月份标题下。")
    return [
        {"period": month, "rows": [
            {"category": category, "item": item, "status": status}
            for category, item, status in table(body, REPORT_COLUMNS, f"{section} {month}")
        ]}
        for month, body in months
    ]


def read_archive(text, updated):
    _, sections = headings(text, "##")
    content = dict(sections)
    if len(sections) != len(SECTIONS) or set(content) != set(SECTIONS):
        raise ValueError("请保留本期近况、项目、财务、开销和旅途五个二级标题，各出现一次。")
    period, _, dispatch = content["本期近况"].partition("\n")
    date = re.fullmatch(r"月份\s*[:：]\s*(\d{4}-\d{2})", period.strip())
    if not date or not dispatch.strip():
        raise ValueError("本期近况需要一行「月份：YYYY-MM」和一段近况正文。")

    projects = []
    for title, kind, stage, summary, performance, month in table(content["项目"], PROJECT_COLUMNS, "项目"):
        if stage not in STAGES:
            raise ValueError(f"项目「{title}」的阶段应为{'、'.join(STAGES)}之一。")
        projects.append({"title": title, "kind": kind, "stage": STAGES.index(stage) + 1,
                         "summary": summary, "performance": performance, "updated": month})

    candidate = {
        "updated": updated,
        "period": date[1],
        "dispatch": dispatch.strip(),
        "projects": projects,
        "finance": reports(content["财务"], "财务"),
        "expenses": reports(content["开销"], "开销"),
        "trips": [{"period": month, "region": region, "status": status, "note": note}
                  for month, region, status, note in table(content["旅途"], TRIP_COLUMNS, "旅途")],
    }
    validate(candidate)
    return candidate


def photo_bytes(source):
    if source.resolve() != source or not source.is_file():
        raise ValueError(f"配图必须是公开素材目录中的普通文件：{source.name}")
    data = source.read_bytes()
    suffix = source.suffix.lower()
    if suffix in (".jpg", ".jpeg") and data.startswith(b"\xff\xd8\xff"):
        return data, "jpg"
    if suffix == ".png" and data.startswith(b"\x89PNG\r\n\x1a\n"):
        return data, "png"
    if suffix == ".webp" and data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return data, "webp"
    raise ValueError(f"只接受 JPEG、PNG 或 WebP 照片：{source.name}")


def detail_blocks(body, directory, photos, photo_folder="公开旅途照片", asset_folder="trips"):
    blocks = []
    paragraph = []
    for raw in (*body.splitlines(), ""):
        line = raw.strip()
        if not line or line.startswith("!["):
            if paragraph:
                blocks.append({"text": "\n".join(paragraph)})
                paragraph.clear()
        if line.startswith("!["):
            match = re.fullmatch(r"!\[([^\]]*)\]\((.+)\)", line)
            if not match:
                raise ValueError(f"请把每张图片单独写成 ![图注]({photo_folder}/文件名)。")
            reference = unquote(match[2].strip().removeprefix("<").removesuffix(">"))
            folder, _, filename = reference.partition("/")
            if folder != photo_folder or not re.fullmatch(r"[^/\\\x00]+", filename) or filename.startswith("."):
                raise ValueError(f"配图只能引用{photo_folder}/文件名。")
            source = directory / folder / filename
            data, extension = photo_bytes(source)
            path = f"assets/{asset_folder}/{hashlib.sha256(data).hexdigest()}.{extension}"
            photos[path] = source
            blocks.append({"src": path, "caption": match[1].strip()})
        elif line:
            paragraph.append(line)
    return blocks


def import_project_gallery(candidate, current, source, photos):
    projects = candidate["projects"]
    if source.resolve() != source:
        raise ValueError("项目配图.md 必须是底稿同目录的普通文件。")
    if not source.exists():
        galleries = {project["title"]: project["gallery"] for project in current["projects"] if "gallery" in project}
        for project in projects:
            if project["title"] in galleries:
                project["gallery"] = galleries[project["title"]]
        return
    intro, sections = headings(source.read_text(encoding="utf-8-sig"), "##")
    if intro and intro != "# 项目配图":
        raise ValueError("项目配图.md 每节用「## 项目名称」开头。")
    seen = set()
    for title, body in sections:
        matches = [project for project in projects if project["title"] == title]
        if len(matches) != 1 or title in seen:
            raise ValueError(f"项目配图标题须唯一匹配项目：{title}")
        seen.add(title)
        blocks = detail_blocks(body, source.parent, photos, "项目配图", "projects")
        if blocks:
            matches[0]["gallery"] = blocks


def import_trip_details(candidate, current, source):
    photos = {}
    by_key = {}
    for trip in candidate["trips"]:
        by_key.setdefault((trip["period"], trip["region"]), []).append(trip)
    if source.resolve() != source:
        raise ValueError("旅途详情.md 必须是底稿同目录的普通文件。")
    if not source.exists():
        for trip in current["trips"]:
            matches = by_key.get((trip["period"], trip["region"]), [])
            if len(matches) == 1:
                for field in ("detail", "events"):
                    if field in trip:
                        matches[0][field] = trip[field]
        return photos

    intro, details = headings(source.read_text(encoding="utf-8-sig"), "##")
    if intro and not re.fullmatch(r"#[ \t]+[^\n]+", intro):
        raise ValueError("旅途详情.md 可选一个一级标题，每条详情从「## YYYY-MM 地区」开始。")
    seen = set()
    for title, body in details:
        parts = title.split(maxsplit=1)
        key = tuple(parts)
        matches = by_key.get(key, [])
        if len(matches) != 1 or key in seen:
            raise ValueError(f"旅途详情标题须唯一匹配一条摘要：{title}")
        seen.add(key)
        try:
            text, sections = headings(body, "###")
            if sections and [name for name, _ in sections] != ["到访事件"]:
                raise ValueError("请使用一个「### 到访事件」小节填写地图记录。")
            blocks = detail_blocks(text, source.parent, photos)
            if sections:
                rows = table(sections[0][1], EVENT_COLUMNS, "到访事件")
                if rows:
                    matches[0]["events"] = [
                        {"date": date, "place": place, "latitude": float(lat), "longitude": float(lon), "note": note}
                        for date, place, lat, lon, note in rows
                    ]
        except (ValueError, OSError) as error:
            raise ValueError(f"{title}：{error}") from error
        if blocks:
            matches[0]["detail"] = blocks
    return photos


def replace_bytes(path, data, mode):
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as output:
        temporary = Path(output.name)
        try:
            output.write(data)
            output.flush()
            os.fsync(output.fileno())
            os.fchmod(output.fileno(), mode)
            os.replace(temporary, path)
        finally:
            temporary.unlink(missing_ok=True)


def read_collection(source, name, kinds):
    if source.resolve() != source or not source.is_file():
        raise ValueError(f"{name}.md 须为普通文件")
    intro, sections = headings(source.read_text(encoding="utf-8-sig"), "##")
    if intro != "# " + name:
        raise ValueError(f"请保留一级标题 # {name}")
    records = []
    for heading, body in sections:
        parts = heading.split(maxsplit=2)
        if len(parts) != 3 or parts[1] not in kinds or not body:
            raise ValueError(f"{name}：每条请写 ## YYYY-MM 类型 标题 和非空正文，类型可选 {'、'.join(kinds)}")
        period, kind, title = parts
        records.append(dict(period=period, kind=kind, title=title, body=body))
    return sorted(records, key=lambda item: item["period"], reverse=True)


def merge(manuscript, preview):
    manuscript = manuscript.expanduser().resolve()
    if ROOT in manuscript.parents:
        raise ValueError("Markdown 底稿需要放在网站仓库外。")
    public_file = ROOT / "life.json"
    with (manuscript.parent / ".archive.lock").open("a") as lock:
        fcntl.flock(lock.fileno(), fcntl.LOCK_EX)
        current = json.loads(public_file.read_text(encoding="utf-8"))
        candidate = read_archive(manuscript.read_text(encoding="utf-8-sig"), current["updated"])
        photos = import_trip_details(candidate, current, manuscript.with_name("旅途详情.md"))
        import_project_gallery(candidate, current, manuscript.with_name("项目配图.md"), photos)
        for key, (name, kinds) in COLLECTIONS.items():
            source = manuscript.with_name(name + ".md")
            if source.exists() or source.is_symlink():
                candidate[key] = read_collection(source, name, kinds)
            elif key in current:
                candidate[key] = current[key]
        validate(candidate)
        changes = [label for key, label in zip(
            ("period", "dispatch", "projects", "finance", "expenses", "trips"),
            ("本期月份", "本期近况", *SECTIONS[1:]),
        ) if candidate[key] != current[key]]
        changes.extend(name for key, (name, _) in COLLECTIONS.items() if candidate.get(key) != current.get(key))
        if not preview:
            for name, source in photos.items():
                destination = ROOT / name
                if destination.resolve() != destination:
                    raise ValueError("网站照片目录或文件不能是符号链接。")
                data, _ = photo_bytes(source)
                if hashlib.sha256(data).hexdigest() != destination.stem:
                    raise ValueError(f"照片在合入期间有改动，请重试：{source.name}")
                if not destination.exists() or destination.read_bytes() != data:
                    destination.parent.mkdir(parents=True, exist_ok=True)
                    replace_bytes(destination, data, 0o644)
        if changes and not preview:
            candidate["updated"] = datetime.datetime.now(ZoneInfo("Asia/Shanghai")).date().isoformat()
            data = (json.dumps(candidate, ensure_ascii=False, indent=2) + "\n").encode("utf-8")
            replace_bytes(public_file, data, public_file.stat().st_mode & 0o777)
        return changes


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("manuscript", nargs="?", type=Path, default=MANUSCRIPT)
    parser.add_argument("--preview", action="store_true", help="列出改动，保留当前公开档案")
    args = parser.parse_args()
    try:
        changes = merge(args.manuscript, args.preview)
    except (OSError, ValueError, KeyError, TypeError) as error:
        parser.exit(1, str(error) + "\n")
    if changes:
        print(("将合入 " if args.preview else "已合入 ") + "、".join(changes))
    else:
        print("公开档案已是最新。")


if __name__ == "__main__":
    main()
