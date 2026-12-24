"""Linux joydev reader. No serial port is opened unless --drive is supplied."""
import argparse
import fcntl
import os
from pathlib import Path
import socket
import struct
import time

EVENT = struct.Struct("=IhBB")
AXES = "LX LY LT RX RY RT DX DY".split()
BUTTONS = "South East North West L1 R1 L2 R2 Select Start Home L3 R3".split()
LIMIT = 60
PERIOD = 0.05
STALE = 0.75


def check_layout(fd):
    axes = fcntl.ioctl(fd, 0x80406a32, bytes(64))  # JSIOCGAXMAP
    buttons = fcntl.ioctl(fd, 0x84006a34, bytes(1024))  # JSIOCGBTNMAP
    if (axes[:8] != bytes([0, 1, 2, 3, 4, 5, 16, 17]) or
            struct.unpack_from("=13H", buttons) != (304, 305, 307, 308, *range(310, 319))):
        raise RuntimeError("Bố trí tay cầm khác chế độ Wireless Controller đã kiểm tra.")


def stick(raw):
    value = min(1, abs(raw) / 32767)
    return max(0, (value - 0.14) / 0.86) * (-1 if raw < 0 else 1)


def mix(y, x):
    forward, turn = -stick(y), stick(x)
    scale = LIMIT / max(1, abs(forward) + abs(turn))
    return round((forward + turn) * scale), round((forward - turn) * scale)


def frame(mode, left=0, right=0):
    a, b = left + 128, right + 128
    return f"!{mode}{a:02X}{b:02X}{ord(mode) ^ a ^ b:02X}\n".encode()


class Controller:
    def __init__(self):
        self.axes = [0] * len(AXES)
        self.buttons = [0] * len(BUTTONS)
        self.seen = set()
        self.state = "LOCK"
        self.last = 0

    def read(self, fd):
        try:
            raw = os.read(fd, 64 * EVENT.size)
        except BlockingIOError:
            return
        if not raw:
            raise RuntimeError("Tay cầm đã ngắt.")
        for _, value, kind, index in EVENT.iter_unpack(raw):
            if kind & 128:  # Initial state or joydev resync after an overrun.
                self.state = "LOCK"
            if kind & 127 == 1:
                self.buttons[index] = value
                if (index == 4 and not value) or (index == 1 and value):
                    self.state = "LOCK"
            elif kind & 127 == 2:
                self.axes[index] = value
            self.seen.add((kind & 127, index))
            self.last = time.monotonic()

    def command(self, now):
        left, right = mix(self.axes[1], self.axes[3])
        neutral = left == right == 0
        if len(self.seen) < len(AXES) + len(BUTTONS) or self.buttons[1]:
            self.state = "LOCK"
        elif not self.buttons[4]:
            self.state = "READY" if neutral else "LOCK"
        elif now - self.last > STALE:
            self.state = "LOCK"
        elif self.state == "READY":
            self.state = "ARM" if neutral else "LOCK"
        elif self.state == "ARM":
            self.state = "DRIVE"
        if self.state == "DRIVE":
            return "D", left, right
        return ("A" if self.state == "ARM" else "S"), 0, 0

    def display(self, cmd):
        axes = " ".join(f"{key}={v}" for key, v in zip(AXES, self.axes))
        keys = ",".join(k for k, v in zip(BUTTONS, self.buttons) if v)
        return f"{axes} | nút={keys or '-'} | {self.state} PWM={cmd[1]},{cmd[2]}"


# One-way Linux datagrams for the local monitor. Never wait for a listener.
REPORT = struct.Struct("=dQ5sbb")


def report_address():
    return f"\0lcbt-pad-{os.getuid()}"


def report(sock, device, state, cmd):
    try:
        sock.sendto(REPORT.pack(time.monotonic(), device, state.encode(), *cmd[1:]),
                    socket.MSG_DONTWAIT, report_address())
    except OSError:
        pass  # The UI may be closed or its queue full.


def run(fd, port=None, once=False):
    pad = Controller()
    previous = None
    reports = None
    if port:
        try:
            device = os.fstat(fd).st_rdev
            reports = socket.socket(socket.AF_UNIX, socket.SOCK_DGRAM)
        except OSError:
            pass
    last_loop = time.monotonic()
    try:
        while True:
            pad.read(fd)
            now = time.monotonic()
            if now - last_loop > 0.15:
                raise RuntimeError("Vòng đọc trễ, đã dừng.")
            last_loop = now
            cmd = pad.command(now)
            if port:
                packet = frame(*cmd)
                if port.write(packet) != len(packet):
                    raise RuntimeError("Ghi USB không đủ khung.")
                if reports:
                    report(reports, device, pad.state, cmd)
            line = pad.display(cmd)
            if line != previous:
                print(line, flush=True)
                previous = line
            if once:
                return
            time.sleep(PERIOD)
    finally:
        if reports:
            reports.close()
        if port:
            port.write(frame("S"))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--device", default="/dev/input/js0")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--once", action="store_true", help="In trạng thái rồi thoát")
    mode.add_argument("--drive", metavar="PORT", help="Bật gửi lệnh tới Mega qua USB")
    args = parser.parse_args()
    with open(args.device, "rb", buffering=0) as js:
        fd = js.fileno()
        os.set_blocking(fd, False)
        check_layout(fd)
        print((Path("/sys/class/input") / Path(args.device).resolve().name / "device/name").read_text().strip())
        if not args.drive:
            print("XEM THỬ · không mở serial")
            run(fd, once=args.once)
            return
        import serial
        with serial.Serial(args.drive, 115200, timeout=0.25, write_timeout=0.1, exclusive=True) as port:
            deadline = time.monotonic() + 5
            while port.readline() != b"LCBT-PAD-1\n":
                if time.monotonic() > deadline:
                    raise RuntimeError("Không nhận đúng nhận dạng mega_v2_control.")
            print("ĐIỀU KHIỂN · thả L1 để dừng")
            run(fd, port)


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        pass
    except (OSError, RuntimeError) as error:
        raise SystemExit(str(error))
