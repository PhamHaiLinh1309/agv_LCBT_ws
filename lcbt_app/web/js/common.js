const $ = (s) => document.querySelector(s);
const icons = {
  gamepad: "M8 5h8c3 0 4 2 5 6l1 6c0 3-3 4-5 1l-2-3H9l-2 3c-2 3-5 2-5-1l1-6c1-4 2-6 5-6zM6 10h4M8 8v4M15 11h.1M17.5 9h.1",
  route: "M7 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0M7 18h10a3 3 0 0 0 0-6H7a3 3 0 0 1 0-6h6M16 3l6 3-6 3z",
  back: "M20 12H4m7-7-7 7 7 7",
  next: "M4 12h16m-7-7 7 7-7 7",
  bluetooth: "M5 6l14 12-7 5V1l7 5L5 18",
  direction: "M12 2 4 21l8-4 8 4z",
  stop: "M5 5h14v14H5z",

  modules: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  cube: "M12 2L3 7v10l9 5 9-5V7zM3 7l9 5 9-5M12 12v10",
  radar:
    "M20 8a9 9 0 1 1-4-4 M17 11a5 5 0 1 1-4-4 M12 12l9-9 M11 12a1 1 0 1 0 2 0a1 1 0 1 0-2 0",
  usb: "M8 3v5m8-5v5M5 8h14v4a7 7 0 0 1-14 0zM12 19v3",
  wheel: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0M12 2v7m0 6v7M2 12h7m6 0h7",
  pulse: "M2 12h5l3-9 4 18 3-9h5",
  cpu: "M5 5h14v14H5z M9 9h6v6H9z M9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3m14 0h3m-3-6h3",
  plus: "M5 12h14M12 5v14",
  minus: "M5 12h14",
  center: "M20 12a8 8 0 1 1-16 0 8 8 0 0 1 16 0M12 1v5m0 12v5M1 12h5m12 0h5",
  refresh: "M20 10a8 8 0 1 0 0 5M20 4v6h-6",
  info: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v5m0-9v.5",
  layers: "M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5",
};
const icon = (key, size = 23) =>
  `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"><path d="${icons[key]}"/></svg>`;
const escapeText = (s) =>
  String(s ?? "—")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const lines = (rows) =>
  "<dl>" +
  rows
    .map(
      ([name, v]) =>
        `<div class="line"><dt>${name}</dt><dd title="${escapeText(v)}">${escapeText(v)}</dd></div>`,
    )
    .join("") +
  "</dl>";
const sample = !document.documentElement.hasAttribute("data-monitor");
let data = {},
  page = !sample && location.hash === "#system" ? 3 : 0,
  mode = sample ? "map" : "scan",
  gridImage = null,
  gridVersion = null;
const num = (n, places = 1) => Number(n).toFixed(places).replace(".", ",");
const age = (s) => (s ? num(s.age) + " s" : "—");
const fresh = (s) => s && s.age < 2;
function dialog(title, html) {
  $("#title").textContent = title;
  $("#message").innerHTML = html;
  $("dialog").showModal();
}
function sourceInfo() {
  dialog(
    "Nguồn dữ liệu",
    sample || !data.system
      ? `<p>${sample ? "Mô phỏng cục bộ. Số liệu, tự kiểm tra và chuyển động 3D không phản ánh trạng thái xe thật." : "Chưa kết nối được dịch vụ trên Pi."} Để xem xe thật, chạy từ thư mục repo trên Pi rồi mở địa chỉ bên dưới.</p><code>source /opt/ros/jazzy/setup.bash
python3 scripts/agv_monitor.py

http://127.0.0.1:8765</code><p>Khởi động riêng driver LiDAR để có /scan và SLAM để có /map. Giao diện chỉ đọc dữ liệu.</p>`
      : `<p>Máy chạy dịch vụ · ${escapeText(data.system.model)}</p><p>USB lấy từ Linux. ROS 2 · ${escapeText(data.ros)}. Không mở cổng serial hoặc gửi lệnh điều khiển.</p><code>/scan       LaserScan
/map        OccupancyGrid
/imu/data   Imu
/joint_states   JointState
/odom       Odometry</code><p>Hai ô encoder lấy trạng thái khớp bánh xe từ ROS 2. Cần kiểm tra nguồn phát để xác nhận đó là số đo thực.</p>`,
  );
}
$("#source").onclick = sourceInfo;
const pages = [
  ["radar", "Bản đồ", 0],
  ["modules", "Mô-đun", 4],
  ["cube", "Xe 3D", 5],
  ["usb", "Phần cứng", 1],
  ["cpu", "Hệ thống", 3],
  ["gamepad", "Chế độ", 6],
];
pages.forEach(([key, label, i]) => {
  const button = document.createElement("button");
  button.innerHTML = icon(key, 25) + (i === 6 && !sample
    ? `<span>${label}<small id="padSummary">Đang kiểm tra</small></span>`
    : label);
  button.onclick = () => {
    if (i === 3 && page !== 3) piTab = 0;
    page = i;
    render();
  };
  $("nav").append(button);
});
function clock() {
  $("time").textContent = new Date().toLocaleTimeString("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
  });
}
clock();
setInterval(clock, 1000);
