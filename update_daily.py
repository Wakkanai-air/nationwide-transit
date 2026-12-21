#!/usr/bin/env python3
"""毎日1回: GTFSカタログの増減確認 + 公式URLの日替わり到達確認。

平置き構造用: このファイルと同じ場所（リポジトリのルート）にある
operators.json と status.json を読む。標準ライブラリのみ。
ネット取得に失敗しても落ちず、その旨を記録して終わる。

廃止の扱い: 廃止が疑われるものは status.json の abolition_candidates に
「候補」として記録するだけで、事業者・ピンは自動削除しない。
誤検出（ボット遮断・一時障害・路線再編・データ更新遅れ）で消えるのを
防ぐため、削除は公式情報で確認したうえで監査作業として手動で行う。
候補は条件が解消すれば自動で外れる（フィード復活・期限更新・URL到達）。
"""
import concurrent.futures
import datetime
import json
import math
import pathlib
import urllib.request
import urllib.error

ROOT = pathlib.Path(__file__).resolve().parent
OPERATORS = ROOT / "operators.json"
STATUS = ROOT / "status.json"
GTFS_CATALOG = "https://api.gtfs-data.jp/v2/feeds"
URLS_PER_DAY = 300  # 事業者1,873件なら7日で一巡


def fetch_json(url, timeout=30):
    req = urllib.request.Request(url, headers={"User-Agent": "nationwide-transit-daily-check"})
    with urllib.request.urlopen(req, timeout=timeout) as res:
        return json.loads(res.read().decode("utf-8"))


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


def load_json(path, default):
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except Exception:
        return default


def main():
    today = datetime.date.today()
    status = load_json(STATUS, {"checked_at": None, "added": [], "removed": [],
                                 "unreachable": [], "gtfs_feed_ids": []})
    operators = load_json(OPERATORS, [])
    if isinstance(operators, dict):
        operators = operators.get("operators", [])

    # 1) GTFSカタログの増減
    added, removed, feed_ids = [], [], status.get("gtfs_feed_ids", [])
    gtfs_error = None
    gtfs_candidates = {}  # key -> candidate dict（今回の確認で条件に当てはまる分）
    gtfs_checked = False
    try:
        catalog = fetch_json(GTFS_CATALOG)
        if isinstance(catalog, list):
            items = catalog
        else:
            items = catalog.get("body") or catalog.get("feeds") or []
        current = sorted({
            f"{i.get('organization_id')}/{i.get('feed_id')}"
            for i in items if i.get("feed_id")
        })
        previous = set(feed_ids)
        if previous:  # 初回は比較せず記録だけ
            added = sorted(set(current) - previous)
            removed = sorted(previous - set(current))
        feed_ids = current
        gtfs_checked = True
        # 廃止候補（自動削除はしない）:
        #  - feed_is_discontinued が立っているフィード
        #  - 有効期限が180日以上前に切れたまま更新されていないフィード
        #  - カタログから消えたフィード（removed）
        for i in items:
            if not i.get("feed_id"):
                continue
            fid = f"{i.get('organization_id')}/{i.get('feed_id')}"
            name = i.get("organization_name") or fid
            if i.get("feed_is_discontinued"):
                gtfs_candidates[f"gtfs_discontinued:{fid}"] = {
                    "kind": "gtfs_discontinued", "id": fid, "name": name,
                    "reason": "GTFSカタログで廃止（discontinued）と表示"
                              + (f"（廃止日 {i.get('feed_discontinued_date')}）"
                                 if i.get("feed_discontinued_date") else ""),
                }
            else:
                end = i.get("latest_feed_end_date") or ""
                try:
                    expired_days = (today - datetime.date.fromisoformat(end)).days
                except ValueError:
                    expired_days = None
                if expired_days is not None and expired_days > 180:
                    gtfs_candidates[f"gtfs_expired:{fid}"] = {
                        "kind": "gtfs_expired", "id": fid, "name": name,
                        "reason": f"GTFS有効期限（{end}）が180日以上前に切れたまま未更新",
                    }
        for fid in removed:
            gtfs_candidates[f"gtfs_removed:{fid}"] = {
                "kind": "gtfs_removed", "id": fid, "name": fid,
                "reason": "GTFSカタログから消えた",
            }
    except Exception as e:
        gtfs_error = str(e)
        print(f"GTFS catalog fetch failed (continuing): {e}")

    # 2) 公式URLの日替わり到達確認（全件を数日で一巡するローテーション）
    unreachable = []
    checked = 0
    # URL到達失敗の連続回数（status.jsonに引き継ぐ）。3回連続で廃止候補。
    # 一度でも到達できればリセットする。ボット遮断でも失敗しうるため、
    # 候補になっても自動削除はしない。
    url_failures = status.get("url_failures") or {}
    if not isinstance(url_failures, dict):
        url_failures = {}
    cycle_days = max(1, math.ceil(len(operators) / URLS_PER_DAY)) if operators else 1
    if operators:
        slot = today.toordinal() % cycle_days
        targets = operators[slot * URLS_PER_DAY:(slot + 1) * URLS_PER_DAY]
        targets = [op for op in targets if op.get("url")]
        checked = len(targets)
        with concurrent.futures.ThreadPoolExecutor(max_workers=20) as pool:
            results = list(pool.map(lambda op: check_url(op["url"]), targets))
        unreachable = [{"name": op.get("name"), "url": op.get("url")}
                       for op, ok in zip(targets, results) if not ok]
        for op, ok in zip(targets, results):
            key = op.get("name") or op.get("url")
            if ok:
                url_failures.pop(key, None)
            else:
                prev = url_failures.get(key) or {}
                url_failures[key] = {
                    "url": op.get("url"),
                    "count": int(prev.get("count") or 0) + 1,
                    "first_failed_at": prev.get("first_failed_at") or today.isoformat(),
                    "last_failed_at": today.isoformat(),
                }

    # 廃止候補の統合: 前回の候補を引き継ぎ、今回の確認で
    # 条件が解消したものは外す。GTFS取得に失敗した日はGTFS系候補を
    # そのまま残す（確認できていないものを勝手に外さない）。
    prev_candidates = {}
    for c in status.get("abolition_candidates") or []:
        if isinstance(c, dict) and c.get("kind") and c.get("id"):
            prev_candidates[f"{c['kind']}:{c['id']}"] = c
    candidates = {}
    if gtfs_checked:
        for key, cand in gtfs_candidates.items():
            prev = prev_candidates.get(key) or {}
            cand = dict(cand)
            cand["first_seen_at"] = prev.get("first_seen_at") or today.isoformat()
            cand["last_seen_at"] = today.isoformat()
            candidates[key] = cand
        # gtfs_removed は消えた当日だけ検出できるので、次回以降も
        # フィードが戻ってこない限り候補として残す
        current_ids = set(feed_ids)
        for key, cand in prev_candidates.items():
            if cand.get("kind") == "gtfs_removed" and cand.get("id") not in current_ids \
                    and key not in candidates:
                cand = dict(cand)
                cand["last_seen_at"] = today.isoformat()
                candidates[key] = cand
    else:
        for key, cand in prev_candidates.items():
            if str(cand.get("kind", "")).startswith("gtfs_"):
                candidates[key] = cand
    for name, fail in sorted(url_failures.items()):
        if int(fail.get("count") or 0) >= 3:
            key = f"url_unreachable:{name}"
            prev = prev_candidates.get(key) or {}
            candidates[key] = {
                "kind": "url_unreachable", "id": name, "name": name,
                "url": fail.get("url"),
                "reason": f"公式URLに{fail.get('count')}回連続で到達できなかった"
                          f"（初回 {fail.get('first_failed_at')}）",
                "first_seen_at": prev.get("first_seen_at") or today.isoformat(),
                "last_seen_at": today.isoformat(),
            }
    abolition_candidates = [candidates[k] for k in sorted(candidates)]

    new_status = {
        "checked_at": today.isoformat(),
        "added": added,
        "removed": removed,
        "unreachable": unreachable,
        "gtfs_feed_ids": feed_ids,
        "gtfs_feeds": len(feed_ids),
        "url_checked_today": checked,
        "url_cycle_days": cycle_days,
        "url_failures": url_failures,
        "abolition_candidates": abolition_candidates,
    }
    if gtfs_error:
        new_status["gtfs_error"] = gtfs_error
    STATUS.write_text(json.dumps(new_status, ensure_ascii=False, indent=2) + "\n",
                      encoding="utf-8")
    print(f"checked_at={today} gtfs_feeds={len(feed_ids)} added={len(added)} "
          f"removed={len(removed)} url_checked={checked} unreachable={len(unreachable)} "
          f"abolition_candidates={len(abolition_candidates)} (自動削除はしない)")


if __name__ == "__main__":
    main()
