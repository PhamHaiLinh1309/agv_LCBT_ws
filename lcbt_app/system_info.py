"""Read local Linux hardware status without opening serial devices."""

import platform
from pathlib import Path


def read(path):
    try:
        return path.read_text().strip("\x00\n ")
    except OSError:
        return ""


def ports(root=Path("/sys/class/tty")):
    result = []
    for entry in sorted(root.glob("tty*")):
        if not entry.name.startswith(("ttyUSB", "ttyACM")):
            continue
        device = (entry / "device").resolve()
        for parent in (device, *device.parents):
            vid = read(parent / "idVendor")
            if vid:
                pid = read(parent / "idProduct")
                result.append(dict(path="/dev/" + entry.name, usb=vid + ":" + pid,
                                   product=read(parent / "product")))
                break
        else:
            result.append(dict(path="/dev/" + entry.name, usb="", product=""))
    return result


def system_info():
    mem = {}
    for line in read(Path("/proc/meminfo")).splitlines():
        key, value, *_ = line.split()
        mem[key] = int(value)
    temperature = None
    for zone in Path("/sys/class/thermal").glob("thermal_zone*"):
        if read(zone / "type") in ("cpu-thermal", "cpu_thermal", "x86_pkg_temp"):
            raw = read(zone / "temp")
            if raw.isdigit():
                temperature = int(raw) / 1000
                break
    return dict(model=read(Path("/proc/device-tree/model")) or platform.machine(),
                temp=temperature, total=mem.get("MemTotal:"), free=mem.get("MemAvailable:"),
                uptime=read(Path("/proc/uptime")).partition(" ")[0])
