// Prototype controls are local. Monitor mode must never substitute a sample for a missing measurement.
const inputs = { raw: sample ? 758 : null, ref: 5, low: 12, high: 16.8 };
function estimate() {
  const { raw, ref, low, high } = inputs;
  if (sample && sim.fault === "A1") return {};
  if (raw === null || raw >= 1023) return {};
  const pin = (raw * ref) / 1023,
    volts = pin * 4;
  return {
    pin,
    volts,
    percent: Math.max(
      0,
      Math.min(100, Math.round((100 * (volts - low)) / (high - low))),
    ),
  };
}
function headerData() {
  const value = estimate().percent;
  const pct = value ?? 0;
  $("#power").innerHTML =
    `<svg viewBox="0 0 34 20" aria-hidden="true"><rect x="1" y="2" width="28" height="16" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><rect x="31" y="7" width="3" height="6" rx="1" fill="currentColor"/><rect x="4" y="5" width="${(22 * pct) / 100}" height="10" rx="1" fill="currentColor"/></svg>${value ?? "—"}%${!sample && value != null ? " · Tay" : ""}`;
  $("#ip").textContent = sample ? "Ngoại tuyến" : location.origin;
}
function hardwarePage(tab) {
  page = 1;
  hardware = tab;
  render();
}
$("#power").onclick = () => hardwarePage(3);
$("#ip").onclick = () => {
  if (sample) piTab = 2;
  page = 3;
  render();
};
let hardware = 0,
  pinGroup = 0;
const wiring = [
  [
    "Nguồn & tín hiệu",
    ["A1", "Áp nguồn · 30 kΩ / 10 kΩ"],
    ["GND", "Mass chung"],
    ["D20", "BNO055 · SDA"],
    ["D21", "BNO055 · SCL"],
    ["USB-B", "USB-A trên Raspberry Pi"],
  ],
  [
    "Encoder",
    ["D2", "Trái · A"],
    ["D3", "Trái · B"],
    ["D18", "Phải · A"],
    ["D19", "Phải · B"],
  ],
  [
    "BTS7960 trái",
    ["D5", "RPWM"],
    ["D6", "LPWM · chiều tiến"],
    ["D22", "R_EN"],
    ["D23", "L_EN"],
    ["A2", "R_IS · chỉ đấu dây"],
    ["A3", "L_IS · chỉ đấu dây"],
  ],
  [
    "BTS7960 phải",
    ["D7", "RPWM · chiều tiến"],
    ["D8", "LPWM"],
    ["D24", "R_EN"],
    ["D25", "L_EN"],
    ["A4", "R_IS · chỉ đấu dây"],
    ["A5", "L_IS · chỉ đấu dây"],
  ],
];
const checkedPins = new Set();

function pinList() {
  if (sample) {
    pinPreview();
    return;
  }
  const [name, ...pins] = wiring[pinGroup];
  $("#hardware").innerHTML =
    `<div class="pinTop"><select aria-label="Nhóm chân" id="pinGroup">${wiring.map(([n], i) => `<option value="${i}" ${n === name ? "selected" : ""}>${n}</option>`).join("")}</select><b id="progress"></b></div>
 <div id="pins">${pins.map(([pin, label]) => `<label><input type="checkbox" value="${pin}" ${checkedPins.has(pin) ? "checked" : ""}><strong>${pin}</strong><span>${label}</span></label>`).join("")}</div>
 <div class="pinFoot"><span>Đánh dấu thủ công sau khi đối chiếu dây trên Mega.</span><button id="pinReset">Bỏ chọn nhóm</button></div>`;
  function count() {
    $("#progress").textContent =
      "Đã kiểm " +
      pins.filter(([pin]) => checkedPins.has(pin)).length +
      " / " +
      pins.length;
  }
  count();
  $("#pinGroup").onchange = (e) => {
    pinGroup = Number(e.target.value);
    pinList();
  };
  $("#pins").onchange = ({ target }) => {
    if (target.checked) checkedPins.add(target.value);
    else checkedPins.delete(target.value);
    count();
  };
  $("#pinReset").onclick = () => {
    for (const [pin] of pins) checkedPins.delete(pin);
    pinList();
  };
}
function powerPage() {
  const saturated = sample && sim.fault === "A1";
  $("#hardware").innerHTML =
    `<div id="batteryPanel"><div id="chargeBox"></div><form id="powerForm">
 <h2>Cầu chia áp A1 · ×4</h2>
 ${[
   ["raw", "ADC A1", 0, 1023, 1],
   ["ref", "V tham chiếu", 0.01, 6, 0.01],
   ["low", "Mốc 0% (V)", 0, 20, 0.01],
   ["high", "Mốc 100% (V)", 0, 20, 0.01],
 ]
   .map(
     ([id, label, min, max, step]) =>
       `<label>${label}<input name="${id}" type="number" required min="${min}" max="${max}" step="${step}" value="${saturated && id === "raw" ? 1023 : (inputs[id] ?? "")}" ${saturated ? "disabled" : ""} placeholder="Nhập số"></label>`,
   )
   .join("")}
 <p id="voltageNote">${saturated ? "Đang thử lỗi A1. Chọn “Không tạo lỗi” trong Chân Mega để nhập lại." : "Ước tính tuyến tính từ số nhập tay. Hai mốc điện áp minh họa, chưa hiệu chuẩn."}</p>
 <div class="row"><button class="action" type="submit">Tính lại</button><button class="secondary" type="button" id="forget">Xóa số đo</button></div>
 </form></div>`;
  function refresh() {
    const { pin, volts, percent } = estimate();
    $("#chargeBox").innerHTML =
      `<h2>18650 · 4S4P</h2><div id="pack">${Array.from({ length: 10 }, (_, i) => `<i style="background:linear-gradient(90deg,#23815f ${Math.max(0, Math.min(100, (percent || 0) * 10 - i * 100))}%,#dce3e5 0)"></i>`).join("")}</div>
 <output>${percent ?? "—"}%</output><p>${inputs.raw === 1023 || saturated ? "ADC chạm trần" : inputs.raw === null ? "Chưa nhập ADC" : "Dung lượng ước tính"}</p>
 ${lines([
   ["Điện áp A1", pin == null ? "—" : num(pin, 3) + " V"],
   ["Nguồn", volts == null ? "—" : num(volts, 2) + " V"],
 ])}`;
    headerData();
    if (sample) pinWarning();
  }
  refresh();
  if (saturated) {
    $("#powerForm")
      .querySelectorAll("button")
      .forEach((b) => (b.disabled = true));
    return;
  }
  $("#forget").onclick = () => {
    inputs.raw = null;
    powerPage();
  };
  $("#powerForm").onsubmit = (e) => {
    e.preventDefault();
    const values = Object.fromEntries(
      [...new FormData(e.target)].map(([k, v]) => [k, Number(v)]),
    );
    if (values.high <= values.low) {
      $("#voltageNote").textContent = "Mốc 100% phải cao hơn mốc 0%.";
      return;
    }
    Object.assign(inputs, values);
    powerPage();
  };
}

function hardwarePageContent() {
  $("#view").innerHTML =
    `<div class="tabs">${["Cổng USB", "Chân Mega", "Cảm biến", "Pin A1"].map((label, i) => `<button aria-pressed="${hardware === i}">${label}</button>`).join("")}</div><section id="hardware"></section>`;
  document
    .querySelectorAll(".tabs button")
    .forEach((b, i) => (b.onclick = () => hardwarePage(i)));
  if (sample) pinWarning();
  if (sample && hardware === 2) sensorPage();
  else if (hardware === 1) pinList();
  else if (hardware === 3) powerPage();
  else showSheet();
}

function usbDetails(d) {
  const devices = [
    ["Arduino Mega 2560", "CH340", "1a86:7523", "cpu"],
    ["LiDAR", "CP2102", "10c4:ea60", "radar"],
  ];
  const matched = new Set();
  let body =
    '<div class="pair">' +
    devices
      .map(([name, chip, id, key]) => {
        const hits = d.ports?.filter((p) => p.usb === id) || [];
        if (hits.length === 1) matched.add(hits[0]);
        const status = !d.ports
          ? "Chưa kiểm tra"
          : !hits.length
            ? "Không thấy"
            : hits.length > 1
              ? "Trùng mã USB"
              : hits[0].path;
        return `<section class="device"><h2>${icon(key)}${name}</h2>${lines([
          ["Chip USB", chip],
          ["Cổng", status],
        ])}</section>`;
      })
      .join("") +
    "</div>";
  const other = d.ports?.filter((p) => !matched.has(p)) || [];
  if (other.length)
    body +=
      "<p>Cổng chưa xác định</p>" +
      lines(other.map((p) => [escapeText(p.path), p.usb || "Chưa rõ mã"]));
  return body;
}

function sensorDetails(d) {
  return (
    '<div class="sensorGrid">' +
    [
      ["LiDAR", d.scan, "radar", "/scan"],
      ["IMU BNO055", d.imu, "pulse", "/imu/data"],
      ["Encoder trái", d.left_wheel, "wheel", "D2 / D3"],
      ["Encoder phải", d.right_wheel, "wheel", "D18 / D19"],
    ]
      .map(([name, s, k, source]) => {
        const current = fresh(s);
        const rows = [
          ["Tín hiệu", current ? "Đang nhận" : s ? "Đã mất" : "Chưa nhận"],
        ];
        if (current) {
          rows.push(["Tần số", s.hz != null ? num(s.hz) + " Hz" : "—"]);
          if (s.rpm != null) rows.push(["Tốc độ khớp", num(s.rpm) + " vòng/phút"]);
          if (s.position != null) rows.push(["Góc khớp", num(s.position, 2) + " rad"]);
        } else if (s) rows.push(["Lần cuối", age(s) + " trước"]);
        return `<section class="device"><h2>${icon(k)}${name}<small>${source}</small></h2>${lines(rows)}</section>`;
      })
      .join("") +
    "</div>"
  );
}
