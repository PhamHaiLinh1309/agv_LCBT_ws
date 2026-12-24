"""No hardware, motor commands, or ROS publishers are needed for these checks."""

import os
from pathlib import Path
import socket
import tempfile
import time
import unittest
from unittest.mock import patch

from lcbt_app import manual
from firmware.mega_v2_control import gamesir


class ManualTests(unittest.TestCase):
    def manual_page(self):
        try:
            import gi
            gi.require_version("JavaScriptCore", "4.1")
            from gi.repository import JavaScriptCore
        except (ImportError, ValueError):
            self.skipTest("Requires WebKit's JavaScriptCore 4.1")

        context = JavaScriptCore.Context.new()

        def run(script):
            result = context.evaluate(script, -1)
            if context.get_exception():
                self.fail(context.get_exception().to_string())
            return result.to_string()

        run((Path(manual.__file__).parent / "web/js/modes.js").read_text())
        # Run HTTP replies and individual timers without sleeping or opening a display.
        run("""
            const timers = new Map(), pane = {isConnected: true, style: {}};
            const setTimeout = (fn, ms) => { timers.set(ms, fn); return ms; };
            const clearTimeout = ms => timers.delete(ms);
            function fire(ms) {
              const fn = timers.get(ms);
              timers.delete(ms);
              fn();
            }
            const AbortSignal = {timeout() {}};
            let reply = {status: "connected"}, shown;
            const fetch = async () => ({ok: !!reply, status: 503, json: () => reply});
            const renderPad = paintPad;
            let paints = 0;
            paintPad = pad => { shown = pad.status; paints++; };
        """)
        return run

    def test_app_keeps_one_manual_stream_across_tab_changes(self):
        run = self.manual_page()
        run("""
            const sample = false, data = {}, window = {addEventListener() {}};
            let page = 0, streams = 0, stream;
            class EventSource {
              constructor() { streams++; stream = this; }
              close() { throw Error('Unexpected disconnect'); }
            }
            const summary = {classList: {toggle() {}}};
            const view = {replaceChildren() {}, children: [], style: {}};
            const $ = key => key === "main" ? pane : key === "#padSummary" ? summary :
              key === "#manual" ? null : view;
            const noop = () => {}, icon = noop, speedStrip = noop, updateSpeeds = noop,
              mountPlot = noop, modelPage = noop, headerData = noop, updatePlot = noop,
              poll = noop, setInterval = noop, draw = noop, innerWidth = 800, innerHeight = 600,
              matchMedia = () => ({matches:false});
            paintPad = renderPad;
            const send = pad => stream.onmessage({data: JSON.stringify(pad)});
        """)
        run((Path(manual.__file__).parent / "web/js/app.js").read_text())
        self.assertEqual(run("streams"), "1")
        run("page = 6; render(); manualPage(); page = 0; render()")
        run("send({status:'connected', state:'DRIVE', left:30, right:30})")
        self.assertEqual(run("summary.textContent"), "Dự kiến ↑")
        run("page = 5; render(); fire(750)")
        self.assertEqual(run("latestPad.status"), "stale")
        run("send({status:'offline'}); page = 6; render()")
        self.assertEqual(run("manualSelected && latestPad.status"), "offline")
        self.assertEqual(run("streams"), "1")

    def test_manual_stream_heartbeat_expiry_and_fallback(self):
        run = self.manual_page()
        run("""
            let stream, closed = false;
            class EventSource {
              constructor(url) { stream = this; this.url = url; }
              close() { closed = true; }
            }
            const send = pad => stream.onmessage({data: JSON.stringify(pad)});
            const drive = {status:'connected', sent:true};
            pollManual(pane);
        """)
        self.assertEqual(run("stream.url"), "/manual/events")
        self.assertEqual(run("send(drive); send(drive); paints"), "1")
        self.assertEqual(run("fire(200); shown"), "stale")
        self.assertEqual(run("send(drive); shown"), "connected")
        self.assertEqual(run("send({status:'offline'}); shown"), "offline")
        run("fire(800)")
        self.assertEqual(run("closed && shown"), "connected")
        self.assertEqual(run("timers.has(25)"), "true")

    def test_slow_background_grid_does_not_hold_back_ros_readings(self):
        run = self.manual_page()
        run((Path(manual.__file__).parent / "web/js/monitor.js").read_text())
        run("""
            const sample = false, page = 5, mode = "map";
            let data = {}, gridVersion = null, release, requests = [], speeds = [];
            function update() { speeds.push(data.odom.linear); }
            loadGrid = async m => {
              requests.push(m.version);
              await new Promise(resolve => { release = resolve; });
            };
            reply = {map:{version:"1"}, odom:{linear:0}};
            poll();
        """)
        run('reply = {map:{version:"2"}, odom:{linear:-0.25}}; poll()')
        self.assertEqual(run("speeds.join()"), "0,-0.25")
        self.assertEqual(run("requests.join()"), "1")
        run("release()")
        self.assertEqual(run("requests.join()"), "1,2")
        run("release()")
        self.assertEqual(run("loadingGrid"), "false")

    def test_speed_display_uses_only_fresh_ros_samples(self):
        run = self.manual_page()
        run("""
            const sample = false, page = 5, data = {}, source = {};
            const fresh = s => s && s.age < 2, num = (n, places) => n.toFixed(places);
            const $ = key => key === "#motionSource" ? source : null;
            const document = {querySelectorAll: () => []};
        """)
        run((Path(manual.__file__).parent / "web/js/vehicle-3d.js").read_text())
        run("""
            drawModel = () => {};
            latestPad = {status:"connected", sent:true, left:45, right:45};
            updateSpeeds();
        """)
        self.assertEqual(run("speedReadings()[2]"), "— m/s")
        run("""
            data.left_wheel = {age:0, rpm:12, position:0};
            data.right_wheel = {age:0, rpm:-20, position:-1};
            data.odom = {age:0, linear:-0.125, angular:0};
            updateSpeeds();
        """)
        self.assertEqual(run("speedReadings()[2]"), "-0.125 m/s")
        self.assertEqual(run("wheelAngles.join()"), "0,-1")
        run("data.odom.age = 2; data.left_wheel = {age:3, position:9}; updateSpeeds()")
        self.assertEqual(run("wheelAngles.join()"), "0,-1")
        self.assertEqual(run("speedReadings()[2]"), "— m/s")
        self.assertEqual(run("source.textContent"), "Chờ /odom")

    def test_manual_stream_stops_on_app_exit(self):
        run = self.manual_page()
        run("""
            let stream;
            class EventSource {
              constructor() { stream = this; }
              close() { this.closed = true; }
            }
            pollManual(pane);
            pane.isConnected = false;
            stream.onmessage({data:'{"status":"offline"}'});
        """)
        self.assertEqual(run("stream.closed && paints === 0 && !timers.has(800)"), "true")

    def test_manual_poll_distinguishes_http_loss_from_unplug(self):
        run = self.manual_page()
        run("pollManual(pane)")
        self.assertEqual(run("shown"), "connected")
        run("reply = null; fire(25)")
        self.assertEqual(run("shown"), "connected")
        run("reply = {status:'offline'}; fire(100)")
        self.assertEqual(run("shown"), "offline")
        run("reply = {status:'connected', sent:true}; fire(500)")
        self.assertEqual(run("shown"), "connected")
        run("reply = null; fire(25)")
        self.assertEqual(run("fire(200); shown"), "stale")
        self.assertEqual(run("fire(2000); shown"), "error")
        run("reply = {status:'connected'}; fire(100)")
        self.assertEqual(run("shown"), "connected")
        self.assertEqual(run("pane.isConnected = false; fire(2000); shown"), "connected")

    def test_requires_bluetooth_and_supported_layout(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            node = root / "sys/js3/device"
            (node / "id").mkdir(parents=True)
            (node / "name").write_text("Wireless Controller\n")
            (node / "id/bustype").write_text("0003")
            (root / "js3").touch()
            self.assertEqual(manual.find_pad(root / "sys", root), (None, "offline"))
            (node / "id/bustype").write_text("0005")
            self.assertEqual(manual.find_pad(root / "sys", root), (None, "unsupported"))
            with patch.object(gamesir, "check_layout"):
                js, name = manual.find_pad(root / "sys", root)
                with js:
                    self.assertEqual(name, "Wireless Controller")
                    self.assertFalse(os.get_blocking(js.fileno()))

    def test_preview_usb_and_stale(self):
        pad = gamesir.Controller()
        pad.seen = {(1, i) for i in range(13)} | {(2, i) for i in range(8)}
        pad.last = 10
        self.assertEqual(manual.describe(pad, "Pad", 10, None)["state"], "READY")
        pad.buttons[4] = 1
        self.assertEqual(manual.describe(pad, "Pad", 10.05, None)["state"], "ARM")
        pad.axes[1] = -32767
        preview = manual.describe(pad, "Pad", 10.1, None)
        self.assertEqual(preview["buttons"], ["L1"])
        self.assertFalse(preview["sent"])
        self.assertEqual(preview["left"], 60)
        sent = manual.describe(pad, "Pad", 10.15, (10.14, "LOCK", 0, 0))
        self.assertTrue(sent["sent"])
        self.assertEqual(sent["left"], 0)
        self.assertEqual(sent["state"], "LOCK")
        self.assertEqual(manual.describe(pad, "Pad", 11, None)["left"], 0)

    def test_unplug_clears_readings_and_reconnects(self):
        monitor = manual.ManualMonitor()
        def wait_for(status):
            deadline = time.monotonic() + 2
            while time.monotonic() < deadline:
                current = monitor.snapshot()
                if current["status"] == status:
                    return current
                time.sleep(0.02)
            self.fail(f"Timeout waiting for {status}: {current}")

        reader, writer = os.pipe()
        next_reader, next_writer = os.pipe()
        os.set_blocking(reader, False)
        os.set_blocking(next_reader, False)
        with os.fdopen(reader, "rb", buffering=0) as js, \
                os.fdopen(writer, "wb", buffering=0) as out, \
                os.fdopen(next_reader, "rb", buffering=0) as replacement, \
                os.fdopen(next_writer, "wb", buffering=0) as next_out, \
                patch.object(gamesir, "report_address", return_value=""), \
                patch.object(manual, "find_pad", return_value=(js, "GameSir")) as find:
            out.write(b"".join(gamesir.EVENT.pack(0, 0, 128 | kind, i)
                               for kind, total in ((1, 13), (2, 8)) for i in range(total)))
            try:
                self.assertEqual(wait_for("connected")["state"], "READY")
                find.return_value = (None, "offline")
                out.close()
                self.assertEqual(wait_for("offline"), {"status": "offline"})
                find.return_value = (replacement, "New pad")
                sample = wait_for("connected")
                self.assertEqual(sample["name"], "New pad")
                next_out.write(gamesir.EVENT.pack(0, 12345, 2, 1))
                self.assertEqual(monitor.snapshot(sample)["axes"][1], 12345)
            finally:
                monitor.until = 0
                deadline = time.monotonic() + 1
                while monitor.running and time.monotonic() < deadline:
                    time.sleep(0.01)
                self.assertFalse(monitor.running)

    def test_report_is_one_way_and_expires(self):
        with socket.socket(socket.AF_UNIX, socket.SOCK_DGRAM) as rx, \
                socket.socket(socket.AF_UNIX, socket.SOCK_DGRAM) as tx:
            rx.bind("")
            rx.setblocking(False)
            with patch.object(gamesir, "report_address", return_value=rx.getsockname()), \
                    patch.object(gamesir.time, "monotonic", return_value=100):
                tx.sendto(b"bad packet", rx.getsockname())
                gamesir.report(tx, 8, "DRIVE", ("D", 20, -20))
                gamesir.report(tx, 9, "LOCK", ("S", 0, 0))
                last = manual.last_write(rx, 8, None, 100.1)
                self.assertEqual(last, (100, "DRIVE", 20, -20))
                self.assertIsNone(manual.last_write(rx, 8, last, 100.3))


if __name__ == "__main__":
    unittest.main()
