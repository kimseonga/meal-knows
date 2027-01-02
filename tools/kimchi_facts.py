"""김치 화면에 쓸 김치마다의 새우 표시 비율을 받아 둔 급식에서 센다. 결과: data/kimchi.json. 사용: python kimchi_facts.py"""
import json, sys
from common import HERE
from meal_kinds import DISHES
from meals_table import find

SHOW = ["배추김치", "깍두기", "무말랭이김치", "봄동겉절이", "청경채겉절이", "부추겉절이"]

if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf8"); dishes = []
    for name in SHOW:
        n, _, marks = find(f"^{name}$"); dishes.append({"name": name, "kind": DISHES[name]["kind"], "n": n, "shrimp": round(100 * marks.get("새우", 0) / n)})
    out = {"dishes": dishes}
    (HERE / "data" / "kimchi.json").write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf8"); print(out)
