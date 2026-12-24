"""Check the app in a temporary home and on a dynamic loopback port."""

from http.client import HTTPConnection
from http.server import ThreadingHTTPServer
import json
import math
import os
from pathlib import Path
import re
import shutil
import subprocess
import tempfile
import threading
from types import SimpleNamespace
import unittest
from unittest.mock import patch

from lcbt_app import ros_monitor, server, system_info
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

    def test_manual_read_only_route(self):
        with patch.object(server.gamepad, "snapshot", return_value={"status": "offline"}):
            self.assertEqual(json.loads(self.request("/manual")), {"status": "offline"})
            self.request("/manual", 403, Host="example.org")
            self.request("/manual/events", 403, Host="example.org")
            self.request("/drive", 404)

    def test_manual_stream_sends_successive_snapshots(self):
        samples = [{"status": "connected"}, {"status": "offline"}]
        client = HTTPConnection(server.HOST, self.http.server_port, timeout=3)
        self.addCleanup(client.close)
        with patch.object(server.gamepad, "snapshot", side_effect=[*samples, ConnectionResetError()]):
            client.request("GET", "/manual/events")
            response = client.getresponse()
            self.assertEqual(response.status, 200)
            self.assertEqual(response.getheader("Content-Type"), "text/event-stream")
            self.assertEqual(response.getheader("Cache-Control"), "no-store")
            for sample in samples:
                self.assertEqual(response.readline(), b"data: " + json.dumps(sample).encode() + b"\n")
                self.assertEqual(response.readline(), b"\n")
            self.assertEqual(response.read(), b"")

    def test_manual_reuses_connection_with_fresh_data(self):
        client = HTTPConnection(server.HOST, self.http.server_port, timeout=3)
        self.addCleanup(client.close)
        client.connect()
        connection = client.sock
        samples = [{"status": "connected"}, {"status": "offline"}]
        with patch.object(server.gamepad, "snapshot", side_effect=samples):
            for sample in samples:
                client.request("GET", "/manual")
                response = client.getresponse()
                self.assertEqual(response.status, 200)
                self.assertEqual(response.getheader("Cache-Control"), "no-store")
                self.assertEqual(json.loads(response.read()), sample)
                self.assertIs(client.sock, connection)

    def test_only_local_app_files(self):
        self.request("/", 403, Host="example.org")
        for path in ("/server.py", "/assets/../server.py", "/js/../index.html", "/css/"):
            self.request(path, 404)

    def test_odometry_preserves_sign_zero_and_missing_values(self):
        with patch.dict(ros_monitor.samples, clear=True):
            twist = SimpleNamespace(linear=SimpleNamespace(x=0.0), angular=SimpleNamespace(z=-0.56))
            msg = SimpleNamespace(child_frame_id="base_link", twist=SimpleNamespace(twist=twist))
            ros_monitor.odometry(msg)
            odom = json.loads(self.request("/state"))["odom"]
            self.assertEqual(odom["frame"], "base_link")
            self.assertEqual(odom["linear"], 0.0)
            self.assertEqual(odom["angular"], -0.56)
            twist.linear.x = -0.125
            twist.angular.z = math.nan
            ros_monitor.odometry(msg)
            odom = json.loads(self.request("/state"))["odom"]
            self.assertEqual(odom["linear"], -0.125)
            self.assertIsNone(odom["angular"])

    def test_wheel_joints_by_name_and_missing_measurements(self):
        with patch.dict(ros_monitor.samples, clear=True):
            ros_monitor.wheels(SimpleNamespace(
                name=["right_wheel_joint", "other", "left_wheel_joint"],
                position=[0.0], velocity=[-math.pi, 10.0, 0.0],
            ))
            state = json.loads(self.request("/state"))
            self.assertAlmostEqual(state["right_wheel"]["rpm"], -30.0)
            self.assertEqual(state["right_wheel"]["position"], 0.0)
            self.assertEqual(state["left_wheel"]["rpm"], 0.0)
            self.assertNotIn("position", state["left_wheel"])
            self.assertNotIn("other", state)
            ros_monitor.samples.clear()
            ros_monitor.wheels(SimpleNamespace(
                name=["left_wheel_joint", "right_wheel_joint"],
                position=[1.5, math.nan], velocity=[],
            ))
            state = ros_monitor.snapshot()
            self.assertEqual(state["left_wheel"]["position"], 1.5)
            self.assertNotIn("rpm", state["left_wheel"])
            self.assertNotIn("right_wheel", state)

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


class SystemTests(unittest.TestCase):
    def test_ip_follows_default_route_and_refreshes(self):
        self.addCleanup(system_info.ipv4.cache_clear)
        system_info.ipv4.cache_clear()
        routes = "wlan0 00000000 0 3 0 0 600 00000000"
        with patch.object(system_info, "read", return_value=routes), \
                patch.object(system_info.subprocess, "run") as run:
            run.return_value.stdout = json.dumps([
                {"ifname": "docker0", "addr_info": [{"local": "172.17.0.1"}]},
                {"ifname": "wlan0", "addr_info": [{"local": "192.0.2.42"}]},
            ])
            self.assertEqual(system_info.ipv4(1), ("wlan0", "192.0.2.42"))
            system_info.ipv4(1)
            run.assert_called_once()
            run.return_value.stdout = "[]"
            self.assertEqual(system_info.ipv4(2), (None, None))
            run.side_effect = FileNotFoundError
            self.assertEqual(system_info.ipv4(3), (None, None))

    def test_wireless_connected_off_and_unknown(self):
        system_info.wireless.cache_clear()
        self.addCleanup(system_info.wireless.cache_clear)
        with patch.object(system_info, "command_text", side_effect=[
            ":55:Other\n*:71:Lab: 1\n", "  Powered: no\n",
            "", "Powered: yes", None, None,
        ]):
            wifi, bluetooth = system_info.wireless(1)
            self.assertEqual(wifi, dict(connected=True, signal=71, ssid="Lab: 1"))
            self.assertIs(bluetooth, False)
            self.assertEqual(system_info.wireless(2), ({"connected": False}, True))
            self.assertEqual(system_info.wireless(3), (None, None))

    def test_fan_stopped_and_unavailable(self):
        with tempfile.TemporaryDirectory() as home:
            root = Path(home)
            fan = root / "hwmon4"
            fan.mkdir()
            (fan / "name").write_text("pwmfan")
            self.assertIsNone(system_info.fan_rpm(root))
            (fan / "fan1_input").write_text("0")
            self.assertEqual(system_info.fan_rpm(root), 0)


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
                    patch.object(open_app, "open_webkit", return_value=False), \
                    patch.object(open_app.subprocess, "run") as run:
                run.return_value.returncode = 0 if active else 3
                self.assertEqual(open_app.main(), 0)
                self.assertIn(operation, run.call_args_list[1].args[0])
                self.assertEqual(run.call_args.args[0], ["xdg-open", open_app.URL])

    def test_webkit_opens_system_without_external_browser(self):
        with patch.object(open_app, "start_monitor"), \
                patch.object(open_app.shutil, "which", return_value=None), \
                patch.object(open_app, "open_webkit", return_value=True) as webkit, \
                patch.object(open_app.subprocess, "run") as run:
            self.assertEqual(open_app.main(), 0)
            webkit.assert_called_once()
            run.assert_not_called()
            self.assertEqual(open_app.URL, "http://127.0.0.1:8765/#system")

    def test_manual_monitor_is_reused(self):
        with patch.object(open_app, "ready", return_value=True), \
                patch.object(open_app.subprocess, "run") as run:
            run.return_value.returncode = 3
            open_app.start_monitor()
            run.assert_called_once()


if __name__ == "__main__":
    unittest.main()
