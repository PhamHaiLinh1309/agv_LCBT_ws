function systemDetails(d) {
  const sys = d.system || {};
  return lines([
    ["Thiết bị", sys.model],
    ["IPv4 của Pi", sys.ip],
    ["Nhiệt độ CPU", sys.temp != null ? num(sys.temp) + " °C" : "—"],
    [
      "RAM khả dụng",
      sys.total && sys.free
        ? num(sys.free / 1048576) + " / " + num(sys.total / 1048576) + " GiB"
        : "—",
    ],
    [
      "Thời gian hoạt động",
      sys.uptime
        ? Math.floor(sys.uptime / 3600) +
          " giờ " +
          Math.floor((sys.uptime / 60) % 60) +
          " phút"
        : "—",
    ],
    ["ROS 2", d.ros],
  ]);
}
