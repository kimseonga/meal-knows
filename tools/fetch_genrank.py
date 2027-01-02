"""GenRank.com 답 원문을 받아 data/raw에 저장한다. 이미 받은 주는 다시 부르지 않는다.
사용: python fetch_genrank.py <질문 slug,slug,...> [--weeks 10]  (--weeks는 처음 받는 질문에서 몇 주를 거슬러 받을지)
키는 .env(GENRANK_API_KEY)에서 읽고 출력하지 않는다. 한도: 분당 30건, 일요일은 10건."""
import argparse, datetime as dt, functools, json, sys, time, urllib.error, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
from common import RAW, env_key
from weeks import collect, weeks as counted
API = "https://www.genrank.com/api/v2"
key = functools.cache(lambda: env_key("GENRANK_API_KEY"))


def get(path, **query):
    url = f"{API}{path}?{urllib.parse.urlencode({'language': 'ko', **query})}"
    for attempt in range(4):
        try:
            req = urllib.request.Request(url, headers={"Authorization": f"Bearer {key()}", "User-Agent": "no-school-lunch/0.1"})
            return json.loads(urllib.request.urlopen(req, timeout=25).read())
        except urllib.error.HTTPError as err:
            if err.code == 429 and attempt < 3: time.sleep(20); continue
            print(err.code, path, query, err.read().decode()[:160]); return None
        except OSError as err:                 # 인터넷이 잠깐 끊긴 때
            if attempt == 3: print(type(err).__name__, path); return None
            time.sleep(3)


def one(job):
    slug, week = job; data = get(f"/questions/{slug}/results", week=week)
    if data and data.get("responses"): (RAW / f"{slug}__{week}.json").write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8"); return "받음"
    return "실패"


def update(slugs, weeks=1):
    """질문마다 받아 둔 마지막 주 다음부터 가장 새 주까지 빠진 주만 받는다. (새로 받은 질문과 주, 받지 못한 것)을 돌려준다."""
    seen, jobs, W = {}, [], counted(); RAW.mkdir(parents=True, exist_ok=True)
    for i in range(0, len(slugs), 20):
        for r in (get("/questions/results", slugs=",".join(slugs[i:i + 20])) or {}).get("results", []): seen[r["question"]["slug"]] = r["week_start"]
    for slug in slugs:
        if slug not in seen: continue
        new, have = dt.date.fromisoformat(seen[slug]), sorted(W.get(slug, {}))
        oldest = dt.date.fromisoformat(have[-1]) if have else new - dt.timedelta(7 * weeks)
        while new > oldest: jobs.append((slug, str(new))); new -= dt.timedelta(7)
    with ThreadPoolExecutor(3) as pool: said = list(pool.map(one, jobs))
    collect()                                  # 받은 답을 주마다 센 표에 더한다
    return [j for j, r in zip(jobs, said) if r == "받음"], [s for s in slugs if s not in seen] + [f"{a} {b}" for (a, b), r in zip(jobs, said) if r != "받음"]


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf8"); ap = argparse.ArgumentParser(); ap.add_argument("slugs"); ap.add_argument("--weeks", type=int, default=10); a = ap.parse_args()
    got, bad = update(a.slugs.split(","), a.weeks); print("받음", got, "받지 못함", bad)
