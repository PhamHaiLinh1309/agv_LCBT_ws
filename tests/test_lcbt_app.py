"""Check the app in a temporary home and on a dynamic loopback port."""

from http.client import HTTPConnection
from http.server import ThreadingHTTPServer
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import tempfile
import threading
import unittest
from unittest.mock import patch

from lcbt_app import ros_monitor, server
from lcbt_app.desktop import install, open_app


class MonitorTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.http = ThreadingHTTPServer((server.HOST, 0), server.Handler)
        cls.thread = threading.Thread(target=cls.http.serve_forever)
        cls.thread.start()

    @classmethod
    def tearDownClass(cls):
        cls.http.shutdown()
        cls.http.server_close()
        cls.thread.join()

    def request(self, url, expected=200, **headers):
        client = HTTPConnection(server.HOST, self.http.server_port, timeout=3)
        try:
            client.request("GET", url, headers=headers)
            response = client.getresponse()
            self.assertEqual(response.status, expected, url)
            return response.read()
        finally:
            client.close()

    def test_app_and_assets(self):
        self.assertNotIn(b"<html data-monitor", (server.WEB / "index.html").read_bytes())
        html = self.request("/")
        self.assertIn(b"<html data-monitor", html)
        self.assertEqual(self.request("/agv-selector.html"), html)
        self.assertEqual(self.request("/health"), b"lcbt-agv")
        assets = re.findall(r'(?:href|src)="([^"]+)"', html.decode())
        self.assertIn("js/app.js", assets)
        for asset in assets:
            self.assertEqual(self.request("/" + asset), (server.WEB / asset).read_bytes())

    def test_only_local_app_files(self):
        self.request("/", 403, Host="example.org")
        for path in ("/server.py", "/assets/../server.py", "/js/../index.html", "/css/"):
            self.request(path, 404)

    def test_ros_snapshot_and_map_version(self):
        with patch.dict(ros_monitor.samples, clear=True):
            state = json.loads(self.request("/state"))
            self.assertNotIn("scan", state)
            self.assertNotIn("map", state)
            self.assertIn("system", state)
            self.assertIn("ports", state)
            ros_monitor.record("map", {"cells": "AA==", "w": 1, "h": 1})
            data = json.loads(self.request("/state"))["map"]
            self.assertNotIn("cells", data)
            self.assertEqual(self.request("/grid?" + data["version"]), b"AA==")
            self.request("/grid?outdated", 404)


class DesktopTests(unittest.TestCase):
    def test_install_twice(self):
        with tempfile.TemporaryDirectory() as home:
            root = Path(home)
            folder = root / "Bàn làm việc"
            with patch.dict(os.environ, HOME=home, XDG_DATA_HOME=str(root / "data")), \
                    patch.object(install, "desktop_directory", return_value=folder), \
                    patch.object(install.shutil, "which", return_value=None), patch("builtins.print"):
                install.install()
                install.install()
            shortcut = folder / install.FILENAME
            menu = root / "data/applications" / install.FILENAME
            self.assertEqual(menu.read_bytes(), shortcut.read_bytes())
            self.assertTrue(os.access(shortcut, os.X_OK))
            self.assertIn(str(install.HERE / "open_app.py"), menu.read_text())
            if shutil.which("desktop-file-validate"):
                subprocess.run(["desktop-file-validate", shortcut], check=True)

    def test_open_after_server_is_ready(self):
        for active, operation in [(True, "restart"), (False, "systemd-run")]:
            with self.subTest(active=active), patch.object(open_app, "ready", side_effect=[False, True]), \
                    patch.object(open_app.shutil, "which", return_value=None), \
                    patch.object(open_app.subprocess, "run") as run:
                run.return_value.returncode = 0 if active else 3
                self.assertEqual(open_app.main(), 0)
                self.assertIn(operation, run.call_args_list[1].args[0])
                self.assertEqual(run.call_args.args[0], ["xdg-open", open_app.URL])

    def test_manual_monitor_is_reused(self):
        with patch.object(open_app, "ready", return_value=True), \
                patch.object(open_app.subprocess, "run") as run:
            run.return_value.returncode = 3
            open_app.start_monitor()
            run.assert_called_once()


if __name__ == "__main__":
    unittest.main()
