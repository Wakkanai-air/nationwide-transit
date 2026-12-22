#!/usr/bin/env python3
"""事業者一覧の並び順（A-Z → 50音順）を保つための検証スクリプト。

生成・daily・手作業のいずれで事業者を追加するときも:
  1. 末尾に追加しない。新規事業者には必ず "yomi"（ひらがな読み）を付け、
     読みの50音順位置（前後の事業者の読みの間）へ挿入する。
     英字で始まる事業者は先頭のA-Zグループ内へ英字順に入れる。
  2. 追加後にこのスクリプトを実行し、警告が出ないことを確認する。
     漢字名の読みは機械判定できないため自動並べ替えはしない
     （読みを推測して並べ替えると既存の正しい順序を壊すため）。
使い方: python3 sort_operators.py [operators.json]
"""
import json, re, sys

path = sys.argv[1] if len(sys.argv) > 1 else "operators.json"
ops = json.load(open(path, encoding="utf-8"))
warnings = []

# A-Zグループが先頭に固まっているか
seen_jp = False
for i, op in enumerate(ops):
    if re.match(r"[A-Za-z0-9]", op["name"]):
        if seen_jp:
            warnings.append(f"{i}: 英字名 {op['name']} が日本語名の後にある（A-Zグループへ移動）")
    else:
        seen_jp = True

# yomi付き事業者が末尾に固まっていないか（末尾追加の検出）
tail = ops[-20:]
for op in tail:
    if op.get("yomi") and not op["yomi"].startswith(("わ", "を", "ん")):
        warnings.append(f"末尾付近に yomi={op['yomi']} の {op['name']} がある（50音位置へ移動）")

# 重複チェック
names = [op["name"] for op in ops]
for n in sorted({n for n in names if names.count(n) > 1}):
    warnings.append(f"事業者名が重複: {n}")

az = sum(1 for op in ops if re.match(r"[A-Za-z0-9]", op["name"]))
print(f"事業者 {len(ops)}件（A-Z {az}件 → 50音順 {len(ops) - az}件）")
if warnings:
    print("警告:")
    for w in warnings:
        print(" -", w)
    sys.exit(1)
print("並び順チェックOK（新規追加時は yomi を付けて50音位置へ挿入すること）")
