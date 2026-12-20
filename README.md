# places（駅・バス停・港・空港ピン）

約30万件を1ファイルに入れず、地域ごとに分割して置く。

例:
- `kinki.json` … 近畿
- `kanto.json` … 関東
- `kyushu.json` … 九州

画面に見えている範囲に必要なファイルだけ読み込む。
1件の形は `kinki.json` のサンプルを参照。

```json
{"name": "大阪", "type": "rail", "lat": 34.7025, "lng": 135.4959, "operator": "JR西日本", "url": "https://www.westjr.co.jp/"}
```

type: `rail`（鉄道駅）/ `bus`（バス停）/ `port`（港）/ `airport`（空港）
