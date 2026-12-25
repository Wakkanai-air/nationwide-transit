#!/usr/bin/env python3
"""毎日1回: GTFSカタログの増減確認 + 公式URLの日替わり到達確認
+ 系統・方面データ（feeds.json）の廃止候補検出。

平置き構造用: このファイルと同じ場所（リポジトリのルート）にある
operators.json / status.json / feeds.json（あれば）を読む。標準ライブラリのみ。
ネット取得に失敗しても落ちず、その旨を記録して終わる。

廃止候補の規則（既存規則どおり）:
- フィード消失・期限切れ・路線（route）消失を検出しても自動削除はしない。
  status.json の abolition_candidates に理由・検出日付きで記録するだけ。
  削除は公式確認後の手作業のみ。
- 既存の abolition_candidates は上書きで消さない（引き継いで統合する）。
  条件が解消した候補は abolition_candidates_resolved へ移して履歴に残す
  （サイトの件数表示が未解消分だけになるようにするため。データ自体は消さない）。

feeds.json の形式（系統・方面データの取り込み元フィード一覧）:
  [{"feed_id": "...", "org": "...", "name": "...", "license": "...",
    "expiration": "YYYY-MM-DD", "routes": ["系統名", ...]}, ...]
  - feed_id は "org/feed" 形式でも、org と分けた素の feed_id でもよい。
  - routes の要素は文字列でも {"route_id": ..., "name": ...} でもよい。
  - feeds.json が無ければ廃止候補検出はスキップし、従来動作のみ行う。

テスト用環境変数（通常運用では不要）:
  GTFS_CATALOG_FILE / GTFS_FILES_FILE: APIの代わりにローカルJSONを読む
  ROUTE_FEEDS_PER_DAY: route確認を1日に行うフィード数の上限（既定60）
  SKIP_URL_CHECK=1: 公式URL到達確認を省略
"""
import concurrent.futures
import csv
import gzip
import datetime
import io
import json
import math
import os
import pathlib
import re
import urllib.error
import urllib.request
import zipfile

ROOT = pathlib.Path(__file__).resolve().parent
OPERATORS = ROOT / "operators.json"
STATUS = ROOT / "status.json"
FEEDS = ROOT / "feeds.json"
GTFS_CATALOG = "https://api.gtfs-data.jp/v2/feeds"
GTFS_FILES = "https://api.gtfs-data.jp/v2/files"
URLS_PER_DAY = 300
ROUTE_FEEDS_PER_DAY = int(os.environ.get("ROUTE_FEEDS_PER_DAY", "60"))
MAX_ZIP_BYTES = 40 * 1024 * 1024  # これより大きいGTFS zipはroute確認を諦める
EXPIRING_SOON_DAYS = 30
# fix86: feeds.jsonにはGTFSデータリポジトリ以外の公式フィード
# （HODA・BODIK・Bus-Vision・ODPT・自治体公式等）も入っている。
# それらをリポジトリ一覧と比べると「フィード消失」と誤検出するため、
# リポジトリ外の取得元は消失判定の対象から外す（期限切れ判定は行う）。
NON_REPOSITORY_PREFIXES = {
    "akita-bus", "bodik", "bus-vision", "chiba-od", "fukui", "gifu",
    "hiroshima-bus-kyo", "hoda", "kagawa", "kahokucity", "kotoden",
    "nagaokacity", "niigatacity", "odpt", "okaden", "otake", "ottop",
    "saga", "shibukawacity", "shibuya", "shizuoka-od", "tokachibus",
    "tottori", "yonkoh",
}


def is_repository_feed(feed, key):
    """GTFSデータリポジトリ由来のフィードか。source明記があれば優先する。"""
    source = str(feed.get("source") or "").strip().lower()
    if source:
        return source in ("gtfs-data.jp", "gtfs_repository", "repository")
    return key.split("/", 1)[0] not in NON_REPOSITORY_PREFIXES


def fetch_bytes(url, timeout=30, max_bytes=None):
    req = urllib.request.Request(url, headers={"User-Agent": "nationwide-transit-daily-check"})
    with urllib.request.urlopen(req, timeout=timeout) as res:
        if max_bytes is None:
            data = res.read()
            # fix86: /v2/files等がgzipで返る場合がある。urllibは自動展開しないため
            # magic bytesを見て展開する（展開失敗時は元のバイト列を返す）。
            if data[:2] == b"\x1f\x8b":
                try:
                    return gzip.decompress(data)
                except Exception:
                    return data
            return data
        data = res.read(max_bytes + 1)
        if len(data) > max_bytes:
            raise ValueError(f"too large (>{max_bytes} bytes): {url}")
        return data


def fetch_json(url, timeout=30):
    return json.loads(fetch_bytes(url, timeout).decode("utf-8"))


def load_json(path, default):
    try:
        return json.loads(pathlib.Path(path).read_text(encoding="utf-8"))
    except Exception:
        return default


def catalog_items(payload):
    if isinstance(payload, list):
        return payload
    if isinstance(payload, dict):
        return payload.get("body") or payload.get("feeds") or payload.get("files") or []
    return []


def feed_key(org, feed_id):
    """'org/feed' 形式に正規化。org不明なら feed_id そのまま。"""
    feed_id = str(feed_id or "").strip()
    org = str(org or "").strip()
    if "/" in feed_id:
        return feed_id
    return f"{org}/{feed_id}" if org else feed_id


def parse_date(value):
    if not value:
        return None
    s = str(value).strip().replace("/", "-")
    if len(s) == 8 and s.isdigit():  # YYYYMMDD
        s = f"{s[:4]}-{s[4:6]}-{s[6:]}"
    try:
        return datetime.date.fromisoformat(s[:10])
    except ValueError:
        return None


def check_url(url, timeout=8):
    """到達できれば True。403/405はボット遮断の可能性があり到達扱い。
    HEADで失敗したらGETでもう一度だけ試す（HEAD非対応のサイト対策）。"""
    for method in ("HEAD", "GET"):
        req = urllib.request.Request(
            url, method=method,
            headers={"User-Agent": "nationwide-transit-daily-check"},
        )
        try:
            with urllib.request.urlopen(req, timeout=timeout) as res:
                return res.status < 400
        except urllib.error.HTTPError as e:
            if e.code in (403, 405):
                return True
            if method == "GET":
                return False
        except Exception:
            if method == "GET":
                return False
    return False


def fetch_catalog():
    """フィード一覧を {key: {expiration, file_url, name}} で返す。
    /v2/feeds（存在確認）と /v2/files（有効期限・zip URL）を統合する。
    どちらか片方でも取れれば続行し、両方失敗したら例外。"""
    catalog = {}
    errors = []
    sources = []
    if os.environ.get("GTFS_CATALOG_FILE"):
        sources.append(("feeds", lambda: load_json(os.environ["GTFS_CATALOG_FILE"], None)))
    else:
        sources.append(("feeds", lambda: fetch_json(GTFS_CATALOG)))
    if os.environ.get("GTFS_FILES_FILE"):
        sources.append(("files", lambda: load_json(os.environ["GTFS_FILES_FILE"], None)))
    else:
        sources.append(("files", lambda: fetch_json(GTFS_FILES)))

    for label, getter in sources:
        try:
            items = catalog_items(getter())
            if not items:
                raise ValueError("empty catalog")
        except Exception as e:
            errors.append(f"{label}: {e}")
            continue
        for i in items:
            if not isinstance(i, dict) or not i.get("feed_id"):
                continue
            key = feed_key(i.get("organization_id") or i.get("org"), i["feed_id"])
            entry = catalog.setdefault(key, {})
            # 有効期限は複数フィールド名があり得るので全部見る。一番新しい日付を採用
            for field in ("file_to_date", "feed_end_date", "expiration_date",
                          "expiration", "valid_to", "to_date"):
                d = parse_date(i.get(field))
                if d and (entry.get("expiration") is None or d > entry["expiration"]):
                    entry["expiration"] = d
            if i.get("file_url"):
                entry["file_url"] = i["file_url"]
            if i.get("feed_name") or i.get("name"):
                entry["name"] = i.get("feed_name") or i.get("name")
            # fix86: 配信終了（discontinued）表示を拾う。フィールド名の揺れと
            # フィード名末尾の「（YYYY-MM-DDに配信終了）」表記の両方を見る。
            for field in ("discontinued", "is_discontinued", "feed_discontinued"):
                if i.get(field):
                    entry["discontinued"] = True
            for field in ("discontinued_date", "feed_discontinued_date",
                          "distribution_end_date", "end_date"):
                d = parse_date(i.get(field))
                if d and entry.get("discontinued"):
                    entry["discontinued_date"] = d
            name = entry.get("name") or ""
            if "配信終了" in name or "discontinued" in name.lower():
                entry["discontinued"] = True
                m = re.search(r"(20\d\d)[-/年](\d{1,2})[-/月](\d{1,2})", name)
                if m:
                    try:
                        entry["discontinued_date"] = datetime.date(
                            int(m.group(1)), int(m.group(2)), int(m.group(3)))
                    except ValueError:
                        pass
    if not catalog:
        raise RuntimeError("; ".join(errors) or "catalog empty")
    return catalog, errors


def normalize_routes(routes):
    """feeds.json の routes を [{'route_id':..,'name':..}] に正規化。"""
    out = []
    for r in routes or []:
        if isinstance(r, dict):
            rid = str(r.get("route_id") or "").strip()
            name = str(r.get("name") or r.get("route_short_name")
                       or r.get("route_long_name") or "").strip()
        else:
            rid, name = "", str(r).strip()
        if rid or name:
            out.append({"route_id": rid, "name": name})
    return out


def fetch_current_routes(entry, key):
    """GTFS zip の routes.txt から現在の route_id 集合と名前集合を返す。
    取得・解析できなければ例外（＝消失とは判定しない）。"""
    url = entry.get("file_url")
    if not url and "/" in key:
        org, feed = key.split("/", 1)
        url = (f"https://api.gtfs-data.jp/v2/organizations/{org}"
               f"/feeds/{feed}/files/feed.zip?rid=current")
    if not url:
        raise ValueError("no file_url")
    data = fetch_bytes(url, timeout=60, max_bytes=MAX_ZIP_BYTES)
    with zipfile.ZipFile(io.BytesIO(data)) as zf:
        name = next((n for n in zf.namelist()
                     if n.rsplit("/", 1)[-1] == "routes.txt"), None)
        if not name:
            raise ValueError("routes.txt not in zip")
        text = zf.read(name).decode("utf-8-sig", errors="replace")
    ids, names = set(), set()
    for row in csv.DictReader(io.StringIO(text)):
        if row.get("route_id"):
            ids.add(row["route_id"].strip())
        for field in ("route_short_name", "route_long_name"):
            if row.get(field):
                names.add(row[field].strip())
    if not ids and not names:
        raise ValueError("routes.txt empty")
    return ids, names


def detect_abolition_candidates(feeds, catalog, today):
    """feeds.json と現在のカタログを比べ、廃止候補を検出する。
    戻り値: (candidates, checked_feed_keys, route_checked_keys, expiring_soon, notes)
    checked_* は「今回実際に確認できた」範囲で、解消判定に使う。"""
    candidates = []
    checked_keys = set()
    route_checked_keys = set()
    expiring_soon = []
    notes = []

    # 誤検出ガード: カタログが前回比で極端に小さい日は消失判定をしない
    # （API側の一時的な欠落で全フィードが候補化するのを防ぐ）
    catalog_suspicious = len(catalog) < max(10, len(feeds) // 2)
    if catalog_suspicious:
        notes.append(f"catalog suspiciously small ({len(catalog)}); "
                     "feed-missing detection skipped")

    # route確認はzip取得を伴うので日替わりローテーションで分割する
    route_targets = feeds
    if len(feeds) > ROUTE_FEEDS_PER_DAY:
        cycle = math.ceil(len(feeds) / ROUTE_FEEDS_PER_DAY)
        slot = today.toordinal() % cycle
        route_targets = feeds[slot * ROUTE_FEEDS_PER_DAY:(slot + 1) * ROUTE_FEEDS_PER_DAY]
    route_target_keys = {feed_key(f.get("org"), f.get("feed_id")) for f in route_targets}

    for feed in feeds:
        key = feed_key(feed.get("org"), feed.get("feed_id"))
        if not key:
            continue
        name = feed.get("name") or key
        entry = catalog.get(key)
        if entry is None and "/" not in key:
            # org不明の素のfeed_idは末尾一致で探す
            matches = [v for k, v in catalog.items() if k.rsplit("/", 1)[-1] == key]
            entry = matches[0] if len(matches) == 1 else None

        if entry is None:
            # fix86: リポジトリ外フィードは一覧に無くて当然なので消失としない。
            # ただしfeeds.json記載の期限切れだけは候補にする。
            if not is_repository_feed(feed, key):
                exp = parse_date(feed.get("expiration"))
                if exp and exp < today:
                    candidates.append({
                        "id": f"feed_expired:{key}",
                        "kind": "feed_expired",
                        "feed_id": key,
                        "name": name,
                        "expiration": exp.isoformat(),
                        "reason": f"GTFSフィードの有効期限（{exp.isoformat()}）を過ぎている"
                                  "（更新停止か廃止か要公式確認）",
                        "detected_at": today.isoformat(),
                    })
                continue
            if not catalog_suspicious:
                checked_keys.add(key)
                candidates.append({
                    "id": f"feed_missing:{key}",
                    "kind": "feed_missing",
                    "feed_id": key,
                    "name": name,
                    "reason": "GTFSデータリポジトリのフィード一覧に存在しない"
                              "（フィード消失。廃止か移転か要公式確認）",
                    "detected_at": today.isoformat(),
                })
            continue

        checked_keys.add(key)

        # fix86: カタログで配信終了と表示されているフィードは廃止候補にする。
        # サービス自体の廃止とは限らない（移転・後継フィードの可能性）ため
        # 自動削除はせず、公式確認待ちとして記録するだけ。
        if entry.get("discontinued"):
            disc_date = entry.get("discontinued_date")
            candidates.append({
                "id": f"gtfs_discontinued:{key}",
                "kind": "gtfs_discontinued",
                "feed_id": key,
                "name": name,
                "reason": "GTFSカタログで配信終了（discontinued）と表示"
                          + (f"（配信終了日 {disc_date.isoformat()}）" if disc_date else "")
                          + "（サービス廃止か移転か要公式確認）",
                "detected_at": today.isoformat(),
            })

        # 期限切れ: feeds.json記載とカタログ記載の新しい方でも過ぎていたら候補。
        # カタログ側に新しい期限があれば更新済みとして候補にしない。
        expirations = [d for d in (parse_date(feed.get("expiration")),
                                   entry.get("expiration")) if d]
        latest_exp = max(expirations) if expirations else None
        if latest_exp and latest_exp < today:
            candidates.append({
                "id": f"feed_expired:{key}",
                "kind": "feed_expired",
                "feed_id": key,
                "name": name,
                "expiration": latest_exp.isoformat(),
                "reason": f"GTFSフィードの有効期限（{latest_exp.isoformat()}）を過ぎている"
                          "（更新停止か廃止か要公式確認）",
                "detected_at": today.isoformat(),
            })
        elif latest_exp and (latest_exp - today).days <= EXPIRING_SOON_DAYS:
            expiring_soon.append({"feed_id": key, "name": name,
                                  "expiration": latest_exp.isoformat()})

        # 路線（route）消失: 今回のローテーション対象で、routes記録がある場合のみ
        recorded = normalize_routes(feed.get("routes"))
        if key not in route_target_keys or not recorded:
            continue
        try:
            current_ids, current_names = fetch_current_routes(entry, key)
        except Exception as e:
            notes.append(f"route check skipped {key}: {e}")
            continue
        route_checked_keys.add(key)
        for route in recorded:
            rid, rname = route["route_id"], route["name"]
            if (rid and rid in current_ids) or (rname and rname in current_names):
                continue
            label = rname or rid
            candidates.append({
                "id": f"route_missing:{key}:{rid or rname}",
                "kind": "route_missing",
                "feed_id": key,
                "name": name,
                "route": label,
                "route_id": rid or None,
                "reason": f"記録済みの路線「{label}」が現在のGTFS routes.txtに無い"
                          "（路線廃止か改称・ID変更か要公式確認）",
                "detected_at": today.isoformat(),
            })

    return candidates, checked_keys, route_checked_keys, expiring_soon, notes


def merge_candidates(previous, detected, checked_keys, route_checked_keys, today,
                     non_repository_keys=()):
    """既存候補を引き継ぎ、新規検出を統合し、解消したものを履歴へ移す。
    解消判定は「今回実際に確認できた範囲」だけに限る
    （確認していない日の候補を勝手に解消扱いしない）。"""
    # fix86: 旧候補（idが素のfeed_id）と新検出（kind:feed_id）で
    # 同じ候補が重複しないよう、統合キーだけ正規化する。
    def canonical(cand):
        kind = cand.get("kind") or ""
        feed_id = cand.get("feed_id") or ""
        if not feed_id and ":" in cand.get("id", ""):
            feed_id = cand["id"].split(":", 1)[1]
        elif not feed_id:
            feed_id = cand.get("id", "")
        if kind in ("gtfs_expired", "feed_expired"):
            kind = "feed_expired"
        return f"{kind}:{feed_id}" if feed_id else cand.get("id", "")
    detected_by_id = {canonical(c): c for c in detected}
    active, resolved = [], []
    seen = set()
    for cand in previous or []:
        if not isinstance(cand, dict) or not cand.get("id"):
            continue
        seen.add(canonical(cand))
        if canonical(cand) in detected_by_id:
            cand = {**cand, "last_seen_at": today.isoformat()}  # detected_atは初回を保持
            active.append(cand)
            continue
        # 今回確認できた範囲で検出されなかった＝解消
        feed_id = cand.get("feed_id") or ""
        # fix86: 旧候補はfeed_idが無くidに埋まっている場合がある
        if not feed_id and ":" in cand["id"]:
            feed_id = cand["id"].split(":", 1)[1]
        # fix86: リポジトリ外フィードのfeed_missingは誤検出として解消する
        if cand.get("kind") == "feed_missing" and feed_id in non_repository_keys:
            resolved.append({**cand, "resolved_at": today.isoformat(),
                             "resolved_reason": "GTFSデータリポジトリ外の公式フィードのため誤検出"})
            continue
        was_checked = (
            (cand.get("kind") in ("feed_missing", "feed_expired",
                                  "gtfs_discontinued", "gtfs_expired")
             and feed_id in checked_keys)
            or (cand.get("kind") == "route_missing" and feed_id in route_checked_keys)
        )
        if was_checked:
            resolved.append({**cand, "resolved_at": today.isoformat()})
        else:
            active.append(cand)
    for cand in detected:
        if canonical(cand) not in seen:
            active.append({**cand, "last_seen_at": today.isoformat()})
    active.sort(key=lambda c: (c.get("detected_at") or "", c["id"]))
    return active, resolved


def main():
    today = datetime.date.today()
    status = load_json(STATUS, {})
    if not isinstance(status, dict):
        status = {}
    operators = load_json(OPERATORS, [])
    if isinstance(operators, dict):
        operators = operators.get("operators", [])
    feeds = load_json(FEEDS, [])
    if isinstance(feeds, dict):
        feeds = feeds.get("feeds", [])
    if not isinstance(feeds, list):
        feeds = []
    # fix86: feeds.jsonに配列形式の壊れた1件が混ざっても落ちないよう正規化する
    normalized_feeds = []
    for f in feeds:
        if isinstance(f, dict):
            normalized_feeds.append(f)
        elif isinstance(f, list) and f:
            normalized_feeds.append({
                "feed_id": f[0],
                "org": f[1] if len(f) > 1 else "",
                "name": f[2] if len(f) > 2 else f[0],
                "license": f[4] if len(f) > 4 else "",
            })
    feeds = normalized_feeds

    # 1) GTFSカタログの増減 + 廃止候補検出
    added, removed = [], []
    feed_ids = status.get("gtfs_feed_ids", [])
    gtfs_error = None
    candidates = status.get("abolition_candidates", [])
    resolved_history = status.get("abolition_candidates_resolved", [])
    expiring_soon = status.get("gtfs_expiring_soon", [])
    detection_notes = []
    try:
        catalog, catalog_errors = fetch_catalog()
        current = sorted(catalog.keys())
        previous = set(feed_ids)
        if previous:  # 初回は比較せず記録だけ
            added = sorted(set(current) - previous)
            removed = sorted(previous - set(current))
        feed_ids = current
        if catalog_errors:
            detection_notes.append("catalog partial: " + "; ".join(catalog_errors))

        if feeds:
            expiring_soon = []
            detected, checked, route_checked, expiring_soon, notes = \
                detect_abolition_candidates(feeds, catalog, today)
            detection_notes.extend(notes)
            non_repository_keys = {
                feed_key(f.get("org"), f.get("feed_id"))
                for f in feeds
                if not is_repository_feed(f, feed_key(f.get("org"), f.get("feed_id")))
            }
            candidates, newly_resolved = merge_candidates(
                candidates, detected, checked, route_checked, today,
                non_repository_keys)
            resolved_history = (resolved_history + newly_resolved)[-200:]
    except Exception as e:
        gtfs_error = str(e)
        print(f"GTFS catalog fetch failed (continuing): {e}")

    # 2) 公式URLの日替わり到達確認（全件を数日で一巡するローテーション）
    unreachable = []
    checked = 0
    cycle_days = max(1, math.ceil(len(operators) / URLS_PER_DAY)) if operators else 1
    if operators and not os.environ.get("SKIP_URL_CHECK"):
        slot = today.toordinal() % cycle_days
        targets = operators[slot * URLS_PER_DAY:(slot + 1) * URLS_PER_DAY]
        targets = [op for op in targets if op.get("url")]
        checked = len(targets)
        with concurrent.futures.ThreadPoolExecutor(max_workers=20) as pool:
            results = list(pool.map(lambda op: check_url(op["url"]), targets))
        unreachable = [{"name": op.get("name"), "url": op.get("url")}
                       for op, ok in zip(targets, results) if not ok]

    # 既存フィールド（abolition_candidates等）を消さないよう統合して書く
    new_status = {
        **status,
        "checked_at": today.isoformat(),
        "added": added,
        "removed": removed,
        "unreachable": unreachable,
        "gtfs_feed_ids": feed_ids,
        "gtfs_feeds": len(feed_ids),
        "url_checked_today": checked,
        "url_cycle_days": cycle_days,
        "abolition_candidates": candidates,
        "abolition_candidates_resolved": resolved_history,
        "gtfs_expiring_soon": expiring_soon,
        "feeds_tracked": len(feeds),
    }
    if gtfs_error:
        new_status["gtfs_error"] = gtfs_error
    else:
        new_status.pop("gtfs_error", None)
    if detection_notes:
        new_status["detection_notes"] = detection_notes[-50:]
    else:
        new_status.pop("detection_notes", None)
    STATUS.write_text(json.dumps(new_status, ensure_ascii=False, indent=2) + "\n",
                      encoding="utf-8")
    print(f"checked_at={today} gtfs_feeds={len(feed_ids)} added={len(added)} "
          f"removed={len(removed)} url_checked={checked} unreachable={len(unreachable)} "
          f"abolition_candidates={len(candidates)} expiring_soon={len(expiring_soon)}")


if __name__ == "__main__":
    main()
