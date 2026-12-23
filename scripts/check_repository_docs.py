"""Check the small, shared set of agent documents using only Python 3."""

import re
from urllib.parse import unquote, urlsplit

from agent_context import LIMIT, PROGRESS, ROOT

AGENT = ROOT / "docs/agent"
REQUIRED = [
    ROOT / "AGENTS.md", ROOT / "README.md", PROGRESS,
    *(AGENT / name for name in ("README.md", "REPO_MAP.md", "COMMANDS.md", "DATA_POLICY.md")),
]
HEADINGS = ("Hiện tại", "Đã làm", "Kiểm chứng", "Còn mở và bước tiếp")


def check(path):
    label = path.relative_to(ROOT)
    if not path.is_file():
        yield f"Thiếu {label}"
        return
    text = path.read_text(encoding="utf-8")
    if not text.strip():
        yield f"{label} trống"
    if path == PROGRESS:
        if len(text) > LIMIT:
            yield f"{label} vượt {LIMIT} ký tự"
        for title in HEADINGS:
            section = re.search(rf"^## {title}\n(.*?)(?=^## |\Z)", text, re.M | re.S)
            if not section or not section[1].strip():
                yield f"{label} thiếu nội dung mục {title}"
    fenced = False
    for line_no, line in enumerate(text.splitlines(), 1):
        if line.lstrip().startswith("```"):
            fenced = not fenced
        if fenced:
            continue
        for target in re.findall(r"\[[^\]]+\]\(([^)]+)\)", line):
            url = urlsplit(target)
            if url.scheme or url.netloc or not url.path:
                continue
            if not (path.parent / unquote(url.path)).exists():
                yield f"{label}:{line_no} liên kết hỏng {target}"
    if fenced:
        yield f"{label} chưa đóng khối mã"


if __name__ == "__main__":
    errors = [error for path in REQUIRED for error in check(path)]
    if errors:
        raise SystemExit("\n".join(errors))
    print(f"OK · {len(REQUIRED)} tài liệu · bàn giao {len(PROGRESS.read_text(encoding='utf-8'))}/{LIMIT} ký tự")
