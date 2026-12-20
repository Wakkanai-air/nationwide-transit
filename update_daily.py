#!/usr/bin/env python3
"""毎日1回: GTFSカタログの増減確認 + 公式URLの日替わり到達確認。

標準ライブラリのみ。ネット取得に失敗しても落ちず、その旨を記録して終わる。
"""
import datetime
import json
import pathlib
import urllib.request
import urllib.error

ROOT = pathlib.Path(__file__).resolve().parent.parent
OPERATORS = ROOT / "data" / "operators.json"
STATUS = ROOT / "data" / "status.json"
GTFS_CATALOG = "https://api.gtfs-data.jp/v2/feeds"
URLS_PER_DAY = 200  # 約1000件なら5日で一巡


def fetch_json(url, timeout=30):
    req = urllib.request.Request(url, headers={"User-Agent": "github-transit-app-daily-check"})
    with urllib.request.urlopen(req, timeout=timeout) as res:
        return json.loads(res.read().decode("utf-8"))


def check_url(url, timeout=15):
    req = urllib.request.Request(url, method="HEAD", headers={"User-Agent": "github-transit-app-daily-check"})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as res:
            return res.status < 400
    except urllib.error.HTTPError as e:
        # 403/405等はボット遮断の可能性。サイト自体は存在するので到達扱い
        return e.code in (403, 405)
    except Exception:
        return False


def load_json(path, default):
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except Exception:
        return default


def main():
    today = datetime.date.today()
    status = load_json(STATUS, {"checked_at": None, "added": [], "removed": [], "unreachable": [], "gtfs_feed_ids": []})
    operators = load_json(OPERATORS, [])

    # 1) GTFSカタログの増減
    added, removed, feed_ids = [], [], status.get("gtfs_feed_ids", [])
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
        print(f"GTFS catalog fetch failed (continuing): {e}")

    # 2) 公式URLの日替わり到達確認
    unreachable = []
    if operators:
        start = (today.toordinal() * URLS_PER_DAY) % len(operators)
        targets = [operators[(start + i) % len(operators)] for i in range(min(URLS_PER_DAY, len(operators)))]
        for op in targets:
            url = op.get("url")
            if url and not check_url(url):
                unreachable.append({"name": op.get("name"), "url": url})

    new_status = {
        "checked_at": today.isoformat(),
        "added": added,
        "removed": removed,
        "unreachable": unreachable,
        "gtfs_feed_ids": feed_ids,
    }
    STATUS.write_text(json.dumps(new_status, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"checked_at={today} added={len(added)} removed={len(removed)} unreachable={len(unreachable)}")


if __name__ == "__main__":
    main()
