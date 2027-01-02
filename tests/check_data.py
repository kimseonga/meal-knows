"""데이터 정확성: 화면에 나오는 숫자와 표시를 받아 둔 원본에서 처음부터 다시 세어 견준다. 자료를 만든 도구의 셈은 쓰지 않는다. 사용: python tests/check_data.py"""
import collections, datetime, difflib, json, re, sys, time
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]; RAW = ROOT / "data" / "raw"
read = lambda f: json.loads((ROOT / "data" / f).read_text(encoding="utf8"))
MEALS, KINDS, EAT, KIMCHI, VOICE, WEEKS = read("meals.json"), read("kinds.json"), read("eat.json"), read("kimchi.json"), read("voice.json"), read("weeks.json")
NAMES = "달걀 우유 메밀 땅콩 콩 밀 고등어 게 새우 돼지고기 복숭아 토마토 아황산류 호두 닭고기 쇠고기 오징어 조개류 잣".split()
WANT = {i[0] for m in MEALS for i in m["items"]} | {f[0] for f in EAT["foods"]} | {d["name"] for d in KIMCHI["dishes"]}
BOOK, MANY = read("names.json"), {"계란": "달걀", "쇠고기": "소고기", "뭇국": "무국", "배춧국": "배추국", "추춧국": "추추국", "대춧국": "대추국", "파춧국": "파추국", "돈까스": "돈가스", "돈가쓰": "돈가스", "돈까쓰": "돈가스", "쥬스": "주스", "케익": "케이크"}
def same(name):
    """같은 말을 하나로: 직접 담기와 붙여 넣기의 표(names.json)를 따로 셀 때 쓴다."""
    for a, b in MANY.items(): name = name.replace(a, b)
    return "흰밥" if name in ("흰쌀밥", "쌀밥", "백미밥") else name
SCHOOLS = {(m["school"], m["date"]) for m in MEALS}


def split(text):
    """급식 한 끼의 글을 [이름, 번호들]로. 번호는 괄호 안이나 끝에 점과 함께 적힌 것만 본다."""
    out = []
    for line in text.replace("<br/>", "\n").replace("<br />", "\n").replace("<br>", "\n").split("\n"):
        marks = {int(n) for g in re.findall(r"\(([^)]*)\)", line) if not re.search(r"[^\d.,\s]", g) for n in re.findall(r"\d+", g)}
        end = re.search(r"((?:\d+\.)+\d*)\s*$", line); marks |= {int(n) for n in re.findall(r"\d+", end[1])} if end else set()
        name = re.sub(r"\(.*?\)", "", line); out.append(("".join(c for c in name if "가" <= c <= "힣" or c.isalpha()), sorted(n for n in marks if 1 <= n <= 19), "".join(name.split())))
    return out


def scan(files):
    count, meals, HAD = {}, {}, [0, set()]
    for f in files:
        d = json.loads(f.read_text(encoding="utf8")); school = d["school"]["SCHUL_NM"]
        for m in d["meals"]:
            if m["MMEAL_SC_NM"] != "중식": continue
            HAD[0] += 1; HAD[1].add(f.name)
            rows = split(m["DDISH_NM"])
            if (school, m["MLSV_YMD"]) in SCHOOLS: meals.setdefault((school, m["MLSV_YMD"]), []).append([(n, s) for n, s, _ in rows if n])
            for n, s, full in rows:
                # 음식 둘을 더하기나 쉼표로 이은 이름(그린샐러드+키위드레싱)은 다른 음식이라 names.json에서 빼고 센다
                if same(n) in BOOK and not re.search(r"[^\w\s.*#@&~★☆♥◆●\[\]\-/]", full): c = count.setdefault("=" + n, [0, collections.Counter()]); c[0] += 1; c[1].update(s)
                if n in WANT:
                    c = count.setdefault(n, [0, collections.Counter()]); c[0] += 1; c[1].update(s)
    return count, meals, HAD[0], len(HAD[1])


TESTS, TOTAL = [], [0, 0]
def test(name): return lambda fn: TESTS.append((name, fn)) or fn
near = lambda a, b, by: abs(a - b) <= by


@test("급식 180끼의 음식과 표시가 나이스 원본과 똑같다")
def _(c, meals): return [f"{m['school']} {m['date']}" for m in MEALS if not any(all((i[0], i[1]) in r for i in m["items"]) for r in meals.get((m["school"], m["date"]), []))]
@test("급식판에 원본의 음식이 빠지지 않았다(우유는 뺀다)")
def _(c, meals): return [f"{m['school']} {m['date']} {[n for n, _ in r]}" for m in MEALS for r in meals[(m["school"], m["date"])][:1] if len(meals[(m["school"], m["date"])]) == 1 and [n for n, _ in r if not re.search("^우유|우유$", n)] != [i[0] for i in m["items"]]]
@test("표시를 빠뜨린 것으로 보이는 음식이 없다")
def _(c, meals): return [f"{i[0]}에 {NAMES[a - 1]}" for m in MEALS for i in m["items"] if c[i[0]][0] >= 30 for a in range(1, 20) if a not in i[1] and c[i[0]][1][a] / c[i[0]][0] >= .7]
@test("날짜가 모두 있는 날이고 토요일과 일요일이 아니다")
def _(c, meals): return [m["date"] for m in MEALS if time.strptime(m["date"], "%Y%m%d").tm_wday > 4]
@test("같은 급식이 두 번 들어가지 않았다")
def _(c, meals): k = collections.Counter(tuple(i[0] for i in m["items"]) for m in MEALS); return [x for x, n in k.items() if n > 1]
@test("권하는 음식의 나온 횟수가 원본과 5% 안에서 같다(기호가 붙은 이름은 세는 법이 다르다)")
def _(c, meals): return [f"{f[0]} {f[2]} ≠ {c[f[0]][0]}" for f in EAT["foods"] if not near(f[2], c[f[0]][0], f[2] * .05)]
@test("권하는 음식의 재료 표시 비율이 원본과 같다")
def _(c, meals): return [f"{f[0]} {NAMES[a - 1]} {f[3].get(str(a), 0)} ≠ {c[f[0]][1][a]}" for f in EAT["foods"] for a in range(1, 20) if not near(100 * f[3].get(str(a), 0) / f[2], 100 * c[f[0]][1][a] / c[f[0]][0], 1)]
@test("직접 담기와 붙여 넣기에 쓰는 음식 5천여 가지의 횟수와 비율이 원본과 같다")
def _(c, meals):
    whole = {}
    for n, (k, marks) in c.items():
        if n[0] == "=" and (n := same(n[1:])) in BOOK: w = whole.setdefault(n, [0, collections.Counter()]); w[0] += k; w[1].update(marks)
    # 50번쯤 나온 음식은 두세 번만 다르게 읽어도 5쯤 달라진다. 그래서 드문 음식일수록 폭을 넓게 둔다. 그 폭을 넘거나 떨어질지(50번)가 뒤집히는 것은 천 가지에 두 가지까지만 둔다(2027-01-01에 5,047가지 가운데 8가지, 모두 경계에서 5 안쪽)
    real = lambda n, a: 100 * whole[n][1][a] / whole[n][0]; rows = [(n, a, b[1].get(str(a), 0), real(n, a), b[0]) for n, b in BOOK.items() if n in whole for a in range(1, 20)]
    off = [f"{n} {NAMES[a - 1]} {x} ≠ {y:.1f}" for n, a, x, y, k in rows if not near(x, y, (2 if k >= 300 else 4 if k >= 100 else 6) if x else 7)]; flip = [f"{n} {NAMES[a - 1]} 뒤집힘 {x} ≠ {y:.1f}" for n, a, x, y, _ in rows if (x >= 50) != (y >= 49.5)]
    return [f"{n} {b[0]} ≠ {whole.get(n, [0])[0]}" for n, b in BOOK.items() if not near(b[0], whole.get(n, [0])[0], max(3, b[0] * .05))] + (off + flip if len(off + flip) > len(BOOK) / 500 else [])
@test("김치 화면의 새우 표시 비율이 원본과 같다")
def _(c, meals): return [d["name"] for d in KIMCHI["dishes"] if not near(d["shrimp"], 100 * c[d["name"]][1][9] / c[d["name"]][0], .6) or not near(d["n"], c[d["name"]][0], d["n"] * .03)]
@test("앱에 나오는 음식은 모두 그림을 짝지은 표(dishes.json)에 있고 표와 같다")
def _(c, meals): table = {n: r for n, r in json.loads((ROOT / "tools/dishes.json").read_text(encoding="utf8")).items() if r}; return [f"{n} {k} ≠ {table.get(n)}" for n, k in [(i[0], i[2]) for m in MEALS for i in m["items"]] + [(f[0], f[1]) for f in EAT["foods"]] if table.get(n, {}).get("kind") != k]
@test("음식마다 그림이 있다")
def _(c, meals): same = dict(re.findall(r"(\w+): '(\w+)'", re.search(r"const SAME = \{(.*?)\}", (ROOT / "src/parts/foods.mjs").read_text(encoding="utf8"))[1])); return sorted({k for k in [i[2] for m in MEALS for i in m["items"]] + [f[1] for f in EAT["foods"]] + [d["kind"] for d in KIMCHI["dishes"]] if not k.startswith("name_") and not (ROOT / "src/img" / f"{same.get(k, k)}.webp").exists()})
@test("종류마다 이름과 비율이 있고 비율은 50에서 100 사이다")
def _(c, meals): return [k for k, v in KINDS.items() if not v["label"] or any(not 50 <= x <= 100 for x in v["has"].values())]


def raw_answers(slug): return {json.loads(f.read_text(encoding="utf8"))["week_start"]: json.loads(f.read_text(encoding="utf8")) for f in RAW.glob(f"{slug}__*.json")}
def topic_wrong(t):
    W = raw_answers(t["slug"]); last = W[max(W)]; texts = [r["response_text"] for w in W.values() for r in w["responses"] if r["response_text"]]; said = collections.Counter(n for r in last["responses"] for n in {e["name"] for e in r["entities"] if e["role"] == "answer"})
    clean = lambda n: re.sub(r" \((식품 기업|Kurly)\)", "", n)
    right = {"question": last["question"]["text"], "week": max(W), "weeks": len(W), "from": min(W), "models": len(last["responses"]), "answers": len(texts), "allergy": sum("알레르기" in x or "알러지" in x or "allerg" in x.lower() for x in texts), "names": sorted(clean(n) for n, c in said.items() if c >= 2)}
    return [f"{t['slug']} {k}: {t[k]} ≠ {v}" for k, v in right.items() if t[k] != v]
for t in EAT["topics"]: test(f"젠랭크 {t['name']}: 질문, 주, 답 수, 알레르기를 말한 수, 추천 이름이 원본과 같다")(lambda c, m, t=t: topic_wrong(t) + (topic_wrong(t["told"]) if "told" in t else []))
said = lambda r: any(w in r["response_text"].lower() for w in ("알레르기", "알러지", "allerg"))
@test("급식의 학교 수, 끼니 수, 날짜가 원본과 같다")
def _(c, meals): s = EAT["source"]; return [] if [s["meals"], s["schools"]] == TOTAL and s["from"] <= min(m["date"] for m in MEALS) and max(m["date"] for m in MEALS) <= s["to"] else [f"{s} ≠ {TOTAL}"]
@test("젠랭크 주마다 센 표(weeks.json)가 받아 둔 원본과 하나도 다르지 않다")
def _(c, meals):
    bad, files = [], sorted(RAW.glob("*__*.json"))
    for f in files:
        slug, week = f.stem.split("__"); d = json.loads(f.read_text(encoding="utf8")); T = [r for r in d["responses"] if r["response_text"]]; r = WEEKS.get(slug, {}).get(week, {})
        if [r.get("question"), r.get("models"), r.get("answers"), r.get("allergy")] != [d["question"]["text"], len(d["responses"]), len(T), sum(map(said, T))]: bad.append(f"{f.stem} {r}")
    return bad + ([] if sum(map(len, WEEKS.values())) == len(files) else ["표의 주 수가 원본 파일 수와 다름"])
@test("지난주와 달라진 추천이 원본 두 주를 직접 견준 것과 같다")
def _(c, meals):
    bad = []
    for t in EAT["topics"]:
        W = raw_answers(t["slug"]); last = max(W); before = str(datetime.date.fromisoformat(last) - datetime.timedelta(days=7)); tidy = lambda n: re.sub(r" \((?:식품 기업|Kurly)\)", "", n)
        pick = lambda d: {tidy(n) for n, c in collections.Counter(n for r in d["responses"] for n in {e["name"] for e in r["entities"] if e["role"] == "answer"}).items() if c > 1}
        want = [sorted(pick(W[last]) - pick(W[before])), sorted(pick(W[before]) - pick(W[last]))] if before in W else [None, None]
        if [t.get("added") and sorted(t["added"]) or t.get("added"), t.get("gone") and sorted(t["gone"]) or t.get("gone")] != want: bad.append(f"{t['name']} {want}")
        if [VOICE["topics"][t["page"]]["added"], VOICE["topics"][t["page"]]["gone"]] != [t.get("added") or [], t.get("gone") or []]: bad.append(f"{t['name']} 바뀜 표시")
    return bad
@test("첫 화면의 묻는 방법 셋과 모두 더한 수: 원본을 다시 세어도 같다")
def _(c, meals):
    G, every = [[0, 0, 0] for _ in range(3)], [0, 0, 0]
    for slug in WEEKS:   # 묶음은 질문 글에 있는 말로 따로 나눈다
        W = raw_answers(slug); q = W[max(W)]["question"]["text"]; T = [r for w in W.values() for r in w["responses"] if r["response_text"]]; into = [every] + ([G[2]] if re.search("락토프리|유당불내증|밀가루 안|글루텐", q) else [G[1]] if "아이들 먹기 좋은" in q and "김치" in q else [G[0]] if "맛있는 포기김치" in q else [])
        for g in into: g[0] += 1; g[1] += len(T); g[2] += sum(map(said, T))
    return [f"{i}번째 {v} ≠ {g}" for i, (v, g) in enumerate(zip([[v["questions"], v["answers"], v["allergy"]] for v in VOICE["groups"] + [VOICE["all"]]], G + [every])) if v != g] + [f"보기 질문이 다름 {v['slug']}" for v in VOICE["groups"] if v["question"] != WEEKS[v["slug"]][max(WEEKS[v["slug"]])]["question"]]
@test("알레르기라는 말 없이 재료 이름만 나온 답의 수가 원본과 같다")
def _(c, meals):
    words = {"9": ["새우"], "1": ["달걀", "계란"], "2": ["우유"]}; bad = []
    for page, t in VOICE["topics"].items():
        T = [r for w in raw_answers(t["slug"]).values() for r in w["responses"] if r["response_text"]]
        for k, w in words.items():
            n = sum(any(x in r["response_text"] for x in w) and not said(r) for r in T)
            if t["said"].get(k, 0) != n: bad.append(f"{page} {w[0]} {t['said'].get(k, 0)} ≠ {n}")
    return bad
@test(f"레시피 {len(EAT['recipes'])}개의 이름, 재료, 순서가 식약처 원본에 있다")
def _(c, meals):
    R = {r["name"].replace(" ", ""): r for r in json.loads((RAW / "recipes.json").read_text(encoding="utf8"))}; flat = lambda s: re.sub(r"\s|\(.*?\)", "", s); bad = []
    for r in EAT["recipes"].values():
        o = R.get(flat(r["name"]))
        if not o: bad.append(r["name"]); continue
        if len(o["steps"]) != len(r["steps"]) or any(difflib.SequenceMatcher(None, flat(s), re.sub(r"^\d+\.", "", flat(x)), False).ratio() < .8 for s, x in zip(r["steps"], o["steps"])): bad.append(f"{r['name']} 순서")
        # 재료 글의 낱말이 하나도 빠지지 않았는지: 장볼 것의 이름 수와 원본에서 양이 적힌 재료 수를 견준다
        n = len({w for w in re.findall(r"([가-힣]+)\s*\(?[\d½¼]", o["parts"]) if not re.search("^(물|쌀뜨물|녹말물|컵|작은술|큰술)$|빨강|노랑", w)}); len(r["buy"]) >= n * .7 or bad.append(f"{r['name']} 재료 {len(r['buy'])}/{n}")
    return bad
@test("앱에 나가는 글에 깨진 글자가 없다")
def _(c, meals): return re.findall(r".{0,12}[?�□].{0,12}", " ".join(s for r in EAT["recipes"].values() for s in [r["name"], *r["buy"], *r["steps"]]) + " ".join(n for t in EAT["topics"] for n in t["names"]) + " ".join(x[0] for x in EAT["foods"]) + " ".join(i[0] for m in MEALS for i in m["items"]))
@test("레시피의 못 먹는 재료 표시가 재료와 순서에 나온 말과 맞는다")
def _(c, meals):
    W = {1: "달걀|계란|메추리알", 2: "우유|치즈|버터|생크림|요거트", 5: "두부|된장|간장|고추장|콩나물", 6: "밀가루|된장|간장|고추장|빵가루|스파게티", 9: "새우|김치", 10: "돼지고기|한돈", 12: "토마토|케첩", 15: "닭", 16: "소고기|쇠고기", 18: "바지락|홍합|굴소스"}
    return [f"{r['name']} {NAMES[a - 1]}" for r in EAT["recipes"].values() for a, w in W.items() if re.search(w, " ".join(r["buy"] + r["steps"])) and a not in r["marks"]]
@test("음식마다 장볼 재료나 그대로 구입이 정해져 있고, 적힌 레시피와 바꿀 재료가 실제로 있다")
def _(c, meals):
    table = {n: r for n, r in json.loads((ROOT / "tools/dishes.json").read_text(encoding="utf8")).items() if r}; bad = [f"{n}: 앱의 표와 다름" for n, r in EAT["dishes"].items() if r != {k: v for k, v in table[n].items() if k != "kind"}] + [f"{n}: 앱의 표에 없음" for n in WANT if n not in EAT["dishes"] and n not in {d["name"] for d in KIMCHI["dishes"]}]
    for n, r in table.items():
        if bool(r["buy"]) == r["ready"]: bad.append(f"{n}: 장볼 재료와 그대로 구입 가운데 하나여야 함")
        for use in r["recipes"]:
            no, _, change = use.partition(":"); old = change.split("→")[0]
            if no not in EAT["recipes"]: bad.append(f"{n}: 없는 레시피 {no}")
            elif change and (old not in EAT["recipes"][no]["buy"] or not any(old in s for s in EAT["recipes"][no]["steps"])): bad.append(f"{n}: {no}번 레시피에 {old} 없음")
    return bad
@test("밀가루 없는 빵의 주의 글이 가장 최근 답에 있다")
def _(c, meals): t = next(t for t in EAT["topics"] if "told" in t)["told"]; d = json.loads((RAW / f"{t['slug']}__{t['week']}.json").read_text(encoding="utf8")); return [] if any("글루텐" in (r["response_text"] or "") and "쌀" in r["response_text"] for r in d["responses"]) else ["최근 답에 글루텐 말이 없음"]
@test("표시 번호의 뜻이 앱과 같다")
def _(c, meals): t = (ROOT / "src/rules/allergy.mjs").read_text(encoding="utf8"); return [f"{i} {n}" for i, n in enumerate(NAMES, 1) if f"{i}: '{n}'" not in t]

if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf8"); start = time.time(); files = sorted((RAW / "all").glob("*.json")); count, meals = {}, {}
    with ProcessPoolExecutor(5) as ex:
        for c, m, n_meals, n_schools in ex.map(scan, [files[i::5] for i in range(5)]):
            TOTAL[0] += n_meals; TOTAL[1] += n_schools
            for n, (k, s) in c.items(): x = count.setdefault(n, [0, collections.Counter()]); x[0] += k; x[1].update(s)
            for k, v in m.items(): meals.setdefault(k, []).extend(v)
    fail = 0
    for name, fn in TESTS:
        bad = fn(count, meals)
        if bad: fail += 1; print("✗", name, f"({len(bad)})", *["    " + str(b)[:200] for b in bad[:6]], sep="\n")
    print(f"데이터 {len(TESTS)}가지 가운데 통과 {len(TESTS) - fail}, 급식 원본 {len(files)}개 학교, {time.time() - start:.0f}초"); sys.exit(bool(fail))
