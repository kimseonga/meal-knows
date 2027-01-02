"""매주 월요일에 한 번: 새 주의 AI 답을 받아 앱을 다시 만든다. 바뀐 것이 없으면 아무것도 하지 않는다.
사용: python weekly.py [--meals] [--again]
  받기   젠랭크는 빠진 주만, 급식은 28일치가 새로 쌓였을 때만(--meals는 바로) 받는다. 지난 자료는 다시 받지 않는다
  만들기 숫자와 질문을 다시 세고, 규칙과 데이터 점검을 통과해야 dist를 만든다. 하나라도 틀리면 앞의 자료로 되돌리고 멈춘다
  급식 원본이 없는 곳(GitHub Actions)에서는 젠랭크의 새 주만 받아 숫자를 바꾼다
  --again은 받은 것이 없어도 만들기와 점검을 한다"""
import datetime as dt, re, shutil, subprocess, sys, time
import fetch_all
from common import HERE, RAW
from fetch_genrank import update
from weeks import weeks

DATA, NODE = HERE / "data", shutil.which("node") or r"C:\Program Files\nodejs\node.exe"
TODO = DATA / "cache" / "unfinished"   # 새 자료를 받았는데 아직 앱을 못 만들었다는 표시. 다음에 돌릴 때 받을 것이 없어도 다시 만든다
MADE = ["eat.json", "kimchi.json", "kinds.json", "meals.json", "voice.json"]
FULL = (RAW / "all").exists()          # 급식 원본이 있는 컴퓨터인지. 없는 곳(GitHub Actions)에서는 젠랭크만 새로 받고 급식 숫자는 그대로 둔다


def run(*command):
    """프로그램 하나를 돌리고 마지막 줄을 보여 준다. 실패하면 거짓."""
    r = subprocess.run([str(c) for c in command], cwd=HERE, capture_output=True, encoding="utf8", errors="replace"); lines = (r.stdout + r.stderr).strip().splitlines()
    print("  ", command[1], "통과" if not r.returncode else "실패", "|", (lines[0] if re.search("check_rules|confirm", str(command[1])) else lines[-1])[:160] if lines else "", flush=True)
    if r.returncode: print("\n".join(lines[-15:]))
    return not r.returncode


def main():
    began = time.time(); (DATA / "cache").mkdir(parents=True, exist_ok=True); slugs = sorted(weeks()); got, bad = update(slugs); print(f"젠랭크 질문 {len(slugs)}개, 새로 받은 것 {len(got)}개", sorted({w for _, w in got}), flush=True)
    if got: TODO.touch()
    if bad: print("받지 못한 것:", bad); return 1            # 일부만 새것이면 주가 섞이므로 만들지 않는다. 다시 돌리면 빠진 것만 받는다
    day = lambda s: dt.datetime.strptime(s, "%Y%m%d"); waiting = (day(fetch_all.until()) - day(fetch_all.last())).days if FULL else 0; meals = waiting > 0 and ("--meals" in sys.argv or waiting >= 28)
    if meals:
        TODO.touch(); n = fetch_all.more(); print("급식", n, flush=True)
        if any(k not in ("받음", "이미 받음") for k in n): return 1
    elif FULL: print(f"급식은 {fetch_all.last()}까지 받아 둠, 새로 쌓인 날 {max(waiting, 0)}일(28일이 되면 받는다)")
    if not (TODO.exists() or "--again" in sys.argv): print("바뀐 것이 없어 그대로 둡니다"); return 0
    before = {f: (DATA / f).read_bytes() for f in MADE}; py = sys.executable
    steps = ([(py, "tools/pick_meals.py", "--relabel")] if meals else []) + [(py, "tools/eat_data.py")] + [(py, "tools/kimchi_facts.py")] * FULL + [(NODE, "tests/check_rules.mjs")] + [(py, "tests/check_data.py")] * FULL + [(NODE, "tools/build.mjs")]
    if not all(run(*s) for s in steps):
        for f, b in before.items(): (DATA / f).write_bytes(b)
        print("앞의 자료로 되돌렸습니다. dist는 바꾸지 않았습니다"); return 1
    TODO.unlink(missing_ok=True); FULL and run(py, "tools/confirm_dishes.py")                       # 그림을 확인해야 앱에 나오는 새 음식이 있으면 알려 준다
    print(f"끝, {time.time() - began:.0f}초"); return 0


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf8"); sys.exit(main())
