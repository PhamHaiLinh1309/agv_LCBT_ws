function systemDetails(d) {
  const sys = d.system || {};
  const { disk, wifi } = sys;
  const gib = (bytes) => num(bytes / 2 ** 30);
  const machine = [
    ["Hệ điều hành", sys.os],
    ["Nhiệt độ CPU", sys.temp != null ? num(sys.temp) + " °C" : "—"],
    ["Xung CPU", sys.cpu_khz != null ? num(sys.cpu_khz / 1e6, 2) + " GHz" : "—"],
    ["Quạt", sys.fan_rpm != null ? sys.fan_rpm + " vòng/phút" : "—"],
    ["RAM khả dụng", sys.total && sys.free != null
      ? num(sys.free / 1048576) + " / " + num(sys.total / 1048576) + " GiB"
      : "—"],
    ["ROM đã dùng", disk ? gib(disk.used) + " / " + gib(disk.total) + " GiB" : "—"],
    ["ROM khả dụng", disk ? gib(disk.free) + " GiB" : "—"],
    ["Đã chạy", sys.uptime
      ? Math.floor(sys.uptime / 3600) + " giờ " + Math.floor((sys.uptime / 60) % 60) + " phút"
      : "—"],
  ];
  const network = [
    ["Tên máy", sys.hostname],
    ["Wi-Fi", !wifi ? "—" : wifi.connected ? wifi.ssid || "Đã kết nối" : "Chưa kết nối"],
    ["Tín hiệu Wi-Fi", wifi?.signal != null ? wifi.signal + "%" : "—"],
    ["IPv4" + (sys.interface ? " · " + escapeText(sys.interface) : ""), sys.ip],
    ["Ethernet", { up: "Đã kết nối", down: "Chưa kết nối" }[sys.ethernet] ?? sys.ethernet],
    ["Bluetooth", sys.bluetooth == null ? "—" : sys.bluetooth ? "Đang bật" : "Đang tắt"],
    ["ROS 2" + (sys.ros_distro ? " · " + escapeText(sys.ros_distro) : ""), d.ros],
    ["Cổng USB serial", d.ports?.length],
  ];
  return `<div class="pair">
    <section class="device"><h2>${icon("cpu")}Tài nguyên</h2>${lines(machine)}</section>
    <section class="device"><h2>${icon("usb")}Kết nối</h2>${lines(network)}</section>
  </div>`;
}
