Object.assign(icons, {
  pan: "M12 2v20M2 12h20M8 6l4-4 4 4M8 18l4 4 4-4M6 8l-4 4 4 4M18 8l4 4-4 4",
  pick: "M4 3l15 9-7 1 4 7-3 1-4-7-5 5z",
  measure: "M2 16L16 2l6 6L8 22zM6 12l3 3m1-7 3 3m1-7 3 3",
  pose: "M2 20L20 3l-4 13-4-4-10 8z",
  goal: "M5 22V3m0 1c5-5 9 4 15-1v10c-6 5-10-4-15 1",
  clear: "M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7",
  settings:
    "M3 5h6m4 0h8M3 12h12m4 0h2M3 19h2m4 0h12M9 3h4v4H9zM15 10h4v4h-4zM5 17h4v4H5z",
  save: "M4 3h13l4 4v14H4zM8 3v6h8V3M8 21v-8h9v8",
});
const defaults = {
  grid: true,
  map: true,
  scan: true,
  axes: true,
  cell: 1,
  gridColor: "#a0a0a4",
  gridAlpha: 45,
  background: "#303030",
  mapAlpha: 85,
  pointSize: 4,
  pointColor: "#ff3030",
  rays: false,
  axisLength: 0.65,
};
const storageKey = "lcbt-view-v1";
const compactView = () =>
  matchMedia("(max-width:690px) and (orientation:portrait)").matches;
let prefs = { ...defaults },
  dockOpen = !compactView(),
  tool = "pan",
  camera = { x: 0, y: 0, z: 1 },
  marks = {},
  drag = null;
const layers = {
  grid: "Grid",
  map: "Map",
  scan: "LaserScan",
  axes: "Axes",
};
const tools = {
  pan: "Kéo bản đồ",
  pick: "Chọn điểm",
  measure: "Đo",
  pose: "Vị trí 2D",
  goal: "Đích 2D",
};
const fields = {
  grid: [
    ["cell", "Cỡ ô (m)", [0.1, 0.25, 0.5, 1, 2, 5]],
    ["gridColor", "Màu lưới"],
    ["gridAlpha", "Độ đậm", 5, 100, 5, "%"],
    ["background", "Màu nền"],
  ],
  map: [["mapAlpha", "Độ đậm", 5, 100, 5, "%"]],
  scan: [
    ["pointSize", "Cỡ điểm", 1, 10, 1, "px"],
    ["pointColor", "Màu điểm"],
    ["rays", "Hiện tia quét"],
  ],
  axes: [["axisLength", "Độ dài trục", 0.1, 2, 0.05, "m"]],
};
function openLayer(key) {
  const rows = fields[key]
    .map(([id, label, min, max, step, unit]) => {
      const v = prefs[id];
      const control = Array.isArray(min)
        ? `<select id="${id}">${min.map((n) => `<option ${v === n ? "selected" : ""}>${n}</option>`).join("")}</select>`
        : typeof v === "string"
          ? `<input id="${id}" type="color" value="${v}">`
          : typeof v === "boolean"
            ? `<input id="${id}" type="checkbox" ${v ? "checked" : ""}>`
            : `<input id="${id}" type="range" min="${min}" max="${max}" step="${step}" value="${v}"><output for="${id}">${v} ${unit}</output>`;
      return `<div class="field"><label for="${id}">${label}</label>${control}</div>`;
    })
    .join("");
  const info =
    key === "map"
      ? "Topic /map · " + (data.map?.frame || "Chờ bản đồ")
      : key === "scan"
        ? "Topic /scan · " + (data.scan?.frame || "Chờ LiDAR")
        : key === "axes"
          ? "X đỏ · Y xanh lá"
          : "";
  dialog(layers[key], (info ? "<p>" + escapeText(info) + "</p>" : "") + rows);
  fields[key].forEach(([id, , , , , unit]) => {
    $("#" + id).oninput = (e) => {
      const input = e.target;
      prefs[id] =
        typeof prefs[id] === "number"
          ? Number(input.value)
          : input.type === "checkbox"
            ? input.checked
            : input.value;
      if (unit) input.nextElementSibling.value = input.value + " " + unit;
      draw();
    };
  });
}
function frameName() {
  return data[mode]?.frame || (mode === "map" ? "map" : "laser");
}
function resetView() {
  camera = { x: 0, y: 0, z: 1 };
  draw();
}
function restore(reset = false) {
  const saved = reset ? null : JSON.parse(localStorage.getItem(storageKey));
  if (!reset && !saved) return false;
  const next = { ...defaults };
  if (saved)
    for (const [key, val] of Object.entries(next)) {
      const v = saved.prefs[key];
      if (typeof v !== typeof val) throw Error();
      if (typeof val === "string" && !/^#[0-9a-f]{6}$/i.test(v)) throw Error();
      if (typeof val === "number" && !(v >= 0.05 && v <= 100)) throw Error();
      next[key] = v;
    }
  prefs = next;
  mode =
    saved?.mode === "map"
      ? "map"
      : saved?.mode === "scan"
        ? "scan"
        : sample
          ? "map"
          : "scan";
  tool = "pan";
  marks = {};
  drag = null;
  camera = { x: 0, y: 0, z: 1 };
  return true;
}
function configure() {
  dialog(
    "Cấu hình hiển thị",
    `<p>Lưu các lớp, thông số và khung tọa độ trên trình duyệt này.</p>
 <div class="row"><button id="save">Lưu cấu hình</button><button id="load">Tải lại</button></div>
 <div class="row"><button id="reset">Mặc định</button><button id="export">Xuất .rviz</button></div>
 <div id="feedback" role="status"></div>`,
  );
  for (const id of ["save", "load", "reset", "export"])
    $("#" + id).onclick = () => {
      try {
        if (id === "save")
          localStorage.setItem(storageKey, JSON.stringify({ mode, prefs }));
        else if (id === "export") exportRViz();
        else {
          if (!restore(id === "reset")) {
            $("#feedback").textContent = "Chưa có cấu hình đã lưu.";
            return;
          }
          mountPlot();
        }
        $("#feedback").textContent = {
          save: "Đã lưu trên trình duyệt.",
          load: "Đã tải cấu hình.",
          reset: "Đã khôi phục mặc định.",
          export: "Đã tạo tệp lcbt.rviz.",
        }[id];
      } catch {
        $("#feedback").textContent = "Không thể đọc hoặc lưu cấu hình.";
      }
    };
}
// JSON is a YAML subset. Only export properties understood by the RViz plugins.
function exportRViz() {
  const rgb = (hex) =>
    hex
      .slice(1)
      .match(/../g)
      .map((n) => parseInt(n, 16))
      .join("; ");
  const plugin = (name, props = {}) => ({
    Class: "rviz_default_plugins/" + name,
    ...props,
  });
  const props = {
    grid: {
      "Cell Size": prefs.cell,
      Alpha: prefs.gridAlpha / 100,
      Color: rgb(prefs.gridColor),
      "Plane Cell Count": 24,
    },
    map: {
      Topic: { Value: "/map", "Durability Policy": "Transient Local" },
      Alpha: prefs.mapAlpha / 100,
    },
    scan: {
      Topic: { Value: "/scan", "Reliability Policy": "Best Effort" },
      Style: "Points",
      "Size (Pixels)": prefs.pointSize,
      "Color Transformer": "FlatColor",
      Color: rgb(prefs.pointColor),
    },
    axes: { Length: prefs.axisLength },
  };
  const config = {
    Panels: [{ Class: "rviz_common/Displays", Name: "Displays" }],
    "Visualization Manager": {
      Class: "",
      Enabled: true,
      "Global Options": {
        "Fixed Frame": frameName(),
        "Background Color": rgb(prefs.background),
      },
      Displays: Object.entries(layers).map(([key, name]) =>
        plugin(name, {
          Name: name,
          Enabled: key === "map" ? mode === "map" && prefs.map : prefs[key],
          Value: key === "map" ? mode === "map" && prefs.map : prefs[key],
          ...props[key],
        }),
      ),
      Tools: ["MoveCamera", "Select", "FocusCamera", "Measure"]
        .map((t) => plugin(t))
        .concat([
          plugin("SetInitialPose", { Topic: "/initialpose" }),
          plugin("SetGoal", { Topic: "/goal_pose" }),
          plugin("PublishPoint", {
            Topic: "/clicked_point",
            "Single click": true,
          }),
        ]),
      Views: { Current: plugin("TopDownOrtho", { Scale: 45 }) },
    },
    "Window Geometry": { Width: 800, Height: 600 },
  };
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(config, null, 2)], {
      type: "application/yaml",
    }),
  );
  a.download = "lcbt.rviz";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
function mountPlot() {
  $("#view").innerHTML =
    `<div class="bar" role="toolbar" aria-label="Công cụ bản đồ">
 <button id="panel">${icon("layers", 20)}Hiển thị</button>
 ${Object.entries(tools)
   .map(([k, v]) => `<button id="${k}">${icon(k, 20)}${v}</button>`)
   .join("")}
 <button id="clear" aria-label="Xóa các dấu" title="Xóa các dấu">${icon("clear", 20)}</button></div>
 <div id="workspace">
 <aside id="dock">
 <div class="dockTitle">Khung tọa độ</div>
 <select id="frame" aria-label="Khung tọa độ"><option value="map">Bản đồ</option><option value="scan">LiDAR</option></select>
 ${Object.entries(layers)
   .map(
     ([key, name]) =>
       `<div class="layer"><label><input id="${key}" type="checkbox" ${prefs[key] ? "checked" : ""}>${name}</label><button aria-label="Cài đặt ${name}" id="edit-${key}">${icon("settings", 20)}</button></div>`,
   )
   .join("")}
 <button id="config">${icon("save", 19)}Cấu hình</button></aside>
 <div id="plot"><canvas aria-label="Bản đồ 2D" tabindex="0"></canvas><div id="empty" role="status"></div>
 <div id="tools">${[
   ["plus", "Phóng to"],
   ["minus", "Thu nhỏ"],
   ["center", "Căn giữa"],
 ]
   .map(([k, v]) => `<button id="${k}" aria-label="${v}">${icon(k)}</button>`)
   .join("")}</div>
 </div></div><div class="status"><span id="hint"></span><span id="metric"></span><span id="mapSpeed"></span></div>`;
  $("#config").onclick = configure;
  $("#frame").value = mode;
  $("#frame").onchange = (e) => {
    mode = e.target.value;
    refreshGrid();
    tool = "pan";
    marks = {};
    drag = null;
    resetView();
    updatePlot();
  };
  for (const key in layers) {
    $("#" + key).onchange = (e) => {
      prefs[key] = e.target.checked;
      updatePlot();
    };
    $("#edit-" + key).onclick = () => openLayer(key);
  }
  $("#panel").onclick = () => {
    dockOpen = !dockOpen;
    updatePlot();
  };
  for (const key in tools)
    $("#" + key).onclick = () => {
      tool = key;
      if (compactView()) dockOpen = false;
      drag = null;
      updatePlot();
    };
  $("#clear").onclick = () => {
    marks = {};
    drag = null;
    tool = "pan";
    updatePlot();
  };
  $("#center").onclick = resetView;
  $("#plus").onclick = () => zoom(1.35);
  $("#minus").onclick = () => zoom(1 / 1.35);
  const canvas = $("canvas");
  canvas.onwheel = (e) => {
    e.preventDefault();
    zoom(e.deltaY < 0 ? 1.15 : 1 / 1.15);
  };
  canvas.onkeydown = (e) => {
    const shift = {
      ArrowLeft: [30, 0],
      ArrowRight: [-30, 0],
      ArrowUp: [0, 30],
      ArrowDown: [0, -30],
    }[e.key];
    if (e.key === "Escape") {
      $("#clear").click();
      return;
    }
    if (!shift) return;
    e.preventDefault();
    camera.x += shift[0];
    camera.y += shift[1];
    draw();
  };
  canvas.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    if (compactView() && dockOpen) {
      dockOpen = false;
      updatePlot();
      return;
    }
    if (tool !== "pan" && $("#empty").textContent) return;
    canvas.setPointerCapture(e.pointerId);
    const p = position(e);
    drag = { id: e.pointerId, p, x: e.clientX, y: e.clientY };
    if (tool !== "pan") marks[tool] = { a: p, b: p };
    updatePlot();
  };
  function move(e) {
    if (!drag || drag.id !== e.pointerId) return;
    if (tool === "pan") {
      const ratio = canvas.clientWidth / canvas.getBoundingClientRect().width;
      camera.x += (e.clientX - drag.x) * ratio;
      camera.y += (e.clientY - drag.y) * ratio;
      drag.x = e.clientX;
      drag.y = e.clientY;
    } else {
      const p = position(e);
      marks[tool].b = p;
      if (tool === "pick") marks[tool].a = p;
    }
    updatePlot();
  }
  canvas.onpointermove = move;
  canvas.onpointerup = (e) => {
    move(e);
    drag = null;
  };
  canvas.onpointercancel = () => {
    if (drag && tool !== "pan") delete marks[tool];
    drag = null;
    updatePlot();
  };
  updatePlot();
}
function zoom(f) {
  const z = Math.max(0.4, Math.min(12, camera.z * f));
  camera.x *= z / camera.z;
  camera.y *= z / camera.z;
  camera.z = z;
  draw();
}
function mapReady() {
  return (
    data.map &&
    gridImage &&
    (!data.map.version || data.map.version === gridVersion)
  );
}
function scanPose() {
  if (!fresh(data.scan)) return null;
  if (
    mode === "scan" ||
    (data.scan.frame && data.scan.frame === data.map?.frame)
  )
    return [0, 0, 1, 0, 0, 1];
  return data.scan.transform;
}
function updatePlot() {
  $("#dock").hidden = !dockOpen;
  $("#panel").setAttribute("aria-expanded", dockOpen);
  const hasMap = mode === "map" && mapReady(),
    s = data.scan,
    pose = scanPose();
  const showScan = prefs.scan && pose && s.points.length;
  $("#map").disabled = mode === "scan";
  $("#map").checked = mode === "map" && prefs.map;
  $("#edit-map").disabled = mode === "scan";
  $("#frame").options[0].textContent = "Bản đồ · " + (data.map?.frame || "map");
  $("#frame").options[1].textContent = "LiDAR · " + (s?.frame || "laser");
  if ((!data.map || mode !== "map") && ["pose", "goal"].includes(tool)) {
    tool = "pan";
    drag = null;
  }
  for (const key in tools) {
    $("#" + key).setAttribute("aria-pressed", tool === key);
    $("#" + key).disabled = !hasMap && ["pose", "goal"].includes(key);
  }
  $("#clear").disabled = !Object.keys(marks).length && tool === "pan";
  $("canvas").style.cursor = tool === "pan" ? "grab" : "crosshair";
  const error =
    mode === "map" && !hasMap
      ? !data.map
        ? "Chưa có bản đồ /map"
        : failedGrid === data.map.version ? "Đang thử tải lại bản đồ" : "Đang tải bản đồ"
      : mode === "scan" && prefs.scan && !showScan
        ? fresh(s)
          ? "Không có điểm hợp lệ"
          : s
            ? "Mất tín hiệu LiDAR"
            : "Chưa nhận /scan"
        : "";
  $("#empty").textContent = error;
  const mark = marks[tool];
  let hint = "";
  if (tool === "pan") {
    if (mode === "map" && prefs.scan && !showScan)
      hint = fresh(s)
        ? pose
          ? "Không có điểm hợp lệ"
          : "Thiếu TF từ LiDAR đến bản đồ"
        : "Chưa có dữ liệu LiDAR";
    else if (!sample && mode === "map" && data.map)
      hint = "Bản đồ nhận cách đây " + age(data.map);
    else
      hint = prefs.grid
        ? "Ô lưới " + String(prefs.cell).replace(".", ",") + " m"
        : "Đã ẩn lưới";
  } else if (tool === "measure")
    hint = mark
      ? "Khoảng cách   " +
        num(Math.hypot(mark.b.x - mark.a.x, mark.b.y - mark.a.y), 2) +
        " m"
      : "Kéo từ điểm đầu đến điểm cuối";
  else if (tool === "pick")
    hint = mark
      ? "X  " + num(mark.a.x, 2) + " m     Y  " + num(mark.a.y, 2) + " m"
      : "Chạm để đọc tọa độ";
  else
    hint =
      "Xem trước · " +
      (mark
        ? tools[tool] +
          "  (" +
          num(mark.a.x, 2) +
          "; " +
          num(mark.a.y, 2) +
          ") m   " +
          num((yaw(mark) * 180) / Math.PI, 0) +
          "°"
        : "Kéo để đặt hướng, không gửi lệnh");
  $("#hint").textContent = error ? "" : hint;
  $("#mapSpeed").textContent = "Vận tốc xe  " + speedReadings()[2];
  $("#metric").textContent = error
    ? ""
    : showScan && tool === "pan"
      ? "Gần nhất  " +
        num(
          s.points.reduce((m, p) => Math.min(m, p[1]), Infinity),
          2,
        ) +
        " m"
      : frameName();
  draw();
}
function viewport() {
  const canvas = $("canvas"),
    w = canvas.clientWidth,
    h = canvas.clientHeight;
  const m = mode === "map" && data.map;
  const angle = m?.yaw || 0,
    dx = m ? (m.w * m.resolution) / 2 : 0,
    dy = m ? (m.h * m.resolution) / 2 : 0;
  const centerX = m
    ? (m.x || 0) + dx * Math.cos(angle) - dy * Math.sin(angle)
    : 0;
  const centerY = m
    ? (m.y || 0) + dx * Math.sin(angle) + dy * Math.cos(angle)
    : 0;
  const width = m
    ? 2 * (Math.abs(dx * Math.cos(angle)) + Math.abs(dy * Math.sin(angle)))
    : 10;
  const height = m
    ? 2 * (Math.abs(dx * Math.sin(angle)) + Math.abs(dy * Math.cos(angle)))
    : 10;
  const scale =
    camera.z *
    Math.min(Math.max(20, w - 92) / width, Math.max(20, h - 56) / height);
  return {
    w,
    h,
    scale,
    x: w / 2 - 21 + camera.x - centerX * scale,
    y: h / 2 + camera.y + centerY * scale,
  };
}
function position(e) {
  const r = $("canvas").getBoundingClientRect(),
    v = viewport();
  return {
    x: (((e.clientX - r.left) * v.w) / r.width - v.x) / v.scale,
    y: (v.y - ((e.clientY - r.top) * v.h) / r.height) / v.scale,
  };
}
function yaw({ a, b }) {
  return Math.atan2(b.y - a.y, b.x - a.x);
}
function draw() {
  if (page !== 0) return;
  const canvas = $("canvas");
  if (!canvas) return;
  const { w, h, x, y, scale } = viewport(),
    dpr = Math.min(devicePixelRatio, 2);
  if (!w || !h || !Number.isFinite(scale) || scale <= 0) return;
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  const g = canvas.getContext("2d");
  g.scale(dpr, dpr);
  g.fillStyle = prefs.background;
  g.fillRect(0, 0, w, h);
  const m = data.map;
  if (mode === "map" && prefs.map && mapReady()) {
    g.save();
    g.translate(x + (m.x || 0) * scale, y - (m.y || 0) * scale);
    g.rotate(-(m.yaw || 0));
    const a = m.w * m.resolution * scale,
      b = m.h * m.resolution * scale;
    g.globalAlpha = prefs.mapAlpha / 100;
    g.imageSmoothingEnabled = false;
    g.drawImage(gridImage, 0, -b, a, b);
    g.restore();
  }
  if (prefs.grid) {
    const cell = prefs.cell * scale;
    if (cell >= 3) {
      g.save();
      g.beginPath();
      g.lineWidth = 1;
      g.strokeStyle = prefs.gridColor;
      g.globalAlpha = prefs.gridAlpha / 100;
      for (let a = x % cell; a < w; a += cell) {
        g.moveTo(Math.round(a) + 0.5, 0);
        g.lineTo(Math.round(a) + 0.5, h);
      }
      for (let b = y % cell; b < h; b += cell) {
        g.moveTo(0, Math.round(b) + 0.5);
        g.lineTo(w, Math.round(b) + 0.5);
      }
      g.stroke();
      g.restore();
    }
  }
  g.save();
  g.translate(x, y);
  const pose = scanPose();
  if (prefs.scan && pose) {
    const [tx, ty, xx, xy, yx, yy] = pose;
    g.save();
    g.translate(tx * scale, -ty * scale);
    const s = data.scan,
      n = prefs.pointSize;
    g.fillStyle = prefs.pointColor;
    g.strokeStyle = prefs.pointColor + "38";
    g.beginPath();
    for (const [i, r] of s.points) {
      const a = s.angle + s.step * i,
        dx = Math.cos(a) * r * scale,
        dy = Math.sin(a) * r * scale;
      const u = xx * dx + xy * dy,
        v = -yx * dx - yy * dy;
      if (prefs.rays && i % 4 === 0) {
        g.moveTo(0, 0);
        g.lineTo(u, v);
      }
      g.fillRect(u - n / 2, v - n / 2, n, n);
    }
    if (prefs.rays) g.stroke();
    g.restore();
  }
  function arrow(a, b, color, head = 10) {
    const angle = Math.atan2(b.y - a.y, b.x - a.x);
    g.save();
    g.translate(a.x, a.y);
    g.rotate(angle);
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    g.strokeStyle = color;
    g.fillStyle = color;
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(len, 0);
    g.stroke();
    g.beginPath();
    g.moveTo(len + 3, 0);
    g.lineTo(len - head, -head * 0.55);
    g.lineTo(len - head, head * 0.55);
    g.fill();
    g.restore();
  }
  if (prefs.axes) {
    const len = prefs.axisLength * scale;
    arrow({ x: 0, y: 0 }, { x: len, y: 0 }, "#e62a25");
    arrow({ x: 0, y: 0 }, { x: 0, y: -len }, "#18b64c");
    g.fillStyle = "#176fe5";
    g.beginPath();
    g.arc(0, 0, 4, 0, Math.PI * 2);
    g.fill();
  }
  if (!$("#empty").textContent)
    for (const [key, { a, b }] of Object.entries(marks)) {
      const u = { x: a.x * scale, y: -a.y * scale },
        v = { x: b.x * scale, y: -b.y * scale };
      if (key === "pose" || key === "goal") {
        const theta = yaw({ a, b });
        const color = key === "goal" ? "#c02470" : "#00804b";
        arrow(
          u,
          { x: u.x + 44 * Math.cos(theta), y: u.y - 44 * Math.sin(theta) },
          color,
          14,
        );
        g.font = "bold 14px sans-serif";
        g.fillStyle = "#202932";
        g.fillRect(u.x - 4, u.y + 9, 79, 23);
        g.fillStyle = "white";
        g.fillText(
          key === "goal" ? "Đích thử" : "Vị trí thử",
          u.x + 2,
          u.y + 26,
        );
      } else {
        g.strokeStyle = "#087add";
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(u.x, u.y);
        g.lineTo(v.x, v.y);
        g.stroke();
        for (const p of [u, v]) {
          g.beginPath();
          g.arc(p.x, p.y, 5, 0, 2 * Math.PI);
          g.fillStyle = "white";
          g.fill();
          g.stroke();
        }
      }
    }
  g.restore();
  const unit = 2 ** Math.round(Math.log2(55 / scale)),
    px = unit * scale;
  g.fillStyle = "#282828df";
  g.fillRect(8, h - 46, Math.max(84, px + 20), 40);
  g.fillStyle = "white";
  g.font = "bold 13px sans-serif";
  g.fillText(Number(unit.toPrecision(3)) + " m", 18, h - 26);
  g.fillRect(18, h - 15, px, 2);
  g.fillRect(18, h - 20, 2, 6);
  g.fillRect(18 + px, h - 20, 2, 6);
}
