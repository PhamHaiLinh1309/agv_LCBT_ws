function render() {
  [...$("nav").children].forEach((b, i) =>
    b.setAttribute("aria-current", page === pages[i][2] ? "page" : "false"),
  );
  $("#view").replaceChildren();
  if (page === 0) mountPlot();
  else if (page === 1) hardwarePageContent();
  else if (page === 4) modulePage();
  else if (page === 5) modelPage();
  else if (page === 6) {
    if (manualSelected) manualPage();
    else modesPage();
  } else if (page === 3 && sample) piPage();
  else showSheet();
}
function update() {
  const btn = $("#source");
  btn.innerHTML =
    icon("info", 19) +
    (sample ? "Mô phỏng" : data.system ? "Máy cục bộ" : "Mất kết nối");
  btn.style.color = data.system && !sample ? "var(--good)" : "";
  headerData();
  if (page === 0) updatePlot();
  else if (page === 5 || $("#manual")) updateSpeeds();
  else if (
    (!sample && page === 3) ||
    (page === 1 && (hardware === 0 || (!sample && hardware === 2)))
  )
    showSheet();
}

function resize() {
  const compact = matchMedia(
    "(max-width:690px) and (orientation:portrait)",
  ).matches;
  $("main").style.zoom = compact
    ? 1
    : Math.min(1, innerWidth / 800, innerHeight / 600);
  if (page === 5) drawModel();
  else draw();
}
window.addEventListener("resize", resize);
if (sample) {
  data = example();
  samplePi(true);
  checkStart();
  advance(performance.now());
  setInterval(() => {
    if (document.hidden) return;
    const t = performance.now();
    advance(t);
    if (page === 5) drawModel();
    if (page === 1 && hardware === 2 && sim.captured === null) refreshSensors();
    if (sim.checking && t >= sim.checking) {
      sim.checking = 0;
      pinWarning();
      if (page === 1 && hardware === 1) paintPins();
    }
  }, 100);
  setInterval(() => {
    samplePi();
    if (page === 3) refreshPi();
  }, 1000);
}
try {
  restore();
} catch {}
render();
resize();
update();
if (!sample) {
  // Only the contents of #view are replaced when switching tabs.
  pollManual($("main"));
  poll();
  setInterval(poll, 350);
}
