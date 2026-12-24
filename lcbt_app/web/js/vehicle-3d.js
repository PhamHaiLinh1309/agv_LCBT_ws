// Simplified triangle previews of Xe.step and vacuum_robot.urdf, generated offline.
// Each gzipped face stores 9 signed little-endian coordinates (1/40 mm), then RGB.
const meshes = {},
  orbit = sample
    ? { model: "urdf", yaw: 0, tilt: 0, zoom: 1, preset: 2 }
    : { model: "step", yaw: -0.86, tilt: 0.55, zoom: 1, preset: 0 };
let pendingFrame;
async function openMesh(id) {
  orbit.model = id;
  const status = $("#modelStatus");
  status.textContent = "Đang mở mô hình…";
  try {
    if (!meshes[id]) {
      const raw = Uint8Array.from(
        atob(id === "step" ? stepMeshBase64 : urdfMeshBase64),
        (c) => c.charCodeAt(0),
      );
      const stream = new Blob([raw])
        .stream()
        .pipeThrough(new DecompressionStream("gzip"));
      const bytes = new DataView(await new Response(stream).arrayBuffer());
      const points = new Float32Array((bytes.byteLength / 21) * 12);
      const zCenter = id === "step" ? 59.775 : 37.5;
      for (let k = 0, i = 0; k < bytes.byteLength; k += 21, i += 12) {
        for (let j = 0; j < 9; j++)
          points[i + j] =
            bytes.getInt16(k + 2 * j, true) / 40 - (j % 3 === 2 ? zCenter : 0);
        for (let j = 0; j < 3; j++)
          points[i + 9 + j] = bytes.getUint8(k + 18 + j);
      }
      meshes[id] = points;
    }
    if (orbit.model !== id || !status.isConnected) return;
    status.textContent = "";
    drawModel();
  } catch {
    status.textContent =
      "Không mở được mô hình. Hãy dùng trình duyệt hỗ trợ gzip.";
  }
}
// Triangle ranges [first, end) in the two embedded previews, left then right.
const wheelParts = {
  step: {
    z: -39.775,
    ranges: [
      [70684, 74702],
      [75322, 79340],
    ],
  },
  urdf: {
    z: -37.5,
    ranges: [
      [22562, 29508],
      [29508, 36454],
    ],
  },
};
function speedStrip() {
  return `<div id="speeds">${["Bánh trái", "Bánh phải", "Vận tốc xe", "Vận tốc góc"]
   .map((label) => `<div><small>${label}</small><b></b></div>`)
   .join("")}</div>`;
}
function speedReadings() {
  const left = sample ? !missingSensor(2) : fresh(data.left_wheel);
  const right = sample ? !missingSensor(3) : fresh(data.right_wheel);
  const motion = sample ? (left && right ? sim : null) : fresh(data.odom) ? data.odom : null;
  const readings = [
    [left ? (sample ? sim.rpm[0] : data.left_wheel.rpm) : null, "rpm", 1],
    [right ? (sample ? sim.rpm[1] : data.right_wheel.rpm) : null, "rpm", 1],
    [motion?.linear, "m/s", 3],
    [motion?.angular, "rad/s", 2],
  ];
  return readings.map(([value, unit, digits]) => {
    const text = Number.isFinite(value) ? num(value, digits).replace(/,0$/, "") : "—";
    return text + " " + unit;
  });
}
const wheelAngles = [null, null];
function updateSpeeds() {
  const readings = speedReadings();
  document.querySelectorAll("#speeds b").forEach((element, i) => {
    element.textContent = readings[i];
  });
  if (sample) return;
  const feedback = $("#manual .feedbackTitle");
  if (feedback) {
    const scan = fresh(data.scan) ? `LiDAR · ${data.scan.points.length} điểm` : "Chờ /scan";
    feedback.textContent = "Phản hồi từ ROS 2 · " + scan;
  }
  if (page !== 5) return;
  const pending = [];
  if (!fresh(data.odom)) pending.push("/odom");
  if (!fresh(data.left_wheel) && !fresh(data.right_wheel)) pending.push("/joint_states");
  $("#motionSource").textContent = pending.length ? "Chờ " + pending.join(" và ") : "";
  // Freeze each wheel at its last measured angle when samples go missing.
  let changed = false;
  [data.left_wheel, data.right_wheel].forEach((wheel, i) => {
    if (fresh(wheel) && Number.isFinite(wheel.position) && wheel.position !== wheelAngles[i]) {
      wheelAngles[i] = wheel.position;
      changed = true;
    }
  });
  if (changed) drawModel();
}
function modelPage() {
  $("#view").innerHTML =
    `<section class="modelSheet"><div class="modelTools">
 <select id="meshSelect" aria-label="Nguồn 3D"><option value="step">Xe.step</option><option value="urdf">vacuum_robot.urdf</option></select>
 <button data-angle="0">Góc nghiêng</button><button data-angle="1">Từ trên</button><button data-angle="2">Mặt bên</button><button data-angle="3">Mặt trước</button>
 </div><div id="stage"><canvas id="vehicle" tabindex="0" aria-label="Kéo để đổi góc nhìn xe 3D"></canvas>
 <div class="badge"></div><div id="modelStatus"></div><div id="motionSource"></div><div class="magnify">${[
   ["in3d", "plus", "Phóng to"],
   ["out3d", "minus", "Thu nhỏ"],
   ["reset3d", "center", "Đặt lại"],
 ]
   .map(
     ([id, k, title]) =>
       `<button id="${id}" aria-label="${title}">${icon(k)}</button>`,
   )
   .join("")}</div></div>
 ${speedStrip()}</section>`;
  updateSpeeds();
  const c = $("#vehicle");
  const reset = (i) => {
    const [y, t] = [
      [-0.86, 0.55],
      [0, Math.PI / 2],
      [0, 0],
      [Math.PI / 2, 0],
    ][i];
    Object.assign(orbit, { yaw: y, tilt: t, preset: i, zoom: 1 });
    drawModel();
  };
  function zoom3d(f) {
    orbit.zoom = Math.max(0.55, Math.min(4, orbit.zoom * f));
    drawModel();
  }
  $("#meshSelect").value = orbit.model;
  $("#meshSelect").onchange = (e) => openMesh(e.target.value);
  document
    .querySelectorAll("[data-angle]")
    .forEach((b) => (b.onclick = () => reset(Number(b.dataset.angle))));
  $("#in3d").onclick = () => zoom3d(1.2);
  $("#out3d").onclick = () => zoom3d(1 / 1.2);
  $("#reset3d").onclick = () => reset(sample ? 2 : 0);
  c.onwheel = (e) => {
    e.preventDefault();
    zoom3d(e.deltaY < 0 ? 1.12 : 1 / 1.12);
  };
  let start;
  function rotate(dx, dy) {
    orbit.yaw += dx * 0.011;
    orbit.tilt = Math.max(
      -Math.PI / 2,
      Math.min(Math.PI / 2, orbit.tilt + dy * 0.01),
    );
    orbit.preset = -1;
    drawModel();
  }
  c.onpointerdown = (e) => {
    if (e.isPrimary) {
      start = e;
      c.setPointerCapture(e.pointerId);
    }
  };
  c.onpointermove = (e) => {
    if (start && e.pointerId === start.pointerId) {
      rotate(e.clientX - start.clientX, e.clientY - start.clientY);
      start = e;
    }
  };
  c.onlostpointercapture = () => {
    start = null;
    drawModel();
  };
  c.onkeydown = (e) => {
    if (e.key.startsWith("Arrow")) {
      e.preventDefault();
      rotate(
        e.key === "ArrowRight" ? 15 : e.key === "ArrowLeft" ? -15 : 0,
        e.key === "ArrowUp" ? 15 : e.key === "ArrowDown" ? -15 : 0,
      );
    }
  };
  openMesh(orbit.model);
}
function drawModel() {
  cancelAnimationFrame(pendingFrame);
  pendingFrame = requestAnimationFrame(() => {
    const c = $("#vehicle"),
      mesh = meshes[orbit.model];
    if (!c || !mesh) return;
    document
      .querySelectorAll("[data-angle]")
      .forEach((b) =>
        b.setAttribute(
          "aria-pressed",
          Number(b.dataset.angle) === orbit.preset,
        ),
      );
    $("#stage .badge").textContent =
      (orbit.model === "step" ? "CAD" : "URDF") +
      "   /   " +
      Math.round(orbit.zoom * 100) +
      "%" +
      (sample && (missingSensor(2) || missingSensor(3))
        ? "  ·  Thiếu " + sim.fault
        : "");
    // Orthographic projection and depth buffer. No CDN or GPU required on the Pi.
    const ratio = sample || c.matches(":active") ? 1 : 1.6;
    const w = (c.width = Math.round(c.clientWidth * ratio)),
      h = (c.height = Math.round(c.clientHeight * ratio));
    if (!w || !h) return;
    const ctx = c.getContext("2d"),
      image = ctx.createImageData(w, h),
      rgba = image.data;
    const zbuf = new Float32Array(w * h).fill(-Infinity);
    const wheels = wheelParts[orbit.model];
    const rotors = (sample ? sim.angle : wheelAngles).map((a) =>
      a === null ? null : {cos: Math.cos(a), sin: Math.sin(a)},
    );
    const cy = Math.cos(orbit.yaw),
      sy = Math.sin(orbit.yaw),
      ct = Math.cos(orbit.tilt),
      st = Math.sin(orbit.tilt);
    const scale =
      Math.min(
        (w - 64 * ratio) / (440 * Math.abs(cy) + 340 * Math.abs(sy)),
        (h - 53 * ratio) /
          (st === 0
            ? 165
            : (440 * Math.abs(sy) + 340 * Math.abs(cy)) * Math.abs(st) +
              165 * ct),
      ) * orbit.zoom;
    const pt = new Float32Array(9);
    for (let k = 0; k < mesh.length; k += 12) {
      const triangle = k / 12,
        [left, right] = wheels.ranges;
      const rotor =
        triangle >= left[0] && triangle < left[1]
          ? rotors[0]
          : triangle >= right[0] && triangle < right[1]
            ? rotors[1]
            : null;
      for (let j = 0; j < 9; j += 3) {
        let x = mesh[k + j],
          z = mesh[k + j + 2];
        const y = mesh[k + j + 1];
        if (rotor) {
          const dx = x,
            dz = z - wheels.z;
          x = dx * rotor.cos + dz * rotor.sin;
          z = wheels.z + dz * rotor.cos - dx * rotor.sin;
        }
        const side = x * sy + y * cy;
        pt[j] = w * 0.48 + scale * (x * cy - y * sy);
        pt[j + 1] = h * 0.51 - scale * (st * side + ct * z);
        pt[j + 2] = scale * (-ct * side + st * z);
      }
      const x = pt[0],
        y = pt[1],
        z = pt[2],
        ax = pt[3] - x,
        ay = pt[4] - y,
        az = pt[5] - z,
        bx = pt[6] - x,
        by = pt[7] - y,
        bz = pt[8] - z;
      const nx = ay * bz - az * by,
        ny = az * bx - ax * bz,
        nz = ax * by - ay * bx;
      if (Math.abs(nz) < 0.015) continue;
      const xmin = Math.max(0, Math.ceil(Math.min(x, pt[3], pt[6]))),
        xmax = Math.min(w - 1, Math.floor(Math.max(x, pt[3], pt[6])));
      const ymin = Math.max(0, Math.ceil(Math.min(y, pt[4], pt[7]))),
        ymax = Math.min(h - 1, Math.floor(Math.max(y, pt[4], pt[7])));
      if (xmin > xmax || ymin > ymax) continue;
      const diffuse =
        ((-0.39 * nx - 0.73 * ny + 0.54 * nz) * Math.sign(nz)) /
        Math.sqrt(nx * nx + ny * ny + nz * nz);
      const light = 0.58 + 0.59 * Math.max(0, diffuse),
        shine = 22 * Math.max(0, diffuse) ** 12;
      // A contrasting index mark on each tire makes rotation visible.
      const red = mesh[k + 9] * light + shine,
        green = mesh[k + 10] * light + shine,
        blue = mesh[k + 11] * light + shine;
      for (let py = ymin; py <= ymax; py++)
        for (let px = xmin; px <= xmax; px++) {
          const a = ((px - x) * by - (py - y) * bx) / nz,
            b = (ax * (py - y) - ay * (px - x)) / nz;
          if (a < 0 || b < 0 || a + b > 1) continue;
          const zz = z + a * az + b * bz,
            idx = py * w + px;
          if (zz <= zbuf[idx]) continue;
          zbuf[idx] = zz;
          const mark =
            rotor &&
            (1 - a - b) * mesh[k + 2] +
              a * mesh[k + 5] +
              b * mesh[k + 8] -
              wheels.z >
              23 &&
            Math.abs(
              (1 - a - b) * mesh[k] + a * mesh[k + 3] + b * mesh[k + 6],
            ) < 3;
          rgba[idx * 4] = mark ? 255 : red;
          rgba[idx * 4 + 1] = mark ? 192 : green;
          rgba[idx * 4 + 2] = mark ? 48 : blue;
          rgba[idx * 4 + 3] = 255;
        }
    }
    ctx.putImageData(image, 0, 0);
  });
}
