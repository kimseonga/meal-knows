"""고른 급식 다음 화면(바꿔 넣을 음식, 만드는 순서, AI가 추천한 제품)의 자료를 받아 둔 원본에서 만든다. 결과: data/eat.json, data/voice.json
사용: python eat_data.py [--show]. 레시피를 더하려면 읽어 보고 RECIPES에, 젠랭크 질문을 더하려면 TOPICS에 한 줄만 넣는다."""
import json, re, sys
from datetime import date, timedelta
from common import HERE, RAW
from fetch_all import last
from fetch_neis import FROM
from meal_kinds import DISHES, ROLE, kind_of
from meals_table import NAMES, table
from weeks import groups, total, weeks

TIMES = 600                             # 전국 급식에 이만큼은 나온 음식만 권한다
# 식약처 레시피 번호: 어울리는 급식 이름. 급식에 흔히 나오고 재료와 순서가 서로 맞는 것만 골랐다. 위에 있는 것을 먼저 쓴다
RECIPES = {
    "3067": "(배추|배춧|얼갈이|근대|아욱|시금치|시래기|시래깃|냉이).*국$", "37": "된장(국|찌개)$", "282": "순두부(찌개|국)$", "2967": "(소고기|쇠고기|한우).*(무|뭇).*국$",
    "2952": "(바지락|조개|홍합).*미역국$", "3071": "미역국$", "2991": "(닭곰탕|삼계탕|백숙)$", "271": "^(?!.*등뼈).*김치찌개$",
    "3164": "청경채(김치|겉절이)$", "818": "^(?!.*(육전|오리)).*(상추|부추|봄동|양상추).*(겉절이|무침)$", "3579": "^(?!.*(육전|오리)).*겉절이$", "481": "(함박|햄버그|햄버거)(스테이크)?$", "489": "(닭|치킨)강정$",
    "679": "^(?!.*(로제|마라|크림)).*(찜닭|닭찜)$", "3081": "(닭볶음탕|닭도리탕)$", "250": "(제육볶음|두루치기)$", "2986": "^(?!.*고추장).*(돈육|돼지|돼지고기).*불고기$", "254": "(제육볶음|두루치기|(돈육|돼지|돼지고기|고추장).*불고기)$", "391": "(소고기|쇠고기|한우).*(?<![엿추간])장조림$", "3080": "^(?!.*(엿|고추|간)장조림).*(?<!계란|달걀|추리알)장조림$", "548": "(소|한우|쇠고기|소고기|버섯|뚝배기)불고기$", "711": "갈치.*구이$", "873": "^(?!.*데리야끼).*고등어.*구이$", "509": "^(?!.*데리야끼).*(고등어|삼치|임연수|갈치|가자미|생선|동태|코다리).*구이$",
    "454": "^(?!.*(크림|투움바|로제|카르보|오일|갈릭|해물)).*(스파게티|파스타)$", "935": "(단호박|호박|고구마).*(스프|수프)$",
    "3225": "잡채$", "877": "김자반$", "3181": "시금치.*(무침|나물)$", "768": "(취|참|비름|곤드레)나물(된장)?(무침|볶음)?$", "822": "(얼갈이|열무|배추|봄동|아욱).*(무침|나물)$", "807": "가지.*(볶음|나물|무침)$",
    "19": "^(?!.*호박).*버섯.*볶음$", "531": "(애호박|호박).*(볶음|나물)$", "2978": "감자.*조림$", "2987": "두부.*구이$", "3094": "(계란|달걀)찜$",
}
# 주재료 하나만 같은 무리의 것으로 바꿔도 되는 레시피: 삼치구이로 가자미를 굽고, 취나물 무침으로 참나물을 무친다. 여기에 없는 레시피는 이름의 주재료가 들어 있을 때만 쓴다
MAIN = {"3067": "배추", "818": "상추", "3579": "알배추", "509": "삼치", "768": "취나물", "822": "얼갈이배추", "19": "백일송이버섯"}
# 순서에는 나오는데 재료 글에 빠진 것
ADD = {"454": ["소금", "육수"], "2967": ["참기름", "고춧가루"], "3067": ["참기름"], "250": ["올리브오일"], "2986": ["식용유"]}
# 원본의 깨진 글자와 잘못 적은 글자. 뜻은 바꾸지 않는다
FIX = [(r"(?<=cm) \? (?=\d)", " × "), ("휑구", "헹구"), ("행구", "헹구"), ("얄게", "얇게"), ("마직막", "마지막"), ("마늘를", "마늘을"), ("담궈", "담가"), ("따끈해지 면", "따끈해지면"), ("요지를", "이쑤시개를"), ("족사를 때어", "족사를 떼어"), ("함박스테이를", "함박스테이크를"), 
       ("깍뚝썰기", "깍둑썰기"), ("브로컬리", "브로콜리"), ("셋팅", "세팅"), ("부추를 넣고$", "부추를 넣는다."), ("발라 구운다", "발라 굽는다"), ("졸았을 대", "졸았을 때"), ("입자있게", "입자 있게"), ("매실엑기스", "매실청"), ("매실농축액", "매실청"), ("(올리브유|올리브 오일)를", "올리브오일을"), ("올리브유|올리브 오일", "올리브오일"), ("들깨 가루와 넣어", "들깨가루를 넣어"), ("매실액", "매실청"), ("건고추", "건청양고추"), ("애느타리 ?버섯", "느타리버섯"), ("양송이 버섯", "양송이버섯"), ("저염(?=간장|국간장|된장)", ""), ("간마늘", "다진마늘"),
       (r"(씻은 배추는)", "씻은 얼갈이배추는"), ("얼갈이 배추", "얼갈이배추"), ("백일송이 버섯", "백일송이버섯")]
# 순서에 안 쓰는 재료, 무엇인지 알 수 없는 말을 풀어 쓴 것, 시판 육수와 소스에 들 수 있어 더 적는 표시
DROP = {"2987": ["쪽파", "간장"], "2978": ["식초"], "3094": ["소금"]}
CLEAR = {"3071": [("육수 재료를", "육수 재료(황태머리, 다시마, 표고버섯, 대파)를")], "271": [("^육수 재료를", "물에 육수 재료(다시마, 무, 대파, 양파, 마른고추, 멸치, 마늘, 청주)를")], "250": [("제거하고 된장육수에", "제거하고 된장육수(물에 푼 된장)에"), ("양념장을", "양념장(간장, 고추장, 고춧가루)을")],
         "3080": [("^한돈은 사태로 준비하여", "돼지고기는 사태로 준비하여"), ("끓으면 사태", "끓으면 돼지고기")], "3067": [("쌀뜨물과 육수를", "쌀뜨물(쌀 씻은 물)과 육수를")], "807": [("^고추장, 물엿", "다진 생강을 고추장, 물엿")]}
MORE = {"454": [5, 16], "935": [5, 6, 13, 16]}
# 재료 글에서 급식표의 19가지를 찾는 말. 장류와 기름처럼 섞여 드는 것도 넉넉히 넣어, 조금이라도 걸리면 그 레시피를 보여 주지 않는다
INSIDE = {
    1: "달걀|계란|메추리|마요네즈|지단|어묵|빵|바게트|바케트|파스타|스파게티", 2: "우유|크림|치즈|버터|요거트|요구르트|빵|바게트|바케트|카레", 3: "메밀", 4: "땅콩", 5: "콩|두부|된장|간장|고추장|쌈장|두유|유부|어묵|카레|굴소스|식용유|튀김기름|대두|마요네즈|크래미|노두유",
    6: "밀가루|간장|된장|고추장|쌈장|빵|국수|파스타|스파게티|푸실리|어묵|카레|굴소스|바게트|바케트|크래미|부침가루|노두유", 7: "고등어|어간장", 8: "게살|꽃게|크래미|맛살|어묵", 9: "새우|김치|어묵", 10: "돼지|햄|소시지|베이컨|한돈|돈육|카레",
    11: "복숭아", 12: "토마토|케첩|케찹|카레", 13: "와인|발사믹|매실|레몬|라임|유자|식초|간장|고추장|된장|어묵|굴소스|통조림|케첩|건조|건새우|말린|대추|김치|새우젓|정종|미림|맛술|물엿|올리고당|곤약", 14: "호두", 15: "닭|카레", 16: "소고기|쇠고기|소불고기|한우|다시다|등심|카레",
    17: "오징어|어묵", 18: r"조개|바지락|홍합|전복|굴소스|미더덕|가리비|굴\(", 19: r"잣[ (\d]"}
HEAD = re.compile(r"^(?:(?:주|부|필수|육수)? ?재료|1인분 기준|주재료|양념장?|육수|소스|숙성|밑간|고명|곁들임 ?채소|장식|볶음밥|소스소개|저나트륨 ?\S*(?:소스|양념)|양념간장|무침양념|소스소개저나트륨 무침양념|겉절이 양념|다시마 육수|된장국|백일송이버섯볶음|된장육수|갈치구이|고추장양념)(?:\s+|$)")
SAME = {"다진 생강": "생강", "청고추다진것": "청고추", "홍고추다진것": "홍고추", "토마토케첩": "케첩", "한돈": "돼지고기", "얼갈이 배추": "얼갈이배추", "부순 참깨": "통깨", "마른 표고버섯": "표고버섯", "건당면": "당면", "토막 낸 닭": "닭고기", "황설탕": "설탕", "콩기름": "식용유", "고운 고추가루": "고춧가루", "간 양파": "양파", "다진 홍고추": "홍고추", "다진 실파": "쪽파", "누룽지가루": "누룽지", "마른 새우": "건새우", "후춧가루": "후추", "다시멸치": "멸치", "국간장": "간장", "저염간장": "간장", "저염국간장": "간장", "저염된장": "된장", "다진마늘": "마늘", "다진 마늘": "마늘", "간마늘": "마늘", "다진생강": "생강", "생강즙": "생강", "다진 파": "대파", "파": "대파", "들깻가루": "들깨가루", "거피들깨가루": "들깨가루", "계란": "달걀",
        "흰후추": "후추", "표고버섯마른것": "표고버섯", "생표고버섯": "표고버섯", "건표고버섯": "표고버섯", "새송이벗서": "새송이버섯", "참깨": "통깨", "깨": "통깨", "깨소금": "통깨", "매실액": "매실청", "매실엑기스": "매실청", "매실농축액": "매실청", "닭 정육": "닭고기", "닭뼈": "닭뼈", "브로컬리": "브로콜리",
        "표고버섯 밑동": "표고버섯", "건미역": "미역", "애느타리버섯": "느타리버섯", "소불고기": "불고기용 소고기", "대두유": "식용유", "튀김기름": "식용유", "샐러리": "셀러리", "참취": "취나물", "덧밀가루": "밀가루", "닭고기살": "닭고기", "소": "소고기", "돼지고기살코기": "돼지고기", "쌀밥": "쌀", "찐 감자": "감자", "물전분": "녹말가루", "녹말": "녹말가루", "토마토페스트": "토마토 페이스트", "다진대파": "대파", "맛간장": "간장", "마른 고추": "마른고추", "양송이": "양송이버섯", "올리브유": "올리브오일"}
SPACED = {"구기자모듬장조림": "구기자 모듬 장조림", "애호박들깨볶음": "애호박 들깨볶음", "매실입은가지닭볶음탕": "매실 입은 가지 닭볶음탕", "닭고기채소스파게티": "닭고기 채소 스파게티", "소고기채소불고기": "소고기 채소 불고기"}   # 읽기 쉽게 띄어쓰기만 고친다
WATER = {"건표고버섯 불릴 물", "갈치구이", "고추장양념", "물", "쌀뜨물", "녹말물", "소금적당량", "후추적당량", "후추적당", "소금적당", "식용꽃", "마늘기름"}
# 장볼 때 AI에게 물을 것: 젠랭크 질문, 화면 주소(ask-이름.html), 부르는 이름, 어떤 재료나 음식 종류에서 보여 줄지
TOPICS = [
    ("food-kimchi-best-general", "kimchi", "김치", "김치$", "kimchi"), ("food-kimchi-best-general-3", "kkakdugi", "깍두기나 총각김치", "깍두기$", "kkakdugi"), ("food-kimchi-best-general-2", "white-kimchi", "백김치", "백김치$", "whitekimchi"),
    ("food-condiments-best-jang", "soy-sauce", "간장", "간장$", ""), ("food-condiments-best-jang-2", "gochujang", "된장이나 고추장", "(된장|고추장)$", ""), ("food-condiments-transactional-seasoning-dashi", "soup-stock", "코인육수", "(멸치|다시마)$", ""),
    ("food-condiments-best-pasta-sauce", "pasta-sauce", "파스타 소스", "(토마토소스|스파게티)$", "spaghetti creampasta"), ("food-condiments-best-salad-dressing", "salad-dressing", "샐러드 드레싱", "드레싱$", "salad"), ("food-instant-best-frozen-meal-2", "dumpling", "냉동만두", "만두$", "dumpling"),
    ("food-instant-best-frozen-meal-3", "frozen-food", "냉동식품", "", "cutlet chicken hotdog patty friedveg friedshrimp"), ("food-softdrinks-best-fruit-juice-2", "juice", "과일주스", "", "drink"), ("food-dairy-best-fermented-milk", "yogurt", "요구르트", "", "yogurt"),
    ("food-chocolate-best-jelly-candy", "jelly", "젤리", "", "jelly"), ("food-frozen-best-general", "ice-cream", "아이스크림", "", "icecream"), ("yakgwa-honey-cookie-brands", "yakgwa", "약과", "", "yakgwa"), ("supermarket-packaged-bread-brands", "bread", "빵", "", "bread cake"),
    ("food-instant-best-instant-rice", "instant-rice", "즉석밥", "", "rice whiterice")]

# 못 먹는 것을 넣어 물은 질문이 젠랭크에 따로 있는 것: 재료 번호, 질문, 창 제목, 답에서 확인한 주의
TOLD = {"supermarket-packaged-bread-brands": (6, "rice-flour-gluten-free-bread", "밀가루 없는 빵을 물었을 때", "쌀빵에도 밀 글루텐을 넣은 것이 있으니 원재료 이름을 확인하라는 답도 있었어요.")}


def foods(every=False):
    """바꿔 넣을 음식. 확인한 표에 있는 음식만 쓴다(every면 확인 전인 것도)."""
    out = []
    for name, c in table()["dishes"].items():
        if c["n"] >= TIMES and re.fullmatch("[가-힣]{2,8}", name) and (every or name in DISHES) and not re.search(r"^우유|추가|선택", name):
            out.append([name, kind_of(name), c["n"], {a: c[str(a)] for a in NAMES if c.get(str(a))}])
    return sorted(out, key=lambda x: -x[2])


def buy(text, title):
    """재료 글에서 이름만 뽑는다. 물과 소제목은 뺀다."""
    names, text = [], re.sub(r"<br>|\[[^\]]*분량\)?\]", " ", text)
    for part in re.split(r"[,\n•●:\]\[]|(?<=\))\s|(?<=[\dg])\s(?=[가-힣])", text):
        m = re.match(r"[\s\-]*([가-힣][가-힣 ]*)", part)
        if not m: continue
        name = m[1].strip()
        while (cut := HEAD.sub("", name).strip()) != name: name = cut
        name = SAME.get(name := re.sub(r"\s*적당량?$", "", name), name)
        if name and name not in WATER and name.replace(" ", "") != title and name not in names: names.append(name)
    return names


def recipes():
    """식약처 레시피를 번호로 찾는 표로 만든다."""
    R = {r["id"]: r for r in json.loads((RAW / "recipes.json").read_text(encoding="utf8"))}; out = {}
    for no, fits in RECIPES.items():
        r = R[no]; whole = r["parts"] + " " + " ".join(r["steps"]) + " "
        steps = [re.sub(r"\s+", " ", re.sub(r"^\d+\.\s*|(?<=\.)[a-z]$", "", s.strip())) for s in r["steps"]]
        for a, b in FIX + CLEAR.get(no, []): steps = [re.sub(a, b, s) for s in steps]
        steps = [s if s.endswith(".") else s + "." for s in steps]
        need = buy(r["parts"], r["name"].replace(" ", "")); need += [n for n in ADD.get(no, []) if n not in need]; need = [n for n in need if n not in DROP.get(no, [])]; whole += " ".join(need + steps)   # 바꾼 뒤의 말로도 든 것을 찾는다
        out[no] = {**({"main": MAIN[no]} if no in MAIN else {}), "name": SPACED.get(r["name"].strip(), r["name"].strip()), "fits": fits, "marks": [a for a, w in INSIDE.items() if a in MORE.get(no, []) or re.search(w, whole)], "buy": need, "steps": steps}
    return out


def used(foods):
    """앱에 나오는 음식마다 확인한 장볼 재료와 레시피 번호."""
    names = {i[0] for m in json.loads((HERE / "data" / "meals.json").read_text(encoding="utf8")) for i in m["items"]} | {f[0] for f in foods}
    return {n: {k: v for k, v in DISHES[n].items() if k != "kind"} for n in sorted(names & DISHES.keys())}


def asked(slug):
    """질문 하나의 가장 최근 답과, 받아 둔 모든 주를 더한 수."""
    rows = weeks()[slug]; last = max(rows); both = total([slug]); old = rows.get(str(date.fromisoformat(last) - timedelta(days=7)))   # 바로 앞 주가 있을 때만 견준다
    return {"slug": slug, "question": rows[last]["question"], "week": last, "models": rows[last]["models"], "names": rows[last]["names"], "answers": both["answers"], "weeks": both["weeks"], "from": both["from"], "allergy": both["allergy"], "said": both["said"],
            **({"added": [n for n in rows[last]["names"] if n not in old["names"]], "gone": [n for n in old["names"] if n not in rows[last]["names"]]} if old else {})}


def topics():
    out = []
    for slug, page, name, word, kinds in TOPICS:
        t = {"page": page, "name": name, "word": word, "kinds": kinds.split(), **asked(slug)}
        if slug in TOLD: t["need"], other, title, note = TOLD[slug]; t["told"] = {**asked(other), "title": title, "note": note}
        out.append(t)
    return out


def write(name, d): f = HERE / "data" / name; f.write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")), encoding="utf8"); return f.stat().st_size / 1024


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf8"); T = topics()
    if (RAW / "all").exists():
        F, D = foods(), table(); R = {no: {k: v for k, v in r.items() if k not in ("fits", "main")} for no, r in recipes().items()}
        out = {"roles": ROLE, "foods": F, "dishes": used(F), "recipes": R, "topics": T, "inside": INSIDE, "source": {"schools": D["schools"], "meals": D["meals"], "from": FROM, "to": last()}}
    else: out = {**json.loads((HERE / "data" / "eat.json").read_text(encoding="utf8")), "topics": T}   # 급식 원본이 없는 곳(GitHub Actions)에서는 음식과 레시피를 그대로 두고 젠랭크 숫자만 바꾼다
    size = write("eat.json", out); write("voice.json", {"groups": groups(), "all": total(list(weeks())), "topics": {t["page"]: {**{k: t[k] for k in ("name", "kinds", "answers", "allergy", "said", "slug", "week", "weeks")}, "added": t.get("added", []), "gone": t.get("gone", [])} for t in T}})   # 첫 화면이 쓰는 젠랭크 숫자
    print(f"음식 {len(out['foods'])}, 레시피 {len(out['recipes'])}, 질문 {len(T)}, {size:.0f}KB")
    if "--show" in sys.argv:
        for r in out["recipes"].values(): print(r["name"], [NAMES[a] for a in r["marks"]], r["buy"])
        for t in T: print(t["name"], t["names"], f"{t['allergy']}/{t['answers']}", t["weeks"])
