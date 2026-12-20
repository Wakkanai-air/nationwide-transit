// 初回は大阪・神戸、2回目以降は前回位置（localStorage）
const saved = JSON.parse(localStorage.getItem("mapView") || "null");
const start = saved || { lat: 34.69, lng: 135.35, zoom: 10 };
const map = L.map("map").setView([start.lat, start.lng], start.zoom);
L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
  attribution: "&copy; OpenStreetMap contributors",
}).addTo(map);

let saveTimer = null;
map.on("moveend", () => {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    const c = map.getCenter();
    localStorage.setItem("mapView", JSON.stringify({ lat: c.lat, lng: c.lng, zoom: map.getZoom() }));
  }, 300);
});

const colors = { rail: "#2563eb", bus: "#f97316", port: "#16a34a", airport: "#ec4899" };
const typeNames = { rail: "鉄道駅", bus: "バス停", port: "港", airport: "空港", ferry: "船", flight: "飛行機" };

function showDetail(p) {
  const el = document.getElementById("pin-detail");
  el.innerHTML = "";
  const title = document.createElement("strong");
  title.textContent = `${p.name}（${typeNames[p.type] || p.type}）`;
  el.appendChild(title);
  el.appendChild(document.createElement("br"));
  if (p.url) {
    const a = document.createElement("a");
    a.href = p.url; a.target = "_blank"; a.rel = "noopener";
    a.textContent = p.operator || "公式ホームページ";
    el.appendChild(a);
  } else {
    el.appendChild(document.createTextNode(p.operator || ""));
  }
}

// サンプル: 近畿分だけ読む。全国化したら表示範囲に応じて地域ファイルを選ぶ。
fetch("data/places/kinki.json").then(r => r.json()).then(places => {
  for (const p of places) {
    L.circleMarker([p.lat, p.lng], { radius: 8, color: colors[p.type] || "#333", fillOpacity: 0.9 })
      .addTo(map)
      .on("click", () => showDetail(p));
  }
}).catch(() => {});

// 事業者一覧: A→Z→あ→ん順、略称・ブランド名検索対応
function sortKey(op) {
  const first = (op.name || "").charAt(0);
  const isAscii = /^[\x00-\x7F]$/.test(first);
  return [isAscii ? 0 : 1, isAscii ? op.name.toLowerCase() : (op.reading || op.name)];
}
let operators = [];
function render(q) {
  const list = document.getElementById("operators");
  list.innerHTML = "";
  const query = (q || "").trim().toLowerCase();
  const hits = operators.filter(op => !query ||
    [op.name, op.reading, ...(op.aliases || [])].join(" ").toLowerCase().includes(query));
  hits.sort((a, b) => {
    const ka = sortKey(a), kb = sortKey(b);
    return ka[0] - kb[0] || ka[1].localeCompare(kb[1], "ja");
  });
  for (const op of hits) {
    const li = document.createElement("li");
    const a = document.createElement("a");
    a.href = op.url; a.target = "_blank"; a.rel = "noopener";
    a.textContent = op.aliases && op.aliases.length ? `${op.name}（${op.aliases[0]}）` : op.name;
    const span = document.createElement("span");
    span.className = "type"; span.textContent = typeNames[op.type] || op.type || "";
    li.append(a, span);
    list.appendChild(li);
  }
  if (!hits.length) list.innerHTML = "<li>見つかりませんでした</li>";
}
fetch("data/operators.json").then(r => r.json()).then(data => {
  operators = data; render("");
}).catch(() => render(""));
document.getElementById("q").addEventListener("input", e => render(e.target.value));

fetch("data/status.json").then(r => r.json()).then(s => {
  document.getElementById("status").textContent = s.checked_at
    ? `最終確認: ${s.checked_at} ／ 増えた ${s.added.length}・減った ${s.removed.length}・開けなかった ${s.unreachable.length}`
    : "最終確認: まだ実行されていません";
}).catch(() => {
  document.getElementById("status").textContent = "最終確認: 不明";
});
