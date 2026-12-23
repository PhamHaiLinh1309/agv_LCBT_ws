// Offline fixture. Cast rays against the same walls used for the example grid.
function example() {
  const walls = [
    [-4.5, -3, 4.5, -3],
    [-4.5, 3, 4.5, 3],
    [-4.5, -3, -4.5, 3],
    [4.5, -3, 4.5, 3],
    [-4.5, 1.6, -2, 1.6],
    [-2, 1.6, -2, 3],
    [1.8, 1.6, 4.5, 1.6],
    [1.8, 1.6, 1.8, 2.2],
    [-2, -3, -2, -1.2],
    [-2, -1.2, -3.2, -1.2],
    [1.6, -1.5, 1.6, -3],
    [1.6, -1.5, 3, -1.5],
    [-1, 1.1, -0.45, 1.1],
    [-1, 1.1, -1, 1.55],
    [-1, 1.55, -0.45, 1.55],
    [-0.45, 1.1, -0.45, 1.55],
    [2.4, -0.7, 2.4, 0.55],
    [2.4, 0.55, 3, 0.55],
    [3, 0.55, 3, -0.7],
    [3, -0.7, 2.4, -0.7],
  ];
  const points = [],
    step = Math.PI / 360;
  for (let i = 0; i < 720; i++) {
    const dx = -Math.sin(i * step),
      dy = Math.cos(i * step);
    let range = Infinity;
    for (const [x, y, u, v] of walls) {
      const r = x === u ? x / dx : y / dy;
      if (
        r > 0 &&
        r * dx >= Math.min(x, u) - 1e-5 &&
        r * dx <= Math.max(x, u) + 1e-5 &&
        r * dy >= Math.min(y, v) - 1e-5 &&
        r * dy <= Math.max(y, v) + 1e-5
      )
        range = Math.min(range, r);
    }
    if (Number.isFinite(range))
      points.push([i, range + Math.sin(i * 39) * 0.019]);
  }
  const w = 480,
    h = 330;
  gridImage = document.createElement("canvas");
  gridImage.width = w;
  gridImage.height = h;
  const g = gridImage.getContext("2d");
  g.fillStyle = "#ffffff";
  g.fillRect(15, 15, 450, 300);
  g.lineWidth = 5;
  g.strokeStyle = "#101010";
  for (const [x, y, u, v] of walls) {
    g.beginPath();
    g.moveTo(w / 2 + x * 50, h / 2 - y * 50);
    g.lineTo(w / 2 + u * 50, h / 2 - v * 50);
    g.stroke();
  }
  return {
    ros: "Dữ liệu mẫu",
    scan: {
      points,
      step,
      transform: [0, 0, 0, -1, 1, 0],
      angle: 0,
      frame: "laser",
      hz: 9.8,
      age: 0.1,
    },
    map: {
      w,
      h,
      x: -4.8,
      y: -3.3,
      yaw: 0,
      resolution: 0.02,
      age: 2,
      frame: "map",
    },
    imu: { frame: "imu_link", age: 0.1, hz: 50 },
    ports: [
      { path: "/dev/ttyUSB0", usb: "1a86:7523" },
      { path: "/dev/ttyUSB1", usb: "10c4:ea60" },
    ],
    system: {
      model: "Raspberry Pi 5",
      temp: 46.3,
      uptime: 7200,
      total: 8388608,
      free: 5033165,
    },
  };
}
