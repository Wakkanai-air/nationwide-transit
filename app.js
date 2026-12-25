// 全国交通検索（GitHub版）
// - 事業者: operators.json（A→Z→あ→ん順。その順で表示する）
// - ピン: <緯度>_<経度>.json（全部一番上に置く形）に1度四方で分割。
// - 同名・近接ピンは詳細表示時に事業者を統合（共同運行・複数乗り入れ対応）。
// - terminal-operators.json / airport-airlines.json で主要ターミナル・空港の乗り入れを追加表示。
//   見えている範囲のセルだけ読み込み、個別ピンをcanvasに描く（まとめない）。
"use strict";

const KIND_NAMES = ["鉄道駅", "バス停", "港", "空港", "索道･ﾘﾌﾄ"];
const KIND_COLORS = ["#2563eb", "#f97316", "#16a34a", "#ec4899", "#9333ea"];
const enabledKinds = [true, true, true, true, true];
const PREFECTURES = ["北海道","青森県","岩手県","宮城県","秋田県","山形県","福島県","茨城県","栃木県","群馬県","埼玉県","千葉県","東京都","神奈川県","新潟県","富山県","石川県","福井県","山梨県","長野県","岐阜県","静岡県","愛知県","三重県","滋賀県","京都府","大阪府","兵庫県","奈良県","和歌山県","鳥取県","島根県","岡山県","広島県","山口県","徳島県","香川県","愛媛県","高知県","福岡県","佐賀県","長崎県","熊本県","大分県","宮崎県","鹿児島県","沖縄県"];
const selectedPrefs = new Set(); // 都道府県番号。空なら全部
const selectedOperators = new Set(); // 事業者名。空なら全部
function halfWidth(s) { return String(s == null ? "" : s).replace(/[Ａ-Ｚａ-ｚ０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0)); }
// 検索専用の正規化。検索クエリと検索対象（スポット索引・事業者名・別名・
// 絞り込み候補）の全部に同じものを掛けるので、どちらの表記で入力しても
// どちらの表記の事業者・地点にも当たる。表示名は変えない。
// 吸収する表記ゆれ:
//  - 「ジェイアール」「ジェイ・アール」「じぇいあーる」と「JR」（全角ＪＲ含む）
//  - 漢字の旧字・異体字（例: 四條畷⇔四条畷、澤⇔沢、邊/邉⇔辺、濱⇔浜、
//    嶋/嶌⇔島、﨑/嵜⇔崎、髙⇔高、龍⇔竜、國⇔国、鐵⇔鉄、驛⇔駅、廣⇔広、
//    應⇔応、櫻⇔桜、藝⇔芸、區⇔区、廳⇔庁、縣⇔県、圓⇔円、萬⇔万、
//    齊/齋/斎⇔斉（斎藤・斉藤・齋藤・齊藤を相互に引くため斎も斉へ寄せる）、
//    阪⇔坂（大阪⇔大坂）など下表の全ペア。左の字を右の字へ寄せる）
//  - 全角英数字・半角カナ・互換漢字（NFKC。例: 殺→殺、塚→塚）
//  - 小書き仮名（ヶ⇔ケ、ヵ⇔カ、ゎ⇔わ、ッ⇔ツ等）と旧仮名ヰ⇔イ・ヱ⇔エ
//    （ヲは読みがオと違うので寄せない）
//  - 長音「ー」の有無（例: サービス⇔サビスで相互に当たる）
//  - 繰り返し記号（々・〻・ヽ・ゝ等は前の字の繰り返しとして扱う）
// ピン統合用の normalizePlaceName には掛けない（統合基準は変えない）。
const VARIANT_PAIRS =
  "條条澤沢邊辺邉辺濱浜嶋島嶌島﨑崎嵜崎髙高龍竜國国鐵鉄驛駅廣広應応櫻桜藝芸區区廳庁縣県圓円萬万齊斉齋斉斎斉" +
  "阪坂渕淵曾曽增増冨富栁柳峯峰薗園橿樫檜桧椙杉棃梨遙遥晉晋凜凛瀉潟崗岡隄堤槗橋枏楠槇槙佑祐" +
  "亞亜惡悪壓圧圍囲醫医爲為壹壱隱隠鹽塩奧奥橫横歐欧毆殴黃黄溫温穩穏假仮價価畫画會会壞壊懷懐槪概擴拡覺覚學学嶽岳樂楽歡歓觀観關関顏顔歸帰龜亀僞偽戲戯犧犠舊旧據拠擧挙峽峡强強挾挟敎教曉暁驅駆勳勲惠恵揭掲溪渓經経螢蛍擊撃缺欠儉倹劍剣圈圏檢検權権獻献險険嚴厳效効恆恒鑛鉱號号濟済碎砕歲歳雜雑參参殘残齒歯兒児辭辞濕湿實実舍舎寫写釋釈壽寿從従澁渋獸獣縱縦肅粛處処緖緒稱称證証乘乗淨浄剩剰壤壌孃嬢疊畳囑嘱圖図粹粋隨随髓髄數数聲声靜静攝摂專専戰戦淺浅潛潜纖繊踐践錢銭壯壮爭争莊荘搜捜巢巣總総騷騒臟臓屬属續続體体對対帶帯滯滞臺台瀧滝擇択擔担單単彈弾斷断癡痴遲遅晝昼蟲虫鑄鋳徵徴敕勅冢塚傳伝黨党盜盗燈灯當当鬥闘鬪闘鬭闘德徳獨独讀読內内惱悩腦脳霸覇拜拝賣売麥麦發発髮髪拂払佛仏竝並變変步歩寶宝豐豊譯訳藥薬餘余與与譽誉搖揺樣様謠謡賴頼覽覧亂乱兩両獵猟壘塁淚涙勵励禮礼靈霊曆暦歷歴鍊錬勞労樓楼錄録灣湾" +
  "榮栄營営衞衛姬姫寬寛彥彦氣気眞真鄉郷團団將将屆届徑径收収殼殻燒焼狀状禪禅稻稲穗穂竊窃繪絵罐缶蠶蚕裝装觸触贊賛轉転輕軽遞逓鑒鑑雙双顯顕飮飲鷄鶏點点驗験盡尽勸勧辨弁辯弁瓣弁齡齢巖巌" +
  "ァアィイゥウェエォオッツャヤュユョヨヮワヵカヶケぁあぃいぅうぇえぉおっつゃやゅゆょよゎわヰイゐいヱエゑえ";
const VARIANT_MAP = new Map();
for (let i = 0; i < VARIANT_PAIRS.length; i += 2) VARIANT_MAP.set(VARIANT_PAIRS[i], VARIANT_PAIRS[i + 1]);
const VARIANT_RE = new RegExp("[" + [...VARIANT_MAP.keys()].join("") + "]", "g");
const NORMALIZE_FAST_RE = /^[ぁ-んァ-ヶー・\u3400-\u9fff\s]+$/;
const NORMALIZE_SMALL_RE = /[ぁぃぅぇぉっゃゅょゎァィゥェォッャュョヮヵヶゐゑヰヱ々〻ヽヾゝゞ]/;
function normalizeJr(s) {
  const raw = String(s == null ? "" : s);
  // fix82軽量化: 漢字・かな・中黒・空白だけ（小書き・異体字・繰り返し記号なし）の
  // 文字列はNFKC等を通しても「ー」除去と全角空白→半角以外変わらないので近道する。
  // 索引212,359名・読み159,080件・セル名257,103件で従来結果と全件一致を確認済み。
  if (NORMALIZE_FAST_RE.test(raw) && !NORMALIZE_SMALL_RE.test(raw) &&
      !VARIANT_RE.test(raw)) {
    VARIANT_RE.lastIndex = 0;
    return raw.replace(/[ー　]/g, c => (c === "ー" ? "" : " "));
  }
  VARIANT_RE.lastIndex = 0;
  let t = raw.normalize("NFKC").toLowerCase()
    .replace(/ジェイ・?アール/g, "jr")
    .replace(/じぇい・?あーる/g, "jr");
  t = t.replace(VARIANT_RE, c => VARIANT_MAP.get(c));
  // 繰り返し記号は前の字を繰り返す（例: 佐々木→佐佐木）。連続にも対応
  for (let prev = ""; prev !== t; ) { prev = t; t = t.replace(/(.)[々〻ヽヾゝゞ]/g, "$1$1"); }
  return t.replace(/ー/g, "");
}
// 事業者表示文字列を事業者名の配列にする。
// fix82: search-index.json の ops は「Aほか2社」の要約ではなく「A、B、C」と
// 全事業者を並べる形式にする（生成側も要変更。表示は operatorDisplayText で
// 従来どおり「Aほか2社」に戻す）。旧形式「Aほか2社」も読めるが、その場合は
// 1番目しか分からないので旧来の判定になる。ピンの detail も「A、B、C」形式。
// 同じ文字列は1回だけ解いて使い回す（スポット検索・ピン列挙は全件走査のため、
// 候補ごとに split しない。索引側は辞書の事業者集合ごとに配列を共有する）。
const operatorListCache = new Map();
function parseOperatorList(detail) {
  if (Array.isArray(detail)) return detail;
  const key = detail || "";
  let list = operatorListCache.get(key);
  if (!list) {
    list = [];
    const seen = new Set();
    for (const part of key.split("、")) {
      const name = part.trim().replace(/ほか\d+社$/, "");
      if (name && !seen.has(name)) { seen.add(name); list.push(name); }
    }
    if (operatorListCache.size < 20000) operatorListCache.set(key, list);
  }
  return list;
}
function operatorDisplayText(detail) {
  const list = parseOperatorList(detail);
  return list.length
    ? list[0] + (list.length > 1 ? "ほか" + (list.length - 1) + "社" : "") : "";
}
// ターミナル乗り入れ（manifest.terminal）と空港就航会社（airport-airlines.json）は
// ピン detail / 検索索引の事業者集合に入っていないが、詳細表示
// （collectOperators）では乗り入れ事業者として出す。絞り込みでも同じ集合で
// 判定しないと、詳細に出る事業者で絞ったときにピンも検索候補も消える。
// 判定条件は collectOperators と同一（バス停・名前完全一致・半径内／
// 空港・名前か愛称を除いた名前）。
// 全ピン・全候補の走査で重くならないよう、走査の前に「選択中の事業者が
// 乗り入れているターミナル名・空港名」だけを前計算する（makeOperatorFilterContext）。
// 走査中は事業者集合の照合＋名前の Map 参照1回で終わり、名前が当たった
// ものだけ半径判定をする。選択が空なら前計算自体をしない。
const TERMINAL_NAME_NORM_RE = /[Ａ-Ｚａ-ｚ０-９A-Z]/;
function makeOperatorFilterContext(selected) {
  if (!selected || !selected.size) return null;
  const terminal = new Map(); // 停留所名（原文・正規化後）-> ターミナル
  for (const t of terminalOperators || []) {
    if (!(t.operators || []).some(op => selected.has(op))) continue;
    for (const n of t.names || []) {
      for (const key of new Set([n, normalizePlaceName(n, 1)])) {
        if (!terminal.has(key)) terminal.set(key, []);
        terminal.get(key).push(t);
      }
    }
  }
  const airports = new Set(); // 就航会社が選択中の空港名
  for (const [name, airlines] of Object.entries(airportAirlines || {})) {
    if ((airlines || []).some(op => selected.has(op))) airports.add(name);
  }
  return { selected, terminal, airports };
}
// detail（文字列か事業者名配列）＋ターミナル乗り入れ＋空港就航会社の
// どれかに、選択中の事業者が含まれるか。地図ピンとスポット検索候補と
// スポットランダムと事業者名検索（rank5）で共通に使う。
// selectedOrContext は makeOperatorFilterContext の戻り値（走査用）か
// 事業者名の Set（単発用。その場で前計算する）。空なら常に true。
function hasSelectedOperator(detail, name, kind, lat, lng, selectedOrContext) {
  const context = selectedOrContext instanceof Set
    ? makeOperatorFilterContext(selectedOrContext) : selectedOrContext;
  if (!context) return true;
  for (const op of parseOperatorList(detail)) {
    if (context.selected.has(op)) return true;
  }
  if (kind === 1 && name && context.terminal.size) {
    let entries = context.terminal.get(name);
    // normalizePlaceName が変えるのは全角英数字と英字の大小だけなので、
    // それらを含む名前だけ正規化して引き直す（全件走査で正規化しないため）。
    if (!entries && TERMINAL_NAME_NORM_RE.test(name)) {
      entries = context.terminal.get(normalizePlaceName(name, 1));
    }
    if (entries && isFinite(lat) && isFinite(lng)) {
      for (const t of entries) {
        if (!isFinite(t.lat) || !isFinite(t.lng)) continue;
        const dLat = (t.lat - lat) * 111000;
        const dLng = (t.lng - lng) * 111000 * Math.cos(lat * Math.PI / 180);
        const radius = t.radius_m || 300;
        if (dLat * dLat + dLng * dLng <= radius * radius) return true;
      }
    }
  }
  if (kind === 3 && name && context.airports.size) {
    if (context.airports.has(name) ||
        context.airports.has(name.replace(/（.*）$/, ""))) return true;
  }
  return false;
}
function passesAreaOperator(pref, detail, name, kind, lat, lng, context) {
  if (selectedPrefs.size && !selectedPrefs.has(pref)) return false;
  return hasSelectedOperator(detail, name, kind, lat, lng,
    context === undefined ? selectedOperators : context);
}
// ターミナル／就航会社データが後から届いたら、絞り込み済みの表示を判定し直す
// （届く前に絞り込んでいた場合に、乗り入れ事業者のピン・候補が消えたままに
// ならないため）。visiblePoints のキャッシュは perf.patch で Map 化される
// ため、両方の形に対応する。
function refreshOperatorFilterAfterDataLoad() {
  if (!selectedOperators.size) return;
  if (visiblePointsCache instanceof Map) visiblePointsCache.clear();
  else visiblePointsCache = { key: "", points: null };
  pinLayer.redraw();
  if (spotIndex && typeof spotInput !== "undefined" && spotInput.value) {
    renderSpots(spotInput.value);
  }
}
// データ更新時に上げる。URLに付けて古いキャッシュ（SW/HTTP）を掴まないようにする
const DATA_VERSION = "fix87";
function dataUrl(file) { return file + "?v=" + DATA_VERSION; }

// 初回は大阪・神戸、2回目以降は前回見ていた場所
let saved = null;
try { saved = JSON.parse(localStorage.getItem("mapView") || "null"); } catch (e) { saved = null; }
const start = saved && isFinite(saved.lat) ? saved : { lat: 34.69, lng: 135.35, zoom: 10 };
const map = L.map("map").setView([start.lat, start.lng], start.zoom);
if (map.zoomControl) map.zoomControl.setPosition("bottomright");
// ダークモード: 地図タイルも夜用に切り替える。設定はlocalStorageに保存し、
// 未設定のときはシステム設定（prefers-color-scheme）に追従する。
const TILE_LIGHT = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
// ダークモードでも地図タイルは通常の地図のまま（UIだけ暗くする）
let tileLayer = null;
function isDark() { return document.documentElement.dataset.theme === "dark"; }
function applyTiles() {
  if (tileLayer) map.removeLayer(tileLayer);
  tileLayer = L.tileLayer(TILE_LIGHT, {
    attribution: "&copy; OpenStreetMap contributors",
    maxZoom: 19,
  }).addTo(map);
}
applyTiles();
const themeButton = document.getElementById("theme-toggle");
function renderThemeButton() {
  themeButton.textContent = isDark() ? "ライトモード" : "ダークモード";
}
// 端の色（theme-color）をライト/ダークに合わせる。
// manifestのリンクは切り替えない: インストール済みPWAはインストール時の
// manifest URLを保持するので、リンクを差し替えても下ナビバー等には効かず、
// 逆に新規インストール時の色がその時点のテーマで固定されてしまう。
// media付きmeta 2枚とも確定テーマ色に書き換え、手動切替をOS設定より優先する。
function applyThemeColor() {
  const color = isDark() ? "#121212" : "#ffffff";
  document.querySelectorAll('meta[name="theme-color"]').forEach(meta => { meta.content = color; });
}
applyThemeColor();
renderThemeButton();
themeButton.addEventListener("click", () => {
  const next = isDark() ? "light" : "dark";
  document.documentElement.dataset.theme = next;
  try { localStorage.setItem("theme", next); } catch (e) { /* 保存できなくても切り替えは続ける */ }
  applyTiles();
  renderThemeButton();
  applyThemeColor();
});
if (window.matchMedia) {
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", e => {
    let savedTheme = null;
    try { savedTheme = localStorage.getItem("theme"); } catch (err) { savedTheme = null; }
    if (savedTheme) return; // 手動設定があるときはそちらを優先
    document.documentElement.dataset.theme = e.matches ? "dark" : "light";
    applyTiles();
    renderThemeButton();
    applyThemeColor();
  });
}

// ---- ピンの読み込み（表示範囲のセルだけ） ----
let manifest = null;
const cellCache = new Map(); // file -> Promise<cell|null>
let selected = null; // {lat,lng,kind,name,detail}
let currentLocation = null; // 現在地ボタンで取得した座標のみ（常時追跡しない）
function distanceMeters(lat1, lng1, lat2, lng2) {
  const rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad;
  const dLng = (lng2 - lng1) * rad;
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLng / 2) ** 2;
  return 6371000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
function formatDistance(m) {
  if (!isFinite(m)) return "";
  if (m < 1000) return "約" + Math.max(10, Math.round(m / 10) * 10).toLocaleString() + "m";
  const km = m / 1000;
  return "約" + (km < 10 ? km.toFixed(1) : Math.round(km).toLocaleString()) + "km";
}
function currentDistanceText(lat, lng) {
  if (!currentLocation || !isFinite(lat) || !isFinite(lng)) return "";
  return "現在地から" + formatDistance(
    distanceMeters(currentLocation.lat, currentLocation.lng, lat, lng));
}

function cellFile(lat, lon) {
  return Math.floor(lat) + "_" + Math.floor(lon) + ".json";
}
function loadCell(file) {
  if (!cellCache.has(file)) {
    let p;
    p = fetch(dataUrl(file))
      .then(r => (r.ok ? r.json() : null))
      .catch(() => null)
      .then(cell => {
        // fix82: 取得に失敗したセルをキャッシュに残すと、その範囲のピンが
        // 再読み込みまで二度と出なくなる（初回現在地ジャンプ先で起きると
        // 全ピン消滅に見える）。manifestで存在が分かっているファイルだけ、
        // 次回のensureCellsで取り直せるよう外す。manifest未取得時の
        // 推測ファイル名は404が正常な場合があるので残す。
        if (!cell && manifest && cellCache.get(file) === p) cellCache.delete(file);
        return cell;
      });
    cellCache.set(file, p);
  }
  return cellCache.get(file);
}
function cellsForBounds(bounds) {
  if (manifest && manifest.cells) {
    return [...new Set(manifest.cells
      .filter(c => c.maxLat > bounds.getSouth() && c.minLat < bounds.getNorth() &&
                   c.maxLon > bounds.getWest() && c.minLon < bounds.getEast())
      .map(c => c.file))]; // fix61: 統合セルファイルの二重読み込み防止
  }
  const files = [];
  for (let lat = Math.floor(bounds.getSouth()); lat <= Math.floor(bounds.getNorth()); lat++) {
    for (let lon = Math.floor(bounds.getWest()); lon <= Math.floor(bounds.getEast()); lon++) {
      files.push(lat + "_" + lon + ".json");
    }
  }
  return files;
}
let loadSeq = 0;
async function ensureCells() {
  const seq = ++loadSeq;
  const files = cellsForBounds(map.getBounds().pad(0.25));
  // fix82軽量化: 中心に近いセルから先に取りに行く（ブラウザの同時接続枠を
  // 周辺セルに占有され、見ている中心のピンが後回しになるのを防ぐ）
  const center = map.getCenter();
  const cellDist = f => {
    const [la, lo] = f.replace(".json", "").split("_").map(Number);
    return (la + 0.5 - center.lat) ** 2 + (lo + 0.5 - center.lng) ** 2;
  };
  files.sort((a, b) => cellDist(a) - cellDist(b));
  document.getElementById("pin-count").textContent = "ピンを読み込み中…";
  // 日本全土表示では全セル（84ファイル・約28万件）の読み込みに時間がかかるため、
  // 全部そろうまで待たず、届いたセルから順に描く（バス等が消えたように見える対策）。
  let lastProgressive = 0;
  await Promise.all(files.map(file => loadCell(file).then(() => {
    if (seq === loadSeq && !document.hidden && Date.now() - lastProgressive > 600) {
      lastProgressive = Date.now();
      pinLayer.redraw();
    }
  })));
  if (seq !== loadSeq) return; // 古い読み込み結果は捨てる
  pinLayer.redraw();
}

// 読み込み済みセルのうち、表示範囲内・表示種別のピンを列挙する
// fix82軽量化: 描画用の全画面範囲と、詳細・タップ判定用の小範囲が
// 互いのキャッシュを消し合わないよう複数保持する（従来は1件だけだったため
// 詳細を開くたび全画面ピンを再計算していた）。セルが増えたら全部捨てる。
const visiblePointsCache = new Map();
let visiblePointsCacheCells = -1;
function loadedCellCount() {
  let n = 0;
  for (const p of cellCache.values()) if (p._cell) n++;
  return n;
}
function visiblePoints(bounds, ignoreFilter) {
  const loadedCells = loadedCellCount();
  if (loadedCells !== visiblePointsCacheCells) {
    visiblePointsCache.clear();
    visiblePointsCacheCells = loadedCells;
  }
  const cacheKey = [bounds.getSouth().toFixed(5), bounds.getNorth().toFixed(5),
    bounds.getWest().toFixed(5), bounds.getEast().toFixed(5),
    enabledKinds.join(""), ignoreFilter ? 1 : 0,
    [...selectedPrefs].join(","), [...selectedOperators].join(",")].join("|");
  const cached = visiblePointsCache.get(cacheKey);
  if (cached) return cached;
  const out = [];
  const operatorContext = ignoreFilter
    ? null : makeOperatorFilterContext(selectedOperators);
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
      const pref = pt.length > 5 ? pt[5] : -1;
      if (!ignoreFilter && !passesAreaOperator(pref, cell.details[pt[4]], cell.names[pt[3]], pt[2], lat, lng, operatorContext)) continue;
      out.push({ lat, lng, kind: pt[2], name: cell.names[pt[3]], detail: cell.details[pt[4]], pref, approx: pt.length > 6 && pt[6] === 1 });
    }
  }
  if (visiblePointsCache.size >= 10) {
    visiblePointsCache.delete(visiblePointsCache.keys().next().value);
  }
  visiblePointsCache.set(cacheKey, out);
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
    m.on("moveend zoomend resize viewreset", this.redraw, this);
    m.on("zoomstart", this._hide, this);
    m.on("zoom", this._noteZoom, this);
    this.redraw();
  },
  onRemove(m) {
    L.DomUtil.remove(this._canvas);
    m.off("moveend zoomend resize viewreset", this.redraw, this);
    m.off("zoomstart", this._hide, this);
    m.off("zoom", this._noteZoom, this);
    clearTimeout(this._retryTimer);
    this._retryTimer = null;
  },
  _noteZoom() { this._lastZoomAt = Date.now(); },
  _hide() {
    this._canvas.style.opacity = "0";
    // fix82: zoomendが来ないまま隠れっぱなしにならないよう見張る
    this._retryCount = 0;
    this._scheduleRetry();
  },
  redraw() {
    this._retryCount = 0;
    this._queueDraw();
    this._scheduleRetry();
  },
  _queueDraw() {
    // moveend/zoomend/ensureCells/showDetailからの重複描画をrAFで1回に合流（性能改善・データ不変）
    if (this._redrawQueued) return;
    this._redrawQueued = true;
    requestAnimationFrame(() => {
      this._redrawQueued = false;
      try {
        this._draw();
        this._drawFailed = false;
        this._drawnCellStamp = this._cellStamp();
      }
      catch (e) {
        if (!this._drawFailed) console.error(e);
        this._drawFailed = true;
        this._scheduleRetry();
      }
    });
  },
  // fix82: 「ピンが全部消えたまま戻らない」対策の見張り。表示範囲の
  // セルがまだ届いていない／zoomstartで隠れたまま／描画で例外が出た、
  // のどれかなら少し待って描き直す。ensureCellsの途中描画の間引き
  // （600ms）で本命セルの到着が捨てられ、隣セルの取得停滞で最終描画も
  // 来ない場合でも、届いた分はここで出る（初回現在地ジャンプで顕在化）。
  // ズーム中（アニメーション・ピンチ継続中）は描かずに先送りする。
  // 回数上限があるのでセル取得が完全に止まっても無限には回らない
  // （次の地図操作・現在地ボタン等のredrawで見張りは再開する）。
  _cellStamp() {
    // 読み込み済みセル数。描いた後にセルが届いたら値が変わる
    let n = 0;
    for (const p of cellCache.values()) if (p._cell) n++;
    return n;
  },
  _scheduleRetry() {
    if (this._retryTimer || !this._map) return;
    this._retryTimer = setTimeout(() => {
      this._retryTimer = null;
      if (!this._map || !this._canvas) return;
      const pending = cellsForBounds(this._map.getBounds()).some(file => {
        const p = cellCache.get(file);
        return p && p._cell === undefined;
      });
      const hidden = this._canvas.style.opacity === "0";
      // 描いた後に届いたセルがある場合も描き直す（pendingが解消した
      // 時点では「もう待つものが無い」ように見えるため、数で比べる）
      const arrived = this._cellStamp() !== this._drawnCellStamp;
      if (!pending && !hidden && !arrived && !this._drawFailed) {
        this._retryCount = 0; return;
      }
      if ((this._retryCount = (this._retryCount || 0) + 1) > 12) return;
      const zooming = this._map._animatingZoom ||
        (hidden && Date.now() - (this._lastZoomAt || 0) < 700);
      if (!zooming) this._queueDraw();
      this._scheduleRetry();
    }, 800);
  },
  _draw() {
    const m = this._map;
    if (!m || !this._canvas) return;
    const size = m.getSize();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cw = Math.round(size.x * dpr), ch = Math.round(size.y * dpr);
    if (this._canvas.width !== cw) this._canvas.width = cw;
    if (this._canvas.height !== ch) this._canvas.height = ch;
    this._canvas.style.width = size.x + "px";
    this._canvas.style.height = size.y + "px";
    this._canvas.style.opacity = "1";
    L.DomUtil.setPosition(this._canvas, m.containerPointToLayerPoint([0, 0]));
    const ctx = this._canvas.getContext("2d");
    const bounds = m.getBounds();
    const zoom = m.getZoom();
    const radius = zoom <= 6 ? 1.2 : zoom <= 9 ? 2 : zoom <= 12 ? 3 : 4.5;
    // fix82軽量化: ピン本体は別canvas（base）に描いて保持し、選択輪・系統
    // ハイライトだけの再描画（詳細を開く／系統を押す）ではbaseを貼るだけにする。
    // 全土表示で約28万点を毎回描き直すのが「押すたび固まる」主因だった。
    // baseを作り直すのは表示範囲・種別・絞り込み・読み込み済みセルが変わったときだけ。
    const baseCenter = m.getCenter();
    const baseKey = [baseCenter.lat.toFixed(6), baseCenter.lng.toFixed(6), zoom, cw, ch,
      enabledKinds.join(""), [...selectedPrefs].join(","),
      [...selectedOperators].join(","), loadedCellCount()].join("|");
    if (this._baseKey !== baseKey || !this._baseCanvas) {
      this._baseKey = baseKey;
      if (!this._baseCanvas) this._baseCanvas = document.createElement("canvas");
      if (this._baseCanvas.width !== cw) this._baseCanvas.width = cw;
      if (this._baseCanvas.height !== ch) this._baseCanvas.height = ch;
      const bctx = this._baseCanvas.getContext("2d");
      bctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      bctx.clearRect(0, 0, size.x, size.y);
      const points = visiblePoints(bounds);
      this._basePointCount = points.length;
      // 日本全土表示では表示範囲のピンが約28万件（うちバス停約27万件）。
      // 間引かず全点を ImageData へ直接ピクセル描画する（密度は従来どおり）。
      // fix82: 1ピクセルをUint32で1回書き、ImageDataも使い回してGCを減らす。
      if (points.length > 8000) {
        if (!this._img || this._img.width !== cw || this._img.height !== ch) {
          this._img = bctx.createImageData(cw, ch);
          this._img32 = new Uint32Array(this._img.data.buffer);
        }
        const data = this._img.data;
        const data32 = this._img32;
        data32.fill(0);
        const scale = 256 * Math.pow(2, zoom);
        const center = m.getCenter();
        const cx = (center.lng + 180) / 360 * scale;
        const sinC = Math.sin(center.lat * Math.PI / 180);
        const cy = (0.5 - Math.log((1 + sinC) / (1 - sinC)) / (4 * Math.PI)) * scale;
        const ox = size.x / 2 - cx, oy = size.y / 2 - cy;
        const rgb = KIND_COLORS.map(h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]);
        // Uint32のバイト順は環境依存。リトルエンディアンならABGR、違えば従来の4バイト書き。
        const littleEndian = new Uint32Array(new Uint8Array([1, 0, 0, 0]).buffer)[0] === 1;
        const r = Math.max(1, Math.round(radius * dpr));
        // 種別順に描き、鉄道・港・空港がバス停の上に残るようにする
        for (const kind of [1, 0, 2, 3, 4]) {
          const [cr, cg, cb] = rgb[kind];
          const alpha = kind === 1 ? 217 : 255;
          const color32 = ((alpha << 24) | (cb << 16) | (cg << 8) | cr) >>> 0;
          for (const p of points) {
            if (p.kind !== kind) continue;
            const x = Math.round(((p.lng + 180) / 360 * scale + ox) * dpr);
            const sinP = Math.sin(p.lat * Math.PI / 180);
            const y = Math.round((((0.5 - Math.log((1 + sinP) / (1 - sinP)) / (4 * Math.PI)) * scale) + oy) * dpr);
            if (x < -r || y < -r || x >= cw + r || y >= ch + r) continue;
            const interior = x >= r && y >= r && x < cw - r && y < ch - r;
            for (let dy = -r; dy <= r; dy++) {
              const yy = y + dy;
              if (!interior && (yy < 0 || yy >= ch)) continue;
              const row = yy * cw;
              for (let dx = -r; dx <= r; dx++) {
                if (dx * dx + dy * dy > r * r + r) continue;
                const xx = x + dx;
                if (!interior && (xx < 0 || xx >= cw)) continue;
                if (littleEndian) {
                  data32[row + xx] = color32;
                } else {
                  const i = (row + xx) * 4;
                  data[i] = cr; data[i + 1] = cg; data[i + 2] = cb; data[i + 3] = alpha;
                }
              }
            }
          }
        }
        bctx.save();
        bctx.setTransform(1, 0, 0, 1, 0, 0);
        bctx.putImageData(this._img, 0, 0);
        bctx.restore();
      } else {
        bctx.globalAlpha = 0.85;
        for (const kind of [1, 0, 2, 3, 4]) {
          const kr = radius;
          bctx.fillStyle = KIND_COLORS[kind];
          bctx.beginPath();
          for (const p of points) {
            if (p.kind !== kind) continue;
            const cp = m.latLngToContainerPoint([p.lat, p.lng]);
            bctx.moveTo(cp.x + kr, cp.y);
            bctx.arc(cp.x, cp.y, kr, 0, Math.PI * 2);
          }
          bctx.globalAlpha = kind === 1 ? 0.85 : 1;
          bctx.fill();
        }
        bctx.globalAlpha = 1;
      }
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, cw, ch);
    ctx.drawImage(this._baseCanvas, 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (selected) {
      const cp = m.latLngToContainerPoint([selected.lat, selected.lng]);
      ctx.beginPath();
      ctx.arc(cp.x, cp.y, radius + 5, 0, Math.PI * 2);
      ctx.strokeStyle = "#111";
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    if (highlightGroups.size) {
      // fix80: 複数系統を同時表示。色は落ち着いた範囲で系統ごとに分け、白縁で埋もれさせない。
      // 同じ停留所に複数系統が重なる場合は外側の輪を少しずつ大きくして全部見えるようにする。
      let gi = 0;
      for (const g of highlightGroups.values()) {
        for (const p of g.points) {
          const cp = m.latLngToContainerPoint([p.lat, p.lng]);
          if (cp.x < -24 || cp.y < -24 || cp.x > size.x + 24 || cp.y > size.y + 24) continue;
          ctx.beginPath();
          ctx.arc(cp.x, cp.y, radius + 7 + gi * 2.5, 0, Math.PI * 2);
          ctx.strokeStyle = "rgba(255,255,255,0.95)";
          ctx.lineWidth = 3;
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(cp.x, cp.y, radius + 3.5, 0, Math.PI * 2);
          ctx.fillStyle = g.color;
          ctx.fill();
          ctx.strokeStyle = "rgba(255,255,255,0.95)";
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
        gi++;
      }
    }
    const total = manifest ? manifest.total.toLocaleString() : "304,880";
    document.getElementById("pin-count").textContent =
      "表示範囲のピン " + (this._basePointCount || 0).toLocaleString() + "件 / 全国" + total + "件";
  },
});
// ---- 系統・路線ハイライト（止まる場所すべてを光らせる） ----
// fix80: 複数選択対応。系統・路線行を押すたびに追加／解除し、複数を同時に表示する。
// 解除は同じ行をもう一度押す／「選択解除」／詳細を閉じる／地図の空きを押す。
// 同じ系統内の別停留所を押した場合は選択を維持する（fix75）。
const HIGHLIGHT_COLORS = ["#0891b2", "#7c3aed", "#059669", "#db2777", "#4f46e5", "#0d9488", "#b45309", "#be185d"];
const highlightGroups = new Map(); // key -> {label, points:[{lat,lng}], color}
let highlightPoints = []; // 全グループの合算（同系統内タップ判定用）
function refreshHighlightPoints() {
  highlightPoints = [];
  for (const g of highlightGroups.values()) highlightPoints.push(...g.points);
}
function syncRouteSelection() {
  document.querySelectorAll(".route-label[data-hl-key]").forEach(btn => {
    const g = highlightGroups.get(btn.dataset.hlKey);
    btn.classList.toggle("route-selected", !!g);
    btn.setAttribute("aria-pressed", g ? "true" : "false");
    if (g) btn.style.setProperty("--hl", g.color);
    else btn.style.removeProperty("--hl");
  });
  document.querySelectorAll(".route-box summary[data-route-title]").forEach(sum => {
    const title = sum.dataset.routeTitle;
    let n = 0;
    for (const key of highlightGroups.keys()) if (key.startsWith(title + "|")) n++;
    sum.textContent = title + " " + sum.dataset.routeCount + "件" + (n ? "（選択中" + n + "）" : "") +
      (sum.dataset.filterNote || "");
  });
  document.querySelectorAll(".route-clear").forEach(btn => {
    btn.hidden = highlightGroups.size === 0;
  });
  // fix82: ボタンだけ隠すと空の行（罫線）が残るので行ごと隠す
  document.querySelectorAll(".route-clear-row").forEach(row => {
    row.hidden = highlightGroups.size === 0;
  });
}
function toggleHighlight(key, label, points) {
  if (highlightGroups.has(key)) {
    highlightGroups.delete(key);
    refreshHighlightPoints();
    syncRouteSelection();
    pinLayer.redraw();
    return false;
  }
  const pts = (points || []).filter(p => isFinite(p.lat) && isFinite(p.lng));
  if (!pts.length) return null;
  const used = new Set([...highlightGroups.values()].map(g => g.color));
  const color = HIGHLIGHT_COLORS.find(c => !used.has(c)) ||
    HIGHLIGHT_COLORS[highlightGroups.size % HIGHLIGHT_COLORS.length];
  highlightGroups.set(key, { label: label || "", points: pts, color });
  refreshHighlightPoints();
  syncRouteSelection();
  fitHighlight(pts);
  pinLayer.redraw();
  return true;
}
function clearHighlight() {
  if (!highlightGroups.size) return;
  highlightGroups.clear();
  refreshHighlightPoints();
  syncRouteSelection();
  pinLayer.redraw();
}
function fitHighlight(points) {
  const pts = points && points.length ? points : highlightPoints;
  if (!pts.length) return;
  const bounds = L.latLngBounds(pts.map(p => [p.lat, p.lng]));
  map.fitBounds(bounds.pad(0.12), { maxZoom: 14, paddingBottomRight: [20, Math.round(map.getSize().y * 0.32)] });
}
const pinLayer = new PinLayer();
pinLayer.addTo(map);

// ---- 事業者（公式URL対応付け） ----
let operators = [];
let terminalOperators = []; // [{names:[], lat,lng,radius_m, operators:[]}]
let placeReadings = null; // 地点名 -> 読み、または地点名 -> [[緯度*10000,経度*10000,読み],...]
let placeReadingsPromise = null;
function decodePlaceReadings(d) {
  // fix82軽量化: v2形式 {names:"名前\n…", readings:[読み], e:[件数,緯度,経度,読み番号,…]}
  if (!d || d.v !== 2) return d || {};
  const names = d.names.split("\n"), out = {};
  let i = 0;
  for (const name of names) {
    const count = d.e[i++];
    if (count === -1) { out[name] = d.readings[d.e[i++]]; continue; }
    const ents = [];
    for (let j = 0; j < count; j++) {
      if (d.e[i] === -1) ents.push(d.readings[d.e[i + 2]]); // 座標なし汎用読み
      else ents.push([d.e[i], d.e[i + 1], d.readings[d.e[i + 2]]]);
      i += 3;
    }
    out[name] = ents;
  }
  return out;
}
function loadPlaceReadings() {
  if (!placeReadingsPromise) {
    placeReadingsPromise = fetch(dataUrl("place-readings.json"))
      .then(r => (r.ok ? r.json() : {}))
      .then(d => { placeReadings = decodePlaceReadings(d); return placeReadings; })
      .catch(() => { placeReadings = {}; return placeReadings; });
  }
  return placeReadingsPromise;
}

// ひらがな検索: カタカナ入力もひらがなへ寄せて読みと照合する
function kanaToHira(s) {
  return String(s || "").replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60));
}
function normalizeKanaQuery(s) {
  return kanaToHira(normalizeJr(s)).replace(/[\s・（）()\[\]「」『』\-]/g, "");
}
let readingsByName = null; // 地点名 -> [正規化した読み]
let readingsBuildDone = false;
function buildReadingsByName() {
  if (readingsByName || !placeReadings) return readingsByName;
  // fix82軽量化: 全166,074名の正規化を一気にやると1秒級固まるため、
  // 8,000件ずつ分割して進め、終わったらかな検索を描き直す。
  // 途中でも構築済み分は検索に使える（不足分は完了時の再描画で出る）。
  readingsByName = new Map();
  const entries = Object.entries(placeReadings);
  let i = 0;
  const step = () => {
    const end = Math.min(entries.length, i + 8000);
    for (; i < end; i++) {
      const [name, v] = entries[i];
      const set = new Set();
      if (typeof v === "string") set.add(normalizeKanaQuery(v));
      else for (const item of v) {
        const r = typeof item === "string" ? item : item[2];
        if (r) set.add(normalizeKanaQuery(r));
      }
      if (set.size) readingsByName.set(name, [...set]);
    }
    if (i < entries.length) {
      setTimeout(step, 0);
    } else {
      readingsBuildDone = true;
      if (spotIndex && typeof spotInput !== "undefined" && spotInput.value &&
          /^[ぁ-んァ-ヶー\s]+$/.test(spotInput.value.trim())) {
        renderSpots(spotInput.value);
      }
    }
  };
  step();
  return readingsByName;
}
// 読みが名称にない要素（JR・駅等）を含む場合は出さない。
// 例: 港ピン「境港」に鉄道由来の「じぇいあーるさかいみなとえき」が付く誤り防止。
// 名称にない要素（JR・駅）が読みに混ざっていたら、その部分だけ落として出す。
// 古い読みデータがキャッシュに残っていても表示上で直るようにする二重防御。
function cleanReading(p, reading) {
  if (!reading) return "";
  let r = reading;
  if (!/JR/i.test(p.name)) r = r.replace(/じぇいあーる/g, "");
  if (!p.name.includes("駅") && r.endsWith("えき") &&
      !/(植木|家城)(（.*）)?$/.test(p.name)) r = r.slice(0, -2);
  r = r.replace(/\(/g, "（").replace(/\)/g, "）");
  // 愛称付き名称は、ふりがなも愛称部分を括弧で囲む（例: 下地島空港（みやこ下地島空港）
  // → しもじしまくうこう（みやこしもじしまくうこう））
  if (p.name.includes("（") && !r.includes("（")) {
    const m = /^(.*?(?:くうこう|ひこうじょう))(.+)$/.exec(r);
    if (m) r = m[1] + "（" + m[2] + "）";
  }
  return halfWidth(r);
}
function findReading(p) {
  if (!placeReadings) return "";
  const v = placeReadings[p.name];
  if (!v) return "";
  if (typeof v === "string") return cleanReading(p, v);
  // 座標付き: 1km以内のうち一番近いものを採用
  let best = "", bestDist = 1000 * 1000;
  let generic = "";
  for (const item of v) {
    if (typeof item === "string") { generic = item; continue; }
    const [latE4, lngE4, reading] = item;
    const dLat = (latE4 / 10000 - p.lat) * 111000;
    const dLng = (lngE4 / 10000 - p.lng) * 111000 * Math.cos(p.lat * Math.PI / 180);
    const d = dLat * dLat + dLng * dLng;
    if (d < bestDist) { bestDist = d; best = reading; }
  }
  return cleanReading(p, best || generic);
}
function normalizeReadingForCompare(s) {
  return String(s || "").replace(/[ァ-ヶ]/g, c =>
    String.fromCharCode(c.charCodeAt(0) - 0x60))
    .replace(/[\s・（）()\[\]「」『』\-ー]/g, "");
}
function isDuplicateReading(name, reading) {
  if (!reading) return true;
  const n = normalizeReadingForCompare(name);
  const r = normalizeReadingForCompare(reading);
  return !!n && n === r;
}
function findReadingForSpot(s) {
  if (!placeReadings) return "";
  if (s.noCoord) {
    const v = placeReadings[s.name];
    return typeof v === "string" ? cleanReading(s, v) : "";
  }
  const coords = (s._coords && s._coords.length) ? s._coords : [[s.lat, s.lng]];
  const readings = new Set();
  for (const [lat, lng] of coords) {
    const r = findReading({ name: s.name, lat, lng });
    if (r) readings.add(r);
  }
  // 同名でも事業者で読みが割れる候補（例: 西院）は誤付着を避けて出さない
  return readings.size === 1 ? [...readings][0] : "";
}
function operatorYomiSpan(op) {
  if (!op || !op.yomi || isDuplicateReading(op.name, op.yomi)) return null;
  const span = document.createElement("span");
  span.className = "operator-yomi";
  span.textContent = "（" + halfWidth(op.yomi) + "）";
  return span;
}

// ---- 事業者の並び順（fix82）: A→Z のあと読みのあ→ん ----
// ファイル順・追加順に依存しないよう読み込み時に必ず並び替える。
// 読みソートキーはかなのみ（ローマ字キー禁止）。英字始まりは A→Z 区画で
// 英字表記順（yomi は表示・検索用で並びには使わない）。
// かな区画: 濁点・半濁点は清音と同位置で清<濁<半濁、小書きは大書きと
// 同位置で小書きが先、長音ーは直前の母音（お行は「う」）と同位置で後、
// ゐ=い・ゑ=え・を=お（同位置、後順位）、ん は最後。
// 読みが無い非英字事業者は末尾「その他」区画（名前順）。新規追加分も
// yomi を付ければ自動で50音位置に入る。
const OPERATOR_GOJUON = "あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをん";
const OPERATOR_DAKU = {が:"か",ぎ:"き",ぐ:"く",げ:"け",ご:"こ",ざ:"さ",じ:"し",ず:"す",ぜ:"せ",ぞ:"そ",だ:"た",ぢ:"ち",づ:"つ",で:"て",ど:"と",ば:"は",び:"ひ",ぶ:"ふ",べ:"へ",ぼ:"ほ"};
const OPERATOR_HANDAKU = {ぱ:"は",ぴ:"ひ",ぷ:"ふ",ぺ:"へ",ぽ:"ほ"};
const OPERATOR_SMALL = {ぁ:"あ",ぃ:"い",ぅ:"う",ぇ:"え",ぉ:"お",っ:"つ",ゃ:"や",ゅ:"ゆ",ょ:"よ",ゎ:"わ",ゖ:"け"};
const OPERATOR_VOWEL = {};
for (const [row, v] of [["あかさたなはまやらわ","あ"],["いきしちにひみり","い"],
    ["うくすつぬふむゆる","う"],["えけせてねへめれ","え"],["おこそとのほもよろを","う"]])
  for (const c of row) OPERATOR_VOWEL[c] = v;
function operatorKanaKey(yomi) {
  const prim = [], sec = [];
  let prev = null;
  for (const c of kanaToHira(String(yomi || "")).replace(/ヶ/g, "け").replace(/ヵ/g, "か").replace(/ヴ/g, "ぶ")) {
    if (c === "ー") { prim.push(OPERATOR_GOJUON.indexOf(OPERATOR_VOWEL[prev] || "あ")); sec.push([0, 1, 1]); continue; }
    let base = null;
    if (c === "ゐ") base = "い";
    else if (c === "ゑ") base = "え";
    else if (OPERATOR_DAKU[c]) base = OPERATOR_DAKU[c];
    else if (OPERATOR_HANDAKU[c]) base = OPERATOR_HANDAKU[c];
    else if (OPERATOR_SMALL[c]) base = OPERATOR_SMALL[c];
    else if (OPERATOR_GOJUON.includes(c)) base = c;
    else continue;
    prim.push(OPERATOR_GOJUON.indexOf(base));
    sec.push([OPERATOR_DAKU[c] ? 1 : OPERATOR_HANDAKU[c] ? 2 : 0, OPERATOR_SMALL[c] ? 0 : 1, 0]);
    prev = base;
  }
  return [prim, sec];
}
function operatorIsLatin(name) {
  const n = String(name || "").normalize("NFKC");
  return /^[A-Za-z]/.test(n);
}
function operatorSortKey(op) {
  if (operatorIsLatin(op.name))
    return [0, op.name.normalize("NFKC").toUpperCase().replace(/[^A-Z0-9]/g, ""), null];
  const yomi = op.yomi || op.sortYomi || "";
  if (yomi) { const [p, s] = operatorKanaKey(yomi); return [1, p, s]; }
  return [2, null, null];
}
function compareOperators(a, b) {
  const ka = a._sortKey || (a._sortKey = operatorSortKey(a));
  const kb = b._sortKey || (b._sortKey = operatorSortKey(b));
  if (ka[0] !== kb[0]) return ka[0] - kb[0];
  if (ka[0] === 0) return ka[1] < kb[1] ? -1 : ka[1] > kb[1] ? 1
    : (a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
  if (ka[0] === 2) return a.name < b.name ? -1 : a.name > b.name ? 1 : 0;
  for (let i = 0; i < Math.max(ka[1].length, kb[1].length); i++) {
    const d = (ka[1][i] == null ? -1 : ka[1][i]) - (kb[1][i] == null ? -1 : kb[1][i]);
    if (d) return d;
  }
  for (let i = 0; i < Math.max(ka[2].length, kb[2].length); i++) {
    const x = ka[2][i] || [0, 0, 0], y = kb[2][i] || [0, 0, 0];
    for (let j = 0; j < 3; j++) if (x[j] !== y[j]) return x[j] - y[j];
  }
  return a.name < b.name ? -1 : a.name > b.name ? 1 : 0;
}
const OPERATOR_ROWS = [["あ行","あいうえお"],["か行","かきくけこ"],["さ行","さしすせそ"],
  ["た行","たちつてと"],["な行","なにぬねの"],["は行","はひふへほ"],["ま行","まみむめも"],
  ["や行","やゆよ"],["ら行","らりるれろ"],["わ行","わをん"]];
function operatorSection(op) {
  if (operatorIsLatin(op.name)) return op.name.normalize("NFKC")[0].toUpperCase();
  const yomi = op.yomi || op.sortYomi || "";
  if (!yomi) return "その他";
  const [prim] = operatorKanaKey(yomi);
  if (!prim.length) return "その他";
  const first = OPERATOR_GOJUON[prim[0]];
  for (const [label, chars] of OPERATOR_ROWS) if (chars.includes(first)) return label;
  return "その他";
}
let stationLines = null; // 駅名 -> [[緯度*10000,経度*10000,"運営会社|路線名"],...]（国土数値情報N02）
let stationLinesPromise = null;
function loadStationLines() {
  if (!stationLinesPromise) {
    stationLinesPromise = fetch(dataUrl("station-lines.json"))
      .then(r => (r.ok ? r.json() : {}))
      .then(d => { stationLines = d; return d; })
      .catch(() => { stationLines = {}; return stationLines; });
  }
  return stationLinesPromise;
}
// 駅ピンに近い（1km以内）同名駅の路線名を集める。複数路線乗り入れは全部出す。
// ただしピンの事業者と合わない路線は出さない（例: JR朝倉駅に、約270m先の
// とさでん朝倉停留場の伊野線が付いてしまう誤りを防ぐ）。
const LINE_OPERATOR_ALIASES = {
  "東京地下鉄": "東京メトロ", "東京都": "都営地下鉄",
  "大阪市高速電気軌道": "大阪メトロ", "京都市": "京都市営地下鉄",
  "神戸市": "神戸市営地下鉄", "名古屋市": "名古屋市営地下鉄",
  "仙台市": "仙台市地下鉄", "横浜市": "横浜市営地下鉄",
  "札幌市": "札幌市営地下鉄", "福岡市": "福岡市営地下鉄",
};
function collectStationLines(p) {
  if (p.kind !== 0 || !stationLines) return [];
  const pinOps = new Set((p.detail || "").split("、").map(x => x.trim()).filter(Boolean));
  const seen = new Set();
  const matched = [];
  const nearby = [];
  for (const [latE4, lngE4, opLine] of stationLines[p.name] || []) {
    const dLat = (latE4 / 10000 - p.lat) * 111000;
    const dLng = (lngE4 / 10000 - p.lng) * 111000 * Math.cos(p.lat * Math.PI / 180);
    const d2 = dLat * dLat + dLng * dLng;
    if (d2 > 1000 * 1000) continue;
    nearby.push([d2, opLine]);
    const op = opLine.split("|")[0];
    const opMatches = pinOps.has(op) ||
      [...pinOps].some(x => (LINE_OPERATOR_ALIASES[x] || x) === op);
    if (!opMatches || seen.has(opLine)) continue;
    seen.add(opLine);
    matched.push(opLine);
  }
  if (matched.length) return matched;
  // 事業者名の表記が合わず1件も拾えないときは、一番近い1件だけ出す
  nearby.sort((a, b) => a[0] - b[0]);
  return nearby.length ? [nearby[0][1]] : [];
}
let railLineIndex = null; // "運営会社|路線名" -> [{lat,lng}]（station-lines.jsonから構築）
function railLinePoints(opLine) {
  if (!stationLines) return [];
  if (!railLineIndex) {
    railLineIndex = new Map();
    for (const entries of Object.values(stationLines)) {
      for (const [latE4, lngE4, key] of entries) {
        if (!railLineIndex.has(key)) railLineIndex.set(key, []);
        railLineIndex.get(key).push({ lat: latE4 / 10000, lng: lngE4 / 10000 });
      }
    }
    for (const [key, pts] of railLineIndex) {
      const seen = new Set();
      railLineIndex.set(key, pts.filter(pt => {
        const k = pt.lat + "," + pt.lng;
        if (seen.has(k)) return false;
        seen.add(k); return true;
      }));
    }
  }
  return railLineIndex.get(opLine) || [];
}
let airportAirlines = {}; // 空港名 -> [航空会社名]
let airportUrls = {}; // 空港ピン名 -> {url, name, note?}（空港自体の公式ホームページ）
let stationUrls = null; // {urls: {"駅名|事業者名": 公式駅ページURL}}（fix71: 停留所ページはbus-urls.jsonへ分割し、種別ごとに読む）
let stationUrlsPromise = null;
let busUrls = null;
let busUrlsPromise = null;
function decodeBusUrls(d) {
  // fix82軽量化: v2形式 {names:"停留所名\n…", ops:[事業者], prefs:[URL前半], e:[事業者番号,前半番号,URL後半,…], extraLinks}
  if (!d || d.v !== 2) return d || { busUrls: {} };
  const names = d.names.split("\n"), dict = {};
  for (let i = 0; i < names.length; i++) {
    dict[names[i] + "|" + d.ops[d.e[i * 3]]] = d.prefs[d.e[i * 3 + 1]] + d.e[i * 3 + 2];
  }
  return { busUrls: dict, extraLinks: d.extraLinks || {} };
}
function loadBusUrls() {
  if (!busUrlsPromise) {
    busUrlsPromise = fetch(dataUrl("bus-urls.json"))
      .then(r => r.ok ? r.json() : { busUrls: {} })
      .then(d => { busUrls = decodeBusUrls(d); return busUrls; })
      .catch(() => { busUrls = { busUrls: {} }; return busUrls; });
  }
  return busUrlsPromise;
}
let stationCoordIndex = null; // "名前|事業者" -> [[lat,lng,url]]（座標付きキーの索引、全走査回避）
function buildCoordIndex(dict) {
  const idx = new Map();
  for (const key of Object.keys(dict || {})) {
    const parts = key.split("|");
    if (parts.length < 3) continue;
    const [lat, lng] = parts[2].split(",").map(Number);
    if (!isFinite(lat) || !isFinite(lng)) continue;
    const k = parts[0] + "|" + parts[1];
    if (!idx.has(k)) idx.set(k, []);
    idx.get(k).push([lat, lng, dict[key]]);
  }
  return idx;
}
function loadStationUrls() {
  if (!stationUrlsPromise) {
    stationUrlsPromise = fetch(dataUrl("station-urls.json"))
      .then(r => r.ok ? r.json() : { urls: {} })
      .then(d => { stationUrls = d; stationCoordIndex = buildCoordIndex(d.urls); return d; })
      .catch(() => { stationUrls = { urls: {} }; return stationUrls; });
  }
  return stationUrlsPromise;
}
const coordIndexCache = new WeakMap(); // fix82軽量化: 辞書ごとの座標索引を1回だけ作る（従来は呼ぶたび全件走査）
function coordIndexFor(dict) {
  if (!coordIndexCache.has(dict)) coordIndexCache.set(dict, buildCoordIndex(dict));
  return coordIndexCache.get(dict);
}
const BUS_OPERATOR_ALIASES = {
  "神戸市営バス": "神戸市", "神戸市バス": "神戸市", "神戸市交通局": "神戸市",
};
function stationPageUrl(name, operator, pin, dict) {
  // dictが渡されたらそれだけを見る（busUrlsが無い旧データで駅辞書へ落とさない）
  const urls = dict !== undefined ? dict : (stationUrls && stationUrls.urls);
  if (!urls) return null;
  operator = operator.replace(/\((貨物|休止)\)$/, "").replace(/（(貨物|休止)）$/, "");
  const canon = BUS_OPERATOR_ALIASES[operator] || LINE_OPERATOR_ALIASES[operator] || operator;
  // 座標付きキー（同名駅の区別用）があれば、ピンから1km以内で一番近いものを採用する。
  // 座標付きキーがあるのに近くに無い場合は、別駅のページを出さないよう通常キーへ落とさない。
  let best = null, bestDist = 1000 * 1000, hasCoordKey = false;
  if (pin && isFinite(pin.lat) && isFinite(pin.lng)) {
    const coordIdx = dict === undefined ? stationCoordIndex : coordIndexFor(dict);
    for (const op of [operator, canon]) {
      for (const [lat, lng, url] of (coordIdx && coordIdx.get(name + "|" + op)) || []) {
        hasCoordKey = true;
        const dLat = (lat - pin.lat) * 111000;
        const dLng = (lng - pin.lng) * 111000 * Math.cos(pin.lat * Math.PI / 180);
        const d = dLat * dLat + dLng * dLng;
        if (d < bestDist) { bestDist = d; best = url; }
      }
    }
    if (hasCoordKey) return best;
  }
  for (const op of [operator, canon]) {
    if (urls[name + "|" + op]) return urls[name + "|" + op];
  }
  for (const [alias, target] of Object.entries(BUS_OPERATOR_ALIASES)) {
    if (target === operator && urls[name + "|" + alias]) return urls[name + "|" + alias];
  }
  return null;
}
const operatorLookup = new Map();
function normalizeOperatorName(s) {
  return s.trim().replace(/\((貨物|休止)\)$/, "").replace(/（(貨物|休止)）$/, "")
    .replace(/^(株式会社|\(株\)|（株）|一般財団法人|一般社団法人|公益財団法人|公益社団法人|有限会社|合同会社)/, "")
    .replace(/(株式会社|\(株\)|（株）|有限会社|合同会社)$/, "")
    .trim();
}
function buildOperatorLookup() {
  // 正式名を先に全部登録してから別名を足す。別名が他事業者の正式名と
  // 同じ場合（例: さくらやまなみバスの別名「西宮市」）に、正式名の
  // 事業者（西宮市）より先に当たって誤った公式ページへ飛ぶのを防ぐ。
  for (const op of operators) {
    if (!operatorLookup.has(op.name)) operatorLookup.set(op.name, op);
    const n = normalizeOperatorName(op.name);
    if (!operatorLookup.has(n)) operatorLookup.set(n, op);
  }
  for (const op of operators) {
    for (const key of op.aliases || []) {
      if (!operatorLookup.has(key)) operatorLookup.set(key, op);
      const n = normalizeOperatorName(key);
      if (!operatorLookup.has(n)) operatorLookup.set(n, op);
    }
  }
}
function findOperator(name) {
  return operatorLookup.get(name) || operatorLookup.get(normalizeOperatorName(name)) || null;
}


// ---- バス停の系統・主要方面（GTFS由来、詳細を開いたときだけ読み込む） ----
// 形式: {labels:[表示文字列], operators:[事業者名], dests:[[方面先名,緯度*10000,経度*10000]],
//        stops:{停留所名:[[緯度*10000,経度*10000,事業者番号,[[表示番号,方面先番号|-1],...]],...]}}
// 時刻は取り込んでいない。方面先が既存ピンと照合できたものだけタップで移動できる。
let busDirections = null;
let busDirectionsPromise = null;
function decodeBusDirections(d) {
  // fix82軽量化: v2形式 {labels, operators, dests, stopNames:"停留所名\n…", e:[件数,緯度,経度,事業者番号,系統数,表示番号,方面先番号,…]}
  if (!d || d.v !== 2) return d;
  const names = d.stopNames.split("\n"), stops = {};
  let i = 0;
  for (const name of names) {
    const count = d.e[i++], ents = [];
    for (let j = 0; j < count; j++) {
      const lat = d.e[i], lng = d.e[i + 1], op = d.e[i + 2], rc = d.e[i + 3]; i += 4;
      const routes = [];
      for (let k = 0; k < rc; k++) { routes.push([d.e[i], d.e[i + 1]]); i += 2; }
      ents.push([lat, lng, op, routes]);
    }
    stops[name] = ents;
  }
  return { labels: d.labels, operators: d.operators, dests: d.dests, stops };
}
function loadBusDirections() {
  if (!busDirectionsPromise) {
    busDirectionsPromise = fetch(dataUrl("bus-directions.json"))
      .then(r => (r.ok ? r.json() : null))
      .then(d => { busDirections = decodeBusDirections(d); return busDirections; })
      .catch(() => { busDirections = null; return null; });
  }
  return busDirectionsPromise;
}
function collectBusDirections(p, parts) {
  if (p.kind !== 1 || !busDirections || !busDirections.stops) return [];
  const entries = busDirections.stops[p.name] || [];
  const pinOps = new Set(parts.map(x => normalizeOperatorName(x)));
  const radius = mergeRadiusM(p.name, 1);
  const byOp = new Map();
  for (const [latE4, lngE4, opIdx, routes] of entries) {
    const op = busDirections.operators[opIdx] || "";
    // fix75: 「A、B」形式の複数事業者表記は分割して照合する
    if (pinOps.size && !op.split("、").some(x => pinOps.has(normalizeOperatorName(x.trim())))) continue;
    const dLat = (latE4 / 10000 - p.lat) * 111000;
    const dLng = (lngE4 / 10000 - p.lng) * 111000 * Math.cos(p.lat * Math.PI / 180);
    if (dLat * dLat + dLng * dLng > radius * radius) continue;
    if (!byOp.has(op)) byOp.set(op, []);
    const list = byOp.get(op);
    for (const [labelIdx, destIdx] of routes) {
      const label = busDirections.labels[labelIdx];
      if (!label || list.some(x => x.label === label)) continue;
      const dest = destIdx >= 0 ? busDirections.dests[destIdx] : null;
      list.push({ label, labelIdx, destName: dest ? dest[0] : "",
                  destLat: dest ? dest[1] / 10000 : null,
                  destLng: dest ? dest[2] / 10000 : null, operator: op });
    }
  }
  return [...byOp.entries()].filter(([, v]) => v.length);
}
// 系統・路線のコンパクト表示: 初期は1行要約、開いたときだけ一覧。
// 行を押すと止まる場所すべてをハイライトし、公式ページがある行は
// 「系統時刻表」リンクを別に付ける（方面先ピンへの移動はしない）。
const routeBoxOpen = new Set(); // 詳細の再描画で開閉状態を失わない
// fix82: 系統検索の入力も詳細の再描画（系統データ到着時など）で失わない。
// ピンごとに分け、別の停留所へ移ったら引き継がない。
const routeSearchState = new Map(); // "系統|停留所名|緯度|経度" -> {value, caret, at}
function routeSearchKey(title) {
  return title + "|" + (selected
    ? selected.name + "|" + selected.lat + "|" + selected.lng : "");
}
// fix82: 系統検索専用の正規化。表示名・検索語の両方に同じものを掛ける。
// 全角英数・旧字等（normalizeSpot）に加え、カタカナ⇔ひらがなと
// 空白・中黒・括弧・ハイフン等の有無を吸収する（例:「くれあらいん」で
// 「クレアライン」、「63-3」と「633」、「広島 駅」の空白区切りに対応）。
function routeSearchNorm(text) {
  return kanaToHira(normalizeSpot(text))
    .replace(/[\s・（）()\[\]「」『』\-~〜:：/／]/g, "");
}
// fix65: 系統・方面の行を短くする（元の全文はtitleに残す）
function shortRouteLabel(label) {
  return (label || "")
    .replace(/方面）/g, "行）")
    .replace(/方面$/g, "行")
    .replace(/（経由違い(\d+)）/g, "（経由$1）")
    .replace(/\s+/g, " ")
    .trim();
}
function renderRouteBox(el, title, rows) {
  if (!rows.length) return;
  const details = document.createElement("details");
  details.className = "route-box";
  const summary = document.createElement("summary");
  summary.dataset.routeTitle = title;
  summary.dataset.routeCount = rows.length;
  summary.textContent = title + " " + rows.length + "件";
  details.appendChild(summary);
  const list = document.createElement("div");
  list.className = "route-list";
  details.appendChild(list);
  // fix82軽量化: 行DOM（多い停留所では100件超）は箱を開いたときに初めて作る。
  // 閉じたままの詳細表示・再描画で毎回全行を作るのをやめる。
  // 開閉状態・系統検索（10件以上）・複数選択・選択解除の挙動は従来どおり。
  let built = false;
  const buildList = () => {
    if (built) return;
    built = true;
    // fix82: 系統・路線が10件以上ある停留所（広島バスセンター等は100件超）は
    // 一覧上部に検索欄を出して系統名・方面で絞り込めるようにする。
    // 9件以下では出さず画面を圧迫しない。選択済み行は絞り込み中も残して解除できる。
    let routeSearchInput = null;
    if (rows.length >= 10) {
      routeSearchInput = document.createElement("input");
      routeSearchInput.type = "search";
      routeSearchInput.className = "route-search";
      routeSearchInput.placeholder = title + "を検索（系統名・方面）";
      routeSearchInput.setAttribute("aria-label", title + "検索");
      const savedSearch = routeSearchState.get(routeSearchKey(title));
      if (savedSearch && savedSearch.value) routeSearchInput.value = savedSearch.value;
      list.appendChild(routeSearchInput);
    }
    const clearRow = document.createElement("div");
    clearRow.className = "route-row route-clear-row";
    clearRow.hidden = highlightGroups.size === 0;
    const clearBtn = document.createElement("button");
    clearBtn.type = "button";
    clearBtn.className = "route-clear";
    clearBtn.textContent = "選択解除";
    clearBtn.hidden = highlightGroups.size === 0;
    clearBtn.addEventListener("click", () => clearHighlight());
    clearRow.appendChild(clearBtn);
    list.appendChild(clearRow);
    for (const row of rows) {
      const line = document.createElement("div");
      line.className = "route-row";
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "route-label";
      btn.textContent = halfWidth(shortRouteLabel(row.label));
      btn.title = halfWidth(row.label);
      const hlKey = title + "|" + row.label;
      btn.dataset.hlKey = hlKey;
      btn.setAttribute("aria-pressed", highlightGroups.has(hlKey) ? "true" : "false");
      if (highlightGroups.has(hlKey)) {
        btn.classList.add("route-selected");
        btn.style.setProperty("--hl", highlightGroups.get(hlKey).color);
      }
      btn.addEventListener("click", async () => {
        // fix80: 押すたびに追加／解除（複数選択）。一覧は開いたままにして続けて選べる。
        if (highlightGroups.has(hlKey)) { toggleHighlight(hlKey, row.label, []); return; }
        btn.disabled = true;
        try {
          if (row.ensure) await row.ensure();
          const pts = typeof row.points === "function" ? row.points() : row.points;
          if (pts && pts.length) {
            toggleHighlight(hlKey, row.label, pts);
          } else if (!btn.textContent.includes("取得不可")) {
            btn.textContent = halfWidth(shortRouteLabel(row.label)) + "（取得不可）";
          }
        } finally { btn.disabled = false; }
      });
      line.appendChild(btn);
      // fix86: 系統時刻表が無い系統ではタブ／ボタン／ラベル自体を出さない。
      // ある系統だけに出す（空のタブや「なし」表示は紛らわしいため作らない）。
      if (row.url && String(row.url).trim()) {
        const a = document.createElement("a");
        a.href = row.url;
        a.target = "_blank";
        a.rel = "noopener";
        a.className = "route-official";
        a.textContent = row.urlLabel || "系統時刻表";
        line.appendChild(a);
      }
      // fix64: 系統専用の系統時刻表が特定できた行だけリンクを出す。
      // 事業者トップ等へのフォールバックは「系統時刻表」と名乗らないため出さない。
      line.dataset.label = row.label;
      // fix82: 絞り込み用の正規化は行を作るとき1回だけ（入力のたび全行分やらない）
      line._normLabel = routeSearchNorm(row.label);
      list.appendChild(line);
    }
    if (routeSearchInput) {
      // fix82: 0件のときは「絞り込まれたが該当なし」と分かる行を出す
      const emptyRow = document.createElement("div");
      emptyRow.className = "route-empty";
      emptyRow.textContent = "該当する" + title + "がありません";
      emptyRow.hidden = true;
      list.appendChild(emptyRow);
      const searchKey = routeSearchKey(title);
      const applyFilter = fromInput => {
        // 空白区切りはAND（例:「西風新都 花の季台」で系統名＋方面）。
        // 記号だけの入力は語なし＝全件に戻す。
        const terms = (routeSearchInput.value || "").trim().split(/\s+/)
          .map(routeSearchNorm).filter(Boolean);
        let shown = 0;
        for (const line of list.querySelectorAll(".route-row[data-label]")) {
          const selectedRow = !!line.querySelector(".route-selected");
          const hit = !terms.length ||
            terms.every(term => line._normLabel.includes(term));
          line.hidden = !(hit || selectedRow);
          if (!line.hidden) shown++;
        }
        emptyRow.hidden = shown !== 0;
        summary.dataset.filterNote = terms.length ? "（" + shown + "件表示）" : "";
        if (fromInput) {
          routeSearchState.set(searchKey, {
            value: routeSearchInput.value,
            caret: routeSearchInput.selectionStart,
            at: Date.now(),
          });
          // 停留所を渡り歩いても際限なく溜めない（古いものから捨てる）
          while (routeSearchState.size > 24) {
            routeSearchState.delete(routeSearchState.keys().next().value);
          }
        }
        syncRouteSelection();
      };
      routeSearchInput.addEventListener("input", () => applyFilter(true));
      // type=search の×で消したときも確実に全件へ戻す
      routeSearchInput.addEventListener("search", () => applyFilter(true));
      routeSearchInput.addEventListener("click", ev => ev.stopPropagation());
      // 再描画で作り直された場合は、入力値と絞り込みをそのまま復元する。
      // 直前まで入力していたときだけフォーカスとカーソルも戻す
      // （データ到着の再描画でキーボードが閉じて入力が消えるのを防ぐ）。
      const savedSearch = routeSearchState.get(searchKey);
      if (savedSearch && savedSearch.value) {
        applyFilter(false);
        if (Date.now() - savedSearch.at < 10000) {
          setTimeout(() => {
            if (!document.contains(routeSearchInput)) return;
            routeSearchInput.focus({ preventScroll: true });
            const caret = Math.min(savedSearch.caret == null
              ? routeSearchInput.value.length : savedSearch.caret,
              routeSearchInput.value.length);
            try { routeSearchInput.setSelectionRange(caret, caret); } catch (e) { /* noop */ }
          }, 0);
        }
      }
    }
    syncRouteSelection();
  };
  if (routeBoxOpen.has(title)) {
    details.open = true;
    buildList();
  }
  details.addEventListener("toggle", () => {
    if (details.open) {
      routeBoxOpen.add(title);
      buildList();
      if (title === "系統" && !busRoutes && selected) {
        const cur = selected;
        loadBusRoutes().then(() => queueDetail(cur));
      }
    } else routeBoxOpen.delete(title);
  });
  el.appendChild(details);
  syncRouteSelection();
}
let busRoutes = null; // 系統パターン -> 停留所座標列（bus-routes.json、ハイライト時に読む）
let busRoutesPromise = null;
function loadBusRoutes() {
  if (!busRoutesPromise) {
    busRoutesPromise = fetch(dataUrl("bus-routes.json"))
      .then(r => (r.ok ? r.json() : null))
      .then(d => { busRoutes = d; if (!d) busRoutesPromise = null; return d; })
      .catch(() => { busRoutes = null; busRoutesPromise = null; return null; });
  }
  return busRoutesPromise;
}
function busPatternPoints(patternIdx) {
  const pat = busRoutes && busRoutes.patterns && busRoutes.patterns[patternIdx];
  if (!pat) return [];
  return pat[7].map(si => {
    const st = busRoutes.stops[si];
    return { lat: st[0] / 100000, lng: st[1] / 100000 };
  });
}
function busRoutePoints(item, p) {
  const idxs = busRoutes && busRoutes.dirLabelPatterns
    ? busRoutes.dirLabelPatterns[item.labelIdx] : null;
  if (idxs && idxs.length) {
    const pts = [];
    for (const pi of idxs) pts.push(...busPatternPoints(pi));
    if (pts.length) return pts;
  }
  const pts = [{ lat: p.lat, lng: p.lng }];
  if (isFinite(item.destLat) && isFinite(item.destLng)) {
    pts.push({ lat: item.destLat, lng: item.destLng });
  }
  return pts;
}
function renderBusDirections(el, p, parts) {
  const groups = collectBusDirections(p, parts);
  if (!groups.length) {
    // fix82: 系統データが無い停留所も全部入りと誤解しないよう短く注記する
    const note = document.createElement("span");
    note.className = "route-incomplete-note";
    note.textContent = "※系統・方面は未収録です（表示できていない系統があります）";
    el.appendChild(note);
    el.appendChild(document.createElement("br"));
    return;
  }
  const rows = [];
  for (const [op, items] of groups) {
    for (const item of items) {
      const stopUrl = busUrls && busUrls.busUrls
        ? stationPageUrl(p.name, op, p, busUrls.busUrls) : null;
      const opObj = findOperator(op);
      const opUrl = opObj && opObj.url ? opObj.url : null;
      const idxs = busRoutes && busRoutes.dirLabelPatterns
        ? busRoutes.dirLabelPatterns[item.labelIdx] : null;
      if (idxs && idxs.length > 1) {
        // 経由が違う同系統は時刻表（停車パターン）が別なら分けて出す
        idxs.forEach((pi, n) => {
          const pat = busRoutes.patterns[pi];
          const patLabel = busRoutes.labels[pat[1]] || item.label;
          const url = pat[2] >= 0 ? busRoutes.urls[pat[2]] : null;
          rows.push({
            label: (groups.length > 1 ? op + ": " : "") + patLabel + "（経由違い" + (n + 1) + "）",
            url,
            urlLabel: url ? "系統時刻表" : null,
            ensure: () => loadBusRoutes(),
            fallbackPoints: [{ lat: p.lat, lng: p.lng }],
            points: () => busPatternPoints(pi),
          });
        });
        continue;
      }
      let url = null;
      if (idxs && idxs.length === 1) {
        const pat = busRoutes.patterns[idxs[0]];
        if (pat[2] >= 0) url = busRoutes.urls[pat[2]];
      }
      rows.push({
        label: (groups.length > 1 ? op + ": " : "") + item.label,
        url,
        urlLabel: url ? "系統時刻表" : null,
        ensure: () => loadBusRoutes(),
        fallbackPoints: [{ lat: p.lat, lng: p.lng }],
        points: () => busRoutePoints(item, p),
      });
    }
  }
  renderRouteBox(el, "系統", rows);
  // fix82: 一部系統だけ収録の停留所（共同運行の片方欠け等）でも誤解しない注記
  const note = document.createElement("span");
  note.className = "route-incomplete-note";
  note.textContent = "※表示できていない系統がある場合があります";
  el.appendChild(note);
  el.appendChild(document.createElement("br"));
}

// ---- ピンを押したら詳細を地図の下に出す（必ず出す） ----
// 停留所名を同一停留所として扱うための正規化。
// 統合してよいのは全角英数字→半角の違いだけ（例:「ＪＲ博多南駅」=「JR博多南駅」）。
// JRの有無・末尾「駅」の有無・空白・中黒の違いは名前自体が違うものとして分け、
// 落とさない（例:「JR博多南駅」と「博多南駅」は別乗り場として別候補・別合算）。
// 英字の大小は照合のときだけ同一視する（表示名は元のまま）。
function normalizePlaceName(name, kind) {
  return (name || "")
    .replace(/[Ａ-Ｚａ-ｚ０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0))
    .toLowerCase();
}
// 同名ピンを同じ乗り場群として統合する距離（search-index.json の生成基準と共通）。
// 上下線のポールや乗り場が少し離れている分を拾うための上限で、これより離れた
// 同名は別候補・別合算にする。バス停200m（駅前・ターミナル・○○駅は300m）、
// 鉄道駅50m、港200m、空港500m。索引側はこの距離以内で連鎖するピン同士をまとめる。
function mergeRadiusM(name, kind) {
  if (kind === 0) return 50;
  if (kind === 1) return /(駅前|ターミナル|駅)$/.test(name || "") ? 300 : 200;
  if (kind === 2) return 200;
  return 500;
}
function boundsAround(lat, lng, radiusM) {
  const dLat = radiusM / 111000;
  const dLng = radiusM / (111000 * Math.max(0.2, Math.cos(lat * Math.PI / 180)));
  return L.latLngBounds([lat - dLat, lng - dLng], [lat + dLat, lng + dLng]);
}
function collectOperators(p) {
  const seen = new Set();
  const out = [];
  const add = name => {
    // 「○○ほかN社」は検索索引の要約表記。詳細では実事業者名だけにし、
    // 同じ事業者が2回出ないようにする（例: 下市口駅の奈良交通）。
    const n = (name || "").trim().replace(/ほか\d+社$/, "");
    if (!n || seen.has(n)) return;
    seen.add(n); out.push(n);
  };
  // 自分自身＋完全同名（全角英数字の違いのみ許容）・近接ピンの事業者を統合
  // （共同運行・複数乗り入れ対応）。JR有無・駅有無・空白・中黒が違うピンは
  // 別乗り場として合算しない。
  // ただし鉄道駅は同名でも別施設のことがある（例: JR枝川駅ととさでん
  // 枝川停留場は約125m離れた別施設）ため、詳細の事業者合算だけはほぼ同座標の
  // 重複ピン（10m）に限る（検索候補の統合基準50mより厳しくする）。
  // バス停・港・空港は検索索引と同じ距離基準で合算する。
  const mergeRadius = p.kind === 0 ? 10 : mergeRadiusM(p.name, p.kind);
  // 表示範囲の端でも近接ピンを拾えるよう、ピン中心の範囲で探す
  const bounds = boundsAround(p.lat, p.lng, mergeRadius);
  const targetName = normalizePlaceName(p.name, p.kind);
  for (const q of p.noCoord ? [] : visiblePoints(bounds, true)) {
    if (q.kind !== p.kind || normalizePlaceName(q.name, q.kind) !== targetName) continue;
    const dLat = (q.lat - p.lat) * 111000;
    const dLng = (q.lng - p.lng) * 111000 * Math.cos(p.lat * Math.PI / 180);
    if (dLat * dLat + dLng * dLng > mergeRadius * mergeRadius) continue;
    (q.detail || "").split("、").forEach(add);
  }
  (p.detail || "").split("、").forEach(add);
  // 主要ターミナル乗り入れ（半径内、または名前一致かつ1km以内。
  // 同名でも遠い停留所には付けない）
  // 主要ターミナル乗り入れは、バス停ピンで名称が完全一致し、かつ半径内の場合のみ。
  // 近くにある一般路線バス停・駅・港などに高速バス事業者が誤って付かないようにする。
  if (p.kind === 1) {
    for (const t of terminalOperators) {
      if (!isFinite(t.lat) || !isFinite(t.lng)) continue;
      if (!(t.names || []).some(n => normalizePlaceName(n, 1) === normalizePlaceName(p.name, 1))) continue;
      const dLat = (t.lat - p.lat) * 111000;
      const dLng = (t.lng - p.lng) * 111000 * Math.cos(p.lat * Math.PI / 180);
      const radius = t.radius_m || 300;
      if (dLat * dLat + dLng * dLng <= radius * radius) {
        (t.operators || []).forEach(add);
      }
    }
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
// ---- 鉄道・港・飛行機の路線/航路/就航先（routes-extra.json、詳細時に読む） ----
let routesExtra = null;
let routesExtraPromise = null;
function loadRoutesExtra() {
  if (!routesExtraPromise) {
    routesExtraPromise = fetch(dataUrl("routes-extra.json"))
      .then(r => (r.ok ? r.json() : null))
      .then(d => { routesExtra = d; return d; })
      .catch(() => { routesExtra = null; return null; });
  }
  return routesExtraPromise;
}
let railRouteIndex = null;
function railRouteEntry(opLine) {
  const rail = routesExtra && routesExtra.rail;
  if (!rail) return null;
  if (!railRouteIndex) {
    railRouteIndex = new Map(rail.routes.map(r => [r[0], r]));
  }
  return railRouteIndex.get(opLine) || null;
}
function nearPoint(latE4, lngE4, p, radiusM) {
  const dLat = (latE4 / 10000 - p.lat) * 111000;
  const dLng = (lngE4 / 10000 - p.lng) * 111000 * Math.cos(p.lat * Math.PI / 180);
  return dLat * dLat + dLng * dLng <= radiusM * radiusM;
}
// ---- 路面電車の系統別表示（routes-extra.json内tram、詳細時に読む） ----
// 形式: {systems:[{operator,system,label,stops:[{name,lat,lon}],url}], uiNotes}
// operatorはstation-lines.jsonの運営会社名と一致させる。軌道線名（本線・支線等）
// ではなく運行系統（1号線、A系統、内回り/外回り等）で分けて出す。
let tramSystems = null;
let tramSystemsPromise = null;
function loadTramSystems() {
  if (!tramSystemsPromise) {
    tramSystemsPromise = fetch(dataUrl("routes-extra.json"))
      .then(r => (r.ok ? r.json() : null))
      .then(d => { tramSystems = d && d.tram && d.tram.systems ? d.tram.systems : []; return tramSystems; })
      .catch(() => { tramSystems = []; return tramSystems; });
  }
  return tramSystemsPromise;
}
// ピンに来る路面電車系統を集める。事業者判定はピンdetailの表記ゆれ
// （札幌市/札幌市交通事業振興公社等）を避け、collectStationLines()が
// 事業者照合済みで返した運営会社名との一致で行う（朝倉のJR駅に
// とさでん系統が付くような同名・近接の誤付着を防ぐ）。
function collectTramSystems(p, lines) {
  if (p.kind !== 0 || !tramSystems) return [];
  const lineOps = new Set(lines.map(x => x.split("|")[0]));
  return tramSystems.filter(sys =>
    lineOps.has(sys.operator) &&
    sys.stops.some(st => st.name === p.name && nearPoint(st.lat * 10000, st.lon * 10000, p, 1000)));
}
function renderPortRoutes(el, p, parts) {
  const port = routesExtra && routesExtra.port;
  if (!port) return;
  const rows = [];
  const myIdx = new Set();
  port.ports.forEach(([name, la, ln], i) => {
    if (name === p.name && nearPoint(la, ln, p, 1000)) myIdx.add(i);
  });
  for (const [opIdx, a, b, type] of port.routes) {
    if (!myIdx.has(a) && !myIdx.has(b)) continue;
    const other = port.ports[myIdx.has(a) ? b : a];
    const op = port.operators[opIdx];
    const opObj = findOperator(op);
    rows.push({
      label: other[0] + "（" + op + (type === 1 ? "・推定" : "") + "）",
      url: null,
      points: [{ lat: p.lat, lng: p.lng }, { lat: other[1] / 10000, lng: other[2] / 10000 }],
    });
  }
  for (const part of parts) {
    const list = port.operatorPorts[part];
    if (!list || list.length < 2) continue;
    if (rows.some(r => r.label.includes(part))) continue;
    const opObj = findOperator(part);
    rows.push({
      label: "同事業者の港（" + part + "・直行不確定）",
      url: null,
      points: list.map(i => ({ lat: port.ports[i][1] / 10000, lng: port.ports[i][2] / 10000 })),
    });
  }
  renderRouteBox(el, "航路", rows);
}
function renderAirRoutes(el, p) {
  const air = routesExtra && routesExtra.air;
  if (!air) return;
  const myIdx = new Set();
  air.airports.forEach(([name, la, ln], i) => {
    if (name === p.name && nearPoint(la, ln, p, 2000)) myIdx.add(i);
  });
  if (!myIdx.size) return;
  const rows = [];
  const seen = new Set();
  for (const [opIdx, a, b, type] of air.routes) {
    if (!myIdx.has(a) && !myIdx.has(b)) continue;
    const other = air.airports[myIdx.has(a) ? b : a];
    const op = air.operators[opIdx];
    const key = op + "|" + other[0];
    if (seen.has(key)) continue;
    seen.add(key);
    const opObj = findOperator(op);
    rows.push({
      label: other[0] + "（" + op + (type === 1 ? "・季節運航" : "") + "）",
      url: null,
      points: [{ lat: p.lat, lng: p.lng }, { lat: other[1] / 10000, lng: other[2] / 10000 }],
    });
  }
  rows.sort((x, y) => x.label.localeCompare(y.label, "ja"));
  renderRouteBox(el, "就航先", rows);
}
// fix82軽量化: 遅延データ（読み・系統・停留所ページ等）が届くたび詳細全体を
// 描き直していたのを、80ms以内の到着は1回にまとめる。初回表示は即時のまま。
let detailQueueTimer = null;
function queueDetail(p) {
  clearTimeout(detailQueueTimer);
  detailQueueTimer = setTimeout(() => { if (selected === p) showDetail(p); }, 80);
}
function showDetail(p) {
  selected = p;
  const el = document.getElementById("pin-detail");
  el.classList.remove("detail-empty");
  el.innerHTML = "";
  const closeBtn = document.createElement("button");
  closeBtn.type = "button";
  closeBtn.className = "detail-close";
  closeBtn.textContent = "閉じる";
  closeBtn.setAttribute("aria-label", "詳細を閉じる");
  closeBtn.addEventListener("click", () => {
    clearHighlight();
    selected = null;
    el.innerHTML = "";
    el.classList.add("detail-empty");
    pinLayer.redraw();
  });
  el.appendChild(closeBtn);
  const title = document.createElement("strong");
  title.className = "place";
  if (!placeReadings) {
    loadPlaceReadings().then(() => queueDetail(p));
  }
  // 西院は阪急「さいいん」／嵐電「さい」で2ピンに分割し、座標付き読みで出し分ける。
  const reading = findReading(p);
  if (reading && reading !== p.name) {
    const ruby = document.createElement("ruby");
    ruby.appendChild(document.createTextNode(p.name));
    const rt = document.createElement("rt");
    rt.textContent = reading;
    ruby.appendChild(rt);
    title.append(ruby, document.createTextNode("（" + KIND_NAMES[p.kind] + "）"));
  } else {
    title.textContent = p.name + "（" + KIND_NAMES[p.kind] + "）";
  }
  el.appendChild(title);
  el.appendChild(document.createElement("br"));
  if (p.noCoord) {
    const note = document.createElement("span");
    note.textContent = "位置未登録（地図に出ません" +
      (p.area ? "／" + p.area : "") + "）。公式ページで確認を。";
    el.appendChild(note);
    el.appendChild(document.createElement("br"));
  }
  if (p.approx) {
    const note = document.createElement("span");
    note.className = "approx-note";
    note.textContent = "概略位置です。正確な乗り場は公式ページで確認を。";
    el.appendChild(note);
    el.appendChild(document.createElement("br"));
  }
  if (!p.noCoord && isFinite(p.lat) && isFinite(p.lng)) {
    if (currentLocation) {
      const dist = document.createElement("span");
      dist.className = "distance";
      dist.textContent = currentDistanceText(p.lat, p.lng) +
        (p.approx ? "（概算）" : "");
      el.appendChild(dist);
      el.appendChild(document.createElement("br"));
    }
  }
  const parts = collectOperators(p);
  const shownOfficialUrls = new Set(); // fix70: 詳細欄で既に出した公式URLと重複する事業者リンクは付けない
  if (!parts.length) {
    el.appendChild(document.createTextNode("事業者不明"));
  }
  if (p.kind === 0 && !stationLines) {
    // 路線名データは初回だけ読み込み、届いたら同じ詳細を描き直す
    loadStationLines().then(() => queueDetail(p));
  }
  if (p.kind === 0 && !tramSystems) {
    loadTramSystems().then(() => { if (selected === p) showDetail(p); });
  }
  const lines = collectStationLines(p);
  // 路面電車は軌道線名ではなく系統で分ける。系統が取れた事業者の
  // 軌道線名行は系統行に置き換え、他社の路線行はそのまま残す。
  const tramRows = collectTramSystems(p, lines);
  const tramOps = new Set(tramRows.map(sys => sys.operator));
  if (tramRows.length) {
    renderRouteBox(el, "系統", tramRows.map(sys => ({
      label: (tramOps.size > 1 ? sys.operator + ": " : "") + sys.label,
      // 系統専用・地域別の公式時刻表が特定できた行だけリンクを出す
      url: sys.url || null,
      urlLabel: sys.url ? "系統時刻表" : null,
      points: sys.stops.map(st => ({ lat: st.lat, lng: st.lon })),
    })));
    const note = document.createElement("span");
    note.className = "route-incomplete-note";
    note.textContent = "※表示できていない系統がある場合があります";
    el.appendChild(note);
    el.appendChild(document.createElement("br"));
  }
  const railLines = lines.filter(x => !tramOps.has(x.split("|")[0]));
  if (railLines.length) {
    const lineOps = new Map();
    for (const x of railLines) {
      const [o, l] = x.split("|");
      if (!lineOps.has(l)) lineOps.set(l, new Set());
      lineOps.get(l).add(o);
    }
    renderRouteBox(el, "路線", railLines.map(x => {
      const [op, line] = x.split("|");
      // fix70: 駅公式ページは詳細欄の「公式:」リンクにあるため、路線行には付けない
      const entry = railRouteEntry(x);
      let label = line + (lineOps.get(line).size > 1 ? "（" + op + "）" : "");
      if (entry && entry[2] !== 1 && routesExtra.rail.names) {
        const a = routesExtra.rail.names[entry[1][0]];
        const b = routesExtra.rail.names[entry[1][1]];
        // entry[2]=2 は愛称・一般区間で確認済みの端点（※なし）、0 は推定
        if (a && b && a !== b) label += " " + a + "〜" + b + (entry[2] === 2 ? "" : "※");
      }
      return {
        label,
        url: null,
        points: () => entry
          ? entry[3].map(([, la, ln]) => ({ lat: la / 10000, lng: ln / 10000 }))
          : railLinePoints(x),
      };
    }));
  }
  if (p.kind === 1 && !p.noCoord) {
    // fix71軽量化: 系統一覧はbus-directionsだけ先に出し、重いbus-routesは
    // 一覧を開いたとき／行を押したときだけ読む（系統時刻表リンクもその時点で付く）
    if (!busDirections) {
      loadBusDirections().then(() => queueDetail(p));
    } else {
      renderBusDirections(el, p, parts);
    }
  }
  if (p.kind === 0 || p.kind === 2 || p.kind === 3) {
    if (!routesExtra) {
      loadRoutesExtra().then(() => queueDetail(p));
    } else if (p.kind === 2) {
      renderPortRoutes(el, p, parts);
    } else if (p.kind === 3) {
      renderAirRoutes(el, p);
    }
  }
  if (p.kind === 0 || p.kind === 1) {
    const urlsReady = p.kind === 0 ? stationUrls : busUrls;
    if (!urlsReady) {
      (p.kind === 0 ? loadStationUrls() : loadBusUrls())
        .then(() => queueDetail(p));
    } else {
      const dict = p.kind === 0 ? stationUrls.urls : busUrls.busUrls;
      // fix84: 駅・停留所ページの書き方を全国で統一する。
      // 事業者ごとに代表1本（ラベルは事業者名だけ）を「／」で並べ、
      // 方向別時刻表は必要な場合だけ別行に短い統一ラベルで出す。
      // 同じ事業者の重複リンクは並べない。
      const pageLabel = op => (op === "神戸市" ? "神戸市交通局" : op);
      const seenUrl = new Set();
      const reps = new Map(); // 事業者ラベル -> URL（代表1本）
      const dirLinks = []; // [短いラベル, URL] 方向別時刻表
      const addRep = (op, url) => {
        const label = pageLabel(op);
        if (!url || seenUrl.has(url) || reps.has(label)) return;
        seenUrl.add(url); shownOfficialUrls.add(url); reps.set(label, url);
      };
      const extraLinks = (p.kind === 1 && busUrls && busUrls.extraLinks &&
        busUrls.extraLinks[p.name]) || [];
      // extraLinksの代表（時刻表でないもの）を先に採用する
      for (const [label, url] of extraLinks) {
        if (/時刻表/.test(label)) continue;
        addRep(String(label).split("・")[0], url);
      }
      for (const part of parts) {
        addRep(part, stationPageUrl(p.name, part, p, dict));
      }
      for (const [label, url] of extraLinks) {
        if (!/時刻表/.test(label) || seenUrl.has(url)) continue;
        seenUrl.add(url); shownOfficialUrls.add(url);
        const short = pageLabel(String(label).replace(/時刻表$/, "")
          .replace(/・方向別PDF$/, "").split("・").join(" "));
        if (!dirLinks.some(([l]) => l === short)) dirLinks.push([short, url]);
      }
      const renderLinkLine = (head, entries) => {
        if (!entries.length) return;
        const span = document.createElement("span");
        span.className = "station-official";
        span.appendChild(document.createTextNode(head));
        entries.forEach(([label, url], i) => {
          if (i) span.appendChild(document.createTextNode("／"));
          const a = document.createElement("a");
          a.href = url; a.target = "_blank"; a.rel = "noopener";
          a.textContent = label;
          span.appendChild(a);
        });
        el.appendChild(span);
        el.appendChild(document.createElement("br"));
      };
      renderLinkLine(p.kind === 0 ? "駅ページ: " : "停留所ページ: ",
        [...reps.entries()]);
      if (p.kind === 1) renderLinkLine("停留所時刻表: ", dirLinks);
    }
  }
  if (p.kind === 3) {
    const base = p.name.replace(/（.*）$/, "");
    const info = airportUrls[p.name] || airportUrls[base];
    if (info && info.note) {
      const note = document.createElement("span");
      note.className = "airport-note";
      note.textContent = info.note;
      el.appendChild(note);
      el.appendChild(document.createElement("br"));
    }
    if (info && info.url) {
      shownOfficialUrls.add(info.url);
      const span = document.createElement("span");
      span.className = "airport-official";
      span.appendChild(document.createTextNode("空港ページ: "));
      const a = document.createElement("a");
      a.href = info.url;
      a.target = "_blank";
      a.rel = "noopener";
      a.textContent = info.name || (base + "公式サイト");
      span.appendChild(a);
      el.appendChild(span);
      el.appendChild(document.createElement("br"));
    }
  }
  if (parts.length) el.appendChild(document.createTextNode("事業者: "));
  parts.forEach((part, i) => {
    if (i) el.appendChild(document.createTextNode("／"));
    const op = findOperator(part);
    if (op && op.url && !shownOfficialUrls.has(op.url)) {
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
// 地図タップで開いているオーバーレイを閉じる。ドラッグ／ピンチ直後の
// click では閉じないよう、押下位置からの移動量とマルチタッチを記録する。
let mapPointerStart = null;
let mapMultiTouch = false;
const mapContainer = map.getContainer();
mapContainer.addEventListener("pointerdown", e => {
  mapPointerStart = { x: e.clientX, y: e.clientY, t: Date.now() };
}, true);
mapContainer.addEventListener("touchstart", e => {
  if (e.touches.length > 1) mapMultiTouch = true;
}, { passive: true, capture: true });
mapContainer.addEventListener("touchend", () => {
  setTimeout(() => { mapMultiTouch = false; }, 350);
}, { passive: true, capture: true });
function closeMapPanels() {
  const filter = document.getElementById("area-operator-filter");
  if (filter && filter.open) filter.open = false;
  spotResultsHidden = true;
  syncResultsToggles();
  const active = document.activeElement;
  if (active && (active.id === "spot-q" || active.id === "operator-filter-q")) active.blur();
}
map.on("click", e => {
  const moved = mapPointerStart && e.originalEvent
    ? Math.hypot(e.originalEvent.clientX - mapPointerStart.x,
                 e.originalEvent.clientY - mapPointerStart.y)
    : 0;
  if (mapMultiTouch || moved > 12) return; // ドラッグ／ピンチは閉じない
  closeMapPanels();
  // fix82軽量化: タップ半径16pxの範囲だけ候補にする（従来は画面内全ピンを
  // 1件ずつ画面座標へ変換していた。全土表示では約28万件で固まる）
  const tapMeters = 16 * 156543.03392 *
    Math.cos(e.latlng.lat * Math.PI / 180) / Math.pow(2, map.getZoom()) * 1.3;
  const points = visiblePoints(boundsAround(e.latlng.lat, e.latlng.lng, tapMeters));
  const click = map.latLngToContainerPoint(e.latlng);
  let best = null, bestDist = 16 * 16; // タップ判定は半径16pxまで広げる
  for (const p of points) {
    if (Math.abs(p.lat - e.latlng.lat) * 111000 > tapMeters ||
        Math.abs(p.lng - e.latlng.lng) * 111000 > tapMeters) continue;
    const cp = map.latLngToContainerPoint([p.lat, p.lng]);
    const dx = cp.x - click.x, dy = cp.y - click.y;
    const d = dx * dx + dy * dy;
    if (d < bestDist) { bestDist = d; best = p; }
  }
  if (best) {
    // fix75: 同じ系統内の停留所を押した場合はハイライトを維持する
    const inHighlight = highlightPoints.some(p => {
      const dLat = (p.lat - best.lat) * 111000;
      const dLng = (p.lng - best.lng) * 111000 * Math.cos(best.lat * Math.PI / 180);
      return dLat * dLat + dLng * dLng <= 60 * 60;
    });
    if (!inHighlight && (!selected || best.lat !== selected.lat || best.lng !== selected.lng ||
        best.name !== selected.name)) clearHighlight();
    showDetail(best);
  } else {
    clearHighlight();
    selected = null;
    const detailEl = document.getElementById("pin-detail");
    detailEl.innerHTML = "";
    detailEl.classList.add("detail-empty");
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
document.querySelectorAll(".kind-pill input[data-kind]").forEach(cb => {
  cb.addEventListener("change", () => {
    enabledKinds[Number(cb.dataset.kind)] = cb.checked;
    pinLayer.redraw();
    if (spotIndex && spotInput.value) renderSpots(spotInput.value);
  });
});

// 全画面: 疑似全画面（fs-mode、地図一面の固定表示）を土台にして、
// 可能ならネイティブ全画面も併用する。位置情報の許可ダイアログや
// 別画面への切替でブラウザがネイティブ全画面を解除しても、fs-mode が
// 残るので地図は一面表示のまま崩れない。終了はボタン操作でのみ行う。
// ただし Esc 等でユーザーが明示的に解除した場合は fs-mode も外す
// （画面非表示直後・現在地取得中の解除は明示操作とみなさない）。
const mapWrap = document.getElementById("map-wrap");
let lastHiddenAt = 0;
let locatePendingUntil = 0;
function setFsMode(on) {
  mapWrap.classList.toggle("fs-mode", on);
  document.body.classList.toggle("fs-lock", on);
  const btn = document.getElementById("fullscreen");
  if (btn) btn.textContent = on ? "全画面終了" : "全画面";
  setTimeout(() => { map.invalidateSize(); ensureCells(); }, 100);
}
document.getElementById("fullscreen").addEventListener("click", () => {
  if (mapWrap.classList.contains("fs-mode")) {
    setFsMode(false);
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  } else {
    setFsMode(true);
    if (mapWrap.requestFullscreen) {
      const p = mapWrap.requestFullscreen();
      if (p && p.catch) p.catch(() => { /* 疑似全画面のまま続ける */ });
    }
  }
});
document.addEventListener("fullscreenchange", () => {
  if (!document.fullscreenElement && mapWrap.classList.contains("fs-mode")) {
    const involuntary = Date.now() - lastHiddenAt < 5000 || Date.now() < locatePendingUntil;
    if (!involuntary) setFsMode(false); // Esc 等の明示解除
    else setTimeout(() => { map.invalidateSize(); ensureCells(); }, 100);
  } else {
    setTimeout(() => { map.invalidateSize(); ensureCells(); }, 100);
  }
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) lastHiddenAt = Date.now();
  else if (mapWrap.classList.contains("fs-mode")) {
    // 別画面から戻っても全画面表示を維持する（再描画だけ行う）
    setTimeout(() => { map.invalidateSize(); ensureCells(); }, 100);
  }
});
window.addEventListener("pageshow", () => {
  if (mapWrap.classList.contains("fs-mode")) {
    setTimeout(() => { map.invalidateSize(); ensureCells(); }, 100);
  }
});

// 現在地表示: ボタンを押したときだけ Geolocation を使う（常時追跡しない）。
// 許可された場合のみ現在地マーカーを出し、拒否・失敗時はエラー表示のみ。
let locationMarker = null;
let locationCircle = null;
// 現在地の状態表示は数秒で消えるトーストにする（タップでも消せる）
let locateToastTimer = null;
function showLocateToast(text, ms) {
  const status = document.getElementById("locate-status");
  if (!status) return;
  status.textContent = text;
  status.classList.add("show");
  clearTimeout(locateToastTimer);
  if (ms) locateToastTimer = setTimeout(() => status.classList.remove("show"), ms);
}
(function initLocateToast() {
  const status = document.getElementById("locate-status");
  if (status) status.addEventListener("click", () => {
    clearTimeout(locateToastTimer);
    status.classList.remove("show");
  });
})();
const locateButton = document.getElementById("locate");
if (locateButton) locateButton.addEventListener("click", () => {
  if (!navigator.geolocation) {
    showLocateToast("このブラウザでは現在地を取得できません。", 6000);
    return;
  }
  // 許可ダイアログで全画面が解除されても fs-mode を維持するための目印
  locatePendingUntil = Date.now() + 30000;
  showLocateToast("現在地を取得中…", 0);
  navigator.geolocation.getCurrentPosition(
    pos => {
      const latlng = [pos.coords.latitude, pos.coords.longitude];
      const accuracy = pos.coords.accuracy;
      if (locationMarker) locationMarker.setLatLng(latlng);
      else locationMarker = L.circleMarker(latlng, {
        radius: 7, color: "#fff", weight: 2, fillColor: "#e60012", fillOpacity: 1,
      }).addTo(map).bindTooltip("現在地");
      if (isFinite(accuracy) && accuracy > 0) {
        if (locationCircle) { locationCircle.setLatLng(latlng); locationCircle.setRadius(accuracy); }
        else locationCircle = L.circle(latlng, {
          radius: accuracy, color: "#e60012", weight: 1, fillColor: "#e60012", fillOpacity: 0.12,
          interactive: false, // 精度円がピンのタップを邪魔しないようにする
        }).addTo(map);
      }
      if (locationMarker.bringToFront) locationMarker.bringToFront();
      currentLocation = { lat: latlng[0], lng: latlng[1] };
      map.setView(latlng, Math.max(map.getZoom(), 14));
      // fix82: 初回ジャンプ先のセルが未取得だと、moveend後の描画が空の
      // ままになることがあった（全ピン消滅に見える）。moveend任せに
      // せず、ここでも再描画とセル取得を明示する。450ms後はズーム
      // アニメーション（約250ms）の終了後で、表示範囲が確定している。
      // 届いたセルの描き直しはPinLayerの見張り（_scheduleRetry）でも保証する。
      pinLayer.redraw();
      setTimeout(() => { ensureCells(); pinLayer.redraw(); }, 450);
      if (selected) showDetail(selected);
      if (spotIndex && spotInput.value) renderSpots(spotInput.value);
      locatePendingUntil = Date.now() + 3000;
      showLocateToast("現在地を表示しています" +
        (isFinite(accuracy) ? "（精度 約" + Math.round(accuracy) + "m）" : ""), 4000);
    },
    err => {
      locatePendingUntil = Date.now() + 3000;
      pinLayer.redraw(); // 取得失敗でもピンはそのまま出す
      showLocateToast(
        err.code === 1 ? "現在地の利用が許可されませんでした。ブラウザの設定で位置情報を許可してください。" :
        err.code === 2 ? "現在地を取得できませんでした。" :
        err.code === 3 ? "現在地の取得がタイムアウトしました。もう一度押してください。" :
        "現在地を取得できませんでした。", 6000);
    },
    { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 }
  );
});

// ---- スポット検索結果の非表示／表示切替（検索語は残す） ----
// fix80: 事業者検索の候補隠す機能は不要のため外した（スポット検索側は維持）。
let spotResultsHidden = false;
function syncResultsToggles() {
  const st = document.getElementById("spot-results-toggle");
  const spots = document.getElementById("spots");
  if (st && spots) {
    const has = spots.children.length > 0;
    st.hidden = !has && !spotResultsHidden;
    st.textContent = spotResultsHidden ? "候補を表示" : "候補を隠す";
    spots.classList.toggle("spots-hidden", spotResultsHidden);
  }
}
document.getElementById("spot-results-toggle").addEventListener("click", () => {
  spotResultsHidden = !spotResultsHidden;
  syncResultsToggles();
});

// ---- 事業者一覧・検索（A→Z→あ→ん。読み込み時に compareOperators で並び替え済み） ----
let operatorShowLimit = 200; // 初期DOM生成を軽くする（もっと見るで全件到達可能、データは削らない）
function renderOperators(q, keepLimit) {
  const list = document.getElementById("operators");
  if (!keepLimit) operatorShowLimit = 200;
  const query = normalizeJr((q || "").trim());
  const kanaQ = normalizeKanaQuery((q || "").trim());
  let hits = operators.filter(op => !query || (op._search || "").includes(query) ||
    (kanaQ && (op._search || "").includes(kanaQ)));
  if (query) {
    const rank = op =>
      op._nameNorm === query || (op._aliasNorms || []).includes(query) ? 0 :
      (op._nameNorm || "").includes(query) ? 1 :
      (op._aliasNorms || []).some(a => a.includes(query)) ? 2 : 3;
    hits = hits.map(op => [rank(op), op]).sort((a, b) => a[0] - b[0] || compareOperators(a[1], b[1])).map(x => x[1]);
  }
  document.getElementById("operator-count").textContent =
    "（" + hits.length.toLocaleString() + " / " + operators.length.toLocaleString() + "件）";
  const frag = document.createDocumentFragment();
  let lastSection = null;
  for (const op of hits.slice(0, operatorShowLimit)) {
    if (!query) { // 見出しは読み頭文字の行と必ず一致させる
      const section = operatorSection(op);
      if (section !== lastSection) {
        lastSection = section;
        const head = document.createElement("li");
        head.className = "operator-section";
        head.textContent = section;
        frag.appendChild(head);
      }
    }
    const li = document.createElement("li");
    const a = document.createElement("a");
    a.href = op.url;
    a.target = "_blank";
    a.rel = "noopener";
    a.textContent = op.aliases && op.aliases.length ? op.name + "（" + op.aliases[0] + "）" : op.name;
    const span = document.createElement("span");
    span.className = "type";
    span.textContent = op.kind || "";
    const yomi = operatorYomiSpan(op);
    if (yomi) li.append(a, yomi, span); else li.append(a, span);
    if (op.services) {
      const s = document.createElement("span");
      s.className = "services";
      s.textContent = op.services;
      li.appendChild(s);
    }
    frag.appendChild(li);
  }
  list.innerHTML = "";
  if (hits.length) {
    list.appendChild(frag);
    if (hits.length > operatorShowLimit) {
      const li = document.createElement("li");
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = "もっと見る（残り" + (hits.length - operatorShowLimit).toLocaleString() + "件）";
      btn.addEventListener("click", () => { operatorShowLimit += 400; renderOperators(q, true); });
      li.appendChild(btn);
      list.appendChild(li);
    }
  } else list.innerHTML = "<li>見つかりませんでした</li>";
  syncResultsToggles();
}
let searchTimer = null;
document.getElementById("q").addEventListener("input", e => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => renderOperators(e.target.value), 150);
});
// 一番上へ戻る
const backToTop=document.getElementById("back-to-top");
if(backToTop) backToTop.addEventListener("click",()=>window.scrollTo({top:0,behavior:"smooth"}));
const backToTopFloat=document.getElementById("back-to-top-float");
if(backToTopFloat){
  backToTopFloat.addEventListener("click",()=>window.scrollTo({top:0,behavior:"smooth"}));
  const toggleFloat=()=>{ backToTopFloat.hidden = window.scrollY < 600; };
  window.addEventListener("scroll",toggleFloat,{passive:true});
  toggleFloat();
}
// 事業者ランダム: 無作為に1事業者を選び、検索欄へ事業者名を打ち込んで検索する
// fix80: 検索欄にちゃんと入る形にした（候補・詳細はその検索結果として出る）。
document.getElementById("operator-random").addEventListener("click", () => {
  if (!operators.length) return;
  const op = operators[Math.floor(Math.random() * operators.length)];
  const input = document.getElementById("q");
  input.value = op.name;
  clearTimeout(searchTimer);
  renderOperators(op.name);
  input.scrollIntoView({ behavior: "smooth", block: "center" });
});

// ---- スポット検索（駅・バス停・港・空港） ----
// 索引 search-index.json は全国分で大きいので、検索欄を初めて触ったときだけ読み込む。
// 形式v2: {names:"名前\n…", areas:"都道府県市区町村\n…", ops:"事業者集合\n…",
//   points:[件数,種別,緯度*10000,経度*10000,市区町村番号,事業者番号, …]}（名前順）
// fix82: ops の各要素は「Aほか2社」の要約ではなく「A、B、C」と全事業者を
// 並べる（2番目以降の事業者でも絞り込み・事業者名検索が効くようにするため）。
// 候補表示は operatorDisplayText で従来どおり「Aほか2社」に戻す。
let spotIndex = null;
let spotAliases = []; // [[別名,正式名]] 旧名・地域略称検索
let spotAliasesNorm = []; // [[正規化した別名, 正規化した正式名]]（fix82: 検索のたび再正規化しない）
let spotIndexPromise = null;
function normalizeSpot(s) {
  // 吸収するのは全角英数字→半角、英字の大小、ジェイアール⇔JR、漢字の
  // 旧字・異体字（四條畷⇔四条畷等）、小書き仮名、長音「ー」の有無などの
  // 表記ゆれ（詳細は normalizeJr）。索引側の名前（s.norm）・別名・
  // 検索クエリの全部に同じ正規化を掛ける。
  // JR有無・駅有無・空白・中黒は名前の違いとして残すので、
  // 「博多南駅」で検索すると完全一致の博多南駅が先に、JR博多南駅は部分一致で別候補に出る。
  // ピン統合用の normalizePlaceName には掛けない（統合基準は変えない）。
  return normalizeJr(String(s || "").trim());
}
function loadSpotIndex() {
  if (!spotIndexPromise) {
    const note = document.getElementById("spot-count");
    note.textContent = "（検索データを読み込み中…）";
    spotIndexPromise = fetch(dataUrl("search-index.json"))
      .then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(data => {
        spotAliases = data.aliases || [];
        spotAliasesNorm = spotAliases
          .filter(([a, f]) => typeof a === "string" && typeof f === "string")
          .map(([a, f]) => [normalizeSpot(a), normalizeSpot(f)]);
        const names = data.names.split("\n");
        const areas = (data.areas || "").split("\n");
        const ops = (data.ops || "").split("\n");
        // 事業者集合は辞書要素ごとに1回だけ解き、候補間で配列を共有する
        const opsLists = ops.map(text => parseOperatorList(text));
        const opsDisplay = opsLists.map(list => operatorDisplayText(list));
        const pts = data.points;
        const stride = data.v >= 2 ? 5 : 3;
        spotIndex = [];
        const prefByArea = areas.map(a => PREFECTURES.findIndex(pf => a.startsWith(pf)));
        let i = 0;
        for (const name of names) {
          const count = pts[i++];
          const norm = normalizeSpot(name);
          for (let j = 0; j < count; j++) {
            spotIndex.push({
              name, norm, kind: pts[i], lat: pts[i + 1] / 10000, lng: pts[i + 2] / 10000,
              area: stride === 5 ? (areas[pts[i + 3]] || "") : "",
              op: stride === 5 ? (opsDisplay[pts[i + 4]] || "") : "",
              ops: stride === 5 ? (opsLists[pts[i + 4]] || []) : [],
              pref: stride === 5 ? (prefByArea[pts[i + 3]] ?? -1) : -1,
            });
            i += stride;
          }
        }
        // 座標が特定できていない停留所・乗り場も検索候補には出す（位置未登録）
        for (const [name, kind, area, op, detail] of data.extra || []) {
          spotIndex.push({ name, norm: normalizeSpot(name), kind, lat: null, lng: null,
                           area: area || "", op: operatorDisplayText(detail || op || ""),
                           ops: parseOperatorList(detail || op || ""),
                           detail: detail || "", noCoord: true,
                           pref: PREFECTURES.findIndex(pf => (area || "").startsWith(pf)) });
        }
        note.textContent = "（全国" + spotIndex.length.toLocaleString() + "件から検索）";
        return spotIndex;
      })
      .catch(() => {
        spotIndexPromise = null;
        note.textContent = "（検索データを読み込めませんでした）";
        return null;
      });
  }
  return spotIndexPromise;
}
async function goToSpot(spot) {
  if (spot.noCoord) {
    // 位置未登録: 地図は動かさず、事業者公式ページへのリンク付き詳細だけ出す
    showDetail({ lat: map.getCenter().lat, lng: map.getCenter().lng, kind: spot.kind,
                 name: spot.name, detail: spot.detail || (spot.ops || []).join("、") || spot.op || "",
                 noCoord: true, area: spot.area });
    document.getElementById("map-wrap").scrollIntoView({ behavior: "smooth", block: "start" });
    return;
  }
  if (!enabledKinds[spot.kind]) {
    enabledKinds[spot.kind] = true;
    const cb = document.querySelector('.kind-pill input[data-kind="' + spot.kind + '"]');
    if (cb) cb.checked = true;
  }
  map.setView([spot.lat, spot.lng], Math.max(map.getZoom(), 14));
  await ensureCells();
  // 索引の代表点から、実ピンのうち完全同名・同種別で一番近いものを詳細表示に使う。
  // 同名で別乗り場が近接している場合（例: 鶴橋の近鉄/JR）は、候補の事業者と
  // 合うピンを優先して、押した候補と違う事業者の詳細を出さないようにする。
  let best = null, bestDist = Infinity, bestOpMatch = false;
  const spotName = normalizePlaceName(spot.name, spot.kind);
  const spotOps = parseOperatorList(spot.ops || spot.detail || spot.op);
  // fix82軽量化: 代表点の周囲5kmだけ実ピンを探す（従来は画面内全ピン走査）
  for (const p of visiblePoints(boundsAround(spot.lat, spot.lng, 5000), true)) {
    if (p.kind !== spot.kind || normalizePlaceName(p.name, p.kind) !== spotName) continue;
    const dLat = (p.lat - spot.lat) * 111000;
    const dLng = (p.lng - spot.lng) * 111000 * Math.cos(spot.lat * Math.PI / 180);
    const d = dLat * dLat + dLng * dLng;
    const pinOps = parseOperatorList(p.detail);
    const opMatch = spotOps.some(op => pinOps.includes(op));
    if ((opMatch && !bestOpMatch) || (opMatch === bestOpMatch && d < bestDist)) {
      bestDist = d; best = p; bestOpMatch = opMatch;
    }
  }
  showDetail(best || { lat: spot.lat, lng: spot.lng, kind: spot.kind, name: spot.name,
                       detail: (spot.ops || []).join("、") || spot.op || "" });
  document.getElementById("map-wrap").scrollIntoView({ behavior: "smooth", block: "start" });
}
let spotReadingsRerenderQueued = false;
let spotShowLimit = 50; // スポット候補の初期表示件数（もっと見るで全件到達可能）
let lastSpotQuery = null;
function renderSpots(q) {
  // fix82軽量化: 読みデータ（大きい）はかな検索のときだけ読む。漢字検索では読まない。
  const kanaOnly = /^[ぁ-んァ-ヶー\s]+$/.test((q || "").trim()) && (q || "").trim().length > 0;
  if (kanaOnly && !placeReadings && !spotReadingsRerenderQueued) {
    spotReadingsRerenderQueued = true;
    loadPlaceReadings().then(() => {
      spotReadingsRerenderQueued = false;
      if (spotIndex && spotInput.value) renderSpots(spotInput.value);
    });
  }
  const list = document.getElementById("spots");
  const query = normalizeSpot(q || "");
  list.innerHTML = "";
  if (!query || !spotIndex) { syncResultsToggles(); return; }
  // 末尾の種別語（駅・空港・港・バス停）は種別の絞り込みとして扱う。
  // 例:「大阪駅」→ 大阪・大阪梅田（鉄道駅）は出すが、大阪国際空港は出さない。
  const suffixKinds = [["バス停", [1]], ["空港", [3]], ["駅", [0, 1]], ["港", [2]]];
  let base = query, hintKinds = null;
  for (const [suffix, kinds] of suffixKinds) {
    if (query.length > suffix.length && query.endsWith(suffix)) {
      base = query.slice(0, -suffix.length);
      hintKinds = kinds;
      break;
    }
  }
  const aliasTargets = new Set();
  for (const [a, formal] of spotAliasesNorm) {
    if (a === query || a.startsWith(query) || query.startsWith(a)) aliasTargets.add(formal);
  }
  // 事業者名・別名でもスポットを引けるようにする
  // （例:「神戸市営バス」で神戸市の停留所が出る。2番目以降・乗り入れ事業者でも判定）
  const matchedOperators = new Set();
  if (query.length >= 2 && operators.length) {
    for (const op of operators) {
      if (op._nameNorm === query || (op._aliasNorms || []).includes(query) ||
          (query.length >= 3 && ((op._nameNorm || "").startsWith(query) ||
            (op._aliasNorms || []).some(a => a.startsWith(query))))) {
        matchedOperators.add(op.name);
      }
    }
  }
  // 「表示範囲内のみ」ON時は、現在の地図表示範囲内の候補だけにする。
  // 索引の候補には座標（lat/lng）があるのでそれで判定する。位置未登録
  // （座標なし）は範囲内と判定できないため出さない。種類・都道府県・
  // 事業者フィルタとは併用できる（全部AND）。
  const visibleOnlyEl = document.getElementById("spot-visible-only");
  const visibleOnly = !!(visibleOnlyEl && visibleOnlyEl.checked);
  const viewBounds = visibleOnly ? map.getBounds() : null;
  if (placeReadings) buildReadingsByName();
  const kanaQuery = /^[ぁ-んァ-ヶー]+$/.test((q || "").trim()) ? normalizeKanaQuery(q.trim()) : "";
  const hits = [];
  const operatorContext = makeOperatorFilterContext(selectedOperators);
  const matchedContext = makeOperatorFilterContext(matchedOperators);
  for (const s of spotIndex) {
    // 種別チェックを外したものは候補にも出さない（ランダムと同じ連動。事業者検索は対象外）
    if (!enabledKinds[s.kind]) continue;
    if (!passesAreaOperator(s.pref, s.ops || s.detail || s.op, s.name, s.kind, s.lat, s.lng, operatorContext)) continue;
    if (visibleOnly && (s.noCoord || !isFinite(s.lat) || !isFinite(s.lng) ||
        s.lat < viewBounds.getSouth() || s.lat > viewBounds.getNorth() ||
        s.lng < viewBounds.getWest() || s.lng > viewBounds.getEast())) continue;
    const hinted = !hintKinds || hintKinds.includes(s.kind);
    let rank = -1;
    if (aliasTargets.has(s.norm)) rank = 0;
    else if (s.norm === query || (hintKinds && hinted && s.norm === base)) rank = 0; // 完全一致（種別語を除く場合は対象種別のみ）
    else if (s.norm.startsWith(query)) rank = 1;                              // 前方一致（入力そのまま）
    else if (hinted && base !== query && s.norm.startsWith(base)) rank = 2;    // 前方一致（種別語を除く・対象種別のみ）
    else if (s.norm.includes(query)) rank = 3;                                // 部分一致（入力そのまま）
    else if (hinted && base !== query && s.norm.includes(base)) rank = 4;      // 部分一致（種別語を除く・対象種別のみ）
    else if (kanaQuery && readingsByName) {
      const rs = readingsByName.get(s.name);
      if (rs && rs.some(r => r === kanaQuery)) rank = 1;       // 読み完全一致
      else if (rs && rs.some(r => r.startsWith(kanaQuery))) rank = 2; // 読み前方一致
      else if (rs && rs.some(r => r.includes(kanaQuery))) rank = 4;   // 読み部分一致
      else if (matchedOperators.size &&
               hasSelectedOperator(s.ops || s.detail || s.op, s.name, s.kind, s.lat, s.lng, matchedContext)) rank = 5;
    }
    else if (matchedOperators.size &&
             hasSelectedOperator(s.ops || s.detail || s.op, s.name, s.kind, s.lat, s.lng, matchedContext)) rank = 5; // 事業者名・別名一致
    if (rank >= 0) hits.push([rank, s]);
  }
  // 完全一致→前方一致→部分一致、同順位は鉄道駅・空港・港・バス停の順、短い名前を先に
  const kindRank = [0, 4, 3, 2, 1];
  hits.sort((a, b) => a[0] - b[0] || kindRank[a[1].kind] - kindRank[b[1].kind] ||
    a[1].name.length - b[1].name.length);
  // 同じ乗り場群（完全同名・近接）が複数候補に出るのを1件にまとめる保険
  // （索引側でも統合済みだが、古い索引がキャッシュに残っていても分裂しないため）。
  // 名前が違うもの（JR有無・駅有無・空白・中黒）はまとめず、離れた同名も分ける。
  // 索引が正なので、保険は重心同士が統合距離の半分以内で重なっている重複だけに限る
  // （境界付近で正当に分かれた同名候補＝重心約200mのバス停や約47mの鶴橋駅同士を潰さないため）。
  const merged = [];
  const mergedByName = new Map(); // 種別|正規化名 -> 統合済み候補の配列
  for (const hit of hits) {
    const s = hit[1];
    const key = s.kind + "|" + normalizePlaceName(s.name, s.kind);
    const radius = mergeRadiusM(s.name, s.kind) / 2;
    let prev = null;
    for (const cand of mergedByName.get(key) || []) {
      const p = cand[1];
      if (s.noCoord || p.noCoord) {
        if (s.noCoord && p.noCoord && (s.area || "") === (p.area || "")) { prev = cand; break; }
        continue;
      }
      const near = p._coords.some(([lat, lng]) => {
        const dLat = (lat - s.lat) * 111000;
        const dLng = (lng - s.lng) * 111000 * Math.cos(s.lat * Math.PI / 180);
        return dLat * dLat + dLng * dLng <= radius * radius;
      });
      if (near) { prev = cand; break; }
    }
    if (!prev) {
      // ops は索引と共有している配列なので、合算で書き換える前に複製する
      hit[1] = { ...s, ops: [...parseOperatorList(s.ops || s.detail || s.op)],
                 _coords: s.noCoord ? [] : [[s.lat, s.lng]] };
      if (!mergedByName.has(key)) mergedByName.set(key, []);
      mergedByName.get(key).push(hit);
      merged.push(hit);
      continue;
    }
    const p = prev[1];
    if (!s.noCoord) p._coords.push([s.lat, s.lng]);
    // 事業者集合を合算して表示を数え直す（2番目以降も落とさない）
    for (const op of parseOperatorList(s.ops || s.detail || s.op)) {
      if (!p.ops.includes(op)) p.ops.push(op);
    }
    p.op = operatorDisplayText(p.ops);
    if (!p.area && s.area) p.area = s.area;
  }
  hits.length = 0; hits.push(...merged);
  if (q !== lastSpotQuery) { lastSpotQuery = q; spotShowLimit = 50; }
  const LIMIT = spotShowLimit;
  const frag = document.createDocumentFragment();
  for (const [, s] of hits.slice(0, LIMIT)) {
    const li = document.createElement("li");
    const btn = document.createElement("button");
    btn.type = "button";
    const badge = document.createElement("span");
    badge.className = "kind";
    badge.style.background = KIND_COLORS[s.kind];
    badge.textContent = KIND_NAMES[s.kind];
    btn.append(badge, document.createTextNode(s.name));
    const spotReading = findReadingForSpot(s);
    if (spotReading && !isDuplicateReading(s.name, spotReading)) {
      const readingEl = document.createElement("span");
      readingEl.className = "spot-reading";
      readingEl.textContent = "（" + spotReading + "）";
      btn.appendChild(readingEl);
    }
    const subText = [s.area, s.op,
      (!s.noCoord && currentLocation) ? currentDistanceText(s.lat, s.lng) : "",
      s.noCoord ? "位置未登録" : ""].filter(Boolean).join("／");
    if (subText) {
      const sub = document.createElement("span");
      sub.className = "spot-sub";
      sub.textContent = subText;
      btn.appendChild(sub);
    }
    btn.addEventListener("click", () => goToSpot(s));
    li.appendChild(btn);
    frag.appendChild(li);
  }
  if (hits.length > LIMIT) {
    const li = document.createElement("li");
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "more-button";
    btn.textContent = "もっと見る（残り" + (hits.length - LIMIT).toLocaleString() + "件）";
    btn.addEventListener("click", () => {
      const scrollTop = list.scrollTop;
      spotShowLimit += 100;
      renderSpots(q);
      list.scrollTop = scrollTop;
    });
    li.appendChild(btn);
    frag.appendChild(li);
  }
  if (hits.length) list.appendChild(frag);
  else list.innerHTML = '<li class="note">' + (visibleOnly
    ? "表示範囲内では見つかりませんでした。地図を動かすか「表示範囲内のみ」を外してください"
    : "見つかりませんでした") + "</li>";
  syncResultsToggles();
}
let spotTimer = null;
const spotInput = document.getElementById("spot-q");
spotInput.addEventListener("focus", () => {
  loadSpotIndex();
  // 読みデータ（約10MB）は、かな入力されたときだけ読み込む
  if (/^[\u3040-\u30ff\s]+$/.test(spotInput.value || "")) {
    loadPlaceReadings().then(() => {
      if (spotIndex && spotInput.value) renderSpots(spotInput.value);
    });
  }
}, { once: true });
// スポットランダム: 全国のスポットから無作為に1件選んで地図を移動し詳細を出す
document.getElementById("spot-random").addEventListener("click", async (e) => {
  const btn = e.currentTarget;
  if (btn.disabled) return;
  // 種別フィルタでチェックが入っている種別の中からだけ選ぶ
  if (!enabledKinds.some(Boolean)) {
    document.getElementById("spots").innerHTML =
      '<li class="note">種別が全部外れています。鉄道駅・バス停・港・空港・索道･ﾘﾌﾄのどれかにチェックを入れてください。</li>';
    return;
  }
  // fix79: 押した直後に反応を返す（索引読み込み・抽選中表示）
  const origText = btn.textContent;
  btn.disabled = true;
  btn.textContent = spotIndex ? "抽選中…" : "読み込み中…";
  try {
    await new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));
    await loadSpotIndex();
    if (!spotIndex || !spotIndex.length) return;
    btn.textContent = "抽選中…";
    // 「表示範囲内のみ」ON時はランダムも表示範囲内からだけ選ぶ
    const visibleOnlyEl = document.getElementById("spot-visible-only");
    const visibleOnly = !!(visibleOnlyEl && visibleOnlyEl.checked);
    const viewBounds = visibleOnly ? map.getBounds() : null;
    const operatorContext = makeOperatorFilterContext(selectedOperators);
    const ok = s => !s.noCoord && enabledKinds[s.kind] &&
      passesAreaOperator(s.pref, s.ops || s.detail || s.op, s.name, s.kind, s.lat, s.lng, operatorContext) &&
      (!visibleOnly || (isFinite(s.lat) && isFinite(s.lng) &&
        s.lat >= viewBounds.getSouth() && s.lat <= viewBounds.getNorth() &&
        s.lng >= viewBounds.getWest() && s.lng <= viewBounds.getEast()));
    // fix79軽量化: 全件filterで候補配列を作らず、無作為抽出＋条件判定（棄却法）。
    // 条件が厳しく当たらない場合だけ全件走査へ切り替える。
    let spot = null;
    for (let t = 0; t < 3000 && !spot; t++) {
      const cand = spotIndex[Math.floor(Math.random() * spotIndex.length)];
      if (ok(cand)) spot = cand;
    }
    if (!spot) {
      const pool = spotIndex.filter(ok);
      if (pool.length) spot = pool[Math.floor(Math.random() * pool.length)];
    }
    if (!spot) {
      document.getElementById("spots").innerHTML =
        '<li class="note">' + (visibleOnly
          ? "表示範囲内に選べるスポットがありません。地図を動かすか「表示範囲内のみ」を外してください。"
          : "チェックが入っている種別に選べるスポットがありません。") + '</li>';
      return;
    }
    spotInput.value = spot.name;
    // fix79: 候補一覧の全件検索描画は重く、例外で移動まで止まる原因にもなったため
    // ランダムでは描画せず、直接地図移動＋詳細表示する。候補は後から検索で出せる。
    document.getElementById("spots").innerHTML =
      '<li class="note">ランダム: ' + spot.name + '（もう一度押すと別の地点）</li>';
    syncResultsToggles();
    await goToSpot(spot);
  } finally {
    btn.disabled = false;
    btn.textContent = origText;
  }
});
spotInput.addEventListener("input", e => {
  spotResultsHidden = false;
  clearTimeout(spotTimer);
  spotTimer = setTimeout(async () => {
    await loadSpotIndex();
    if (/^[\u3040-\u30ff\s]+$/.test(e.target.value || "") && !placeReadings) {
      loadPlaceReadings().then(() => {
        if (spotIndex && spotInput.value === e.target.value) renderSpots(e.target.value);
      });
    }
    renderSpots(e.target.value);
  }, 200);
});
// 「表示範囲内のみ」トグル: 切り替え時と、ONのまま地図を動かしたときに再検索する
const spotVisibleOnlyEl = document.getElementById("spot-visible-only");
if (spotVisibleOnlyEl) {
  spotVisibleOnlyEl.addEventListener("change", async () => {
    if (!spotInput.value) return;
    await loadSpotIndex();
    renderSpots(spotInput.value);
  });
  map.on("moveend", () => {
    if (!spotVisibleOnlyEl.checked || !spotInput.value || !spotIndex) return;
    clearTimeout(spotTimer);
    spotTimer = setTimeout(() => renderSpots(spotInput.value), 200);
  });
}


// ---- 都道府県・事業者別表示（複数選択） ----
// 自治体名だけの事業者はサービス名を併記する（例: 神戸市（神戸市バス））
function operatorDisplayName(name) {
  const op = findOperator(name);
  if (!op || !/[市町村]$/.test(name)) return name;
  const aliases = (op.aliases || []).filter(a => a && a !== name);
  const service = aliases.find(a => a.includes("バス")) || aliases[0];
  return service ? name + "（" + service + "）" : name;
}
function refreshAreaOperatorFilter() {
  pinLayer.redraw();
  if (spotIndex && spotInput.value) renderSpots(spotInput.value);
  const note = document.getElementById("area-operator-note");
  if (note) {
    // サマリは常時1行の件数表示。名前の詳細はパネルを開いたときだけ出す
    const parts = [];
    if (selectedOperators.size) parts.push("事業者" + selectedOperators.size + "社");
    if (selectedPrefs.size) parts.push("都道府県" + selectedPrefs.size + "件");
    note.textContent = parts.length ? parts.join("・") : "なし（全部表示）";
    const detail = document.getElementById("filter-detail");
    if (detail) {
      const lines = [];
      if (selectedPrefs.size) lines.push("都道府県: " + [...selectedPrefs].map(i => PREFECTURES[i]).join("・"));
      if (selectedOperators.size) lines.push("事業者: " + [...selectedOperators].map(operatorDisplayName).join("・"));
      detail.textContent = lines.join(" ／ ");
      detail.style.display = lines.length ? "" : "none";
    }
  }
}
(function buildPrefFilter() {
  const box = document.getElementById("pref-list");
  if (!box) return;
  PREFECTURES.forEach((name, i) => {
    const label = document.createElement("label");
    const cb = document.createElement("input");
    cb.type = "checkbox"; cb.value = i;
    cb.addEventListener("change", () => {
      if (cb.checked) selectedPrefs.add(i); else selectedPrefs.delete(i);
      refreshAreaOperatorFilter();
    });
    label.append(cb, document.createTextNode(" " + name));
    box.appendChild(label);
  });
  const clear = document.getElementById("pref-clear");
  if (clear) clear.addEventListener("click", () => {
    selectedPrefs.clear();
    box.querySelectorAll("input").forEach(cb => { cb.checked = false; });
    refreshAreaOperatorFilter();
  });
})();
function renderOperatorFilterCandidates(q) {
  const list = document.getElementById("operator-filter-list");
  if (!list) return;
  list.innerHTML = "";
  const query = normalizeJr((q || "").trim());
  if (!query) return;
  // fix82軽量化: 事業者名＋別名の正規化は読み込み時に1回だけ（従来は入力のたび全事業者分）
  const kanaQ = normalizeKanaQuery((q || "").trim());
  const hits = operators.filter(op =>
    (op._filterNorm || normalizeJr([op.name, op.yomi || "", ...(op.aliases || [])].join(" "))).includes(query) ||
    (kanaQ && normalizeKanaQuery(op.yomi || "").includes(kanaQ)))
    .sort(compareOperators).slice(0, 50);
  for (const op of hits) {
    const label = document.createElement("label");
    const cb = document.createElement("input");
    cb.type = "checkbox"; cb.checked = selectedOperators.has(op.name);
    cb.addEventListener("change", () => {
      if (cb.checked) selectedOperators.add(op.name); else selectedOperators.delete(op.name);
      renderSelectedOperators();
      refreshAreaOperatorFilter();
    });
    const yomiText = (op.yomi && !isDuplicateReading(op.name, op.yomi))
      ? "（" + halfWidth(op.yomi) + "）" : "";
    label.append(cb, document.createTextNode(" " + op.name + yomiText));
    list.appendChild(label);
  }
  if (!hits.length) list.textContent = "見つかりませんでした";
}
function renderSelectedOperators() {
  const box = document.getElementById("operator-filter-selected");
  if (!box) return;
  box.innerHTML = "";
  for (const name of selectedOperators) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = operatorDisplayName(name) + " ×";
    btn.addEventListener("click", () => {
      selectedOperators.delete(name);
      renderSelectedOperators();
      renderOperatorFilterCandidates(document.getElementById("operator-filter-q").value);
      refreshAreaOperatorFilter();
    });
    box.appendChild(btn);
  }
}
(function buildOperatorFilter() {
  const input = document.getElementById("operator-filter-q");
  if (!input) return;
  let timer = null;
  input.addEventListener("input", () => {
    clearTimeout(timer);
    timer = setTimeout(() => renderOperatorFilterCandidates(input.value), 150);
  });
  const clear = document.getElementById("operator-filter-clear");
  if (clear) clear.addEventListener("click", () => {
    selectedOperators.clear();
    renderSelectedOperators();
    renderOperatorFilterCandidates(input.value);
    refreshAreaOperatorFilter();
  });
})();

// ---- 初期読み込み ----
fetch(dataUrl("manifest.json")).then(r => r.json()).then(m => {
  // fix61: 新旧ファイル混在（古いセル/索引が残る）検出時は1回だけ再読み込み
  if (m && m.version && m.version !== DATA_VERSION &&
      !sessionStorage.getItem("ver-reload-" + DATA_VERSION)) {
    sessionStorage.setItem("ver-reload-" + DATA_VERSION, "1");
    location.reload();
    return;
  }
  manifest = m;
  // fix79: ターミナル乗り入れはmanifestへ埋め込み（旧terminal-operators.jsonは読まない）
  terminalOperators = m.terminal || [];
  refreshOperatorFilterAfterDataLoad();
  renderStatus();
  ensureCells();
}).catch(() => ensureCells());

// fix71軽量化: 初期表示はmanifestと表示範囲セルだけ。事業者一覧・空港・
// ターミナル情報はアイドル時（または操作時）に遅延読み込みする。
let operatorsPromise = null;
function loadOperators() {
  if (!operatorsPromise) {
    operatorsPromise = fetch(dataUrl("operators.json")).then(r => r.json()).then(data => {
      operators = data;
      operators.sort(compareOperators); // fix82: ファイル順・追加順に依存しない
      for (const op of operators) {
        op._nameNorm = normalizeJr(op.name);
        op._filterNorm = normalizeJr([op.name, ...(op.aliases || [])].join(" "));
        op._aliasNorms = (op.aliases || []).map(a => normalizeJr(a));
        op._search = normalizeJr([op.name, op.kind, op.services, op.yomi || "", ...(op.aliases || [])].join(" ")) +
          " " + normalizeKanaQuery(op.yomi || "");
      }
      buildOperatorLookup();
      renderStatus();
      renderOperators(document.getElementById("q") ? document.getElementById("q").value : "");
      return operators;
    }).catch(() => { renderOperators(""); return operators; });
  }
  return operatorsPromise;
}
let auxPromise = null;
function loadAuxData() {
  if (!auxPromise) {
    auxPromise = Promise.all([
      Promise.resolve(),
      fetch(dataUrl("airport-airlines.json")).then(r => r.ok ? r.json() : {}).then(d => { airportAirlines = d; refreshOperatorFilterAfterDataLoad(); }).catch(() => {}),
      fetch(dataUrl("airport-urls.json")).then(r => r.ok ? r.json() : {}).then(d => { airportUrls = d; }).catch(() => {}),
    ]);
  }
  return auxPromise;
}
function whenIdle(fn) {
  if ("requestIdleCallback" in window) requestIdleCallback(fn, { timeout: 3000 });
  else setTimeout(fn, 1200);
}
whenIdle(() => { loadOperators(); loadAuxData(); });
document.addEventListener("focusin", e => {
  if (e.target && (e.target.id === "q" || e.target.id === "operator-filter-q")) loadOperators();
});
const areaFilterEl = document.getElementById("area-operator-filter");
if (areaFilterEl) areaFilterEl.addEventListener("toggle", () => { if (areaFilterEl.open) loadOperators(); });

let statusData = null;
function renderStatus() {
  const el = document.getElementById("status");
  if (statusData && statusData.checked_at) {
    const candidates = (statusData.abolition_candidates || []).length;
    el.textContent = "最終確認: " + statusData.checked_at + " ／ 増えた " + statusData.added.length +
      "・減った " + statusData.removed.length + "・開けなかった " + statusData.unreachable.length +
      (candidates ? "・廃止候補 " + candidates + "件（自動削除はしません）" : "");
  } else if (operators.length && manifest) {
    el.textContent = "事業者" + operators.length.toLocaleString() + "件・ピン" +
      manifest.total.toLocaleString() + "件を登録済み（毎日の自動確認はまだ実行されていません）";
  }
}
whenIdle(() => fetch("status.json").then(r => (r.ok ? r.json() : null)).then(s => {
  if (s) statusData = s;
  renderStatus();
}).catch(() => renderStatus())); // status.jsonが無くても事業者・ピン件数表示を上書きしない
