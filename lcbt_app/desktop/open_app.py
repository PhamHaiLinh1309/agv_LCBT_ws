"""Open LCBT from Ubuntu Desktop, starting the local monitor on demand."""

import http.client
from pathlib import Path
import shutil
import subprocess
import sys
import time

HERE = Path(__file__).resolve().parent
UNIT = "lcbt-agv.service"
URL = "http://127.0.0.1:8765/"


def ready():
    connection = http.client.HTTPConnection("127.0.0.1", 8765, timeout=0.4)
    try:
        connection.request("GET", "/health")
        response = connection.getresponse()
        if response.status != 200 or response.read(32) != b"lcbt-agv":
            raise RuntimeError("Cổng 8765 đang được một ứng dụng khác sử dụng.")
        return True
    except ConnectionRefusedError:
        return False
    finally:
        connection.close()


def start_monitor():
    # Reopen the managed service with current code after a git pull. Leave
    # a manually started monitor alone. The transient unit ends at logout.
    managed = subprocess.run(
        ["systemctl", "--user", "is-active", "--quiet", UNIT]
    ).returncode == 0
    if managed:
        subprocess.run(["systemctl", "--user", "restart", UNIT], check=True)
    elif not ready():
        subprocess.run([
            "systemd-run", "--user", "--collect", "--unit", UNIT,
            "/bin/bash", str(HERE / "run_server.sh"),
        ], check=True)
    deadline = time.monotonic() + 10
    while time.monotonic() < deadline:
        if ready():
            return
        time.sleep(0.15)
    raise RuntimeError("Máy chủ chưa sẵn sàng. Xem journalctl --user -u lcbt-agv.")


def main():
    try:
        start_monitor()
        browser = shutil.which("chromium") or shutil.which("chromium-browser")
        if browser:
            subprocess.Popen([browser, "--app=" + URL, "--start-maximized"])
        else:
            subprocess.run(["xdg-open", URL], check=True)
    except (OSError, RuntimeError, http.client.HTTPException, subprocess.CalledProcessError) as error:
        print(error, file=sys.stderr)
        if shutil.which("notify-send"):
            subprocess.run(["notify-send", "LCBT AGV", str(error)])
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
