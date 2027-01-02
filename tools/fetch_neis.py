"""나이스 교육정보 개방 포털을 부르는 공통 부분. fetch_all.py가 쓴다.
키는 환경 변수나 .env의 NEIS_API_KEY에서 읽고 출력하지 않는다."""
import functools, json, urllib.parse, urllib.request
from common import HERE, env_key

FROM, TO = "20260831", "20261224"
OFFICES = ["B10", "C10", "D10", "E10", "F10", "G10", "H10", "I10", "J10",
           "K10", "M10", "N10", "P10", "Q10", "R10", "S10", "T10"]


key = functools.cache(lambda: env_key("NEIS_API_KEY"))   # 받을 때만 읽는다


def call(ep, **p):
    p.update(KEY=key(), Type="json", pSize=1000)
    url = f"https://open.neis.go.kr/hub/{ep}?" + urllib.parse.urlencode(p)
    for n in range(3):
        try:
            d = json.load(urllib.request.urlopen(url, timeout=15))
            break
        except Exception as e:
            err = type(e).__name__
    else:
        return None, err
    if ep in d:
        return d[ep][1]["row"], "ok"
    return [], d.get("RESULT", {}).get("CODE", "?")
