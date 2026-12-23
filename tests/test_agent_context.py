"""Exercise the configured Codex commands in a temporary Git worktree."""

import json
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
HOOKS = json.loads((ROOT / ".codex/hooks.json").read_text())["hooks"]


class ContextTest(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory(prefix="AGV test ")
        self.addCleanup(temp.cleanup)
        self.repo = Path(temp.name)
        subprocess.run(["git", "init", "-q"], cwd=self.repo, check=True)
        (self.repo / "scripts").mkdir()
        shutil.copy(ROOT / "scripts/agent_context.py", self.repo / "scripts")
        self.note = self.repo / "docs/agent/PROGRESS.md"
        self.note.parent.mkdir(parents=True)
        self.note.write_text("Đang thử")
        self.file = self.repo / "đã sửa.md"
        self.file.write_text("initial")
        (self.repo / ".gitignore").write_text("__pycache__/\n*.log\n")
        subprocess.run(["git", "add", "."], cwd=self.repo, check=True)
        self.file.write_text("dirty")

    def hook(self, event, **extra):
        payload = dict(hook_event_name=event, session_id="session", turn_id="turn")
        command = HOOKS[event][0]["hooks"][0]["command"]
        output = subprocess.check_output(
            ["sh", "-c", command], cwd=self.note.parent,
            input=json.dumps({**payload, **extra}), text=True, timeout=5,
        )
        return json.loads(output)

    def test_load_on_compaction(self):
        result = self.hook("SessionStart", source="compact")
        self.assertIn("Đang thử", result["hookSpecificOutput"]["additionalContext"])

    def test_existing_diff_and_ignored_log(self):
        self.assertEqual(self.hook("UserPromptSubmit"), {})
        (self.repo / "test.log").write_text("ignored")
        self.assertEqual(self.hook("Stop"), {})

    def test_edit_dirty_file_and_continue_only_once(self):
        self.hook("UserPromptSubmit")
        self.file.write_text("new edit")
        self.assertEqual(self.hook("Stop")["decision"], "block")
        self.hook("UserPromptSubmit", turn_id="retry")
        self.file.unlink()
        self.assertEqual(self.hook("Stop", turn_id="retry", stop_hook_active=True), {})

    def test_new_file_requires_handoff(self):
        self.hook("UserPromptSubmit")
        (self.repo / "new.md").touch()
        self.assertEqual(self.hook("Stop")["decision"], "block")

    def test_updated_handoff(self):
        self.hook("UserPromptSubmit")
        self.file.unlink()
        self.note.write_text("Đã thử xong")
        self.assertEqual(self.hook("Stop"), {})

    def test_oversized_note(self):
        self.hook("UserPromptSubmit")
        self.note.write_text("x" * 2001)
        self.assertEqual(self.hook("Stop")["decision"], "block")
        self.assertNotIn("hookSpecificOutput", self.hook("SessionStart"))

    def test_no_baseline(self):
        self.assertEqual(self.hook("Stop"), {})

    def test_read_only_with_preexisting_missing_note(self):
        self.note.unlink()
        self.hook("UserPromptSubmit")
        self.assertEqual(self.hook("Stop"), {})
