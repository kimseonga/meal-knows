"""받아 둔 전국 급식에서 화면이 쓸 급식 묶음과 음식 종류별 통계를 만든다. 결과: data/meals.json, data/kinds.json
사용: python pick_meals.py [급식 수] 는 급식을 새로 고른다(3분). python pick_meals.py --relabel 은 고른 급식을 그대로 두고 그림 종류와 통계만 다시 붙인다(종류 규칙을 바꿨을 때)."""
import collections, itertools, json, random, re, sys
from concurrent.futures import ProcessPoolExecutor
from common import HERE, RAW
from meal_kinds import BOWL, FRUIT, LABEL, RICE, SOUP, kind_of
from meals_table import NAMES, dishes, table

CLEAN = re.compile(r"[가-힣]{1,9}$")      # 급식실 표시나 기호가 없는 이름만 쓴다
COMMON = (9, 1, 2, 6, 4)                # 첫 화면에 보이는 재료: 새우, 달걀, 우유, 밀, 땅콩
EACH = 8                                # 무엇을 고르든 뺄 것이 가장 적은 급식을 이만큼은 넣는다
USUAL, ENOUGH = 0.7, 10                 # 다른 급식에서 이만큼 표시된 재료가 없으면 표시를 빠뜨린 것으로 본다. 10번 넘게 나온 이름은 그 이름으로, 아니면 종류로 센다
DAILY = RICE | FRUIT | {"kimchi", "kkakdugi", "greenkimchi", "cucumberkimchi", "pickle"}   # 날마다 나와서 되풀이를 세지 않는 것
MILK = re.compile(r"우유$|^우유")


def candidates(files):
    """그림으로 보여 줄 수 있는 급식: 이름이 깨끗하고, 종류를 알고, 알레르기 표시가 빠지지 않은 5~6가지."""
    out = []
    for f in files:
        d = json.loads(f.read_text(encoding="utf8"))
        for meal in d["meals"]:
            if meal["MMEAL_SC_NM"] != "중식":
                continue
            items = [(n, sorted(s), kind_of(n)) for n, s in dishes(meal) if n and not MILK.search(n)]
            kinds = [k for _, _, k in items]
            if len(items) not in (5, 6) or any(k not in LABEL for k in kinds) or not all(CLEAN.match(n) for n, _, _ in items):
                continue
            if len(set(kinds)) < len(kinds) or not SOUP & set(kinds) or not (RICE | BOWL) & set(kinds):
                continue
            if any(not s and k not in FRUIT | RICE for _, s, k in items):   # 표시가 빠졌을 수 있는 급식은 뺀다
                continue
            out.append({"school": d["school"]["SCHUL_NM"], "date": meal["MLSV_YMD"], "items": items})
    return out


def missing(meal, kinds):
    """표시가 빠진 것으로 보이는 음식: 통밀밥에 밀이 없거나, 배추김치에 새우가 없는 것처럼 같은 음식에 거의 늘 있는 표시가 없다."""
    T = table()["dishes"]
    for name, marks, kind in meal["items"]:
        c = T.get(name, {"n": 0})
        for a in NAMES:
            share = c.get(str(a), 0) / c["n"] if c["n"] >= ENOUGH else kinds[kind]["has"].get(a, 0) / 100
            if a not in marks and share >= USUAL: return f"{name}에 {NAMES[a]}"


def choose(pool, count):
    """먼저 재료마다(자주 찾는 다섯 가지는 함께 고른 것까지) 뺄 것이 적은 급식을 넣고, 나머지는 같은 음식이 되풀이되지 않게 채운다."""
    random.Random(2027).shuffle(pool)
    marks = [[set(s) for _, s, _ in m["items"]] for m in pool]
    names = [[n for n, _, k in m["items"] if k not in DAILY] for m in pool]
    used, schools, picked = collections.Counter(), set(), []

    def add(i):
        picked.append(i); schools.add(pool[i]["school"]); used.update(names[i])

    groups = [{int(a)} for a in NAMES] + [set(c) for r in range(2, len(COMMON) + 1) for c in itertools.combinations(COMMON, r)]
    for no in sorted(groups, key=lambda g: (-len(g), sorted(g))):
        out = [sum(bool(s & no) for s in m) for m in marks]
        best = sorted(range(len(pool)), key=lambda i: (out[i], sum(used[n] for n in names[i])))
        least = out[best[EACH - 1]]
        for i in best:
            if sum(out[p] <= least for p in picked) >= EACH or out[i] > least: break
            if pool[i]["school"] not in schools: add(i)
    for limit in (1, 2, 3, 4):
        for i in range(len(pool)):
            if len(picked) < count and pool[i]["school"] not in schools and all(used[n] < limit for n in names[i]): add(i)
    random.Random(1).shuffle(picked)
    return [pool[i] for i in picked]


def statistics():
    """종류마다 급식에 나온 횟수와 재료 표시 비율(%). 절반 넘게 든 재료만 남긴다."""
    total = collections.defaultdict(collections.Counter)
    for name, c in table()["dishes"].items():
        kind = kind_of(name)
        if kind in LABEL: total[kind].update(c)
    return {k: {"label": LABEL[k], "n": c["n"], "has": {a: int(100 * c[str(a)] / c["n"]) for a in NAMES if c[str(a)] * 2 >= c["n"]}} for k, c in total.items()}


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf8")
    save = lambda name, data: (HERE / "data" / name).write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf8")
    if "--relabel" in sys.argv:
        meals = json.loads((HERE / "data" / "meals.json").read_text(encoding="utf8"))
        for m in meals:
            for i in m["items"]:
                if (k := kind_of(i[0])) != i[2]: print(i[0], i[2], "→", k); assert k; i[2] = k
        save("meals.json", meals); save("kinds.json", statistics()); sys.exit()
    count, files = int(sys.argv[1]) if len(sys.argv) > 1 else 180, sorted((RAW / "all").glob("*.json"))
    with ProcessPoolExecutor(5) as ex:
        pool = [m for part in ex.map(candidates, [files[i::5] for i in range(5)]) for m in part]
    pool.sort(key=lambda m: (m["school"], m["date"]))
    kinds, before = statistics(), len(pool); pool = [m for m in pool if not missing(m, kinds)]; print("표시가 빠져 보여서 뺀 급식", before - len(pool))
    meals = choose(pool, count)
    save("meals.json", meals); save("kinds.json", kinds)
    print("쓸 수 있는 급식", len(pool), "고른 급식", len(meals), "그림 종류", len({k for m in meals for _, _, k in m["items"]}), "/", len(LABEL))
    print({LABEL[k]: v for k, v in collections.Counter(k for m in meals for _, _, k in m["items"]).most_common()})
