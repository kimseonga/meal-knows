"""젠랭크 답 원문을 주마다 센 표(data/weeks.json)를 만든다. 화면의 젠랭크 숫자는 모두 이 표에서 나온다.
사용: python weeks.py. 원문(data/raw)은 저장소에 올리지 않으므로, 원문이 없는 곳에서는 표에 있는 지난 주를 그대로 두고 새로 받은 주만 더한다.
{질문: {주: {question, models, answers, allergy, said, names}}}. allergy는 "알레르기"라는 말이 나온 답의 수, said는 알레르기라는 말 없이 재료 이름만 나온 답의 수(재료 번호마다), names는 둘 이상의 AI가 추천한 이름."""
import collections, json, re, sys
from common import HERE, RAW

FILE, ALLERGY = HERE / "data" / "weeks.json", re.compile("알레르기|알러지|allerg", re.I)
# 답에서 찾을 재료 이름. 한 글자 낱말은 다른 낱말의 일부(밀키트, 얼굴)를 세지 않게 앞뒤를 본다
WORDS = {k: re.compile(w) for k, w in {1: "달걀|계란", 2: "우유", 5: "대두|(?<![가-힣])콩(?!나물)", 6: "밀가루|통밀|(?<![가-힣])밀(?![가-힣])", 9: "새우", 10: "돼지고기", 12: "토마토", 13: "아황산", 15: "닭고기", 16: "쇠고기|소고기", 18: "조개"}.items()}
# 질문을 읽고 하나씩 나눈 것
PLAIN, CHILD = ["food-kimchi-best-general"], ["food-kimchi-best-general-2"]   # 같은 음식(김치)을 음식만 물은 질문과, 아이가 먹는다고 말한 질문
TOLD = ["rice-flour-gluten-free-bread", "food-dairy-best-lactose-free", "food-frozen-best-vegan"]   # 못 먹는 것을 말한 질문: 락토프리, 유당불내증, 밀가루


def count(d):
    """받은 답 한 주치를 센다."""
    texts, said = [r["response_text"] for r in d["responses"] if r["response_text"]], collections.Counter()
    for r in d["responses"]: said.update({e["name"] for e in r["entities"] if e["role"] == "answer"})
    return {"question": d["question"]["text"], "models": len(d["responses"]), "answers": len(texts), "allergy": sum(bool(ALLERGY.search(t)) for t in texts), "said": {str(k): n for k, w in WORDS.items() if (n := sum(bool(w.search(t)) and not ALLERGY.search(t) for t in texts))},
            "names": sorted({re.sub(r" \((?:식품 기업|Kurly)\)", "", n) for n, c in said.items() if c > 1})}


def weeks(): return json.loads(FILE.read_text(encoding="utf8")) if FILE.exists() else {}


def total(slugs):
    """여러 질문의 모든 주를 더한 수."""
    W = weeks(); rows = [(w, r) for s in slugs for w, r in W[s].items()]; when = sorted({w for w, _ in rows})
    return {"questions": len(slugs), "answers": sum(r["answers"] for _, r in rows), "allergy": sum(r["allergy"] for _, r in rows), "said": dict(sum((collections.Counter(r.get("said", {})) for _, r in rows), collections.Counter())), "weeks": len(when), "from": when[0], "week": when[-1]}


def groups():
    """음식만 물은 질문, 아이가 먹는다고 말한 질문, 못 먹는 것을 말한 질문의 합. 첫 질문을 화면에 보기로 보여 준다."""
    W = weeks()
    return [{**total(slugs), "slug": slugs[0], "question": W[slugs[0]][max(W[slugs[0]])]["question"]} for slugs in (PLAIN, CHILD, TOLD)]


def collect():
    W = weeks()
    for f in sorted(RAW.glob("*__*.json")):
        slug, week = f.stem.split("__"); W.setdefault(slug, {})[week] = count(json.loads(f.read_text(encoding="utf8")))
    FILE.write_text(json.dumps({s: dict(sorted(W[s].items())) for s in sorted(W)}, ensure_ascii=False, indent=0), encoding="utf8", newline="\n"); return W


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf8"); W = collect(); print(f"질문 {len(W)}, {FILE.stat().st_size / 1024:.0f}KB")
    for g in groups(): print(g, f"{100 * g['allergy'] / g['answers']:.0f}%")
