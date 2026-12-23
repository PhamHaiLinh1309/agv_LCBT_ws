// Timed simulation for the standalone HTML. It never publishes commands.
const sim = {
  angle: [0, 0],
  heading: 0,
  rpm: [44, 12],
  ticks: [0, 0],
  rates: [0, 0],
  linear: 0,
  angular: 0,
  last: performance.now(),
  fault: "",
  checking: 0,
  sensors: null,
  beam: 0,
  captured: null,
  // Virtual parts only. Actual counts per turn and geometry have not been measured.
  geometry: { left: 1024, right: 1024, radius: 42.5, track: 254.8 },
};
const sensorNames = ["LiDAR", "IMU BNO055", "Encoder trái", "Encoder phải"];
function advance(t) {
  const dt = Math.min(0.25, (t - sim.last) / 1000);
  sim.last = t;
  const g = sim.geometry;
  for (let i = 0; i < 2; i++) {
    const pitch = i ? g.right : g.left;
    sim.angle[i] += (sim.rpm[i] * dt * Math.PI) / 30;
    sim.ticks[i] = Math.round((sim.angle[i] * pitch) / (Math.PI * 2));
    sim.rates[i] = Math.round((sim.rpm[i] * pitch) / 60);
  }
  sim.linear = ((((sim.rpm[1] + sim.rpm[0]) * Math.PI) / 60) * g.radius) / 1000;
  sim.angular =
    ((((sim.rpm[1] - sim.rpm[0]) * Math.PI) / 30) * g.radius) / g.track;
  sim.heading += sim.angular * dt;
}
function calibrate() {
  const fields = {
    left: "Đếm/vòng trái (×4)",
    right: "Đếm/vòng phải (×4)",
    radius: "Bán kính bánh (mm)",
    track: "Khoảng cách tâm (mm)",
  };
  dialog(
    "Hiệu chuẩn thử",
    `<p>Chỉ dùng cho xe mô phỏng. Xe thật chưa được đo. Các số gợi ý là thông số minh họa.</p>
    <form id="calibration">${Object.entries(fields)
      .map(
        ([key, name]) =>
          `<label>${name}<input name="${key}" type="number" min="${key === "left" || key === "right" ? 1 : 0.1}" max="100000" step="${key === "left" || key === "right" ? 1 : 0.1}" placeholder="${sim.geometry[key]}"></label>`,
      )
      .join("")}<button class="action">Áp dụng thử</button></form>`,
  );
  $("#calibration").onsubmit = (e) => {
    e.preventDefault();
    for (const [key, v] of new FormData(e.target))
      if (v) sim.geometry[key] = Number(v);
    sim.angle = [0, 0];
    sim.heading = 0;
    advance(performance.now());
    $("dialog").close();
    refreshSensors();
  };
}
function pinWarning() {
  const active = !sim.checking && Boolean(sim.fault || inputs.raw === 1023);
  $("nav button:nth-child(4)").classList.toggle("hasFault", active);
  if (page === 1)
    $(".tabs button:nth-child(2)").classList.toggle("hasFault", active);
}
function checkStart() {
  sim.checking = performance.now() + 1400;
  pinWarning();
  if (page === 1 && hardware === 1) paintPins();
}
function pinPreview() {
  $("#hardware").innerHTML =
    `<div class="pinTop"><select id="pinGroup" aria-label="Nhóm chân">${wiring.map(([label], i) => `<option value="${i}">${label}</option>`).join("")}</select><b id="progress" role="status"></b></div>
  <div id="pins"></div><div class="pinFoot"><label>Thử lỗi <select id="fault"><option value="">Không tạo lỗi</option>${wiring[1]
    .slice(1)
    .map(([pin]) => `<option value="${pin}">Thiếu xung ${pin}</option>`)
    .join(
      "",
    )}<option value="IMU">Mất BNO055</option><option value="A1">A1 chạm trần</option></select></label>
  <button id="restart" class="secondary">${icon("refresh", 18)}Mô phỏng khởi động</button></div>
  <p class="pinNote">Thiếu tín hiệu có thể do bánh đứng yên. Kiểm tra lại dây và cảm biến.</p>`;
  $("#pinGroup").value = pinGroup;
  $("#fault").value = sim.fault;
  $("#pinGroup").onchange = (e) => {
    pinGroup = Number(e.target.value);
    paintPins();
  };
  $("#fault").onchange = (e) => {
    sim.fault = e.target.value;
    pinGroup = sim.fault.startsWith("D") ? 1 : 0;
    $("#pinGroup").value = pinGroup;
    checkStart();
    headerData();
  };
  $("#restart").onclick = checkStart;
  paintPins();
}
function paintPins() {
  const testing = performance.now() < sim.checking;
  const problem =
    sim.fault === "IMU"
      ? "BNO055 · kiểm tra D20/D21"
      : sim.fault === "A1" || inputs.raw === 1023
        ? "A1 chạm trần"
        : sim.fault
          ? "Thiếu tín hiệu " + sim.fault
          : "";
  const status = $("#progress");
  status.textContent = testing
    ? "Đang kiểm tra…"
    : problem || "Không phát hiện lỗi mẫu";
  status.className = problem && !testing ? "warn" : "";
  $("#pins").innerHTML = wiring[pinGroup]
    .slice(1)
    .map(([pin, label]) => {
      let state = "Cần đối chiếu",
        fault = false;
      if (pin === "USB-B") state = "Có dữ liệu";
      if (pin === "A1") {
        fault = sim.fault === "A1" || inputs.raw === 1023;
        state = fault
          ? "Chạm trần"
          : inputs.raw == null
            ? "Chưa đo"
            : "Có số ADC";
      }
      if (["D20", "D21"].includes(pin)) {
        fault = sim.fault === "IMU";
        state = fault ? "Mất IMU" : "Có phản hồi";
      }
      if (pinGroup === 1) {
        fault = sim.fault === pin;
        state = fault ? "Thiếu xung" : "Có xung";
      }
      if (testing) {
        state = "Đang thử";
        fault = false;
      }
      return `<div class="pinCheck ${fault ? "fault" : ""}"><strong>${pin}</strong><span>${label}</span><small class="${fault ? "warn" : ""}">${state}</small></div>`;
    })
    .join("");
}

function missingSensor(i) {
  if (i === 1) return sim.fault === "IMU";
  if (i === 2) return ["D2", "D3"].includes(sim.fault);
  if (i === 3) return ["D18", "D19"].includes(sim.fault);
  return false;
}
function sensorPage(index = null) {
  sim.sensors = index;
  sim.captured = null;
  const host = $("#hardware");
  if (index === null) {
    host.innerHTML = `<div class="sensorGrid">${sensorNames
      .map(
        (name, i) =>
          `<button data-sensor="${i}"><h2>${icon(["radar", "pulse", "center", "center"][i])}${name}
      <span class="${missingSensor(i) ? "warn" : ""}">${missingSensor(i) ? "Mất tín hiệu" : "Đang nhận"}</span></h2>
      <output></output><small>${["720 tia / vòng", "Gia tốc · Con quay · Từ kế", "D2 / D3", "D18 / D19"][i]} · Xem thô ›</small></button>`,
      )
      .join(
        "",
      )}</div><div class="previewRow"><span>Tốc độ mẫu · ${sim.rpm.join(" / ")} rpm</span>
      <button class="secondary" id="adjust">Hiệu chuẩn bánh xe</button></div>`;
    host
      .querySelectorAll("[data-sensor]")
      .forEach((b, i) => (b.onclick = () => sensorPage(i)));
    $("#adjust").onclick = calibrate;
  } else {
    host.innerHTML = `<div class="previewRow"><button class="secondary" id="backSensors">‹ Cảm biến</button>
      <h2>${sensorNames[index]} · Dữ liệu thô</h2>
      <button class="secondary" id="freeze">Giữ mẫu</button></div>
      <div class="rawContainer"></div>
      ${
        index === 0
          ? `<div class="previewRow" style="margin-top:12px">
      <button class="secondary" id="prevBeam">‹ Trước</button><span id="range"></span>
      <button class="secondary" id="nextBeam">Tiếp ›</button></div>`
          : ""
      }`;
    $("#backSensors").onclick = () => sensorPage();
    $("#freeze").disabled = missingSensor(index);
    $("#freeze").onclick = (e) => {
      sim.captured = sim.captured === null ? sim.last : null;
      e.target.textContent = sim.captured === null ? "Giữ mẫu" : "Tiếp tục";
      refreshSensors();
    };
    if (index === 0) {
      $("#prevBeam").onclick = () => {
        sim.beam -= 5;
        refreshSensors();
      };
      $("#nextBeam").onclick = () => {
        sim.beam += 5;
        refreshSensors();
      };
    }
  }
  refreshSensors();
}
function refreshSensors() {
  const i = sim.sensors;
  if (i === null) {
    const values = [
      num(data.scan.hz) + " Hz",
      num(data.imu.hz) + " Hz",
      ...sim.ticks.map((t) => t + " đếm"),
    ];
    document
      .querySelectorAll(".sensorGrid output")
      .forEach((o, j) => (o.textContent = missingSensor(j) ? "—" : values[j]));
    return;
  }
  const panel = $(".rawContainer");
  if (missingSensor(i)) {
    panel.innerHTML = `<p class="warn">${i === 1 ? "BNO055 không phản hồi. Kiểm tra D20 và D21." : "Thiếu tín hiệu " + sim.fault + ". Kiểm tra kênh encoder."}</p>`;
    return;
  }
  const t = (sim.captured ?? sim.last) / 1000;
  if (i === 0) {
    const scan = data.scan,
      start = sim.beam,
      end = Math.min(start + 5, scan.points.length);
    panel.innerHTML = `<table class="rawTable"><thead><tr><th>Tia</th><th>Góc (rad)</th><th>Khoảng cách (m)</th></tr></thead>
      <tbody>${scan.points
        .slice(start, end)
        .map(
          ([n, r]) => `<tr><td>${n}</td>
      <td>${num(scan.angle + n * scan.step, 4)}</td><td>${num(r + 0.003 * Math.sin(12 * t + n), 3)}</td></tr>`,
        )
        .join("")}</tbody></table>`;
    $("#range").textContent = `Tia ${start}–${end - 1} / ${scan.points.length}`;
    $("#prevBeam").disabled = start === 0;
    $("#nextBeam").disabled = end === scan.points.length;
  } else if (i === 1) {
    const axes = [
      ["Gia tốc", 0, 0, 981],
      ["Con quay", 0, 0, ((sim.angular * 180) / Math.PI) * 16],
      [
        "Từ kế",
        345 * Math.cos(sim.heading),
        -345 * Math.sin(sim.heading),
        -510,
      ],
    ];
    panel.innerHTML = `<table class="rawTable"><thead><tr><th>Giá trị thô (LSB)</th><th>X</th><th>Y</th><th>Z</th></tr></thead>
      <tbody>${axes.map(([name, ...xyz], row) => `<tr><td>${name}</td>${xyz.map((v, j) => `<td>${Math.round(v + 3 * Math.sin(11 * t + 3 * row + j))}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
  } else {
    const j = i - 2,
      ticks = sim.ticks[j],
      ab = ["00", "01", "11", "10"][ticks & 3];
    panel.innerHTML = lines([
      ["Kênh A · " + (j ? "D18" : "D2"), ab[0]],
      ["Kênh B · " + (j ? "D19" : "D3"), ab[1]],
      ["Bộ đếm ×4", ticks],
      ["Tốc độ đếm", sim.rates[j] + " đếm/s"],
      ["Tốc độ bánh", sim.rpm[j] + " vòng/phút"],
      ["Đếm/vòng mẫu", j ? sim.geometry.right : sim.geometry.left],
    ]);
  }
}
