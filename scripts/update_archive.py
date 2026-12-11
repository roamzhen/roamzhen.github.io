"""Merge the local Markdown manuscript into the public life.json."""
import argparse
import datetime
import fcntl
import json
import os
import re
import sys
import tempfile
from pathlib import Path
from zoneinfo import ZoneInfo

sys.dont_write_bytecode = True
from stage import ROOT, validate

MANUSCRIPT = ROOT.parents[1] / "workspace" / "叶记经营所" / "公开档案.md"
SECTIONS = ("本期近况", "项目", "财务", "开销", "旅途")
PROJECT_COLUMNS = ("项目", "类型", "阶段", "公开近况", "已验证的结果", "更新月份")
REPORT_COLUMNS = ("分类", "公开说明", "状态")
TRIP_COLUMNS = ("月份", "地区", "状态", "公开记录")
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


def merge(manuscript, preview):
    manuscript = manuscript.expanduser().resolve()
    if ROOT in manuscript.parents:
        raise ValueError("Markdown 底稿需要放在网站仓库外。")
    public_file = ROOT / "life.json"
    with (manuscript.parent / ".archive.lock").open("a") as lock:
        fcntl.flock(lock.fileno(), fcntl.LOCK_EX)
        current = json.loads(public_file.read_text(encoding="utf-8"))
        candidate = read_archive(manuscript.read_text(encoding="utf-8-sig"), current["updated"])
        changes = [label for key, label in zip(
            ("period", "dispatch", "projects", "finance", "expenses", "trips"),
            ("本期月份", "本期近况", *SECTIONS[1:]),
        ) if candidate[key] != current[key]]
        if changes and not preview:
            candidate["updated"] = datetime.datetime.now(ZoneInfo("Asia/Shanghai")).date().isoformat()
            with tempfile.NamedTemporaryFile(mode="w", encoding="utf-8", dir=ROOT, delete=False) as output:
                temporary = Path(output.name)
                try:
                    json.dump(candidate, output, ensure_ascii=False, indent=2)
                    output.write("\n")
                    output.flush()
                    os.fsync(output.fileno())
                    os.fchmod(output.fileno(), public_file.stat().st_mode & 0o777)
                    os.replace(temporary, public_file)
                finally:
                    temporary.unlink(missing_ok=True)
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
