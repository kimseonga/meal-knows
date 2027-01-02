"""상황별 시험: 누가, 무엇을 적고, 어떤 순서로 누르고, 무엇이 고장 났고, 어떤 기기인지. 정답은 앱 코드를 쓰지 않고 자료에서 따로 계산한다.
사용: python tests/check_cases.py [찾을 말] [--part 1/2] [--engine webkit|firefox] [--list]. 한꺼번에 두 갈래까지만 돌린다"""
import hashlib, json, os, re, sys, time
from pathlib import Path
from playwright.sync_api import Error, sync_playwright
ROOT = Path(__file__).resolve().parents[1]; sys.path[:0] = [str(ROOT / "tools"), str(ROOT / "tests")]
from check_screen import LOOK, READY
from common import DIST, serve
read = lambda f: json.loads((ROOT / "data" / f).read_text(encoding="utf8"))
MEALS, EAT = read("meals.json"), read("eat.json"); FOODS = {f[0]: f for f in EAT["foods"]}
NAMES = dict(enumerate("달걀 우유 메밀 땅콩 콩 밀 고등어 게 새우 돼지고기 복숭아 토마토 아황산류 호두 닭고기 쇠고기 오징어 조개류 잣".split(), 1)); NUMBER = {v: k for k, v in NAMES.items()}
CASES, FONTS = [], ROOT / "data" / "cache" / "fonts"; FONTS.mkdir(parents=True, exist_ok=True)
def case(name, **how): return lambda fn: CASES.append((name, how, fn)) or fn


class Person:
    """화면을 쓰는 사람 하나. 새 브라우저로 시작하고, 이상한 것은 bad에 적는다."""
    def __init__(self, browser, url, how):
        how = dict(how); init, route = how.pop("init", None), how.pop("route", None); how.setdefault("viewport", {"width": 390, "height": 844})
        self.c = browser.new_context(locale="ko-KR", **how); self.url, self.bad, self.errors = url, [], []
        if init: self.c.add_init_script(init)
        self.c.route(re.compile("fonts.g|jsdelivr"), self.font); self.p = self.c.new_page(); self.p.set_default_timeout(6000); self.p.on("pageerror", lambda e: self.errors.append(str(e)))
        if route: self.p.route(route, lambda r: r.abort())
    fonts = {}                          # 글꼴은 인터넷에서 한 번만 받아 data/cache/fonts에 두고, 나누어 돌리는 시험이 모두 함께 쓴다
    def font(self, r):
        key = r.request.url; f = FONTS / f"{hashlib.sha1(key.encode()).hexdigest()}"
        try:
            if key not in self.fonts and f.exists(): head, _, body = f.read_bytes().partition(b"\n"); self.fonts[key] = {"status": 200, "headers": json.loads(head), "body": body}
            if key not in self.fonts:
                got = r.fetch(); self.fonts[key] = {"status": got.status, "headers": {k: v for k, v in got.headers.items() if k in ("content-type", "access-control-allow-origin")}, "body": got.body()}
                if got.ok: new = f.with_suffix(f".{os.getpid()}"); new.write_bytes(json.dumps(self.fonts[key]["headers"]).encode() + b"\n" + self.fonts[key]["body"]); new.replace(f)
            r.fulfill(**self.fonts[key])
        except Error: pass              # 글꼴이 오기 전에 창을 닫은 경우
    def ok(self, right, why): right or self.bad.append(why); return right
    def ready(self): self.p.wait_for_function(READY)
    def open(self, page="", wait=True): self.p.goto(self.url + page); wait and self.ready()
    def look(self, where): self.p.wait_for_function("document.getAnimations().every(a=>a.playState!='running')"); self.bad += [f"{where}: {x}" for x in self.p.evaluate(LOOK)]
    def pick(self, *names):
        if any(self.p.locator(f'[data-no="{NUMBER.get(n, n)}"]').count() == 0 for n in names): self.p.click("[data-do=more]")
        for n in names: self.p.click(f'[data-no="{NUMBER.get(n, n)}"]')
    def write(self, text): self.p.locator(".picker input").count() or self.p.click("[data-do=more]"); self.p.fill(".picker input", text); self.p.keyboard.press("Enter")
    def dishes(self): return [x.replace("\n", "") for x in self.p.locator(".cell > b, .cell > button > b").all_inner_texts()]
    def meal(self):
        got = self.dishes(); found = [m for m in MEALS if [i[0] for i in m["items"]] == got]
        return found[0] if self.ok(found, f"급식판이 원본에 없음 {got}") else None
    def should(self, meal, no): return [i[0] for i in meal["items"] if any((NUMBER.get(n) in i[1]) if n in NUMBER else (re.search({'버섯': '버섯|표고|느타리|팽이'}.get(n, re.escape(n)), i[0]) if len(n) > 1 else i[0].endswith(n)) for n in no)]
    def home_right(self, no):
        """급식판의 빼세요가 원본의 표시와 같은지."""
        m = self.meal(); out = [x.replace("\n", "") for x in self.p.locator(".cell.out > b").all_inner_texts()]
        if m: self.ok(out == self.should(m, no), f"{no}: 뺀 것 {out}, 맞는 것 {self.should(m, no)}")
        return m
    def to_eat(self): self.p.click("[data-do=eat]"); self.p.wait_for_url(re.compile("eat[.]html")); self.ready()
    def next_with_out(self, tries=60):
        for _ in range(tries):
            if self.p.locator(".out").count(): return
            self.p.click("[data-do=other]")
    def fill(self, no, nth=0):
        """빈칸을 모두 채우면서, 권하는 음식마다 전국 급식에서의 표시 비율을 직접 센다."""
        for _ in range(8):
            if not self.p.locator(".blank").count(): break
            offers = [x.replace("\n", "") for x in self.p.locator(".picks b").all_inner_texts()]
            if not self.ok(offers, "권하는 음식이 없음"): break
            for f in offers:
                for n in no:
                    if n in NUMBER: self.ok(FOODS[f][3].get(str(NUMBER[n]), 0) / FOODS[f][2] <= .02, f"{n}: {f}을 권함")
                    self.ok(n not in f, f"{n}: 이름에 든 {f}을 권함")
            b = self.p.locator(".picks button"); b.nth(min(nth, b.count() - 1)).click()
        self.ok(not self.p.locator(".blank").count(), "다 채워지지 않음")
    def shop(self, no):
        self.p.click("[data-tab=buy]"); names = self.p.locator("[data-have]").all_inner_texts(); self.ok(names and all(names), "장볼 것이 비어 있음"); self.look("장볼 것")
        for n in no: self.ok(n not in names, f"{n}: 장볼 것에 들어 있음")
        for i in range(self.p.locator("[data-ask]").count()):
            b = self.p.locator("[data-ask]").nth(i); b.get_attribute("aria-expanded") == "true" or b.click(); t = self.p.locator(".talk .phrase").inner_text(); self.look("AI 질문")
            for n in no: self.ok(n in t, f"물을 문장에 {n} 없음: {t}")
            self.ok(self.p.locator('.from a[href^="https://www.genrank.com/ko-kr/q/"]').count() >= 1, "젠랭크 출처 링크 없음")
    def cook(self, no):
        if not self.p.locator("[data-tab=cook]").count():   # 만들 음식이 없을 때만 없어야 한다: 모두 맨밥이거나 그대로 구입하는 것
            self.p.click("[data-tab=buy]"); ready = self.p.locator("dt", has_text="그대로 구입").locator("+ dd").locator("[data-have]").all_inner_texts(); skipped = [x.replace("\n", "") for x in self.p.locator(".cell.blank b").all_inner_texts()]   # 비워 둔 칸의 음식은 만들지 않는다
            left = [d for d in self.dishes() if d not in ready and d not in skipped and not d.endswith("밥")]
            self.ok(not left, f"만들 음식 {left}이 있는데 만드는 순서 탭이 없음"); return
        self.p.click("[data-tab=cook]"); self.p.evaluate("document.querySelectorAll('details').forEach(d=>d.open=true)"); self.look("만드는 순서")
        for d in self.p.locator("details").all():
            steps = d.locator("ol").all_inner_texts()
            if steps:
                whole = d.inner_text()
                for n in no: self.ok(not re.search({"달걀": "달걀|계란|메추리", "우유": "우유|치즈|버터|크림", "밀": "밀가루|간장|된장|고추장|빵", "콩": "두부|간장|된장|고추장|콩", "쇠고기": "쇠고기|소고기", "게": "게살|꽃게|크래미", "잣": r"잣[ ,]", "조개류": "조개|바지락|홍합|굴소스", "아황산류": "와인|매실|식초"}.get(n, n), whole), f"{n}이 든 레시피: {whole[:60]}")
            else: self.ok(d.locator(".phrase").count() == 1, "레시피도 물을 문장도 없음")
    def whole(self, no, nth=0):
        """고르기부터 만드는 순서까지 끝까지 간다."""
        self.home_right(no); self.look("첫 화면"); self.next_with_out(); m = self.home_right(no); self.to_eat(); got = self.dishes(); self.ok(m and [x for x in got] == [i[0] for i in m["items"]], f"다음 화면의 급식이 다름 {got}")
        self.look("다음 화면"); self.fill(no, nth); self.shop(no); self.cook(no)


# 1. 누가 쓰는가: 재료 하나씩 19명, 함께 고른 사람들
for n in NAMES.values(): case(f"하나: {n}")(lambda u, n=n: (u.open(), u.pick(n), u.whole([n])))
for who in ["달걀 우유", "우유 콩", "밀 달걀 우유", "새우 게", "새우 게 오징어 조개류", "땅콩 호두 잣", "돼지고기", "돼지고기 쇠고기 닭고기", "콩 밀", "달걀 우유 콩 밀 땅콩", "메밀 땅콩", "복숭아 토마토", "고등어 새우 게", "아황산류 밀", "새우 돼지고기", "달걀 땅콩 새우", " ".join(NAMES.values())]:
    case(f"함께: {who}")(lambda u, no=who.split(): (u.open(), u.pick(*no), u.whole(no, 1)))
# 2. 무엇을 적는가: 적은 말, 그 뜻
for text, no in {"계란": ["달걀"], "치즈": ["우유"], "갑각류": ["게", "새우"], "새우알레르기": ["새우"], "우유는 못 먹어요": ["우유"], "밀가루": ["밀"], "소고기": ["쇠고기"], "두부": ["콩"], "꽃게": ["게"], "오이": ["오이"], "가지": ["가지"], "버섯, 오이": ["버섯", "오이"], "당근 새우": ["당근", "새우"], "배": ["배"], "  김치  ": ["김치"], "shrimp": ["새우"], "굴": ["조개류"], "카레/짜장": ["카레", "짜장"], "오이오이오이오이오이오이오이": ["오이오이오이오이오이"]}.items():
    case(f"적기: {text!r}")(lambda u, text=text, no=no: (u.open(), u.write(text), u.ok(u.p.locator(".chip[aria-pressed=true]").all_inner_texts() == no or set(u.p.locator(".chip[aria-pressed=true]").all_inner_texts()) == set(no), f"고른 것 {u.p.locator('.chip[aria-pressed=true]').all_inner_texts()}"), u.whole(no) if len(no[0]) < 9 else u.home_right(no)))
for text in ["", "   ", "123", "pizza", "🍤", "<img src=x onerror=alert(1)>"]:
    case(f"적기(글자 아님): {text!r}")(lambda u, text=text: (u.open(), u.write(text), u.ok(u.p.locator(".chip[aria-pressed=true]").count() == 0, "엉뚱한 것이 들어감"), u.home_right([]), u.look("첫 화면")))


# 3. 어떤 순서로 누르는가
@case("아무것도 안 고르고 바로 먹기")
def _(u): u.open(); u.home_right([]); u.to_eat(); u.ok(not u.p.locator("[data-tab=fill]").count(), "뺄 것이 없는데 빈칸 채우기가 있음"); u.shop([]); u.cook([])
@case("고르고 바로 풀기")
def _(u): u.open(); u.pick("새우"); u.pick("새우"); u.home_right([]); u.ok(not u.p.locator(".paste .phrase, [data-do=send]").count(), "고른 것이 없는데 물을 문장이나 보내기가 남음"); u.ok("여기로 떨어져요" in u.p.inner_text(".floor"), "바닥에 떨어진 음식이 남음")
@case("다른 급식을 179번 보기")
def _(u):
    u.open(); u.pick("새우"); seen = set()
    for _ in range(179): u.p.click("[data-do=other]"); seen.add(tuple(u.dishes()))
    u.ok(len(seen) == len(MEALS) - 1, f"{len(seen)}가지만 나옴"); u.home_right(["새우"])
@case("고른 것이 있으면 다른 급식을 볼 때마다 음식이 떨어진다")
def _(u):
    for n in ("새우", "달걀", "우유"):
        u.open(); u.pick(n); still(u); seen = 0
        for i in range(8):
            few = "더 많은" in u.p.inner_text("[data-do=other]"); u.p.click("[data-do=other]"); seen += fell(u)   # 먹을 것이 거의 안 남은 급식에서는 뺄 것이 가장 적은 급식을 보여 주므로 떨어지는 음식이 없을 수 있다
            u.ok(u.p.locator(".fly").count() == fell(u) and (few or fell(u) > 0), f"{n} {i + 1}번째: 떨어지는 음식이 없음"); u.home_right([n]); still(u)
        u.ok(seen, f"{n}: 여덟 번 넘기는 동안 떨어진 음식이 없음"); u.pick(n)
@case("빈칸을 모두 비워 두기")
def _(u):
    u.open(); u.pick("새우"); u.next_with_out(); u.to_eat(); n = u.p.locator(".blank").count()
    for _ in range(n): u.p.click("[data-do=skip]")
    u.ok(u.p.locator(".blank").count() == n and u.p.get_attribute("[data-tab=buy]", "aria-selected") == "true", "장볼 것으로 안 감"); u.shop(["새우"]); u.cook(["새우"])
@case("채운 음식을 다시 바꾸기")
def _(u):
    u.open(); u.pick("새우"); u.next_with_out(); u.to_eat(); u.fill(["새우"]); old = u.dishes(); u.p.locator(".new button").first.click(); u.look("다시 고르기"); u.p.locator(".picks button").last.click(); u.ok(u.dishes() != old, "안 바뀜"); u.shop(["새우"])
@case("다른 음식 보기를 계속 누르기")
def _(u):
    u.open(); u.pick("밀"); u.next_with_out(); u.to_eat()
    for _ in range(40):
        if not u.p.locator("[data-do=turn]").count(): break
        u.p.click("[data-do=turn]"); u.ok(u.p.locator(".picks button").count(), "권하는 음식이 떨어짐")
    u.fill(["밀"])
@case("채운 뒤 돌아가 재료를 바꾸고 다시 오기")
def _(u): u.open(); u.pick("새우"); u.next_with_out(); u.to_eat(); u.fill(["새우"]); u.p.click("nav a"); u.ready(); u.pick("새우", "우유"); u.next_with_out(); u.home_right(["우유"]); u.to_eat(); u.fill(["우유"]); u.shop(["우유"]); u.cook(["우유"])
@case("브라우저의 뒤로와 앞으로")
def _(u): u.open(); u.pick("새우"); u.next_with_out(); m = u.dishes(); u.to_eat(); u.fill(["새우"]); f = u.dishes(); u.p.go_back(); u.ready(); u.ok(u.dishes() == m, "뒤로 가면 급식이 다름"); u.p.go_forward(); u.ready(); u.ok(u.dishes() == f, "앞으로 가면 채운 것을 잊음")
@case("장볼 것을 지우고 새로 고침")
def _(u):
    u.open(); u.pick("새우"); u.to_eat(); u.fill(["새우"]) if u.p.locator(".blank").count() else None; u.p.click("[data-tab=buy]"); b = u.p.locator("[data-have]"); b.first.click(); b.last.click(); n = u.p.locator("[data-have][aria-pressed=true]").count(); u.p.reload(); u.ready(); u.ok(u.p.locator("[data-have][aria-pressed=true]").count() == n > 0, "지운 것을 잊음")
@case("장볼 것을 모두 지우고 보내기", permissions=["clipboard-read", "clipboard-write"])
def _(u):
    u.open(); u.to_eat()
    while u.p.locator("[data-have][aria-pressed=false]").count(): u.p.locator("[data-have][aria-pressed=false]").first.click()
    u.p.click("[data-do=send]"); u.p.wait_for_selector(".sent:not(:empty)"); u.ok("장볼 것: 없음" in u.p.evaluate("navigator.clipboard.readText()"), "없음이라고 안 적음")
@case("주소로 바로 들어오기: 오늘 먹을 것")
def _(u): u.open("eat.html"); u.meal(); u.shop([]); u.cook([])
@case("주소로 바로 들어오기: 김치", permissions=["clipboard-read", "clipboard-write"])
def _(u): u.open("kimchi.html"); u.look("김치"); u.pick("새우"); u.p.click("[data-do=copy]"); u.p.wait_for_selector(".done:not(:empty)"); u.ok("새우" in u.p.evaluate("navigator.clipboard.readText()"), "복사 안 됨"); u.p.click("nav a"); u.ready(); u.meal()
@case("아주 빠르게 여러 번 누르기")
def _(u): u.open(); u.p.evaluate("for(let i=0;i<41;i++)document.querySelector('[data-no=\"9\"]').click();for(let i=0;i<30;i++)document.querySelector('[data-do=other]').click()"); u.home_right(["새우"]); u.look("첫 화면")
@case("두 창에서 함께 쓰기")
def _(u): u.open(); u.pick("새우"); q = u.c.new_page(); q.goto(u.url); q.wait_for_function(READY); u.ok(q.get_attribute('[data-no="9"]', "aria-pressed") == "true", "새 창에서 고른 것을 모름"); q.click('[data-no="1"]'); u.p.reload(); u.ready(); u.home_right(["새우", "달걀"])
@case("다음 날 다시 열기")
def _(u): u.p.clock.install(time="2027-01-05T10:00:00+09:00"); u.open(); u.pick("밀"); a = u.dishes(); u.p.clock.set_fixed_time("2027-01-06T10:00:00+09:00"); u.p.reload(); u.ready(); u.ok(u.dishes() != a, "날이 바뀌어도 급식이 같음"); u.home_right(["밀"])
@case("키보드로만 쓰기")
def _(u):
    u.open()
    for _ in range(12):
        u.p.keyboard.press("Tab")
        if u.p.evaluate("document.activeElement.dataset.no") == "9": break
    u.p.keyboard.press("Space"); u.home_right(["새우"]); u.ok(u.p.evaluate("document.activeElement.dataset.no") == "9", "누른 뒤 자리를 잃음"); u.next_with_out(); u.p.focus("[data-do=eat]"); u.p.keyboard.press("Enter"); u.p.wait_for_url(re.compile("eat[.]html")); u.ready(); u.p.focus(".picks button"); u.p.keyboard.press("Enter"); u.ok(u.p.locator(".new").count() == 1, "키보드로 안 채워짐")
@case("밀을 고르면 빵 두 답")
def _(u): u.open(); u.pick("밀"); u.to_eat(); u.fill(["밀"]); u.p.click("[data-tab=buy]"); q = u.p.locator("[data-ask=supermarket-packaged-bread-brands]"); q.get_attribute("aria-expanded") == "true" or q.click(); u.ok(u.p.locator(".talk").count() == 2, "두 답이 안 나옴"); u.look("빵")

# 질문 화면, 재료 화면, 첫 화면의 AI 부분
VOICE, PAGES = read("voice.json"), [f"ask-{t['page']}.html" if t["page"] != "kimchi" else "kimchi.html" for t in EAT["topics"]]
AVOID = dict(zip(NAMES, "egg milk buckwheat peanut soybean wheat mackerel crab shrimp pork peach tomato sulfite walnut chicken beef squid shellfish pine-nut".split()))
@case("AI에게 묻는 방법 세 가지를 누르기: 켜진 점과 글이 자료와 같다")
def _(u):
    u.open()
    for i in (1, 2, 0):
        u.p.click(f'[data-how="{i}"]'); g = VOICE["groups"][i]; u.look(f"묻는 방법 {i}")
        if i == 1:      # 아이가 먹는다고 말하기: 아이스크림과 백김치를 나란히 보여 준다
            ice = VOICE["topics"]["ice-cream"]; got = [(d.locator(".dots .on").count(), d.locator(".dots i").count(), d.locator("b").inner_text()) for d in u.p.locator(".pair > div").all()]; u.ok(got == [(x["allergy"], x["answers"], f"{x['answers']}개 중 {x['allergy']}개") for x in (ice, g)], f"나란히 둔 점이 자료와 다름 {got}"); u.ok([a.get_attribute("href").split("/")[-1] for a in u.p.locator(".voice .from a").all()] == [ice["slug"], g["slug"]], "질문 링크가 다름"); continue
        t = u.p.inner_text(".result")
        u.ok(u.p.locator(".voice .dots .on").count() == g["allergy"] and u.p.locator(".voice .dots i").count() == g["answers"] and f"{g['answers']}개 중 {g['allergy']}개" in t and u.p.get_attribute(".voice .from a", "href").endswith("/" + g["slug"]), f"켜진 점 {u.p.locator('.dots .on').count()}, 글 {t}"); u.ok(u.c.browser.browser_type.name == "webkit" or u.p.evaluate("document.activeElement.dataset.how") == str(i), "누른 뒤 자리를 잃음")   # 사파리는 버튼을 눌러도 자리가 버튼으로 가지 않는다
@case("첫 화면에서 물을 문장 복사하고 질문 화면으로 가기", permissions=["clipboard-read", "clipboard-write"])
def _(u):
    u.open(); u.pick("새우", "달걀"); u.p.click(".paste [data-do=copy]"); u.p.wait_for_selector(".paste .done:not(:empty)"); t = u.p.evaluate("navigator.clipboard.readText()"); u.ok("새우, 달걀 알레르기가 있어" in t, f"복사한 글 {t}")
    for _ in range(40):
        if u.p.locator(".act a.go").count(): break
        u.p.click("[data-do=other]")
    u.p.click(".act a.go"); u.ready(); u.ok(u.p.locator(".chip[aria-pressed=true]").all_inner_texts() and "새우" in u.p.inner_text(".mine .phrase"), "고른 것이 질문 화면으로 안 감"); u.look("질문 화면")
@case("급식 30끼: 물을 음식이 급식판에 나온 음식이다")
def _(u):
    u.open(); u.pick("새우", "우유"); by = {("kimchi.html" if p == "kimchi" else f"ask-{p}.html"): t for p, t in VOICE["topics"].items()}; seen = 0
    for _ in range(30):
        m = u.meal(); out = u.should(m, ["새우", "우유"]); go = u.p.locator(".act a.go"); fact = u.p.locator(".say .fact"); u.ok(go.count() == fact.count(), "AI의 답과 질문 링크가 따로 나옴")
        if go.count(): seen += 1; t = by[go.get_attribute("href")]; u.ok(any(i[2] in t["kinds"] and i[0] in out for i in m["items"]), f"{t['name']}은 떨어진 음식이 아님"); u.ok(f"답 {t['answers']}개 중" in fact.inner_text() and f"{t['allergy']}개" in fact.inner_text() and fact.locator("a").get_attribute("href").endswith("/" + t["slug"]), f"AI의 답이 자료와 다름 {fact.inner_text()}")
        u.p.click("[data-do=other]")
    u.ok(seen > 5, f"AI의 답이 {seen}번만 나옴")
@case("장 보러 가기 전에 찾는 음식 17가지가 모두 열린다")
def _(u):
    u.open(); to = [a.get_attribute("href") for a in u.p.locator(".shop li a:not(.src)").all()]; u.ok(sorted(to) == sorted(PAGES), f"질문 화면과 다름 {to}"); n = sum(bool(t["added"] or t["gone"]) and t["week"] == max(x["week"] for x in VOICE["topics"].values()) for t in VOICE["topics"].values()); u.ok(f"음식 {n}가지" in u.p.inner_text(".shop"), "바뀐 수가 자료와 다름"); u.ok(u.p.locator(".shop .moved li").count() == min(n, 3) and all("이름:" in x and s.is_visible() and float(s.evaluate("e=>getComputedStyle(e).opacity")) == 1 for s in u.p.locator(".shop .moved span").all() for x in [s.inner_text()]), "달라진 추천 세 가지가 안 보임"); u.ok(all(a.get_attribute("href").split("/")[-1] in {t["slug"] for t in VOICE["topics"].values()} for a in u.p.locator(".shop .src").all()), "답 보기 주소가 자료에 없음"); u.p.locator(".shop li a:not(.src)").nth(3).click(); u.ready(); u.look("질문 화면")
@case("AI가 추천한 제품을 담고, 빼고, 보내기", permissions=["clipboard-read", "clipboard-write"])
def _(u):
    u.open(); u.pick("새우"); u.next_with_out(); u.to_eat(); u.fill(["새우"]); u.p.click("[data-tab=buy]")
    for i in range(u.p.locator("[data-ask]").count()):
        b = u.p.locator("[data-ask]").nth(i); b.get_attribute("aria-expanded") == "true" or b.click()
        if u.p.locator(".answer [data-brand]").count(): break
    else: return
    q = u.p.locator(".answer [data-brand]").first; name = q.inner_text(); q.click(); u.ok(u.p.locator("dd [data-brand]").count() == 1, "담기지 않음"); u.look("담은 뒤"); u.p.reload(); u.ready(); u.ok(name in u.p.inner_text("dl"), "새로 고치면 담은 것을 잊음")
    u.p.click("[data-do=send]"); u.p.wait_for_selector(".sent:not(:empty)"); t = u.p.evaluate("navigator.clipboard.readText()"); u.ok(f"포장을 확인할 제품: {name}" in t and "새우는 못 먹어요" in t, f"보낸 글 {t}"); u.p.locator("dd [data-brand]").click(); u.ok(not u.p.locator("dd [data-brand]").count(), "빠지지 않음")
@case("친구에게 알려 주기", has_touch=True, is_mobile=True, init="window.shared=[];navigator.share=d=>{shared.push(d.text);return Promise.resolve()};")
def _(u): u.open(); u.p.click("[data-do=tell]"); u.p.wait_for_function("shared.length"); t = u.p.evaluate("shared[0]"); u.ok(all(re.search(rf"{g['answers']}개 중 {g['allergy']}개", t) for g in (VOICE["topics"]["ice-cream"], VOICE["groups"][1])) and u.url in t, f"보낸 글 {t}")
@case("질문 화면에서 못 먹는 것을 바꾸기", permissions=["clipboard-read", "clipboard-write"])
def _(u):
    u.open("ask-dumpling.html"); u.ok(not u.p.locator(".chip[aria-pressed=true]").count(), "누르지 않은 것이 골라져 있음"); first = u.p.locator(".chip").first.inner_text(); u.p.locator(".chip").first.click(); u.p.locator(".chip").first.click(); u.ok(u.p.locator("[data-do=copy]").is_disabled(), "고른 것이 없는데 복사할 수 있음"); u.look("고른 것 없음"); u.p.click('.chip[data-no="9"]'); u.p.click('.chip[data-no="6"]'); u.p.click("[data-do=copy]"); u.p.wait_for_selector(".done:not(:empty)"); t = u.p.evaluate("navigator.clipboard.readText()"); u.ok("새우" in t and "밀" in t and first not in t.replace("새우", "").replace("밀", ""), f"복사한 글 {t}")
    u.p.click("nav a"); u.ready(); u.home_right(["새우", "밀"])
for i in range(4): case(f"질문 화면 {i + 1}/4: 모양, 링크, 숫자")(lambda u, mine=PAGES[i::4]: [(u.open(f), u.look(f), u.ok(u.p.locator('.from a[href^="https://www.genrank.com/ko-kr/q/"]').count() >= 1, f"{f} 출처 없음")) for f in mine])
for i in range(4):
    @case(f"재료 화면 {i + 1}/4: 숫자가 자료와 같고, 누르면 그 재료를 뺀 급식이 나온다")
    def _(u, mine=list(AVOID)[i::4]):
        for k in mine:
            u.open(f"no-{AVOID[k]}.html"); u.look(NAMES[k])
            for li in u.p.locator(".less li", has_text="100번 중").all():
                n, said = li.locator("b").inner_text(), re.findall(r"\d+", li.locator("span").inner_text())
                if n in FOODS: f = FOODS[n]; u.ok(abs(int(said[1]) - 100 * f[3].get(str(k), 0) / f[2]) <= .51, f"{NAMES[k]} {n} {said}")
            u.p.click(".act .main"); u.ready(); u.home_right([NAMES[k]]); u.ok("#" not in u.p.url, "주소에 고른 것이 남음"); u.p.evaluate("localStorage.clear()")
@case("재료 화면에서 와서 고른 것을 풀고 새로 고침")
def _(u): u.open("no-shrimp.html"); u.p.click(".act .main"); u.ready(); u.pick("새우"); u.p.reload(); u.ready(); u.home_right([])

# 떨어지는 급식판: 담은 음식, 떨어진 음식, 숫자를 급식표의 횟수와 견준다. 정답은 names.json의 비율에서 따로 센다
BOOK, ASKED, FILE = read("names.json"), read("asked.json")["answers"], AVOID
RISE = lambda name, no: max([(BOOK[name][1].get(str(NUMBER[n]), 0), n) for n in no], default=(0, ""))
def plate(u): return [x.replace("\n", "") for x in u.p.locator(".cell.well b").all_inner_texts()]
def fell(u): return u.p.locator(".floor [data-fell]").count()
def still(u): u.p.wait_for_function("!document.querySelector('.fly')&&document.getAnimations().every(a=>a.playState!='running')")
def poured(u): u.p.wait_for_function("document.querySelector('.say h2').textContent.includes('추천을 물은')", timeout=20000); still(u)
@case("못 먹는 것을 누르면 그 음식만 급식판에서 떨어져 바닥에 남는다")
def _(u):
    u.open(); u.p.click("[data-do=more]")
    for k, n in NAMES.items():
        u.p.click(f'.chip[data-no="{k}"]'); m = u.home_right([n]); out = u.should(m, [n]); u.ok(fell(u) == len(out), f"{n}: 바닥에 {fell(u)}개, 맞는 수 {len(out)}"); u.ok(u.p.locator(".cell.out img").count() == 0, "떨어진 음식의 그림이 칸에 남음"); still(u); u.look(n); u.p.click(f'.chip[data-no="{k}"]')
@case("움직이는 도중에 다른 것을 눌러도 끝이 맞다")
def _(u):
    u.open(); u.pick("새우"); u.pick("우유"); u.p.click("[data-way=ai]"); u.p.wait_for_timeout(700); u.p.click("[data-way=meal]"); u.p.wait_for_timeout(1500); u.home_right(["새우", "우유"]); u.ok(u.p.locator(".fly").count() == 0 and not u.p.locator(".well").count(), "멈추지 않고 계속 담김"); u.look("첫 화면")
    u.p.click("[data-way=ai]"); u.p.wait_for_timeout(700); u.p.click('[data-no="6"]'); still(u); u.ok("떨어졌어요" in u.p.inner_text(".say h2"), "도중에 재료를 바꾸면 결과가 안 나옴"); u.ok(all(RISE(f, ["새우", "우유", "밀"])[0] < 50 for f in plate(u)), f"떨어져야 할 음식이 담김 {plate(u)}"); u.look("도중에 바꿈")
for i in range(3):
    @case(f"AI가 추천한 것 담기 {i + 1}/3: 재료마다 떨어진 음식과 숫자가 급식표와 같다")
    def _(u, mine=list(NAMES.values())[i::3]):
        u.open(); u.p.click("[data-way=ai]"); poured(u); u.p.click("[data-do=more]")
        for n in mine:
            u.p.click(f'.chip[data-no="{NUMBER[n]}"]'); still(u); t = u.p.inner_text(".say"); got = re.findall(rf"([가-힣]+)에 {n} (\d+)번", t); a = re.search(r"추천을 물은 (\d+)가지(?:가| 중)", t); u.ok(a and (fell(u) == len(got)) and int(a[1]) == len(plate(u)) + fell(u), f"{n}: 수가 안 맞음 {t[:90]}"); u.ok(all(RISE(f, [n])[0] == int(x) >= 50 for f, x in got), f"{n}: 숫자가 급식표와 다름 {got}"); u.ok(all(RISE(f, [n])[0] < 50 for f in plate(u)), f"{n}: 담기면 안 되는 음식 {plate(u)}"); u.look(f"AI {n}"); u.p.click(f'.chip[data-no="{NUMBER[n]}"]')
@case("AI가 추천한 것을 담고 빈칸을 채워 장 보러 가기")
def _(u):
    u.open(); u.pick("우유", "밀"); u.p.click("[data-way=ai]"); poured(u); had = plate(u); u.ok(had and u.p.locator(".cell.well").count() > len(had), f"빈칸이 없음 {had}"); u.to_eat(); u.ok(all(f in u.dishes() for f in had), f"담은 음식이 다음 화면에 없음 {had} {u.dishes()}"); u.look("다음 화면"); u.fill(["우유", "밀"]); u.shop(["우유", "밀"]); u.cook(["우유", "밀"]); u.p.reload(); u.ready(); u.ok(not u.p.locator(".blank").count(), "새로 고치면 채운 것을 잊음")
    u.p.click("nav a"); u.ready(); u.ok(plate(u) == had and u.p.get_attribute("[data-way=ai]", "aria-pressed") == "true", f"돌아오면 담은 것을 잊음 {plate(u)}")
@case("직접 담기 22가지: 떨어지거나 담기는 것이 급식표와 같다")
def _(u):
    u.open(); u.pick("새우", "달걀"); u.p.click("[data-way=free]"); foods = u.p.locator("[data-food]").evaluate_all("l=>l.map(e=>e.dataset.food)"); u.ok(len(foods) == 22, f"{len(foods)}가지")
    for f in foods:
        n, k = RISE(f, ["새우", "달걀"]); u.p.click("[data-do=empty]") if u.p.locator("[data-do=empty]").count() else None; u.p.click(f'[data-food="{f}"]'); t = u.p.inner_text(".say"); u.ok((plate(u) == []) == (n >= 50) and fell(u) == (n >= 50), f"{f} {k} {n}번: 담긴 것 {plate(u)}"); u.ok(f"{n}번에 {k}" in t if n >= 10 else "담았어요" in t, f"{f}: {t[:80]}"); still(u); u.look(f)
@case("직접 적어 담기: 급식표의 이름, 없는 이름, 이름에 재료가 든 것")
def _(u):
    u.open(); u.pick("새우"); u.p.click("[data-way=free]")
    for text, down, say in [("총각김치", 1, "새우 표시가"), ("새우볶음밥", 1, "새우"), ("우주라면탕", 0, "급식표에 없어요"), ("구운 고등어", 0, "")]:
        u.p.fill("[name=food]", text); a, b = len(plate(u)), fell(u); u.p.keyboard.press("Enter"); u.p.wait_for_function("([a,b])=>document.querySelectorAll('.cell.well b').length+document.querySelectorAll('[data-fell]').length>a+b", arg=[a, b]); u.ok((len(plate(u)) - a, fell(u) - b) == (1 - down, down), f"{text}: 담긴 것 {plate(u)}, 떨어진 것 {fell(u)}"); u.ok(say in u.p.inner_text(".say"), f"{text}: {u.p.inner_text('.say')}"); still(u); u.look(text)
    for text in ["", "1", "<b>x</b>"]: u.p.fill("[name=food]", text); u.p.keyboard.press("Enter"); u.ok(len(plate(u)) == 2, f"{text!r}이 담김")
    u.to_eat(); u.ok("급식표에 없어요" in u.p.inner_text(".tray"), "급식표에 없는 음식을 표시 없음이라고 함"); u.look("다음 화면"); u.fill(["새우"]); u.shop(["새우"])
@case("담은 음식을 누르면 덜어지고, 여섯 개째는 처음 것과 바뀐다")
def _(u):
    u.open(); u.p.click("[data-way=free]"); pick = ["잡채", "흰밥", "떡국", "젤리", "바나나"]
    for f in pick: u.p.click(f'[data-food="{f}"]'); still(u)
    u.ok(plate(u) == pick, f"{plate(u)}"); u.p.click('[data-food="약과"]'); still(u); u.ok(plate(u) == ["약과", *pick[1:]], f"여섯 개째 {plate(u)}"); u.p.click('[data-off="2"]'); u.ok(plate(u) == ["약과", "흰밥", "젤리", "바나나"], f"덜어 낸 뒤 {plate(u)}"); u.pick("밀"); still(u); u.ok(all(RISE(f, ["밀"])[0] < 50 for f in plate(u)), f"재료를 고른 뒤 {plate(u)}"); u.to_eat(); u.look("다음 화면"); u.shop(["밀"])
@case("내 급식판을 친구에게 보내면 친구 화면이 그대로 열린다", permissions=["clipboard-read", "clipboard-write"])
def _(u):
    for no in (["새우"], ["우유", "밀"], ["오이"]):
        u.open(); u.p.evaluate("localStorage.clear();sessionStorage.clear()"); u.open(); u.write(no[0]) if no[0] not in NUMBER else u.pick(*no); u.p.click(".home .act [data-do=send]"); u.p.wait_for_selector(".act .sent:not(:empty)"); t = u.p.evaluate("navigator.clipboard.readText()"); to = re.search(r"http\S+", t); u.ok(to and ", ".join(no) in t, f"보낸 글 {t}"); q = u.c.new_page(); q.goto(to[0]); q.wait_for_function(READY); q.wait_for_selector(".line"); u.ok(", ".join(no) in q.inner_text("h1") + q.inner_text("header p"), f"친구 화면 제목 {q.inner_text('h1')}"); q.click('[data-food="배추김치"]'); u.ok(q.locator("[data-fell]").count() == (no == ["새우"]), f"{no}: 배추김치"); q.close()
for i in range(4):
    @case(f"친구의 급식판 {i + 1}/4: 재료마다 열리고 담긴다")
    def _(u, mine=list(AVOID)[i::4]):
        for k in mine:
            u.open(f"give-{AVOID[k]}.html"); u.p.wait_for_selector(".line"); u.look(NAMES[k]); u.ok(NAMES[k] in u.p.inner_text("h1"), "제목에 재료가 없음"); u.p.click("[data-do=basket]"); poured(u); u.ok(all(RISE(f, [NAMES[k]])[0] < 50 for f in plate(u)), f"{NAMES[k]}: {plate(u)}"); u.look(f"담은 뒤 {NAMES[k]}")
@case("질문 화면: 누르지 않은 재료가 저장되지 않고, 이미 고른 것은 모두 보인다")
def _(u):
    u.open("ask-juice.html"); u.p.click('.chip[data-no="9"]'); u.p.click("nav a"); u.ready(); u.home_right(["새우"]); on = lambda: sorted(u.p.locator(".chip[aria-pressed=true]").all_inner_texts()); u.ok(on() == ["새우"], f"첫 화면 {on()}")
    u.write("게, 오이"); u.open("ask-juice.html"); u.ok(on() == sorted(["새우", "게", "오이"]), f"질문 화면 {on()}"); u.look("고른 것 셋"); u.p.click('.chip[data-no="오이"]'); u.p.click('.chip[data-no="8"]'); u.ok(on() == ["새우"], f"끈 뒤 {on()}"); u.open(); u.ok(on() == ["새우"], f"돌아온 뒤 {on()}")
@case("적는 칸: 문장, 한 글자, 여러 음식, 받을 수 없는 글")
def _(u):
    on = lambda: sorted(u.p.locator(".picker .chip[aria-pressed=true]").all_inner_texts()); said = lambda q: u.p.eval_on_selector(q, "e=>e.validationMessage"); food = lambda t: (u.p.fill("[name=food]", t), u.p.keyboard.press("Enter"))
    u.open(); u.write("난 새우 못먹어"); u.ok(on() == ["새우"], f"문장 {on()}"); u.write("우유랑 계란은 못 먹고 오이도 싫어해요"); u.ok(on() == sorted(["새우", "우유", "달걀", "오이"]), f"긴 문장 {on()}")
    for t in ("없음", "다 잘먹어요", "게는 먹을 수 있어", "12", "!!"): u.write(t); u.ok("이름만" in said("[name=word]") and len(on()) == 4, f"{t}: {on()}")
    u.p.click("[data-way=free]")
    for t in ("abc", "12", "  ", "ㅋㅋ"): food(t); u.ok("한글로" in said("[name=food]") and not plate(u), f"음식 칸 {t}")
    food("밥, 귤, 국"); u.p.wait_for_function("document.querySelectorAll('.well b,.well img').length>=3"); still(u); u.ok(plate(u) == ["밥", "귤", "국"], f"나눠 담기 {plate(u)}"); u.look("세 가지")
@case("직접 담은 급식판: 다른 급식판을 보고 와도 남고, 가득 차면 말하고, 못 먹는 것을 끄면 돌아온다")
def _(u):
    u.open(); u.p.click("[data-way=free]"); pick = ["흰밥", "잡채", "떡국", "젤리", "바나나"]
    for n in pick: u.p.click(f'[data-food="{n}"]'); still(u)
    u.p.click("[data-way=free]"); u.ok(plate(u) == pick, "같은 버튼을 누르니 비워짐"); u.p.click("[data-way=meal]"); still(u); u.p.click("[data-way=free]"); u.ok(plate(u) == pick, f"다녀오니 {plate(u)}")
    u.pick("밀"); still(u); u.ok("잡채" not in plate(u), "잡채가 안 떨어짐"); u.p.click('[data-no="6"]'); still(u); u.ok(sorted(plate(u)) == sorted(pick), f"끈 뒤 {plate(u)}"); u.ok(not u.p.locator("[data-fell]").count(), "바닥에 남음")
    u.p.click('[data-food="카레라이스"]'); still(u); u.ok("가득 차서 흰밥은 덜어 냈어요" in u.p.inner_text(".say") and "흰밥" not in plate(u), u.p.inner_text(".say")); u.look("가득 참")
@case("급식판 모아 두기, 함께 담기, 지우기", permissions=["clipboard-read", "clipboard-write"])
def _(u):
    u.p.on("dialog", lambda d: d.accept())
    for f, name in (("give-shrimp.html", "민지"), ("give-milk.html", "준호<b>")): u.open(f); u.p.fill("#who", name); u.p.click(".keep button"); u.ok(name[:2] in u.p.inner_text("h1"), "이름이 제목에 안 나옴"); u.look("모은 뒤")
    u.open(); u.ok(u.p.locator(".shelf li").count() == 2 and not u.p.locator(".shelf b b").count(), "첫 화면에 모아 둔 것이 없음"); u.look("첫 화면"); u.p.click(".shelf .go"); u.ready(); u.p.wait_for_selector(".line"); u.ok("민지" in u.p.inner_text("h1") and "준호" in u.p.inner_text("h1"), u.p.inner_text("h1")); u.p.click("[data-do=basket]"); poured(u); u.ok(all(RISE(f, ["새우", "우유"])[0] < 50 for f in plate(u)), f"함께: {plate(u)}"); u.look("함께")
    had = plate(u); u.p.click("[data-do=reply]"); u.p.wait_for_selector(".act .sent:not(:empty)"); t = u.p.evaluate("navigator.clipboard.readText()"); u.ok(all(f in t for f in had) and "민지" in t, f"보낸 글 {t}"); u.p.locator(".shelf li a", has_text="민지").click(); u.p.wait_for_function("document.querySelector('h1').textContent=='민지의 급식판'"); u.p.click("[data-do=forget]"); u.ok(u.p.locator(".shelf li").count() == 1, "안 지워짐"); u.p.reload(); u.p.wait_for_selector(".line"); u.ok(u.p.locator(".shelf li").count() == 1, "다시 열면 되살아남")
@case("친구의 급식판: 친구를 바꾸면 화면도 바뀌고, 같은 이름은 알려 주고, 담은 음식은 남는다", permissions=["clipboard-read", "clipboard-write"])
def _(u):
    def keep(page, name): u.open(page); u.p.wait_for_selector(".line"); u.p.fill("#who", name); u.p.click(".keep button")
    h1 = lambda want: u.p.wait_for_function("w=>document.querySelector('h1')?.textContent==w&&document.querySelector('.line')", arg=want); food = lambda t: (u.p.fill("[name=food]", t), u.p.keyboard.press("Enter"), u.p.wait_for_timeout(400), still(u), u.p.wait_for_timeout(200), still(u))
    keep("give.html#9,2", "민지"); h1("민지의 급식판"); keep("give.html#1,4", "지수"); h1("지수의 급식판"); keep("give-wheat.html", "민지"); u.ok("이미 있어요" in u.p.eval_on_selector("#who", "e=>e.validationMessage") and "친구의 급식판" in u.p.inner_text("h1"), "같은 이름을 말없이 바꿈")
    u.p.locator(".shelf li a", has_text="민지").click(); h1("민지의 급식판"); u.p.locator(".shelf li a", has_text="지수").click(); h1("지수의 급식판"); food("땅콩조림"); u.ok(not plate(u) and "떨어졌어요" in u.p.inner_text(".say"), "지수에게 땅콩조림이 담김")
    u.p.locator(".shelf li a", has_text="민지").click(); h1("민지의 급식판"); food("새우튀김이랑 흰밥"); u.ok(plate(u) == ["흰밥"], f"이어 적기 {plate(u)}"); food("김치비빔밥"); u.ok(plate(u) == ["흰밥"], "김치비빔밥이 담김"); u.look("떨어짐"); food("엄마표 사랑"); u.look("급식표에 없는 음식"); u.p.click('[data-food="흰밥"]'); still(u); u.ok(plate(u) == ["흰밥", "엄마표 사랑"], f"두 번 담김 {plate(u)}")
    u.p.reload(); h1("민지의 급식판"); still(u); u.ok(plate(u) == ["흰밥", "엄마표 사랑"], f"다시 여니 {plate(u)}"); u.p.click("[data-do=reply]"); u.p.wait_for_selector(".act .sent:not(:empty)"); t = u.p.evaluate("navigator.clipboard.readText()"); u.ok("엄마표 사랑은 들어가는 재료를 꼭 살펴볼게요" in t, t)
    u.p.click("[data-do=forget]"); u.ok(u.p.locator(".shelf li").count() == 2, "묻지 않고 지움"); u.p.once("dialog", lambda d: d.accept()); u.p.click("[data-do=forget]"); u.ok(u.p.locator(".shelf li").count() == 1, "안 지워짐"); u.p.reload(); u.p.wait_for_selector(".keep"); u.ok("민지" not in u.p.inner_text("h1"), "지운 이름이 다시 나옴")
    u.open("give.html#9,오이"); u.p.wait_for_function("document.querySelector('#app')?.innerText.includes('오이')"); food("김밥"); u.ok("오이는 음식 이름에 들어 있을 때만" in u.p.inner_text(".say"), u.p.inner_text(".say"))
for bad in ["#", "#99,0", "#%E0%A4%A", "#/", "#<img src=x onerror=alert(1)>/<b>"]: case(f"친구의 급식판 주소가 망가짐: {bad}")(lambda u, bad=bad: (u.open("give.html" + bad), u.p.wait_for_selector(".line"), u.look("친구"), u.p.click('[data-food="흰밥"]'), u.ok(plate(u) == ["흰밥"], "담기지 않음"), u.ok(not u.p.locator("h1 img, .shelf img").count(), "태그가 들어감")))
for bad in ["#own", "#own/9/", "#own/9/%E0", "#own/9/a:b:c", "#own/9/흰밥", "#own//<img src=x>:x:1"]: case(f"담은 급식판 주소가 망가짐: {bad}")(lambda u, bad=bad: (u.open("eat.html" + bad), u.look("다음 화면"), u.ok(u.p.locator(".cell").count() >= 1, "급식판이 비었음"), u.p.click("[data-tab=buy]")))
@case("소리 끄기: 끈 것을 기억하고, 끄면 소리를 내지 않는다", init="window.rung=0;if(window.AudioContext){const A=AudioContext.prototype.createOscillator;AudioContext.prototype.createOscillator=function(){rung++;return A.call(this)}}")
def _(u):
    if not u.p.evaluate("!!window.AudioContext"): print("- 소리: 이 엔진에는 소리를 만드는 기능이 없어 못 해 봄")
    u.open(); u.pick("새우"); u.p.wait_for_timeout(500); u.ok(u.p.evaluate("rung>0||!window.AudioContext"), "떨어질 때 소리가 없음"); u.p.click("[data-do=quiet]"); u.p.reload(); u.ready(); u.ok(u.p.inner_text("[data-do=quiet]") == "소리 켜기", "끈 것을 잊음"); u.pick("우유"); u.p.wait_for_timeout(500); u.ok(u.p.evaluate("rung") == 0, "껐는데 소리가 남")
case("소리를 만들 수 없는 브라우저", init="window.AudioContext=function(){throw Error('막힘')};navigator.vibrate=undefined")(lambda u: (u.open(), u.pick("새우"), u.home_right(["새우"])))
@case("움직임을 줄인 사람: 날아가는 그림 없이 바로 떨어져 있다", reduced_motion="reduce")
def _(u): u.open(); u.pick("새우"); u.ok(fell(u) and not u.p.locator(".fly").count(), "움직임이 남음"); u.p.click("[data-way=ai]"); poured(u); u.ok(fell(u) == 1, "AI가 추천한 것이 안 담김"); u.look("AI")
# AI의 답 붙여 넣기
@case("실제로 받은 AI의 답으로 해 보기: 재료 7가지")
def _(u):
    for k in ASKED:
        u.open(); u.p.evaluate("localStorage.clear();sessionStorage.clear()"); u.open(); u.pick(NAMES[int(k)]); u.p.click("[data-do=sample]"); u.p.wait_for_selector(".found .cell"); got = [x.replace("\n", "") for x in u.p.locator(".found .cell b").all_inner_texts()]; bad = [x.replace("\n", "") for x in u.p.locator(".found .cell.out b").all_inner_texts()]; known = [g for g in got if g in BOOK]
        u.ok(len(got) == 5, f"{NAMES[int(k)]}: 음식 {got}"); u.ok(all((BOOK[g][1].get(k, 0) >= 50) == (g in bad) for g in known), f"{NAMES[int(k)]}: 뺀 것 {bad}"); u.look(f"답 {NAMES[int(k)]}")
@case("재료와 주의 글까지 적힌 답 11가지를 붙여 넣기")
def _(u):
    u.open(); now = None
    for part in re.split(r"^===== ", (Path(__file__).parent / "answers.txt").read_text(encoding="utf8"), flags=re.M)[1:]:
        head, text = part.split("\n", 1); key, want = head.split(" ", 1); names = [w.strip("!~").replace(" ", "") for w in want.split("|")]
        if now: u.pick(now)
        now = NAMES[int(key)]; u.pick(now); still(u); u.p.fill("textarea", text); u.p.click(".paste form .main"); u.p.wait_for_function("n=>document.querySelectorAll('.found .cell').length===n", arg=len(names)); got = [x.replace("\n", "") for x in u.p.locator(".found .cell b").all_inner_texts()]
        u.ok(got == names, f"{got} ≠ {names}"); u.ok(u.p.locator(".found .cell.out").count() == want.count("!"), f"{want}: 빼라고 한 수"); u.ok(("적힌 재료대로만" in u.p.inner_text(".found")) == ("~" in want), f"{want}: 재료 안내"); u.look(f"답 {want[:12]}")
@case("아무것도 안 고르고 실제로 받은 답 보기")
def _(u): u.open(); u.p.click("[data-do=sample]"); u.p.wait_for_selector(".found .cell"); u.ok(u.p.get_attribute('[data-no="6"]', "aria-pressed") == "true", "밀이 안 골라짐"); u.look("답")
@case("답을 적고 급식판에 올리기, 빈칸으로 올리기, 음식이 없는 글")
def _(u):
    u.open(); u.pick("새우"); u.p.click(".paste form .main"); u.ok(not u.p.locator(".found .cell").count() and u.p.evaluate("!document.querySelector('textarea').validity.valid"), "빈칸인데 안내가 없음"); u.p.fill("textarea", "1. 배추김치: 새우젓을 넣지 않은 것으로 고르세요.\n2. 미역국\n3. <img src=x onerror=alert(1)>"); u.p.click(".paste form .main"); u.p.wait_for_selector(".found .cell"); u.ok([x.replace("\n", "") for x in u.p.locator(".found .cell.out b").all_inner_texts()] == ["배추김치"], "배추김치를 안 뺌"); u.ok("새우젓을 넣지 않은" in u.p.inner_text(".lines"), "재료를 말한 문장을 안 보여 줌"); u.look("올린 답"); u.pick("새우"); u.ok("맨 위에서" in u.p.inner_text(".found"), "재료를 풀었을 때 안내가 없음"); u.p.fill("textarea", "안녕하세요. 무엇을 도와드릴까요?"); u.p.click(".paste form .main"); u.ok("찾지 못했어요" in u.p.inner_text(".found"), "음식이 없는 글에 안내가 없음"); u.look("음식 없음")
@case("음식 표를 못 받음: 붙여 넣기와 적어 담기", route="**/paste.json")
def _(u): u.open(); u.p.click("[data-do=sample]"); u.p.wait_for_function("document.querySelector('.found').textContent.includes('불러오지 못했어요')"); u.p.click("[data-way=free]"); u.pick("새우"); u.p.fill("[name=food]", "총각김치"); u.p.keyboard.press("Enter"); u.p.wait_for_function("document.querySelector('.act .sent').textContent.includes('불러오지 못했어요')"); u.look("못 받음")
case("친구 화면의 자료를 못 받음", route="**/serve.json")(lambda u: (u.open("give-shrimp.html", wait=False), u.p.wait_for_selector("[role=alert]"), u.look("못 받음"), u.p.unroute_all(), u.p.click("#again"), u.p.wait_for_selector(".line")))

# 4. 무엇이 고장 났는가
BLOCK = "Object.defineProperty(window,'%s',{get(){throw new DOMException('막힘','SecurityError')}})"
@case("저장이 막힌 브라우저(localStorage)", init=BLOCK % "localStorage")
def _(u): u.open(); u.pick("새우"); u.home_right(["새우"])
@case("창 기억이 막힌 브라우저(sessionStorage)", init=BLOCK % "sessionStorage")
def _(u): u.open(); u.pick("새우"); u.to_eat(); u.fill(["새우"]); u.shop(["새우"])
@case("저장이 막혀도 고른 것이 다음 화면으로 가는지", init=BLOCK % "localStorage")
def _(u): u.open(); u.pick("새우"); u.next_with_out(); u.to_eat(); u.ok(u.p.locator(".blank").count(), "고른 것을 잊어 새우가 든 음식을 그대로 보여 줌")
for bad in ["깨진 글", "{\"a\":1}", "[99,\"\",null]", "5"]: case(f"저장된 것이 망가짐: {bad}", init=f"localStorage.getItem('t')||(localStorage.setItem('meal-knows.no',{json.dumps(bad)}),localStorage.setItem('t',1),sessionStorage.setItem('meal-knows.at','[1]'),sessionStorage.setItem('meal-knows.plate','{{}}'))")(lambda u: (u.open(), u.meal(), u.look("첫 화면"), u.to_eat(), u.look("다음 화면"), u.shop([])))
for f in ["data.json", "eat.json"]:
    for page in ["", "eat.html"]:
        if f == "eat.json" and not page: continue
        case(f"{f}을 못 받음: {page or '첫 화면'}", route=f"**/{f}")(lambda u, page=page: (u.open(page, wait=False), u.p.wait_for_selector("[role=alert]"), u.ok(not u.p.locator(".cell, .sheet").count(), "아무것도 빼지 않은 급식이 남아 있음"), u.ok(u.p.locator("#again").is_visible(), "다시 불러올 단추가 없음"), u.look("못 받음"), u.p.unroute_all(), u.p.click("#again"), u.ready(), u.meal()))
# 자료를 받았는데 비어 있을 때: 인터넷 탓이라고 하지 않고 비어 있다고 알린다
def hollow(u, file, body): u.p.route(f"**/{file}", lambda r: r.fulfill(status=200, content_type="application/json", body=body))
for page, file, body in [("", "data.json", '{"meals":[],"kinds":{}}'), ("eat.html", "data.json", '{"meals":[],"kinds":{}}'), ("give-shrimp.html", "serve.json", "[]")]:
    case(f"{file}이 비어서 옴: {page or '첫 화면'}")(lambda u, page=page, file=file, body=body: (hollow(u, file, body), u.open(page, wait=False), u.p.wait_for_selector("[role=alert]"), u.ok("비어 있어요" in u.p.inner_text("[role=alert]"), "비어 있다는 안내가 없음"), u.ok(not u.p.locator(".cell, .sheet").count(), "빈 급식판이 남아 있음"), u.ok(u.p.locator("#again").is_visible(), "다시 불러올 단추가 없음"), u.look("빈 자료")))
# 자료가 늦게 올 때: 고른 것이 빠지지 않은 급식이나 어제 급식이 잠깐이라도 보이면 안 된다
SEEN = "window.old=0;const t=setInterval(()=>{const a=document.querySelector('#app'),c=document.querySelector('.cell');if(a?.dataset.ready)clearInterval(t);else if(c&&getComputedStyle(c).visibility=='visible'&&document.readyState=='complete')old++},20);"
def late(u): u.p.route("**/data.json", lambda r: (time.sleep(.8), r.continue_()))
for page in ["eat.html", ""]:
    case(f"고른 것이 있는데 자료가 늦게 옴: {page or '첫 화면'}", init=SEEN + "localStorage.setItem('meal-knows.no','[9]')")(lambda u, page=page: (late(u), u.open(page), u.ok(u.p.evaluate("old") == 0, "빼지 않은 급식이 잠깐 보임"), u.ok(u.p.evaluate("JSON.parse(localStorage.getItem('meal-knows.no'))+''") == "9", "고른 것을 잊음"), u.look("늦게 옴"), u.home_right(["새우"]) if not page else None))
@case("만든 날이 지난 뒤 첫 화면", init=SEEN)
def _(u): u.p.clock.set_fixed_time(time.time() * 1000 + 864e5); late(u); u.open(); u.ok(u.p.evaluate("old") == 0, "어제 급식이 잠깐 보임"); u.meal(); u.look("다음 날")
@case("그림이 없는 음식을 권하고 넣기: 이름이 크고 칸 안에 들어간다")
def _(u):
    u.open(); u.pick("콩", "밀"); u.to_eat(); seen = 0
    for _ in range(40):
        big = u.p.locator(".nopic b"); seen += big.count()
        u.ok(u.p.evaluate("[...document.querySelectorAll('.nopic b')].every(b=>parseFloat(getComputedStyle(b).fontSize)>=18&&b.scrollWidth<=b.clientWidth+1&&!b.parentElement.querySelector('img'))"), "그림 없는 칸의 이름이 작거나 넘침")
        if u.p.locator(".picks .nopic").count(): u.look("그림 없는 음식"); u.p.locator(".picks .nopic").first.click(); u.ok(u.p.locator(".cell .nopic").count(), "급식판에 이름이 크게 안 나옴"); break
        if u.p.locator("[data-do=turn]").count(): u.p.click("[data-do=turn]")
        elif u.p.locator(".picks button").count(): u.p.locator(".picks button").first.click()
        else: break
    u.ok(seen, "그림 없는 음식이 한 번도 안 나옴")
@case("그림을 못 받음", route="**/img/*")
def _(u): u.open(wait=False); u.p.wait_for_timeout(1800); u.ok(u.p.locator(".tray .nopic").count() == u.p.locator(".cell").count(), "이름이 크게 안 나옴"); u.pick("새우"); u.next_with_out(); u.p.wait_for_timeout(1800); u.look("첫 화면"); u.p.click("[data-do=eat]"); u.p.wait_for_selector(".picks"); u.p.wait_for_timeout(1800); u.look("다음 화면")
@case("글꼴을 못 받음", route=re.compile("fonts.googleapis|jsdelivr"))
def _(u): u.open(); u.pick("새우"); u.whole(["새우"])
@case("자바스크립트가 꺼짐", java_script_enabled=False)
def _(u): u.open(wait=False); t = u.p.inner_text("body"); u.ok("급식은 알고 있다" in t and u.p.locator(".cell").count() >= 5, "첫 HTML에 내용이 없음")
# 복사: 새 방법이 막힌 곳(카카오톡 안, 오래된 휴대폰, http 주소), 대답이 없는 곳, 모두 막힌 곳. 예전 방법은 copy 이벤트로 무엇을 복사했는지 본다
WATCH = "window.copied=[];document.addEventListener('copy',()=>{const b=document.activeElement;copied.push(b.value??String(getSelection()))});"
def copies(u):
    u.open("kimchi.html"); u.pick("새우"); u.p.click("[data-do=copy]"); u.p.wait_for_selector(".done:not(:empty)"); u.ok("복사했어요" in u.p.inner_text(".done") and u.p.evaluate("copied[0]") == u.p.inner_text(".phrase"), f"김치 문장: {u.p.inner_text('.done')} {u.p.evaluate('copied')}"); u.pick("새우")
    u.open("eat.html"); u.p.click("[data-do=send]"); u.p.wait_for_selector(".sent:not(:empty)"); u.ok("복사했어요" in u.p.inner_text(".sent") and "장볼 것: " in (u.p.evaluate("copied[0]") or ""), f"장볼 것: {u.p.inner_text('.sent')}"); u.ok(not u.p.locator("textarea").count(), "복사에 쓴 칸이 남음")
case("새 복사 방법이 없는 곳", init=WATCH + "Object.defineProperty(navigator,'clipboard',{value:undefined})")(copies)
case("새 복사 방법을 막은 곳", init=WATCH + "Object.defineProperty(navigator,'clipboard',{value:{writeText:()=>Promise.reject(new Error('막힘'))}})")(copies)
case("새 복사 방법이 대답하지 않는 곳", init=WATCH + "Object.defineProperty(navigator,'clipboard',{value:{writeText:()=>new Promise(()=>{})}})")(copies)
@case("복사가 모두 막힘", init="Object.defineProperty(navigator,'clipboard',{value:undefined});Document.prototype.execCommand=()=>false")
def _(u): u.open("kimchi.html"); u.pick("새우"); u.p.click("[data-do=copy]"); u.p.wait_for_selector(".done:not(:empty)"); u.ok("길게 눌러" in u.p.inner_text(".done") and u.p.evaluate("String(getSelection())").strip() == u.p.inner_text(".phrase"), "어떻게 할지 안 알려 줌"); u.pick("새우"); u.open("eat.html"); u.p.click("[data-do=send]"); u.p.wait_for_selector(".sent:not(:empty)"); u.ok("장볼 것: " in u.p.inner_text(".sent"), "복사할 글을 안 보여 줌"); u.look("보내기")
@case("보내기 창이 안 열리면 복사", has_touch=True, is_mobile=True, init=WATCH + "navigator.share=()=>Promise.reject(new DOMException('안 됨','NotAllowedError'));Object.defineProperty(navigator,'clipboard',{value:undefined})")
def _(u): u.open("eat.html"); u.p.click("[data-do=send]"); u.p.wait_for_selector(".sent:not(:empty)"); u.ok("복사했어요" in u.p.inner_text(".sent") and "장볼 것: " in (u.p.evaluate("copied[0]") or ""), u.p.inner_text(".sent"))
SHARE = "window.shared=[];navigator.share=d=>{%s};"
@case("휴대폰 보내기 창", has_touch=True, is_mobile=True, init=SHARE % "shared.push(d.text);return Promise.resolve()")
def _(u): u.open(); u.pick("새우"); u.next_with_out(); u.to_eat(); u.fill(["새우"]); u.p.click("[data-do=send]"); u.p.wait_for_function("shared.length"); t = u.p.evaluate("shared[0]"); u.ok(t.count("\n") == 2 and "새우는 못 먹어요" in t, f"보낸 글: {t}")
@case("보내기 창을 그냥 닫음", has_touch=True, is_mobile=True, init=SHARE % "return Promise.reject(new DOMException('닫음','AbortError'))")
def _(u): u.open("eat.html"); u.p.click("[data-do=send]"); u.p.wait_for_timeout(200); u.ok(u.p.locator(".sent").inner_text() == "", "닫았는데 오류처럼 말함")
@case("받은 뒤 인터넷이 끊김")
def _(u): u.open("eat.html"); u.c.set_offline(True); u.shop([]); u.cook([])
@case("인터넷이 느림")
def _(u):
    if u.c.browser.browser_type.name != "chromium": print("- 인터넷이 느림: 이 엔진에는 느리게 만드는 기능이 없어 못 해 봄"); return
    s = u.c.new_cdp_session(u.p); s.send("Network.enable"); s.send("Network.emulateNetworkConditions", {"offline": False, "latency": 400, "downloadThroughput": 60000, "uploadThroughput": 30000}); u.p.goto(u.url, wait_until="commit"); a = time.time(); u.p.wait_for_selector(".cell"); u.ok(time.time() - a < 5, f"급식판까지 {time.time() - a:.1f}초"); u.p.wait_for_function("document.querySelector('#app').dataset.ready", timeout=15000); u.pick("새우"); u.home_right(["새우"])

# 5. 어떤 기기인가
for w, h in [(280, 653), (320, 568), (360, 640), (360, 780), (375, 667), (393, 852), (412, 915), (430, 932), (600, 960), (768, 1024), (820, 1180), (844, 390), (899, 700), (900, 600), (1024, 768), (1280, 720), (1920, 1080), (2560, 1440)]:
    case(f"기기 {w}×{h}", viewport={"width": w, "height": h})(lambda u: (u.open(), u.pick("새우", "우유"), u.whole(["새우", "우유"]), u.open(), u.p.click("[data-way=ai]"), poured(u), u.look("AI가 추천한 것"), u.p.click("[data-way=free]"), u.p.click('[data-food="토마토스파게티"]'), still(u), u.look("직접 담기"), u.p.click("[data-do=sample]"), u.p.wait_for_selector(".found .cell"), u.look("붙여 넣은 답"), u.open("give-milk.html"), u.p.click("[data-do=basket]"), poured(u), u.look("친구의 급식판"), u.open("kimchi.html"), u.look("김치"), u.open("ask-soup-stock.html"), u.look("코인육수"), u.open("no-sulfite.html"), u.look("아황산류")))
@case("글씨를 크게 쓰는 사람(1.5배)")
def _(u): u.open(); u.p.add_style_tag(content="html{zoom:1.5}"); u.pick("새우"); u.look("첫 화면")
@case("움직임을 줄인 사람", reduced_motion="reduce")
def _(u): u.open(); u.pick("새우"); u.next_with_out(); u.ok(u.p.evaluate("getComputedStyle(document.querySelector('.out strong')).animationName") == "none", "움직임이 남음")

if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf8"); A = sys.argv[1:]; part = A[A.index("--part") + 1] if "--part" in A else "1/1"; word = next((a for i, a in enumerate(A) if not a.startswith("--") and (not i or A[i - 1] not in ("--part", "--engine"))), "")
    i, n = map(int, part.split("/")); todo = [c for c in CASES if word in c[0]][i - 1::n]
    if "--list" in A: print(len(CASES), *[c[0] for c in CASES], sep="\n"); sys.exit()
    url, fail, start = serve(DIST), [], time.time()
    engine = A[A.index("--engine") + 1] if "--engine" in A else "chrome"   # webkit은 아이폰 사파리, firefox는 파이어폭스
    with sync_playwright() as pw:
        b = pw.chromium.launch(channel="chrome") if engine == "chrome" else getattr(pw, engine).launch(**({"firefox_user_prefs": {"dom.events.testing.asyncClipboard": True}} if engine == "firefox" else {}))
        took = []
        for name, how, fn in todo:
            a = time.time()
            if engine != "chrome" and "permissions" in how: how = {**how, "permissions": ["clipboard-read"] if engine == "webkit" else []}   # 복사 허용은 엔진마다 이름이 다르다
            u = Person(b, url, how)
            try: fn(u)
            except Exception as e: u.bad.append("멈춤: " + str(e).split("\n")[0][:160])
            u.bad += [f"오류 {e}" for e in u.errors]; u.c.close(); took.append((round(time.time() - a, 1), name))
            if u.bad: fail.append(name); print("✗", name, *["    " + x for x in list(dict.fromkeys(u.bad))[:5]], sep="\n", flush=True)
    print(f"{engine} {part}: {len(todo)}가지 가운데 통과 {len(todo) - len(fail)}, {time.time() - start:.0f}초, 오래 걸린 것 {sorted(took)[-6:]}"); sys.exit(bool(fail))
