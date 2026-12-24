// The app observes input independently of which tab is visible.
let manualSelected = false;
let latestPad = {status: "checking"};

function modesPage() {
  manualSelected = false;
  $("#view").innerHTML = `<section id="modes">
    <h1>Chế độ vận hành</h1>
    <div class="modeChoices">
      <button id="manualChoice">
        ${icon("gamepad", 64)}
        <strong>Thủ công</strong>
        <small>Tay cầm Bluetooth</small>
        <span>Xem tay cầm ${icon("next", 20)}</span>
      </button>
      <button disabled>
        ${icon("route", 64)}
        <strong>Tự động</strong>
        <small>Điều hướng theo bản đồ</small>
        <span>Chưa khả dụng</span>
      </button>
    </div>
  </section>`;
  $("#manualChoice").onclick = manualPage;
}

function direction(left, right) {
  const move = left + right, turn = left - right;
  if (!move && !turn) return ["Dừng", 0];
  if (!move) return [turn > 0 ? "Xoay phải" : "Xoay trái", Math.sign(turn) * 90];
  const name = move > 0 ? "Tiến" : "Lùi";
  const side = !turn ? "" : turn > 0 ? " · Rẽ phải" : " · Rẽ trái";
  return [name + side, Math.atan2(turn, move) * 180 / Math.PI];
}

function manualPage() {
  manualSelected = true;
  $("#view").innerHTML = `<section id="manual">
    <div class="manualHead">
      <button id="backModes" aria-label="Trở về chế độ">${icon("back")}</button>
      <h1>Thủ công</h1>
      <div id="padLink" role="status">${icon("bluetooth", 20)}<b></b></div>
    </div>
    <div class="manualPanels">
      <section class="device">
        <h2>${icon("gamepad")}<span id="padName">Tay cầm Bluetooth</span></h2>
        <div id="sticks">${["Tiến / lùi", "Rẽ trái / phải"].map((name, i) =>
          `<div><div class="stick"><i></i></div><small>${name}</small><b id="axis${i}"></b></div>`).join("")}</div>
        <div class="line"><p>Nút đang giữ</p><b id="held"></b></div>
      </section>
      <section class="device">
        <h2>${icon("pulse")}<span id="commandTitle"></span><small id="padState"></small></h2>
        <div id="motion"></div>
        ${["trái", "phải"].map((wheel) => `<div class="pwm">
          <p>PWM ${wheel}</p><div><i></i></div><b></b></div>`).join("")}
      </section>
    </div>
    <p id="padHint"></p>
    <div class="feedbackTitle">${sample ? "Bản mô phỏng" : "Phản hồi từ ROS 2"}</div>
    ${speedStrip()}
  </section>`;
  $("#backModes").onclick = modesPage;
  updateSpeeds();
  paintPad(sample ? {status: "preview"} : latestPad);
}

function pollManual(app) {
  // A missed HTTP response says nothing about the Bluetooth connection.
  // Expire active commands sooner than the link, even during a pending fetch.
  let staleTimer, lostTimer, last, lost = false;
  function watch(pad) {
    clearTimeout(staleTimer);
    clearTimeout(lostTimer);
    lost = false;
    if (pad.sent || pad.state === "DRIVE" || pad.state === "ARM" || pad.buttons?.length) {
      staleTimer = setTimeout(() => {
        last = undefined;
        if (app.isConnected) paintPad({status: "stale"});
      }, pad.sent ? 200 : 750);
    }
    lostTimer = setTimeout(() => {
      lost = true;
      if (app.isConnected) paintPad({status: "error"});
    }, 2000);
  }

  async function check() {
    if (!app.isConnected) return;
    let pad;
    try {
      const r = await fetch("/manual", {signal: AbortSignal.timeout(800)});
      if (!r.ok && r.status !== 404) throw Error();
      pad = r.ok ? await r.json() : {status: "old"};
    } catch {
      if (app.isConnected) setTimeout(check, lost ? 500 : 100);
      return;
    }
    if (!app.isConnected) return;
    watch(pad);
    paintPad(pad);
    setTimeout(check, pad.status === "connected" || pad.status === "checking" ? 25 : 500);
  }
  watch({});
  if (typeof EventSource === "undefined") return check();

  // Push changes over one connection. Fall back to snapshots if the server
  // predates streaming or a proxy buffers the stream.
  const events = new EventSource("/manual/events");
  let silence;
  function fallback() {
    clearTimeout(silence);
    events.onmessage = events.onerror = null;
    events.close();
    if (app.isConnected) check();
  }
  events.onerror = fallback;
  silence = setTimeout(fallback, 800);
  events.onmessage = (event) => {
    if (!app.isConnected) return fallback();
    let pad;
    try {
      pad = JSON.parse(event.data);
    } catch {
      return fallback();
    }
    clearTimeout(silence);
    silence = setTimeout(fallback, 800);
    watch(pad);
    if (event.data !== last) paintPad(pad);
    last = event.data;
  };
}

function paintPad(pad) {
  latestPad = pad;
  // Keep unchanged labels (especially the live status) out of layout updates.
  function setText(node, value) {
    const text = String(value);
    if (node.textContent !== text) node.textContent = text;
  }
  const online = pad.status === "connected";
  const summary = $("#padSummary");
  if (summary) {
    const labels = {
      checking: "Đang kiểm tra", offline: "Chờ tay cầm", denied: "Thiếu quyền",
      unsupported: "Không hỗ trợ", stale: "Dữ liệu chậm", error: "Mất kết nối Pi",
      old: "Cần cập nhật",
    };
    let text = labels[pad.status];
    if (online) {
      const [name, angle] = direction(pad.left, pad.right);
      const arrow = ["↑", "↗", "→", "↘", "↓", "↙", "←", "↖"][(Math.round(angle / 45) + 8) % 8];
      if (pad.sent) text = "USB · " + (pad.left || pad.right ? arrow : name);
      else if (pad.left || pad.right) text = "Dự kiến " + arrow;
      else text = {LOCK: "Đã khóa", ARM: "Giữ L1", DRIVE: "Giữ L1"}[pad.state] || "Đã kết nối";
    }
    setText(summary, text);
    summary.classList.toggle("online", online);
  }
  if (!$("#manual")) return;
  const off = pad.status === "offline" && data.system?.bluetooth === false;
  const states = {
    checking: ["Đang kiểm tra…", "Đang tìm tay cầm Bluetooth trên Pi."],
    preview: ["Bản mô phỏng", "Mở LCBT AGV trên Pi để kiểm tra tay cầm thật."],
    offline: off ? ["Bluetooth đang tắt", "Bật Bluetooth trên Pi rồi kết nối tay cầm."]
      : ["Chưa kết nối", "Bật tay cầm và kết nối Wireless Controller với Pi. Ứng dụng sẽ tự kiểm tra lại."],
    denied: ["Thiếu quyền đọc", "Kiểm tra quyền đọc thiết bị /dev/input/js* của tài khoản chạy app."],
    unsupported: ["Không tương thích", "Chuyển tay cầm sang chế độ Wireless Controller."],
    stale: ["Dữ liệu chậm", "Đang chờ dữ liệu mới từ Pi. Chưa xác định được lệnh hiện tại."],
    error: ["Mất kết nối Pi", "Kiểm tra máy chủ localhost và kết nối SSH."],
    old: ["Cần cập nhật", "Khởi động lại máy chủ LCBT AGV trên Pi để nạp chức năng Thủ công."],
  };
  const hints = {
    LOCK: "Thả L1 và nút East, đưa hai cần về giữa để mở khóa.",
    READY: "Giữ L1 khi hai cần ở giữa, sau đó gạt cần trái để tiến/lùi và cần phải để rẽ.",
    ARM: "Giữ L1, chờ kích hoạt.",
    DRIVE: "Nhả L1 hoặc nhấn East để ngắt lệnh. Giữ nguyên cần quá 750 ms có thể khóa lệnh.",
  };
  const [label, hint] = online ? ["Đã kết nối", hints[pad.state]] : states[pad.status];
  $("#sticks").classList.toggle("offline", !online);
  $("#padLink").classList.toggle("online", online);
  setText($("#padLink b"), label);
  setText($("#padHint"), hint);
  setText($("#padName"), online ? pad.name : "Tay cầm Bluetooth");
  setText($("#held"), online ? pad.buttons.join(" · ") || "Không" : "—");
  setText($("#commandTitle"), pad.sent ? "Lệnh đã ghi USB" : "Lệnh dự kiến");
  setText($("#padState"), online ? {
    LOCK: "Đã khóa", READY: "Sẵn sàng", ARM: "Kích hoạt", DRIVE: "Giữ L1",
  }[pad.state] : "");
  document.querySelectorAll(".stick").forEach((stick, i) => {
    const x = online ? pad.axes[2*i] / 32767 : 0;
    const y = online ? pad.axes[2*i+1] / 32767 : 0;
    stick.firstChild.style.transform = `translate(${x*31}px, ${y*31}px)`;
    setText($("#axis" + i), (i ? "RX " : "LY ") + (online ? Math.round((i ? x : -y)*100) + "%" : "—"));
  });
  const [name, angle] = online ? direction(pad.left, pad.right) : ["Chờ tay cầm", 0];
  const moving = online && !!(pad.left || pad.right);
  const motion = $("#motion");
  if (motion.textContent !== name) {
    motion.innerHTML = icon(moving ? "direction" : "stop", 33) + name;
    motion.classList.toggle("moving", moving);
  }
  motion.firstChild.style.transform = `rotate(${angle}deg)`;
  document.querySelectorAll(".pwm").forEach((row, i) => {
    const value = i ? pad.right : pad.left;
    const width = online ? value / pad.limit * 50 : 0;
    const bar = row.querySelector("i");
    bar.style.left = (50 + Math.min(0, width)) + "%";
    bar.style.width = Math.abs(width) + "%";
    setText(row.querySelector("b"), online ? value : "—");
  });
}
