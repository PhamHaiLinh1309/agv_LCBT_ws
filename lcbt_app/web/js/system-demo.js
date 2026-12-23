// Illustrative operating points for the offline preview only. Input current
// represents an external meter, independent of the PMIC and Mega A1.
const piPreview = [
  {
    label: "Chờ",
    cpu: 8,
    freq: 1.5,
    temp: 40.2,
    ram: 1.5,
    fan: 0,
    volts: 5.09,
    amps: [
      0.49, 0.52, 0.54, 0.5, 0.48, 0.5, 0.51, 0.52, 0.71, 0.56, 0.52, 0.5, 0.48,
      0.51, 0.56, 0.51, 0.49, 0.51, 0.53, 0.51, 0.52,
    ],
    rails: [
      [0.75, 0.88],
      [3.3, 0.19],
      [1.8, 0.13],
    ],
  },
  {
    label: "Quét LiDAR",
    cpu: 34,
    freq: 2.4,
    temp: 46.3,
    ram: 3.2,
    fan: 0,
    volts: 5.06,
    amps: [
      0.76, 0.79, 0.78, 0.85, 0.87, 0.84, 1.03, 1.06, 0.98, 0.99, 1.15, 1.08,
      1.04, 1.02, 1.07, 1.01, 0.98, 1.04, 1.12, 1.05, 1.08,
    ],
    rails: [
      [0.87, 2.18],
      [3.31, 0.31],
      [1.8, 0.21],
    ],
  },
  {
    label: "Lập bản đồ",
    cpu: 76,
    freq: 2.4,
    temp: 62.7,
    ram: 5.4,
    fan: 3480,
    volts: 5.02,
    amps: [
      1.08, 1.16, 1.1, 1.14, 1.26, 1.59, 1.51, 1.64, 1.66, 1.78, 1.6, 1.71,
      1.87, 1.68, 1.61, 1.76, 1.59, 1.69, 1.78, 1.67, 1.72,
    ],
    rails: [
      [0.9, 4.36],
      [3.29, 0.38],
      [1.79, 0.24],
    ],
  },
];
let piTab = 0,
  piLoad = 1;

let piSample, refreshPi;
function samplePi(reset = false) {
  const base = piPreview[piLoad],
    t = Math.floor(performance.now() / 1000);
  const noise = Math.sin(t * 1.7) * 0.6 + Math.sin(t * 0.71) * 0.4;
  const factor = 1 + 0.085 * noise;
  const amps = reset ? base.amps.slice() : piSample.amps.slice(1);
  if (!reset) amps.push(base.amps.at(-1) * factor);
  piSample = {
    ...base,
    amps,
    uptime: new Date((7200 + t) * 1000).toISOString().slice(11, 19),
    cpu: Math.round(base.cpu + noise * 7),
    freq: Math.min(2.4, base.freq - 0.1 + 0.1 * noise),
    ram: base.ram + 0.1 * Math.sin(t * 0.37),
    temp: base.temp + 0.8 * Math.sin(t * 0.45),
    fan: Math.round(base.fan * (1 + 0.02 * noise)),
    volts: base.volts - 0.02 * noise,
    rails: base.rails.map(([v, a]) => [v + 0.01 * noise, a * factor]),
    signal: Math.round(-54 + 4 * noise),
  };
}
function piOverview(load) {
  const meter = (label, used, total, text) =>
    `<div class="meter"><div>${label}<b>${text}</b></div>
      <progress aria-label="${label}" value="${used}" max="${total}"></progress></div>`;
  const amps = load.amps.at(-1);
  // Use the same 0–2 A scale for all three preview scenarios.
  const trace = load.amps.map((a, i) => i * 16 + "," + (84 - a * 40)).join(" ");
  return `<div class="pair">
    <section class="device">
      ${meter("CPU", load.cpu, 100, load.cpu + "%")}
      ${meter("RAM đã dùng", load.ram, 8, num(load.ram) + " / 8 GiB")}
      ${meter("Lưu trữ (ROM) đã dùng", 23.6, 64, "23,6 / 64 GiB")}
      ${lines([
        ["Nhiệt độ CPU", num(load.temp) + " °C"],
        ["Xung nhịp", num(load.freq) + " GHz"],
        ["Quạt", load.fan ? load.fan + " vòng/phút" : "Đang dừng"],
        ["Thời gian chạy", load.uptime],
      ])}
    </section>
    <section class="device">
      <h2>Dòng đầu vào 5 V</h2>
      <div class="piAmps">${num(amps, 2)} A <small>· Đồng hồ ngoài (mẫu)</small></div>
      <svg class="piPlot" viewBox="0 0 320 85" role="img" aria-label="Dòng điện mẫu 20 giây qua, từ 0 đến 2 A">
        <path d="M0 4H320 M0 44H320 M0 84H320" stroke="#d3dce2" fill="none"/>
        <polygon points="0,84 ${trace} 320,84" fill="#d5e9fa"/>
        <polyline points="${trace}" fill="none" stroke="#1766a5" stroke-width="2.5" stroke-linejoin="round"/>
      </svg>
      <div class="piTimeline"><span>20 giây trước</span><span>Đỉnh ${num(Math.max(...load.amps), 2)} A</span></div>
      <div class="row" style="justify-content:space-between"><b>${num(load.volts, 2)} V</b><b>${num(load.volts * amps, 2)} W</b></div>
      <button class="piMore">Xem các nhánh nguồn</button>
    </section>
  </div>`;
}

function piPower(load) {
  const rows = [
    ["Đầu vào 5 V", load.volts, load.amps.at(-1)],
    ...load.rails.map(([v, a], i) => [
      ["VDD_CORE", "3V3_SYS", "1V8_SYS"][i],
      v,
      a,
    ]),
  ];
  return `<table aria-label="Điện áp, dòng điện và công suất mẫu">
    <thead><tr><th>Nguồn</th><th>Điện áp</th><th>Dòng điện</th><th>Công suất</th></tr></thead>
    <tbody>${rows
      .map(
        ([label, v, a]) => `<tr><th scope="row">${label}</th>
      <td>${num(v, 2)} V</td><td>${num(a, 2)} A</td><td>${num(v * a, 2)} W</td></tr>`,
      )
      .join("")}</tbody>
  </table>
  <p class="piNote">Dòng đầu vào là số mẫu của đồng hồ đo ngoài. Pi 5 chỉ đo được dòng trên từng nhánh của chip quản lý nguồn (PMIC). Tải USB và các thiết bị lấy trực tiếp 5 V nằm ngoài phép đo này.</p>
  <p class="piNote">Chân A1 của Mega chỉ đo điện áp pin qua cầu chia áp.</p>`;
}

function piNetwork() {
  return `<div class="pair"><section class="device">
    <h2>Mạng Wi-Fi</h2>${lines([
      ["Tên mạng", "LCBT-Lab"],
      ["Giao diện", "wlan0"],
      ["IPv4", "192.0.2.5"],
      ["Cổng mạng", "192.0.2.1"],
      ["Tín hiệu", piSample.signal + " dBm"],
      ["Ethernet", "Chưa cắm"],
      ["Bluetooth", "Đang bật"],
    ])}</section>
    <section class="device"><h2>Phần mềm</h2>${lines([
      ["Tên máy", "lcbt-pi5"],
      ["Hệ điều hành", "Ubuntu 24.04"],
      ["Kiến trúc", "aarch64"],
      ["ROS 2", "Jazzy"],
      ["ROS_DOMAIN_ID", "0"],
      ["Node hoạt động", "8"],
    ])}</section></div>`;
}

function piPage() {
  $("#view").innerHTML = `<div class="tabs">
    ${["Tổng quan", "Nguồn điện", "Mạng & ROS 2"].map((name, i) => `<button aria-pressed="${i === piTab}">${name}</button>`).join("")}
    </div><section id="piDetails">
      <div class="head"><h1>Raspberry Pi 5</h1><small>${icon("refresh", 15)} Cập nhật mỗi giây</small>
        ${
          piTab === 2
            ? ""
            : `<label>Tải mẫu <select id="piLoad">
          ${piPreview.map((p, i) => `<option value="${i}" ${piLoad === i ? "selected" : ""}>${p.label}</option>`).join("")}
        </select></label>`
        }
      </div><div id="piContent"></div>
    </section>`;
  const switchTab = (i) => {
    piTab = i;
    piPage();
    document.querySelectorAll(".tabs button")[i].focus({ preventScroll: true });
  };
  document
    .querySelectorAll(".tabs button")
    .forEach((b, i) => (b.onclick = () => switchTab(i)));
  function paint() {
    const content = $("#piContent");
    const button = content.querySelector(".piMore");
    const html =
      piTab === 0
        ? piOverview(piSample)
        : piTab === 1
          ? piPower(piSample)
          : piNetwork();
    // Preserve the touch target and keyboard focus during a refresh.
    if (button) {
      const next = document.createElement("template");
      next.innerHTML = html;
      content
        .querySelector(".device")
        .replaceWith(next.content.querySelector(".device"));
      for (const sel of [".piAmps", ".piPlot", ".piTimeline", ".row"])
        content.querySelector(sel).replaceWith(next.content.querySelector(sel));
    } else {
      content.innerHTML = html;
      if (piTab === 0) $(".piMore").onclick = () => switchTab(1);
    }
  }
  refreshPi = paint;
  if (piTab !== 2)
    $("#piLoad").onchange = (e) => {
      piLoad = Number(e.target.value);
      samplePi(true);
      paint();
    };
  paint();
}
