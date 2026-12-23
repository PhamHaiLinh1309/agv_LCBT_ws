"""Optional ROS 2 subscriptions and snapshots for the local web interface."""

import base64
import math
import threading
import time

lock = threading.Lock()
samples = {}
ros_status = "Đang khởi tạo"
tf_buffer = None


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


def wheels(msg):
    """Match the URDF joints by name. JointState does not provide raw ticks."""
    for i, name in enumerate(msg.name):
        if name not in ("left_wheel_joint", "right_wheel_joint"):
            continue
        values = {}
        if i < len(msg.velocity) and math.isfinite(msg.velocity[i]):
            values["rpm"] = msg.velocity[i] * (30 / math.pi)
        if i < len(msg.position) and math.isfinite(msg.position[i]):
            values["position"] = msg.position[i]
        if values:
            record(name.removesuffix("_joint"), values)


def odometry(msg):
    twist = msg.twist.twist
    record("odom", dict(frame=msg.child_frame_id,
                        linear=twist.linear.x if math.isfinite(twist.linear.x) else None,
                        angular=twist.angular.z if math.isfinite(twist.angular.z) else None))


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
        from rclpy.signals import SignalHandlerOptions
        from rclpy.qos import QoSProfile, DurabilityPolicy, qos_profile_sensor_data
        from nav_msgs.msg import OccupancyGrid, Odometry
        from sensor_msgs.msg import LaserScan, Imu, JointState
        from tf2_ros import Buffer, TransformListener
        # The main HTTP thread owns SIGINT and SIGTERM, including systemd stop.
        rclpy.init(signal_handler_options=SignalHandlerOptions.NO)
        node = rclpy.create_node("lcbt_monitor")
        tf_buffer = Buffer()
        listener = TransformListener(tf_buffer, node)
        node.create_subscription(LaserScan, "/scan", scan, qos_profile_sensor_data)
        node.create_subscription(Odometry, "/odom", odometry, qos_profile_sensor_data)
        node.create_subscription(JointState, "/joint_states", wheels, qos_profile_sensor_data)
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
    return dict(data, ros=ros_status)


def grid_cells(version):
    with lock:
        item = samples.get("map")
        if item and version == str(item[0]):
            return item[1]["cells"].encode()
    return None
