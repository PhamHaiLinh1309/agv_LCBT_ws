const plannerList = [
  "NavFnAStar",
  "NavFnDijkstra",
  "ThetaStar",
  "Smac2D",
  "SmacHybrid",
];
const methods = {
  raw: "RAW",
  simple: "Simple",
  savitzky_golay: "Savitzky–Golay",
  constrained: "Constrained",
  pstmo: "PSTMO",
  adaptive_hybrid: "Adaptive Hybrid",
};
const moduleKey = "lcbt-research-choice";
const selection = { planner_id: "ThetaStar", execute_method: "pstmo" };
function savedSelection() {
  try {
    const item = JSON.parse(localStorage.getItem(moduleKey));
    return plannerList.includes(item?.planner_id) &&
      Object.hasOwn(methods, item.execute_method)
      ? item
      : null;
  } catch {
    return null;
  }
}
Object.assign(selection, savedSelection());
function modulePage() {
  const options = (key, values) =>
    Object.entries(values)
      .map(
        ([id, label]) =>
          `<button data-key="${key}" value="${id}">${label}</button>`,
      )
      .join("");
  $("#view").innerHTML = `<section class="moduleSheet">
 <div class="head"><h1>Mô-đun điều hướng</h1><button class="secondary" id="params">${icon("settings", 20)}Tham số</button></div>
 <div><h2>Lập đường toàn cục</h2><div id="planners" class="choices">${options("planner_id", Object.fromEntries(plannerList.map((n) => [n, n])))}</div></div>
 <div><h2>Xử lý đường</h2><div id="methods" class="choices">${options("execute_method", methods)}</div></div>
 <div class="panelFoot"><div><div id="moduleSummary"></div><small id="moduleNote"></small></div><button class="action" id="storeProfile">${icon("save", 19)}Lưu lựa chọn</button></div></section>`;
  const buttons = document.querySelectorAll(".choices button");
  function updateSelection() {
    for (const b of buttons)
      b.setAttribute("aria-pressed", selection[b.dataset.key] === b.value);
    $("#moduleSummary").textContent =
      selection.planner_id +
      " → " +
      methods[selection.execute_method] +
      " → RPP";
    const saved = savedSelection();
    const same =
      saved &&
      saved.planner_id === selection.planner_id &&
      saved.execute_method === selection.execute_method;
    $("#moduleNote").textContent =
      (same ? "Đã lưu cục bộ" : "Chọn thử") + " · Chưa áp dụng lên xe";
  }
  buttons.forEach(
    (b) =>
      (b.onclick = () => {
        selection[b.dataset.key] = b.value;
        updateSelection();
      }),
  );
  $("#params").onclick = () =>
    dialog(
      "Tham số nghiên cứu",
      lines([
        ["planner_id", selection.planner_id],
        ["execute_method", selection.execute_method],
        ["Bộ điều khiển", "Regulated Pure Pursuit"],
      ]) +
        "<p>RAW giữ đường gốc. Các phương pháp còn lại dùng plugin làm mượt trong repo nghiên cứu.</p>",
    );
  $("#storeProfile").onclick = () => {
    try {
      localStorage.setItem(moduleKey, JSON.stringify(selection));
      updateSelection();
    } catch {
      $("#moduleNote").textContent = "Trình duyệt không cho lưu.";
    }
  };
  updateSelection();
}
