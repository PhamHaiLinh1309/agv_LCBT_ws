"""Install the app entry for this Ubuntu user. No root or running GUI required."""

import os
from pathlib import Path
import shutil
import subprocess

HERE = Path(__file__).resolve().parent
FILENAME = "lcbt-agv.desktop"


def desktop_directory():
    if shutil.which("xdg-user-dir"):
        result = subprocess.run(["xdg-user-dir", "DESKTOP"], capture_output=True, text=True)
        if not result.returncode and result.stdout.strip():
            path = Path(result.stdout.strip())
            # XDG uses $HOME when the desktop directory is disabled.
            return path if path != Path.home() else None
    return Path.home() / "Desktop"


def install():
    data_home = Path(os.environ.get("XDG_DATA_HOME") or Path.home() / ".local/share")
    launcher = str(HERE / "open_app.py")
    for char in ('\\', '"', '$', '`'):
        launcher = launcher.replace(char, '\\' + char)
    launcher = launcher.replace('\\', '\\\\').replace('%', '%%')
    icon = str(HERE.parent / "web/assets/utc.png").replace('\\', '\\\\')
    template = (HERE / (FILENAME + ".in")).read_text(encoding="utf-8")
    entry = template.replace("@LAUNCHER@", launcher).replace("@LOGO@", icon)

    menu = data_home / "applications" / FILENAME
    menu.parent.mkdir(parents=True, exist_ok=True)
    menu.write_text(entry, encoding="utf-8")
    print("Đã thêm LCBT AGV vào menu ứng dụng:", menu)

    folder = desktop_directory()
    if folder is None:
        print("Desktop đang tắt. Mở LCBT AGV từ menu ứng dụng.")
        return
    folder.mkdir(parents=True, exist_ok=True)
    shortcut = folder / FILENAME
    shortcut.write_text(entry, encoding="utf-8")
    shortcut.chmod(0o755)
    print("Đã tạo biểu tượng:", shortcut)
    if not shutil.which("gio") or subprocess.run(
        ["gio", "set", str(shortcut), "metadata::trusted", "true"],
        stderr=subprocess.DEVNULL,
    ).returncode:
        print("Nếu Ubuntu hỏi, nhấn chuột phải vào biểu tượng và chọn Allow Launching.")


if __name__ == "__main__":
    install()
