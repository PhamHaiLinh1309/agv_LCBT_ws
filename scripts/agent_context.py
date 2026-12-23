"""Load the handoff and request one Codex follow-up if an edit lacks one."""

import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
PROGRESS = ROOT / "docs/agent/PROGRESS.md"
LIMIT = 2000


def git(*args):
    return subprocess.check_output(["git", *args], cwd=ROOT)


def handoff():
    if not PROGRESS.is_file() or PROGRESS.resolve() != PROGRESS:
        return ""
    with PROGRESS.open(encoding="utf-8") as stream:
        return stream.read(LIMIT + 1)


def snapshot(note):
    # File metadata also detects edits to already dirty and untracked files.
    # Avoid reading the contents of unrelated files or large recordings.
    digest = hashlib.sha256()
    paths = git("ls-files", "-z", "--cached", "--others", "--exclude-standard")
    for name in sorted(paths.split(b"\0")):
        if not name:
            continue
        path = ROOT / os.fsdecode(name)
        if path == PROGRESS:
            continue
        try:
            st = path.lstat()
        except FileNotFoundError:
            continue
        digest.update(name + b"\0")
        digest.update(f"{st.st_mode}:{st.st_size}:{st.st_mtime_ns}\n".encode())
    return {
        "files": digest.hexdigest(),
        "progress": hashlib.sha256(note.encode()).hexdigest(),
    }


def handle(event):
    kind = event["hook_event_name"]
    if kind == "SessionStart":
        note = handoff()
        if not note.strip() or len(note) > LIMIT:
            return {"systemMessage": "Kiểm tra lại docs/agent/PROGRESS.md."}
        return {"hookSpecificOutput": {
            "hookEventName": kind,
            "additionalContext": "Bàn giao từ docs/agent/PROGRESS.md, đối chiếu với Git trước khi sửa.\n" + note,
        }}

    if kind not in ("UserPromptSubmit", "Stop") or event.get("permission_mode") == "plan":
        return {}
    # One small local record per active session. Never persist the prompt or chat.
    session = hashlib.sha256(event["session_id"].encode()).hexdigest()
    cache = Path(os.fsdecode(git("rev-parse", "--absolute-git-dir").rstrip(b"\n")))
    state = cache / ("agv-context-" + session)
    turn = event["turn_id"]
    record = json.loads(state.read_text()) if state.exists() else {}
    if kind == "UserPromptSubmit":
        if record.get("turn") != turn:
            state.write_text(json.dumps({"turn": turn, "before": snapshot(handoff())}))
        return {}

    if record.get("turn") != turn:
        return {}
    state.unlink()
    if event.get("stop_hook_active"):
        return {}
    before = record["before"]
    note = handoff()
    after = snapshot(note)
    if before == after:
        return {}
    if not note.strip() or len(note) > LIMIT:
        return {
            "decision": "block",
            "reason": (
                "Kiểm tra docs/agent/PROGRESS.md bằng python3 scripts/check_repository_docs.py. "
                "Nếu lỗi do thay đổi của bạn và được phép ghi, sửa trước khi bàn giao."
            ),
        }
    if before["progress"] == after["progress"]:
        return {
            "decision": "block",
            "reason": (
                "Workspace đã đổi. Nếu có sửa đổi của bạn và được phép ghi, "
                "hãy cập nhật docs/agent/PROGRESS.md theo AGENTS.md, chạy "
                "python3 scripts/check_repository_docs.py và git diff --check "
                "rồi bàn giao. Bỏ qua nếu chỉ có thay đổi bên ngoài."
            ),
        }
    return {}


if __name__ == "__main__":
    try:
        print(json.dumps(handle(json.load(sys.stdin)), ensure_ascii=False))
    except (OSError, ValueError, KeyError, subprocess.CalledProcessError) as error:
        print(json.dumps({"systemMessage": f"AGV context hook: {error}"}))
