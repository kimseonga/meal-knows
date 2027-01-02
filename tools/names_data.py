"""AI의 답에서 찾은 음식을 급식표와 견줄 때 쓰는 표. 받아 둔 급식에서 이름마다 나온 횟수와 재료 표시의 비율을 센다. 결과: data/names.json
사용: python names_data.py [찾을 말]. {이름: [나온 횟수, {재료 번호: 100번 중 표시가 있던 횟수}]}. 5번이 안 되는 재료는 적지 않는다. 그림을 확인해 둔 음식에는 종류를 함께 적는다. 달걀과 계란처럼 같은 말은 하나로 더한다."""
import collections, json, re, sys
from common import HERE
from meal_kinds import DISHES
from meals_table import NAMES, table

TIMES = 50                              # 이만큼은 나와야 비율을 말할 수 있다
SAME = [("쇠고기", "소고기"), ("계란", "달걀"), ("뭇국", "무국"), ("(?<=[추대파])춧국", "추국"), ("배춧국", "배추국"), ("돈까스|돈가쓰|돈까쓰", "돈가스"), ("쥬스", "주스"), ("케익", "케이크"), ("^(흰쌀밥|쌀밥|백미밥)$", "흰밥")]   # src/rules/paste.mjs의 SAME과 같아야 한다
NOT = re.compile("추가|선택|자율|학년|식단|급식|생일|데이$|알레르기|^우유|저염|친환경|무농약|유기농|수제|국산|^및|등$")


def one(name):
    for a, b in SAME: name = re.sub(a, b, name)
    return name


def names():
    T, K = collections.defaultdict(collections.Counter), {}
    for name, c in table()["dishes"].items():
        if re.fullmatch("[가-힣]{2,10}", name) and not NOT.search(name): T[one(name)].update(c); K.update({one(name): DISHES[name]["kind"]} if name in DISHES else {})
    return {n: [c["n"], {k: p for k in NAMES if (p := round(100 * c[str(k)] / c["n"])) >= 5}] + ([K[n]] if n in K else []) for n, c in sorted(T.items()) if c["n"] >= TIMES}


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf8"); N = names(); f = HERE / "data" / "names.json"
    f.write_text(json.dumps(N, ensure_ascii=False, separators=(",", ":")), encoding="utf8"); print(f"음식 이름 {len(N)}, {f.stat().st_size / 1024:.0f}KB")
    for n, v in N.items():
        if len(sys.argv) > 1 and re.search(sys.argv[1], n): print(n, v)
