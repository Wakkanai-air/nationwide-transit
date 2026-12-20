# 全国交通検索 Webアプリ（GitHub版 土台）

事業者の公式ホームページ集＋日本地図のピン表示。時刻表は取り込まず、公式ホームページ先で調べてもらう形。

- 地図: 初回は大阪・神戸、2回目以降は前回見ていた場所から始まる
- ピンを押すと詳細が地図の下に出て、事業者名を押すと公式ホームページへ飛ぶ
- 事業者一覧は A→Z→あ→ん順。略称・ブランド名（近鉄、シルバーフェリー等）でも検索できる
- 毎日朝6:27ごろ、GitHub Actions が事業者・サービスの増減と公式URLの到達可否を確認し、変更があればデータ更新をpushする。pushされると GitHub Pages のサイトも自動で新しくなる

## GitHubへの上げ方

1. GitHubで新しいリポジトリを作る（名前は自由。例: `nationwide-transit`）。README等の初期ファイルは追加しない。
2. このフォルダの中身をそのリポジトリにpushする。PCのターミナルでこのフォルダを開いて、1行ずつ実行する。

   ```bash
   git init
   git add .
   git commit -m "first commit"
   git branch -M main
   git remote add origin https://github.com/<自分のユーザー名>/<リポジトリ名>.git
   git push -u origin main
   ```

3. GitHubのリポジトリ画面で `Settings` → `Pages` を開き、Source を `Deploy from a branch`、Branch を `main` / `(root)` にして保存する。数分で `https://<自分のユーザー名>.github.io/<リポジトリ名>/` が公開される。
4. `Actions` タブを開き、`daily-update` が表示されることを確認する。待たずに試す場合は `daily-update` → `Run workflow` で手動実行できる。
5. 実行が成功すると `data/status.json` の最終確認日が更新され、サイトにも反映される。

## 公開／非公開の注意

- 公開（Public）リポジトリ: GitHub Pages も Actions も無料枠で回しやすい。ただしコードとデータは誰でも見られる。個人情報や非公開にしたいデータは入れない。
- 非公開（Private）リポジトリ: 無料プランでは GitHub Pages が使えず、Actions の無料実行時間にも月あたり上限がある。公開サイトにするなら Public が現実的。
- 事業者の公式URLや公開データだけを扱う分には、Public でも問題になりにくい。

## 注意点

- 公開リポジトリで60日間まったく活動がないと、定期実行（schedule）が自動で止まる。データ更新のpushが続けば活動になるが、変更が長く続かない場合はたまに Actions タブを確認すること。止まったら Actions タブから再有効化できる。
- 定期実行は混雑時に遅れることがある。朝6:27ちょうどに終わる保証はない。
- 無料シャトルバスのように一覧データがないものは自動では見つけられない。見つけた分を `data/operators.json` に手で足す。
- ピンは約30万件になる想定なので、`data/places/` に地域ごとに分割し、見えている範囲の分だけ読む。今は近畿のサンプル数件のみ。

## ファイル構成

```text
index.html / app.js / style.css   … 地図と検索の画面
data/operators.json               … 事業者名・読み・略称・公式URL・種別（サンプル数件）
data/places/                      … 駅・バス停・港・空港のピン（地域分割、サンプル数件）
data/status.json                  … 最終確認日、増えた／減った／開けなかった一覧
scripts/update_daily.py           … 毎日の確認プログラム（標準ライブラリのみ）
.github/workflows/daily.yml       … 毎日6:27 JST実行の設定（手動実行付き）
```
