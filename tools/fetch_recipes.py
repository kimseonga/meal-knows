"""식약처 조리식품 레시피를 받아 data/raw/recipes.json에 저장한다. 이미 있으면 다시 받지 않는다. 사용: python fetch_recipes.py [--again]
키는 .env(FOODSAFETY_API_KEY)에서 읽고 출력하지 않는다. 한 번에 1,000개까지 준다."""
import json, sys, urllib.request
from common import RAW, env_key

FILE, SERVICE, STEP = RAW / "recipes.json", "COOKRCP01", 1000


def page(key, start):
    try:
        with urllib.request.urlopen(f"https://openapi.foodsafetykorea.go.kr/api/{key}/{SERVICE}/json/{start}/{start + STEP - 1}", timeout=60) as r:
            d = json.loads(r.read())
    except Exception as err:                       # 주소에 키가 들어 있으므로 오류 종류만 알린다
        sys.exit(f"받지 못했습니다: {type(err).__name__}")
    d = d.get(SERVICE) or d
    if "row" not in d: sys.exit(f"받지 못했습니다: {d.get('RESULT', d)}")
    return int(d["total_count"]), d["row"]


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf8")
    if FILE.exists() and "--again" not in sys.argv: sys.exit(f"이미 받아 두었습니다: {len(json.loads(FILE.read_text(encoding='utf8')))}개")
    key = env_key("FOODSAFETY_API_KEY"); total, rows = page(key, 1)
    while len(rows) < total: rows += page(key, len(rows) + 1)[1]
    keep = [{"id": r["RCP_SEQ"], "name": r["RCP_NM"].strip(), "type": r["RCP_PAT2"], "way": r["RCP_WAY2"], "parts": r["RCP_PARTS_DTLS"], "kcal": r["INFO_ENG"], "photo": r["ATT_FILE_NO_MAIN"],
             "steps": [r[f"MANUAL{n:02}"] for n in range(1, 21) if r[f"MANUAL{n:02}"].strip()]} for r in rows]
    FILE.write_text(json.dumps(keep, ensure_ascii=False), encoding="utf8"); print(f"{len(keep)}개 저장, {FILE.stat().st_size / 1024:.0f}KB")
