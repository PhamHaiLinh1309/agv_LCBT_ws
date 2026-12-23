"""Read local Linux hardware status without opening serial devices."""

from functools import lru_cache
import json
import os
import platform
from pathlib import Path
import shutil
import subprocess
import time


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


@lru_cache(maxsize=1)
def ipv4(refresh_interval):
    """Reuse one local address lookup across successive HTTP polls."""
    try:
        result = subprocess.run(
            ["ip", "-j", "-4", "addr", "show", "up", "scope", "global"],
            capture_output=True, check=True, timeout=0.5,
        )
        interfaces = json.loads(result.stdout)
    except (OSError, subprocess.SubprocessError, ValueError):
        return None, None
    # Prefer the default route with the lowest metric, even with Docker bridges.
    routes = [line.split() for line in read(Path("/proc/net/route")).splitlines()]
    metrics = {row[0]: int(row[6]) for row in routes
               if len(row) >= 8 and row[1] == "00000000" and row[6].isdigit()}
    for device in sorted(interfaces, key=lambda d: metrics.get(d["ifname"], float("inf"))):
        for addr in device.get("addr_info", []):
            if addr.get("local"):
                return device["ifname"], addr["local"]
    return None, None


def command_text(*args):
    try:
        return subprocess.run(args, check=True, capture_output=True, timeout=0.4,
                              text=True, errors="replace", env=dict(os.environ, LC_ALL="C.UTF-8")).stdout
    except (OSError, subprocess.SubprocessError):
        return None


@lru_cache(maxsize=1)
def wireless(refresh_interval):
    # Read NetworkManager's cache without scanning or changing radio state.
    networks = command_text("nmcli", "-t", "--escape", "no", "-f", "IN-USE,SIGNAL,SSID",
                            "device", "wifi", "list", "--rescan", "no")
    wifi = None
    if networks is not None:
        wifi = {"connected": False}
        for line in networks.splitlines():
            if line.startswith("*:"):
                signal, _, ssid = line[2:].partition(":")
                wifi = dict(connected=True, ssid=ssid,
                            signal=int(signal) if signal.isdigit() else None)
                break
    controller = command_text("bluetoothctl", "show")
    powered = None
    for line in (controller or "").splitlines():
        if line.strip() in ("Powered: yes", "Powered: no"):
            powered = line.strip() == "Powered: yes"
            break
    return wifi, powered


def fan_rpm(root=Path("/sys/class/hwmon")):
    for device in root.glob("hwmon*"):
        if read(device / "name") == "pwmfan":
            rpm = read(device / "fan1_input")
            if rpm.isdigit():
                return int(rpm)
    return None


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
    interval = int(time.monotonic() // 5)
    interface, ip = ipv4(interval)
    wifi, bluetooth = wireless(interval)
    try:
        disk = shutil.disk_usage("/")._asdict()
    except OSError:
        disk = None
    freq = read(Path("/sys/devices/system/cpu/cpufreq/policy0/scaling_cur_freq"))
    try:
        os_name = platform.freedesktop_os_release().get("PRETTY_NAME")
    except OSError:
        os_name = platform.system()
    return dict(model=read(Path("/proc/device-tree/model")) or platform.machine(),
                hostname=platform.node(), os=os_name, ros_distro=os.getenv("ROS_DISTRO"),
                interface=interface, ip=ip, fan_rpm=fan_rpm(),
                disk=disk, wifi=wifi, bluetooth=bluetooth,
                ethernet=read(Path("/sys/class/net/eth0/operstate")) or None,
                cpu_khz=int(freq) if freq.isdigit() else None,
                temp=temperature, total=mem.get("MemTotal:"), free=mem.get("MemAvailable:"),
                uptime=read(Path("/proc/uptime")).partition(" ")[0])
