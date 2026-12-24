// Keep the refresh button mounted while /state updates the current sheet.
function showSheet() {
  const view = page === 1 ? $("#hardware") : $("#view");
  let title, body;
  if (page === 1 && hardware === 0) {
    title = "Cổng USB";
    body = usbDetails(data);
  } else if (page === 1 && hardware === 2) {
    title = "Cảm biến";
    body = sensorDetails(data);
  } else {
    title = data.system?.model || "Hệ thống";
    body = systemDetails(data);
  }
  if (!$(".sheet")) {
    const refresh = page === 1 && hardware === 0 && !sample;
    view.innerHTML = `<section class="sheet"><div class="head"><h1></h1>${refresh ? '<button class="action">' + icon("refresh", 20) + "Quét lại</button>" : ""}</div><div id="rows" class="sheetBody"></div></section>`;
    if (refresh)
      $(".head button").onclick = async (e) => {
        const b = e.currentTarget;
        b.disabled = true;
        b.textContent = "Đang quét";
        await Promise.all([
          poll(),
          new Promise((resolve) => setTimeout(resolve, 400)),
        ]);
        b.disabled = false;
        b.innerHTML = icon("refresh", 20) + "Quét lại";
      };
  }
  $(".head h1").textContent = title;
  $(".head h1").hidden = page === 1;
  $(".head").hidden = page === 1 && (sample || hardware !== 0);
  $("#rows").innerHTML = body;
}

async function loadGrid(m) {
  const r = await fetch("/grid?" + m.version, {
    signal: AbortSignal.timeout(4000),
  });
  if (!r.ok) throw Error("Map unavailable");
  const body = await r.text();
  if (data.map?.version !== m.version) return;
  const bytes = atob(body);
  const image = document.createElement("canvas");
  image.width = m.w;
  image.height = m.h;
  const ctx = image.getContext("2d"),
    pixels = ctx.createImageData(m.w, m.h);
  for (let i = 0; i < bytes.length; i++) {
    const p = bytes.charCodeAt(i);
    if (p > 100) continue;
    const j = 4 * ((m.h - 1 - Math.floor(i / m.w)) * m.w + (i % m.w));
    pixels.data[j] = pixels.data[j + 1] = pixels.data[j + 2] = 255 - 2.55 * p;
    pixels.data[j + 3] = 255;
  }
  ctx.putImageData(pixels, 0, 0);
  gridImage = image;
  gridVersion = m.version;
}
// Keep one download active independently of /state and the visible tab.
let loadingGrid = false, failedGrid = null;
async function refreshGrid() {
  const m = data.map;
  if (sample || mode !== "map" || !m || loadingGrid || gridVersion === m.version) return;
  loadingGrid = true;
  try {
    await loadGrid(m);
    failedGrid = null;
  } catch {
    failedGrid = m.version;
  } finally {
    loadingGrid = false;
  }
  if (data.map?.version !== m.version) refreshGrid();
  else if (page === 0 && mode === "map") updatePlot();
}

let currentPoll;
function poll() {
  if (currentPoll) return currentPoll;
  currentPoll = (async () => {
    try {
      const r = await fetch("/state", {
        signal: AbortSignal.timeout(1800),
      });
      if (!r.ok) throw Error();
      data = await r.json();
      refreshGrid();
    } catch {
      data = {};
      gridImage = null;
      gridVersion = null;
    } finally {
      currentPoll = null;
      update();
    }
  })();
  return currentPoll;
}
