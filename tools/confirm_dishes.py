"""음식마다 그림, 장볼 재료, 레시피를 정해 둔 표(tools/dishes.json)를 관리한다. 앱에는 이 표에 있는 음식만 나온다.
사용: python confirm_dishes.py        표에 없는 새 음식과, 규칙이 짐작한 것을 보여 준다
      python confirm_dishes.py --add  본 뒤에 표에 더한다
      python confirm_dishes.py 어묵국=fishcakesoup 포도=purplegrape   이름을 정해 그림만 바꾼다. 규칙으로 한꺼번에 바꾸지 않는다
      그림이 없는 음식은 수박=name_fruit처럼 자리만 정하면 이름이 크게 나온다(name_rice soup kimchi fruit snack main side). 공통양념=none은 음식으로 쓰지 않는다
장볼 재료와 레시피를 고칠 때는 dishes.json의 그 줄을 직접 고친다. "818:상추→부추"는 818번 레시피에서 상추 대신 부추를 쓴다는 뜻이다."""
import json, subprocess, sys
from common import HERE
from eat_data import foods, recipes
from meal_kinds import DISHES, LABEL, NAME_ONLY, ROLE, TABLE, guess, name_only

NODE = r"C:\Program Files\nodejs\node.exe"


def waiting():
    """앱에 나올 만큼 자주 나왔지만 아직 확인하지 않은 음식."""
    meals = json.loads((HERE / "data" / "meals.json").read_text(encoding="utf8"))
    names = [i[0] for m in meals for i in m["items"]] + [f[0] for f in foods(every=True)]
    return draft({n: guess(n) or name_only(n) for n in dict.fromkeys(names) if n not in TABLE})


def draft(kinds):
    """음식과 그림에서 표 한 줄의 초안을 만든다."""
    if not kinds: return {}
    told = json.dumps({"names": kinds, "roles": ROLE, "recipes": list(recipes().items())}, ensure_ascii=False)
    got = json.loads(subprocess.run([NODE, str(HERE / "tools" / "guess_shopping.mjs")], input=told, capture_output=True, text=True, encoding="utf8", check=True).stdout)
    return {n: {"kind": k, **got[n]} for n, k in kinds.items()}


def save(rows):
    whole = sorted(rows.items(), key=lambda x: (x[1]["kind"] if x[1] else "~", x[0]))
    (HERE / "tools" / "dishes.json").write_text("{\n" + ",\n".join(f"{json.dumps(n, ensure_ascii=False)}: {json.dumps(r, ensure_ascii=False)}" for n, r in whole) + "\n}\n", encoding="utf8", newline="\n"); print("표를 고침")


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf8"); new = waiting()
    print(f"표에 있는 음식 {len(DISHES)}, 확인할 새 음식 {len(new)}", *[f"  {n} → {r['kind']} ({LABEL.get(r['kind'], '이름만')}), {'그대로 구입' if r['ready'] else ' '.join(r['buy'])}, 레시피 {r['recipes'] or '없음'}" for n, r in new.items()], sep="\n")
    change = dict(a.split("=") for a in sys.argv[1:] if "=" in a)
    if wrong := [f"{n}={k}" for n, k in change.items() if k != "none" and (k not in ROLE or n not in DISHES and n not in new)]: sys.exit(f"표에 없는 음식이거나 없는 그림: {wrong}")
    for n, k in change.items(): print(f"  {n}: {DISHES.get(n, new.get(n, {})).get('kind')} → {k}")
    fresh = {k: v for k, v in new.items() if "--add" in sys.argv}
    if change or fresh: save({**TABLE, **fresh, **{n: {**DISHES[n], "kind": k} for n, k in change.items() if n in DISHES and k != "none"}, **draft({n: k for n, k in change.items() if n in new and k != "none"}), **{n: None for n, k in change.items() if k == "none"}})
