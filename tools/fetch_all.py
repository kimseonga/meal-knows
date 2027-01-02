"""전국 초등학교의 2학기 점심과 겨울 학사일정을 data/raw/all에 받는다. 받은 학교는 건너뛰므로 끊기면 다시 실행하면 된다.
사용: python fetch_all.py [새로 받을 최대 학교 수]. 이어 받기(more)는 weekly.py가 부른다. 지난 날은 한 번만 받는다.
화면에 필요한 칸만 남긴다. 한도나 인증 오류가 오면 바로 멈춘다."""
import datetime as dt, json, sys, time
from concurrent.futures import ThreadPoolExecutor
from fetch_neis import FROM, HERE, OFFICES, TO, call

OUT = HERE / "data" / "raw" / "all"
stop = []


def schools():
    out = []
    for o in OFFICES:
        for page in range(1, 10):
            rows, st = call("schoolInfo", ATPT_OFCDC_SC_CODE=o, SCHUL_KND_SC_NM="초등학교", pIndex=page)
            if rows is None or (not rows and st != "INFO-200"):
                sys.exit(f"학교 목록 실패 {o} {st}")
            out += rows
            if len(rows) < 1000:
                break
    keep = ("ATPT_OFCDC_SC_CODE", "SD_SCHUL_CODE", "SCHUL_NM", "LCTN_SC_NM", "ORG_RDNMA")
    return [{k: r.get(k) or "" for k in keep} for r in out]


def one(s):
    f = OUT / f'{s["ATPT_OFCDC_SC_CODE"]}_{s["SD_SCHUL_CODE"]}.json'
    if stop:
        return "멈춤"
    at = {"ATPT_OFCDC_SC_CODE": s["ATPT_OFCDC_SC_CODE"], "SD_SCHUL_CODE": s["SD_SCHUL_CODE"]}
    m, a = call("mealServiceDietInfo", **at, MMEAL_SC_CODE="2", MLSV_FROM_YMD=FROM, MLSV_TO_YMD=TO)
    d, b = call("SchoolSchedule", **at, AA_FROM_YMD="20261214", AA_TO_YMD="20270331")
    for st in (a, b):
        if st not in ("ok", "INFO-200"):
            if st.startswith(("INFO", "ERROR")):
                stop.append(st)
            return "실패 " + st
    f.write_text(json.dumps({"school": s, "meals": [{k: r[k] for k in ("MMEAL_SC_NM", "MLSV_YMD", "DDISH_NM")} for r in m],
                             "schedule": [[r["AA_YMD"], r["EVENT_NM"], r["SBTR_DD_SC_NM"]] for r in d]}, ensure_ascii=False), encoding="utf8")
    return "급식 있음" if m else "급식 없음"


def until():
    """급식일에서 7일이 지나면 자료가 더 바뀌지 않으므로 그날까지만 받는다."""
    return (dt.date.today() - dt.timedelta(7)).strftime("%Y%m%d")


def last():
    """모든 학교에서 받아 둔 마지막 날. 이어 받다가 끊겼으면 가장 이른 날."""
    return min((json.loads(f.read_text(encoding="utf8")).get("to", TO) for f in OUT.glob("*.json")), default=TO)


def more_one(job):
    f, end = job; d = json.loads(f.read_text(encoding="utf8")); have = d.get("to", TO)
    if have >= end: return "이미 받음"
    if stop: return "멈춤"
    s = d["school"]; start = (dt.datetime.strptime(have, "%Y%m%d") + dt.timedelta(1)).strftime("%Y%m%d")
    m, st = call("mealServiceDietInfo", ATPT_OFCDC_SC_CODE=s["ATPT_OFCDC_SC_CODE"], SD_SCHUL_CODE=s["SD_SCHUL_CODE"], MMEAL_SC_CODE="2", MLSV_FROM_YMD=start, MLSV_TO_YMD=end)
    if st not in ("ok", "INFO-200"):
        if st.startswith(("INFO", "ERROR")): stop.append(st)
        return "실패 " + st
    d["meals"] += [{k: r[k] for k in ("MMEAL_SC_NM", "MLSV_YMD", "DDISH_NM")} for r in m]; d["to"] = end
    f.write_text(json.dumps(d, ensure_ascii=False), encoding="utf8"); return "받음"


def more(limit=None):
    """받아 둔 날 다음부터 until()까지의 급식을 학교마다 이어 붙인다. 끊기면 다시 부르면 남은 학교만 받는다."""
    end, n = until(), {}
    with ThreadPoolExecutor(6) as ex:
        for r in ex.map(more_one, [(f, end) for f in sorted(OUT.glob("*.json"))[:limit]]): n[r] = n.get(r, 0) + 1
    return n


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf8")
    OUT.mkdir(parents=True, exist_ok=True)
    listed = OUT.parent / "schools.json"
    if listed.exists():
        S = json.loads(listed.read_text(encoding="utf8"))
    else:
        S = schools(); listed.write_text(json.dumps(S, ensure_ascii=False), encoding="utf8")
    have = {f.stem for f in OUT.glob("*.json")}
    left = [s for s in S if f'{s["ATPT_OFCDC_SC_CODE"]}_{s["SD_SCHUL_CODE"]}' not in have]
    todo, n, t = left[:int(sys.argv[1])] if len(sys.argv) > 1 else left, {}, time.time()
    print("전국", len(S), "받을 학교", len(todo), flush=True)
    with ThreadPoolExecutor(6) as ex:
        for i, r in enumerate(ex.map(one, todo), 1):
            n[r] = n.get(r, 0) + 1
            if i % 500 == 0:
                print(i, n, round(time.time() - t), "초", flush=True)
    print("끝", n, round(time.time() - t), "초", stop[:1])
