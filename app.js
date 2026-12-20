// 全国交通検索（GitHub版）
// - 事業者: operators.json（A→Z→あ→ん順。その順で表示する）
// - ピン: <緯度>_<経度>.json（全部一番上に置く形）に1度四方で分割。
// - 同名・近接ピンは詳細表示時に事業者を統合（共同運行・複数乗り入れ対応）。
// - terminal-operators.json / airport-airlines.json で主要ターミナル・空港の乗り入れを追加表示。
//   見えている範囲のセルだけ読み込み、個別ピンをcanvasに描く（まとめない）。
"use strict";

const KIND_NAMES = ["鉄道駅", "バス停", "港", "空港"];
const KIND_COLORS = ["#2563eb", "#f97316", "#16a34a", "#ec4899"];
const enabledKinds = [true, true, true, true];

// 初回は大阪・神戸、2回目以降は前回見ていた場所
let saved = null;
try { saved = JSON.parse(localStorage.getItem("mapView") || "null"); } catch (e) { saved = null; }
const start = saved && isFinite(saved.lat) ? saved : { lat: 34.69, lng: 135.35, zoom: 10 };
const map = L.map("map").setView([start.lat, start.lng], start.zoom);
L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
  attribution: "&copy; OpenStreetMap contributors",
  maxZoom: 19,
}).addTo(map);

// ---- ピンの読み込み（表示範囲のセルだけ） ----
let manifest = null;
const cellCache = new Map(); // file -> Promise<cell|null>
let selected = null; // {lat,lng,kind,name,detail}

function cellFile(lat, lon) {
  return Math.floor(lat) + "_" + Math.floor(lon) + ".json";
}
function loadCell(file) {
  if (!cellCache.has(file)) {
    cellCache.set(file, fetch(file)
      .then(r => (r.ok ? r.json() : null))
      .catch(() => null));
  }
  return cellCache.get(file);
}
function cellsForBounds(bounds) {
  const files = [];
  const valid = manifest ? new Set(manifest.cells.map(c => c.file)) : null;
  for (let lat = Math.floor(bounds.getSouth()); lat <= Math.floor(bounds.getNorth()); lat++) {
    for (let lon = Math.floor(bounds.getWest()); lon <= Math.floor(bounds.getEast()); lon++) {
      const f = lat + "_" + lon + ".json";
      if (!valid || valid.has(f)) files.push(f);
    }
  }
  return files;
}
let loadSeq = 0;
async function ensureCells() {
  const seq = ++loadSeq;
  const files = cellsForBounds(map.getBounds().pad(0.25));
  document.getElementById("pin-count").textContent = "ピンを読み込み中…";
  await Promise.all(files.map(loadCell));
  if (seq !== loadSeq) return; // 古い読み込み結果は捨てる
  pinLayer.redraw();
}

// 読み込み済みセルのうち、表示範囲内・表示種別のピンを列挙する
function visiblePoints(bounds) {
  const out = [];
  const files = cellsForBounds(bounds);
  for (const f of files) {
    const p = cellCache.get(f);
    if (!p || !p._cell) continue;
    const cell = p._cell;
    for (const pt of cell.points) {
      if (!enabledKinds[pt[2]]) continue;
      const lat = pt[0] / 100000, lng = pt[1] / 100000;
      if (lat < bounds.getSouth() || lat > bounds.getNorth() ||
          lng < bounds.getWest() || lng > bounds.getEast()) continue;
      out.push({ lat, lng, kind: pt[2], name: cell.names[pt[3]], detail: cell.details[pt[4]] });
    }
  }
  return out;
}
// fetch結果を同期的に引けるよう、解決時にセル本体をPromiseへ付けておく
const origLoadCell = loadCell;
loadCell = function (file) {
  const p = origLoadCell(file);
  p.then(cell => { p._cell = cell; });
  return p;
};

// ---- 個別ピンをcanvasに描くレイヤー（まとめない・間引かない） ----
const PinLayer = L.Layer.extend({
  onAdd(m) {
    this._map = m;
    this._canvas = L.DomUtil.create("canvas", "pin-canvas leaflet-zoom-animated");
    m.getPanes().overlayPane.appendChild(this._canvas);
    m.on("moveend zoomend resize", this.redraw, this);
    m.on("zoomstart", this._hide, this);
    this.redraw();
  },
  onRemove(m) {
    L.DomUtil.remove(this._canvas);
    m.off("moveend zoomend resize", this.redraw, this);
    m.off("zoomstart", this._hide, this);
  },
  _hide() { this._canvas.style.opacity = "0"; },
  redraw() {
    const m = this._map;
    if (!m || !this._canvas) return;
    const size = m.getSize();
    const dpr = window.devicePixelRatio || 1;
    this._canvas.width = size.x * dpr;
    this._canvas.height = size.y * dpr;
    this._canvas.style.width = size.x + "px";
    this._canvas.style.height = size.y + "px";
    this._canvas.style.opacity = "1";
    L.DomUtil.setPosition(this._canvas, m.containerPointToLayerPoint([0, 0]));
    const ctx = this._canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size.x, size.y);

    const bounds = m.getBounds();
    const points = visiblePoints(bounds);
    const zoom = m.getZoom();
    const radius = zoom <= 6 ? 1.2 : zoom <= 9 ? 2 : zoom <= 12 ? 3 : 4.5;
    for (let kind = 0; kind < 4; kind++) {
      ctx.beginPath();
      for (const p of points) {
        if (p.kind !== kind) continue;
        const cp = m.latLngToContainerPoint([p.lat, p.lng]);
        ctx.moveTo(cp.x + radius, cp.y);
        ctx.arc(cp.x, cp.y, radius, 0, Math.PI * 2);
      }
      ctx.fillStyle = KIND_COLORS[kind];
      ctx.globalAlpha = 0.85;
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (selected) {
      const cp = m.latLngToContainerPoint([selected.lat, selected.lng]);
      ctx.beginPath();
      ctx.arc(cp.x, cp.y, radius + 5, 0, Math.PI * 2);
      ctx.strokeStyle = "#111";
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    const total = manifest ? manifest.total.toLocaleString() : "304,880";
    document.getElementById("pin-count").textContent =
      "表示範囲のピン " + points.length.toLocaleString() + "件 / 全国" + total + "件";
  },
});
const pinLayer = new PinLayer();
pinLayer.addTo(map);

// ---- 事業者（公式URL対応付け） ----
let operators = [];
let terminalOperators = []; // [{names:[], lat,lng,radius_m, operators:[]}]
let airportAirlines = {}; // 空港名 -> [航空会社名]
const operatorLookup = new Map();
function normalizeOperatorName(s) {
  return s.trim()
    .replace(/^(株式会社|\(株\)|（株）|一般財団法人|一般社団法人|公益財団法人|公益社団法人|有限会社|合同会社)/, "")
    .replace(/(株式会社|\(株\)|（株）|有限会社|合同会社)$/, "")
    .trim();
}
function buildOperatorLookup() {
  for (const op of operators) {
    for (const key of [op.name, ...(op.aliases || [])]) {
      if (!operatorLookup.has(key)) operatorLookup.set(key, op);
      const n = normalizeOperatorName(key);
      if (!operatorLookup.has(n)) operatorLookup.set(n, op);
    }
  }
}
function findOperator(name) {
  return operatorLookup.get(name) || operatorLookup.get(normalizeOperatorName(name)) || null;
}

// ---- ピンを押したら詳細を地図の下に出す（必ず出す） ----
function collectOperators(p) {
  const seen = new Set();
  const out = [];
  const add = name => {
    const n = (name || "").trim();
    if (!n || seen.has(n)) return;
    seen.add(n); out.push(n);
  };
  // 自分自身＋同名・近接（約200m）ピンの事業者を統合
  const bounds = map.getBounds();
  for (const q of visiblePoints(bounds)) {
    if (q.kind !== p.kind || q.name !== p.name) continue;
    const dLat = (q.lat - p.lat) * 111000;
    const dLng = (q.lng - p.lng) * 111000 * Math.cos(p.lat * Math.PI / 180);
    if (dLat * dLat + dLng * dLng > 200 * 200) continue;
    (q.detail || "").split("、").forEach(add);
  }
  (p.detail || "").split("、").forEach(add);
  // 主要ターミナル乗り入れ（名前一致または半径内）
  for (const t of terminalOperators) {
    const nameHit = (t.names || []).includes(p.name);
    let near = false;
    if (isFinite(t.lat) && isFinite(t.lng)) {
      const dLat = (t.lat - p.lat) * 111000;
      const dLng = (t.lng - p.lng) * 111000 * Math.cos(p.lat * Math.PI / 180);
      near = dLat * dLat + dLng * dLng <= (t.radius_m || 300) ** 2;
    }
    if (nameHit || near) (t.operators || []).forEach(add);
  }
  // 空港の就航航空会社（コードシェア含む）
  if (p.kind === 3) {
    const base = p.name.replace(/（.*）$/, "");
    for (const key of [p.name, base]) {
      (airportAirlines[key] || []).forEach(add);
    }
  }
  return out;
}
function showDetail(p) {
  selected = p;
  const el = document.getElementById("pin-detail");
  el.innerHTML = "";
  const title = document.createElement("strong");
  title.className = "place";
  title.textContent = p.name + "（" + KIND_NAMES[p.kind] + "）";
  el.appendChild(title);
  el.appendChild(document.createElement("br"));
  const parts = collectOperators(p);
  if (!parts.length) {
    el.appendChild(document.createTextNode("事業者情報なし"));
  }
  parts.forEach((part, i) => {
    if (i) el.appendChild(document.createTextNode("、"));
    const op = findOperator(part);
    if (op && op.url) {
      const a = document.createElement("a");
      a.href = op.url;
      a.target = "_blank";
      a.rel = "noopener";
      a.textContent = part;
      el.appendChild(a);
    } else {
      el.appendChild(document.createTextNode(part));
    }
  });
  pinLayer.redraw();
}
map.on("click", e => {
  const bounds = map.getBounds();
  const points = visiblePoints(bounds);
  const click = map.latLngToContainerPoint(e.latlng);
  let best = null, bestDist = 16 * 16; // タップ判定は半径16pxまで広げる
  for (const p of points) {
    const cp = map.latLngToContainerPoint([p.lat, p.lng]);
    const dx = cp.x - click.x, dy = cp.y - click.y;
    const d = dx * dx + dy * dy;
    if (d < bestDist) { bestDist = d; best = p; }
  }
  if (best) {
    showDetail(best);
  } else {
    selected = null;
    document.getElementById("pin-detail").textContent =
      "近くにピンがありません。地図を拡大してピンを押してください。";
    pinLayer.redraw();
  }
});

// 地図を動かしたら、前回位置を覚えて、表示範囲のピンを読み込む。
// 少し動かしただけで再読み込みしないよう、止まってからまとめて処理する。
let moveTimer = null;
map.on("moveend", () => {
  clearTimeout(moveTimer);
  moveTimer = setTimeout(() => {
    const c = map.getCenter();
    try {
      localStorage.setItem("mapView", JSON.stringify({ lat: c.lat, lng: c.lng, zoom: map.getZoom() }));
    } catch (e) { /* 保存できなくても表示は続ける */ }
    ensureCells();
  }, 300);
});

// 種別フィルタ
document.querySelectorAll("#filters input[data-kind]").forEach(cb => {
  cb.addEventListener("change", () => {
    enabledKinds[Number(cb.dataset.kind)] = cb.checked;
    pinLayer.redraw();
  });
});

// 全画面
document.getElementById("fullscreen").addEventListener("click", () => {
  const wrap = document.getElementById("map-wrap");
  if (document.fullscreenElement) document.exitFullscreen();
  else if (wrap.requestFullscreen) wrap.requestFullscreen();
});
document.addEventListener("fullscreenchange", () => {
  setTimeout(() => { map.invalidateSize(); ensureCells(); }, 100);
});

// ---- 事業者一覧・検索（A→Z→あ→ん順はファイルの順のまま） ----
function renderOperators(q) {
  const list = document.getElementById("operators");
  const query = (q || "").trim().toLowerCase();
  let hits = operators.filter(op => !query ||
    [op.name, op.kind, op.services, ...(op.aliases || [])].join(" ").toLowerCase().includes(query));
  if (query) {
    // 名前・略称が一致するものを先に（同順位内はA→Z→あ→ん順のまま）
    const rank = op =>
      op.name.toLowerCase() === query || (op.aliases || []).some(a => a.toLowerCase() === query) ? 0 :
      op.name.toLowerCase().includes(query) ? 1 :
      (op.aliases || []).some(a => a.toLowerCase().includes(query)) ? 2 : 3;
    hits = hits.map((op, i) => [rank(op), i, op]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(x => x[2]);
  }
  document.getElementById("operator-count").textContent =
    "（" + hits.length.toLocaleString() + " / " + operators.length.toLocaleString() + "件）";
  const frag = document.createDocumentFragment();
  for (const op of hits) {
    const li = document.createElement("li");
    const a = document.createElement("a");
    a.href = op.url;
    a.target = "_blank";
    a.rel = "noopener";
    a.textContent = op.aliases && op.aliases.length ? op.name + "（" + op.aliases[0] + "）" : op.name;
    const span = document.createElement("span");
    span.className = "type";
    span.textContent = op.kind || "";
    li.append(a, span);
    if (op.services) {
      const s = document.createElement("span");
      s.className = "services";
      s.textContent = op.services;
      li.appendChild(s);
    }
    frag.appendChild(li);
  }
  list.innerHTML = "";
  if (hits.length) list.appendChild(frag);
  else list.innerHTML = "<li>見つかりませんでした</li>";
}
let searchTimer = null;
document.getElementById("q").addEventListener("input", e => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => renderOperators(e.target.value), 150);
});

// ---- 初期読み込み ----
fetch("manifest.json").then(r => r.json()).then(m => {
  manifest = m;
  renderStatus();
  ensureCells();
}).catch(() => ensureCells());

fetch("terminal-operators.json").then(r => r.ok ? r.json() : []).then(d => { terminalOperators = d; }).catch(() => {});
fetch("airport-airlines.json").then(r => r.ok ? r.json() : {}).then(d => { airportAirlines = d; }).catch(() => {});
fetch("operators.json").then(r => r.json()).then(data => {
  operators = data;
  buildOperatorLookup();
  renderStatus();
  renderOperators("");
}).catch(() => renderOperators(""));

let statusData = null;
function renderStatus() {
  const el = document.getElementById("status");
  if (statusData && statusData.checked_at) {
    el.textContent = "最終確認: " + statusData.checked_at + " ／ 増えた " + statusData.added.length +
      "・減った " + statusData.removed.length + "・開けなかった " + statusData.unreachable.length;
  } else if (operators.length && manifest) {
    el.textContent = "事業者" + operators.length.toLocaleString() + "件・ピン" +
      manifest.total.toLocaleString() + "件を登録済み（毎日の自動確認はまだ実行されていません）";
  }
}
fetch("status.json").then(r => r.json()).then(s => {
  statusData = s;
  renderStatus();
}).catch(() => {
  document.getElementById("status").textContent = "最終確認: 不明";
});
