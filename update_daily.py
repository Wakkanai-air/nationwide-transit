#!/usr/bin/env python3
"""毎日1回: GTFSカタログの増減確認 + 公式URLの日替わり到達確認。

平置き構造用: このファイルと同じ場所（リポジトリのルート）にある
operators.json と status.json を読む。標準ライブラリのみ。
ネット取得に失敗しても落ちず、その旨を記録して終わる。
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
    except Exception as e:
        gtfs_error = str(e)
        print(f"GTFS catalog fetch failed (continuing): {e}")

    # 2) 公式URLの日替わり到達確認（全件を数日で一巡するローテーション）
    unreachable = []
    checked = 0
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

    new_status = {
        "checked_at": today.isoformat(),
        "added": added,
        "removed": removed,
        "unreachable": unreachable,
        "gtfs_feed_ids": feed_ids,
        "gtfs_feeds": len(feed_ids),
        "url_checked_today": checked,
        "url_cycle_days": cycle_days,
    }
    if gtfs_error:
        new_status["gtfs_error"] = gtfs_error
    STATUS.write_text(json.dumps(new_status, ensure_ascii=False, indent=2) + "\n",
                      encoding="utf-8")
    print(f"checked_at={today} gtfs_feeds={len(feed_ids)} added={len(added)} "
          f"removed={len(removed)} url_checked={checked} unreachable={len(unreachable)}")


if __name__ == "__main__":
    main()
