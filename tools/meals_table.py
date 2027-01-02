"""받아 둔 급식을 한 번만 읽어 메뉴 이름마다 나온 횟수와 알레르기 표시를 세어 둔다. 원본이 그대로면 저장해 둔 표를 바로 돌려준다.
사용: python meals_table.py 만두$   (이름을 정규식으로 찾아 든 재료의 비율을 보여 준다)"""
import collections, functools, json, re, sys
from concurrent.futures import ProcessPoolExecutor
from common import HERE, RAW as DATA
RAW, TABLE = DATA / "all", HERE / "data" / "cache" / "dishes.json"
NAMES = dict(enumerate("달걀 우유 메밀 땅콩 콩 밀 고등어 게 새우 돼지고기 복숭아 토마토 아황산류 호두 닭고기 쇠고기 오징어 조개류 잣".split(), 1))


def dishes(meal):
    """'배추김치 (9.13)' 같은 줄을 (이름, 번호 모음)으로 나눈다."""
    for part in re.split(r"<br\s*/?>", meal["DDISH_NM"]):
        nums = set()
        for g in re.findall(r"\(([\d.\s,]+)\)", part):
            nums |= {int(x) for x in re.findall(r"\d+", g) if 1 <= int(x) <= 19}
        tail = re.search(r"((?:\d{1,2}\.)+\d{0,2})\s*$", part)
        if tail:
            nums |= {int(x) for x in re.findall(r"\d+", tail.group(1)) if 1 <= int(x) <= 19}
        yield re.sub(r"\([^)]*\)|[\d.*#@&~★☆♥◆●\[\]\-_/]+|\s+", "", part), nums


def part(files):
    T, schools, meals = {}, 0, 0
    for f in files:
        L = [m for m in json.loads(f.read_text(encoding="utf8"))["meals"] if m["MMEAL_SC_NM"] == "중식"]
        schools += bool(L); meals += len(L)
        for m in L:
            for n, s in dishes(m):
                c = T.setdefault(n, collections.Counter()); c["n"] += 1; c["none"] += not s
                for k in s: c[str(k)] += 1
    return T, schools, meals


@functools.cache
def table():
    files = sorted(RAW.glob("*.json")); mark = [len(files), max(f.stat().st_mtime for f in files)]
    if TABLE.exists():
        d = json.loads(TABLE.read_text(encoding="utf8"))
        if d["mark"] == mark: return d
    T, schools, meals = {}, 0, 0
    with ProcessPoolExecutor(5) as ex:
        for t, s, m in ex.map(part, [files[i::5] for i in range(5)]):
            schools += s; meals += m
            for n, c in t.items(): T.setdefault(n, collections.Counter()).update(c)
    d = {"mark": mark, "schools": schools, "meals": meals, "dishes": T}
    TABLE.parent.mkdir(parents=True, exist_ok=True); TABLE.write_text(json.dumps(d, ensure_ascii=False), encoding="utf8")
    return d


def find(pattern, but=None):
    """이름이 맞는 메뉴를 합쳐 (횟수, 표시 없음, {재료: 횟수})를 돌려준다."""
    c = collections.Counter()
    for n, v in table()["dishes"].items():
        if re.search(pattern, n) and not (but and re.search(but, n)): c.update(v)
    return c["n"], c["none"], {NAMES[k]: c[str(k)] for k in NAMES if c[str(k)]}


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf8"); n, none, a = find(sys.argv[1])
    print(f"{n}번, 표시 없음 {none}번", ", ".join(f"{k} {v/n:.0%}" for k, v in sorted(a.items(), key=lambda x: -x[1]) if v / n > .05))
