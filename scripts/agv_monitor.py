"""Read-only, loopback-only data source for docs/agv-selector.html."""

import base64
import json
import math
import platform
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

HTML = Path(__file__).resolve().parents[1] / "docs/agv-selector.html"
PORT = 8765
lock = threading.Lock()
samples = {}
ros_status = "Đang khởi tạo"
tf_buffer = None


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


def record(key, data):
    now = time.monotonic()
    with lock:
        last = samples.get(key)
        interval = now - last[0] if last else 0
        samples[key] = (now, dict(data, hz=round(1 / interval, 1) if interval else None))


def scan(msg):
    if not all(map(math.isfinite, (msg.angle_min, msg.angle_increment))):
        return
    points = [[i, round(r, 4)] for i, r in enumerate(msg.ranges)
              if math.isfinite(r) and msg.range_min <= r <= msg.range_max and r > 0]
    stamp = msg.header.stamp
    record("scan", dict(frame=msg.header.frame_id, angle=msg.angle_min,
                        stamp=stamp.sec * 10**9 + stamp.nanosec,
                        step=msg.angle_increment, points=points))


def grid(msg):
    info = msg.info
    if not (0 < info.width * info.height == len(msg.data) <= 16_777_216
            and math.isfinite(info.resolution) and info.resolution > 0):
        return
    p, q = info.origin.position, info.origin.orientation
    yaw = math.atan2(2 * (q.w * q.z + q.x * q.y), 1 - 2 * (q.y**2 + q.z**2))
    if not all(map(math.isfinite, (p.x, p.y, yaw))):
        return
    record("map", dict(w=info.width, h=info.height, resolution=info.resolution,
                       x=p.x, y=p.y, yaw=yaw,
                       frame=msg.header.frame_id, cells=base64.b64encode(msg.data).decode()))


def listen():
    global ros_status, tf_buffer
    try:
        import rclpy
        from rclpy.qos import QoSProfile, DurabilityPolicy, qos_profile_sensor_data
        from nav_msgs.msg import OccupancyGrid
        from sensor_msgs.msg import LaserScan, Imu
        from tf2_ros import Buffer, TransformListener
        rclpy.init()
        node = rclpy.create_node("lcbt_monitor")
        tf_buffer = Buffer()
        listener = TransformListener(tf_buffer, node)
        node.create_subscription(LaserScan, "/scan", scan, qos_profile_sensor_data)
        node.create_subscription(Imu, "/imu/data", lambda m: record(
            "imu", dict(frame=m.header.frame_id)), qos_profile_sensor_data)
        latched = QoSProfile(depth=1, durability=DurabilityPolicy.TRANSIENT_LOCAL)
        node.create_subscription(OccupancyGrid, "/map", grid, latched)
        ros_status = "Đang lắng nghe"
        rclpy.spin(node)
    except Exception as exc:
        ros_status = "ROS 2 chưa sẵn sàng"
        print(exc, flush=True)
    finally:
        with lock:
            samples.clear()


def scan_transform(frame, scan):
    """Project the scan plane into the map using TF at acquisition time."""
    if tf_buffer is None or not frame or not scan["frame"] or not scan["stamp"]:
        return None
    from rclpy.time import Time
    from tf2_ros import TransformException
    try:
        stamp = Time(nanoseconds=scan["stamp"])
        tf = tf_buffer.lookup_transform(frame, scan["frame"], stamp).transform
    except TransformException:
        return None
    q, p = tf.rotation, tf.translation
    return [p.x, p.y, 1 - 2 * (q.y**2 + q.z**2), 2 * (q.x*q.y - q.w*q.z),
            2 * (q.x*q.y + q.w*q.z), 1 - 2 * (q.x**2 + q.z**2)]


def snapshot():
    with lock:
        now = time.monotonic()
        data = {key: dict(value, age=round(now - stamp, 2))
                for key, (stamp, value) in samples.items()}
        if "map" in data:
            del data["map"]["cells"]
            data["map"]["version"] = str(samples["map"][0])
    if "scan" in data:
        if "map" in data and data["scan"]["age"] < 2:
            data["scan"]["transform"] = scan_transform(data["map"]["frame"], data["scan"])
        del data["scan"]["stamp"]
    return dict(data, ros=ros_status, ports=ports(), system=system_info())


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_GET(self):
        if self.headers.get("Host") not in (f"localhost:{PORT}", f"127.0.0.1:{PORT}"):
            return self.send_error(403)
        if self.path in ("/", "/agv-selector.html"):
            body = HTML.read_bytes().replace(b"<html ", b"<html data-monitor ", 1)
            mime = "text/html; charset=utf-8"
        elif self.path == "/state":
            body, mime = json.dumps(snapshot(), allow_nan=False).encode(), "application/json"
        elif self.path.startswith("/grid?"):
            with lock:
                item = samples.get("map")
                if not item or self.path != "/grid?" + str(item[0]):
                    return self.send_error(404)
                body, mime = item[1]["cells"].encode(), "text/plain"
        else:
            return self.send_error(404)
        self.send_response(200)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)


if __name__ == "__main__":
    with ThreadingHTTPServer(("127.0.0.1", PORT), Handler) as server:
        threading.Thread(target=listen, daemon=True).start()
        print(f"http://127.0.0.1:{PORT}", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
