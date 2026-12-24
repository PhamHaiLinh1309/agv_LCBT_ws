"""Read Bluetooth joydev and observe optional GameSir USB writes. No motor output."""

import os
from pathlib import Path
import select
import socket
import threading
import time

from firmware.mega_v2_control import gamesir


def find_pad(root=Path("/sys/class/input"), devices=Path("/dev/input")):
    """BUS_BLUETOOTH and the kernel's active input node, not just a pairing."""
    status = "offline"
    for node in sorted(root.glob("js*")):
        try:
            if (node / "device/id/bustype").read_text().strip() != "0005":
                continue
            name = (node / "device/name").read_text().strip()
            js = open(devices / node.name, "rb", buffering=0)
        except PermissionError:
            status = "denied"
            continue
        except OSError:
            continue
        try:
            os.set_blocking(js.fileno(), False)
            gamesir.check_layout(js.fileno())
            return js, name
        except (OSError, RuntimeError):
            js.close()
            status = "unsupported"
    return None, status


def last_write(sock, device, previous, now):
    # Only accept recent reports from the joystick we are displaying.
    if sock:
        for _ in range(32):
            try:
                raw = sock.recv(gamesir.REPORT.size + 1)
            except BlockingIOError:
                break
            if len(raw) != gamesir.REPORT.size:
                continue
            stamp, source, state, left, right = gamesir.REPORT.unpack(raw)
            state = state.rstrip(b"\0")
            if (source == device and state in (b"LOCK", b"READY", b"ARM", b"DRIVE")
                    and max(abs(left), abs(right)) <= gamesir.LIMIT):
                previous = (stamp, state.decode(), left, right)
    if previous and 0 <= now - previous[0] < 0.2:
        return previous
    return None


def describe(pad, name, now, sent):
    _, left, right = pad.command(now)
    state = pad.state
    if sent:
        _, state, left, right = sent
    return dict(status="connected", name=name, state=state, sent=bool(sent),
                left=left, right=right, limit=gamesir.LIMIT,
                axes=pad.axes[:2] + pad.axes[3:5],
                buttons=[key for key, held in zip(gamesir.BUTTONS, pad.buttons) if held])


class ManualMonitor:
    def __init__(self):
        self.changed = threading.Condition()
        self.running = False
        self.latest = {"status": "checking"}
        self.until = 0

    def snapshot(self, previous=None):
        with self.changed:
            self.until = time.monotonic() + 2
            if not self.running:
                self.running = True
                self.latest = {"status": "checking"}
                threading.Thread(target=self.listen, daemon=True).start()
            if previous is not None:
                # Send a heartbeat even when the sticks are held still.
                self.changed.wait_for(lambda: self.latest != previous, timeout=0.1)
            return self.latest

    def publish(self, sample):
        with self.changed:
            if sample != self.latest:
                self.latest = sample
                self.changed.notify_all()

    def listen(self):
        js = reports = None
        try:
            try:
                reports = socket.socket(socket.AF_UNIX, socket.SOCK_DGRAM)
                reports.bind(gamesir.report_address())
                reports.setblocking(False)
            except OSError:
                if reports:
                    reports.close()
                reports = None
            while time.monotonic() < self.until:
                if js is None:
                    js, name = find_pad()
                    if js is None:
                        self.publish({"status": name})
                        time.sleep(0.6)
                        continue
                    pad = gamesir.Controller()
                    device = os.fstat(js.fileno()).st_rdev
                    sent = None
                try:
                    pad.read(js.fileno())
                    now = time.monotonic()
                    sent = last_write(reports, device, sent, now)
                    self.publish(describe(pad, name, now, sent))
                    # Wake on input or a USB report. Still check expiry on silence.
                    select.select([js, reports] if reports else [js], [], [], gamesir.PERIOD)
                except (OSError, RuntimeError, IndexError):
                    js.close()
                    js = None
                    self.publish({"status": "offline"})
        finally:
            if js:
                js.close()
            if reports:
                reports.close()
            with self.changed:
                self.running = False
