"""속도, 레이아웃 정렬, 누구나 쓰기, 문장, 보안과 개인정보, 공모전 규칙. 사용: python tests/check_quality.py [찾을 말] [--part 1/4]
속도는 다른 시험과 함께 돌리면 느리게 나오므로 따로 돌린다: python tests/check_quality.py 속도"""
import json, re, statistics, subprocess, sys, time
from html.parser import HTMLParser
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT = Path(__file__).resolve().parents[1]; sys.path[:0] = [str(ROOT / "tools"), str(ROOT / "tests")]
from check_cases import EAT, MEALS, NAMES, Person, poured, still
from common import DIST, env_lines, serve
PAGES, CASES = {"첫": "", "오늘 먹을 것": "eat.html", "김치": "kimchi.html", "냉동만두": "ask-dumpling.html", "새우": "no-shrimp.html", "친구의 급식판": "give-shrimp.html"}, []
EVERY = sorted(f.name for f in DIST.glob("*.html"))
def case(name, **how): return lambda fn: CASES.append((name, how, fn)) or fn
PHONE, PC = {"viewport": {"width": 390, "height": 844}}, {"viewport": {"width": 1440, "height": 900}}
def eat(u, *no):
    u.open(); u.pick(*no) if no else None; u.next_with_out() if no else None; u.to_eat()

# 5. 속도: 휴대폰 인터넷(초당 9메가비트, 지연 150ms, 계산 4배 느리게) 흉내
def slow(u):
    s = u.c.new_cdp_session(u.p); s.send("Network.enable"); s.send("Network.setCacheDisabled", {"cacheDisabled": True}); s.send("Network.emulateNetworkConditions", {"offline": False, "latency": 150, "downloadThroughput": 9e6 / 8, "uploadThroughput": 9e5 / 8}); s.send("Emulation.setCPUThrottlingRate", {"rate": 4})
for name, page in PAGES.items():
    @case(f"속도: {name} 화면의 첫 글자 1.8초, 큰 그림이나 글 2.5초 안")
    def _(u, page=page):
        slow(u); first, big = [], []
        for _ in range(3):
            u.p.goto(u.url + page); u.p.wait_for_load_state("load"); u.p.wait_for_timeout(400)
            first.append(u.p.evaluate("performance.getEntriesByName('first-contentful-paint')[0].startTime")); big.append(u.p.evaluate("new Promise(r=>{let n=0;new PerformanceObserver(l=>{n=l.getEntries().at(-1).startTime}).observe({type:'largest-contentful-paint',buffered:true});setTimeout(()=>r(n),300)})"))
        u.note = f"첫 글자 {statistics.median(first):.0f}ms, 큰 것 {statistics.median(big):.0f}ms"; u.ok(statistics.median(first) < 1800 and statistics.median(big) < 2500, u.note)
    @case(f"속도: {name} 화면이 그려진 뒤 밀리지 않는다")
    def _(u, page=page):
        slow(u); u.p.goto(u.url + page); u.p.wait_for_load_state("load"); u.p.wait_for_timeout(1200); n = u.p.evaluate("new Promise(r=>{let s=0;new PerformanceObserver(l=>{for(const e of l.getEntries())if(!e.hadRecentInput)s+=e.value}).observe({type:'layout-shift',buffered:true});setTimeout(()=>r(s),300)})"); u.note = f"밀림 {n:.3f}"; u.ok(n < .1, u.note)
    @case(f"속도: {name} 화면이 받는 양 600KB 안, 같은 것을 두 번 받지 않는다")
    def _(u, page=page):
        got = []; u.p.on("response", lambda r: got.append((r.url, len(r.body()) if r.ok and r.request.method == "GET" and u.url in r.url else 0))); u.open(page); u.p.wait_for_timeout(300); mine = [g for g in got if u.url in g[0]]; n = sum(s for _, s in mine) / 1024; twice = {x for x, _ in mine if [y for y, _ in mine].count(x) > 1}; u.note = f"{len(mine)}개 {n:.0f}KB"; u.ok(n < 600 and not twice, f"{u.note} 두 번: {twice}")
TAP = "s=>new Promise(r=>{const a=performance.now();document.querySelector(s).click();requestAnimationFrame(()=>setTimeout(()=>r(performance.now()-a)))})"
def taps(u, start, buttons):
    """누른 뒤 화면이 바뀔 때까지. 컴퓨터가 잠깐 바쁜 것에 흔들리지 않게 세 번 재서 가운데 값을 쓴다."""
    slow(u); t = {}
    for _ in range(3):
        u.p.goto(u.url); u.p.evaluate("localStorage.clear();sessionStorage.clear()"); start()
        for i, sel in enumerate(buttons):
            if u.p.locator(sel).count(): t.setdefault((i, sel), []).append(u.p.evaluate(TAP, sel))
    worst = max(t, key=lambda k: statistics.median(t[k])); n = statistics.median(t[worst]); u.note = f"가장 느린 것 {worst[1]} {n:.0f}ms"; u.ok(n < 200, u.note)
@case("속도: 누르면 0.2초 안에 바뀐다(느린 휴대폰)")
def _(u): taps(u, u.open, ['[data-no="9"]', '[data-no="1"]', "[data-do=other]", "[data-do=other]", "[data-do=more]", '[data-no="10"]'])
@case("속도: 급식판에 담는 것도 0.2초 안에 바뀐다(느린 휴대폰)")
def _(u): taps(u, lambda: (u.open(), u.pick("새우")), ["[data-way=free]", '[data-food="잡채"]', '[data-food="배추김치"]', '[data-no="6"]', "[data-way=ai]", "[data-way=meal]"])
@case("속도: 붙여 넣은 답을 급식판에 올리는 것도 0.2초 안에 바뀐다(느린 휴대폰)")
def _(u): taps(u, lambda: (u.open(), u.pick("밀"), u.p.click("[data-do=sample]"), u.p.wait_for_selector(".found .cell"), u.p.fill("textarea", (Path(__file__).parent / "answers.txt").read_text(encoding="utf8"))), [".paste form .main"])
@case("속도: 빈칸 채우기와 탭도 0.2초 안에 바뀐다(느린 휴대폰)")
def _(u): taps(u, lambda: eat(u, "밀", "콩"), ["[data-do=turn]", ".picks button", "[data-tab=buy]", "[data-ask]", "[data-have]", "[data-tab=cook]"])

# 6. 레이아웃 정렬
BOX = "s=>[...document.querySelectorAll(s)].map(e=>{const r=e.getBoundingClientRect();return [r.left,r.top,r.right,r.bottom].map(x=>Math.round(x*10)/10)})"
GRID = """()=>{const o=[],R=e=>e.getBoundingClientRect(),near=(a,b)=>Math.abs(a-b)<=1.5;
for(const g of document.querySelectorAll('.tray,.picks')){const rows={};for(const c of g.children){const r=R(c);(rows[Math.round(r.top)]??=[]).push(r)}const L=Object.values(rows);for(const r of L){if(r.some(x=>!near(x.height,r[0].height)))o.push('같은 줄의 높이가 다름');if(r.some(x=>!near(x.width,r[0].width)))o.push('같은 줄의 너비가 다름');if(!near(r[0].left,L[0][0].left)||!near(r.at(-1).right,L[0].at(-1).right))o.push('줄의 양끝이 안 맞음');for(let i=1;i<r.length;i++)if(!near(r[i].left-r[i-1].right,r[1].left-r[0].right))o.push('칸 사이가 다름')}}
for(const c of document.querySelectorAll('.cell,.picks li')){const a=R(c),m=(a.left+a.right)/2;for(const e of c.querySelectorAll('img,b,span,em')){const r=document.createRange();r.selectNodeContents(e);const x=e.tagName=='IMG'?R(e):r.getBoundingClientRect();if(x.width&&Math.abs((x.left+x.right)/2-m)>2)o.push('가운데가 아님: '+(e.textContent||'그림')+' '+((x.left+x.right)/2-m).toFixed(1))}}
const cells=[...document.querySelectorAll('.cell')];const tops={};for(const c of cells){const i=c.querySelector('img');if(i)(tops[Math.round(R(c).top)]??=[]).push(R(i).top-R(c).top)}for(const t of Object.values(tops))if(Math.max(...t)-Math.min(...t)>1.5)o.push('그림 높이가 줄마다 다름 '+t.map(x=>x.toFixed(0)));
return [...new Set(o)]}"""
OVER = """()=>{const o=[],T=[...document.querySelectorAll('h1,h2,h3,p,b,span,dt,button,summary,a,em,small,strong,li')].filter(e=>[...e.childNodes].some(n=>n.nodeType==3&&n.data.trim())&&e.getBoundingClientRect().width&&!e.closest('.out')&&(!e.checkVisibility||e.checkVisibility()));const B=T.map(e=>{const r=document.createRange();r.selectNodeContents(e);return [...r.getClientRects()]});
for(let i=0;i<T.length;i++)for(let j=i+1;j<T.length;j++){if(T[i].contains(T[j])||T[j].contains(T[i]))continue;for(const a of B[i])for(const b of B[j])if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>2&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>5)o.push('글이 겹침: '+T[i].textContent.slice(0,14)+' / '+T[j].textContent.slice(0,14))}return [...new Set(o)].slice(0,4)}"""
SMALL = "()=>[...new Set([...document.querySelectorAll('body *')].filter(e=>[...e.childNodes].some(n=>n.nodeType==3&&n.data.trim())&&e.getBoundingClientRect().width&&parseFloat(getComputedStyle(e).fontSize)<12.5&&!/SCRIPT|STYLE/.test(e.tagName)).map(e=>'글자가 작음 '+getComputedStyle(e).fontSize+' '+e.textContent.slice(0,16)))]"
def every_state(u, js, where=""):
    """첫 화면, 재료를 고른 화면, 빈칸 채우기, 채운 뒤 장볼 것, AI 답, 만드는 순서, 김치 화면에서 모두 잰다."""
    run = lambda name: u.bad.extend(f"{name}: {x}" for x in u.p.evaluate(js))
    u.open(); u.p.wait_for_timeout(250); run("첫 화면"); u.pick("새우", "우유"); still(u); run("고른 화면"); u.p.click("[data-do=more]"); run("더 보기"); u.p.click("[data-do=more]"); u.p.click("[data-do=sample]"); u.p.wait_for_selector(".found .cell"); run("붙여 넣은 답"); u.p.click("[data-way=ai]"); poured(u); run("AI가 추천한 것"); u.p.click("[data-way=free]"); u.p.click('[data-food="두부조림"]'); still(u); run("직접 담기"); u.p.click("[data-way=meal]"); still(u); u.next_with_out(); u.to_eat(); run("빈칸 채우기"); u.fill(["새우", "우유"]); u.ready(); run("장볼 것")
    if u.p.locator("[data-ask]").count(): run("AI 답")
    if u.p.locator("[data-tab=cook]").count(): u.p.click("[data-tab=cook]"); u.p.evaluate("document.querySelectorAll('details').forEach(d=>d.open=true)"); run("만드는 순서")
    for f in ("kimchi.html", "ask-dumpling.html", "no-shrimp.html", "give-shrimp.html"): u.open(f); u.p.wait_for_timeout(100); run(f)
for size, how in {"작은 휴대폰": {"viewport": {"width": 320, "height": 568}}, "휴대폰": PHONE, "태블릿": {"viewport": {"width": 820, "height": 1180}}, "컴퓨터": PC}.items():
    case(f"정렬: 칸의 크기, 줄, 가운데 맞춤({size})", **how)(lambda u: every_state(u, GRID)); case(f"정렬: 글이 서로 겹치지 않는다({size})", **how)(lambda u: every_state(u, OVER)); case(f"정렬: 12.5px보다 작은 글자가 없다({size})", **how)(lambda u: every_state(u, SMALL))
@case("정렬: 휴대폰에서 판과 아래 종이의 양끝이 같다", **PHONE)
def _(u): eat(u, "새우"); a, b = u.p.evaluate(BOX, ".tray,.desk"); u.ok(abs(a[0] - b[0]) < 2 and abs(a[2] - b[2]) < 2, f"{a} {b}")
@case("정렬: 컴퓨터에서 양쪽 칸이 화면 가운데에 있다", **PC)
def _(u):
    eat(u, "새우"); l, r = u.p.evaluate(BOX, ".tray")[0][0], u.p.evaluate(BOX, ".desk")[0][2]; w = u.p.evaluate("document.documentElement.clientWidth"); u.ok(abs(l - (w - r)) < 30, f"왼쪽 {l}, 오른쪽 {w - r}")
@case("정렬: 급식 180끼의 이름이 모두 칸 안에 들어간다", viewport={"width": 320, "height": 568})
def _(u):
    u.open()
    for _ in range(len(MEALS)): u.p.click("[data-do=other]"); u.bad += u.p.evaluate("()=>[...document.querySelectorAll('.cell')].filter(c=>[...c.children].some(e=>e.getBoundingClientRect().bottom>c.getBoundingClientRect().bottom+1||e.scrollWidth>e.clientWidth+1&&e.tagName!='IMG')).map(c=>'칸 밖: '+c.innerText)")
@case("정렬: 첫 화면에서 노란 버튼이 스크롤 없이 보인다", **PHONE)
def _(u):
    u.open(); b = u.p.evaluate(BOX, "[data-do=eat]")[0]; u.ok(b[3] <= 844, f"버튼 아래 끝 {b[3]}")
    for n in ("새우", "달걀", "우유", "밀"): u.pick(n); t = u.p.evaluate(BOX, ".say h2")[0]; u.ok(t[3] <= 844, f"{n}: 떨어진 까닭의 제목이 화면 밖 {t[3]}"); b = u.p.evaluate(BOX, ".act .main")[0]; u.note = f"{getattr(u, 'note', '')} {n} {b[3]:.0f}"; u.pick(n)

# 7. 누구나 쓰기
CONTRAST = """()=>{const o=[],C=s=>{const m=s.match(/[\\d.]+/g).map(Number);return [m[0],m[1],m[2],m[3]??1]},L=c=>{const f=c.slice(0,3).map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4});return .2126*f[0]+.7152*f[1]+.0722*f[2]};
const back=e=>{for(;e;e=e.parentElement){const s=getComputedStyle(e);if(C(s.backgroundColor)[3]>.9)return C(s.backgroundColor);if(s.backgroundImage.includes('gradient')&&!e.matches('html,body')){const g=s.backgroundImage.match(/rgb[^)]*\\)/g);if(g)return g.map(C).sort((a,b)=>L(a)-L(b))[0]}}return C(getComputedStyle(document.body).backgroundColor)};
for(const e of document.querySelectorAll('body *')){if(![...e.childNodes].some(n=>n.nodeType==3&&n.data.trim())||!e.getBoundingClientRect().width||/SCRIPT|STYLE/.test(e.tagName))continue;const s=getComputedStyle(e),a=L(C(s.color)),b=L(back(e)),r=(Math.max(a,b)+.05)/(Math.min(a,b)+.05),big=parseFloat(s.fontSize)>=24||parseFloat(s.fontSize)>=18.6&&+s.fontWeight>=700;if(r<(big?3:4.5))o.push(`색 대비 ${r.toFixed(2)}: ${e.textContent.trim().slice(0,16)}`)}return [...new Set(o)]}"""
NAMED = """()=>{const o=[];for(const e of document.querySelectorAll('button,a,input'))if(!(e.getAttribute('aria-label')||e.textContent.trim()||e.labels?.length))o.push('이름 없는 버튼');for(const i of document.images)if(!i.hasAttribute('alt'))o.push('alt 없음');if(document.querySelectorAll('h1').length!=1)o.push('h1이 하나가 아님');let last=0;for(const h of document.querySelectorAll('h1,h2,h3')){const n=+h.tagName[1];if(n>last+1)o.push('제목 순서를 건너뜀: '+h.textContent);last=n}if(document.documentElement.lang!='ko')o.push('언어가 ko가 아님');const id=[...document.querySelectorAll('[id]')].map(e=>e.id);if(new Set(id).size<id.length)o.push('id가 겹침');for(const t of document.querySelectorAll('[role=tab]'))if(!t.closest('[role=tablist]'))o.push('탭 묶음 없음');return o}"""
TOUCH = "()=>[...document.querySelectorAll('button,summary,.main,.go,.act a,nav a')].map(e=>[e.getBoundingClientRect(),e]).filter(([r])=>r.width&&(r.height<43.5||r.width<43.5)).map(([r,e])=>`누르는 곳이 작음 ${r.width.toFixed(0)}×${r.height.toFixed(0)} ${e.textContent.trim().slice(0,12)}`)"
case("누구나: 글자와 바탕의 색 대비가 충분하다", **PHONE)(lambda u: every_state(u, CONTRAST)); case("누구나: 버튼과 그림에 이름이 있고 제목 순서가 맞다", **PHONE)(lambda u: every_state(u, NAMED)); case("누구나: 누르는 곳이 44px 넘는다", **PHONE)(lambda u: every_state(u, TOUCH))
@case("누구나: 키보드로 옮길 때 자리가 보인다", **PC)
def _(u):
    for page in PAGES.values():
        u.open(page)
        for _ in range(15): u.p.keyboard.press("Tab"); u.ok(u.p.evaluate("(e=>e===document.body||getComputedStyle(e).outlineStyle!='none')(document.activeElement)"), f"{page} 테두리 없음: " + u.p.evaluate("document.activeElement.textContent.slice(0,20)"))
@case("누구나: 화면 읽어 주는 프로그램이 빼세요를 읽는다", **PHONE)
def _(u): u.open(); u.pick("새우"); u.next_with_out(); u.ok("빼세요" in u.p.locator(".tray").aria_snapshot(), "빼세요를 안 읽음"); u.ok(u.p.locator("[aria-live]").count(), "바뀐 것을 알려 주지 않음")
@case("누구나: 글씨를 200%로 키워도 쓸 수 있다", viewport={"width": 640, "height": 900})
def _(u): u.open(); u.p.add_style_tag(content="html{zoom:2}"); u.pick("새우"); u.home_right(["새우"]); u.ok(u.p.evaluate("document.documentElement.scrollWidth<=innerWidth+1"), "옆으로 넘침")

# 8. 문장
def home_texts(u, mine):
    """재료마다 급식 10끼의 말을 모은다."""
    u.open(); all_ = [u.p.inner_text("body")]
    for n in mine:
        u.pick(n)
        for _ in range(10): all_.append(u.p.inner_text(".say") + "\n" + u.p.inner_text(".paste .told") + "\n" + u.p.inner_text(".voice")); u.p.click("[data-do=other]")
        u.pick(n)
    return all_
def eat_texts(u):
    all_ = []
    for no in (["새우"], ["밀", "콩"], ["우유"]):
        u.p.goto(u.url); u.p.evaluate("localStorage.clear();sessionStorage.clear()"); eat(u, *no); all_.append(u.p.inner_text("main")); u.fill(no); all_.append(u.p.inner_text("main"))
        for i in range(u.p.locator("[data-ask]").count()): u.p.locator("[data-ask]").nth(i).get_attribute("aria-expanded") == "true" or u.p.locator("[data-ask]").nth(i).click(); all_.append(u.p.inner_text(".sheet"))
        if u.p.locator("[data-tab=cook]").count(): u.p.click("[data-tab=cook]"); u.p.evaluate("document.querySelectorAll('details').forEach(d=>d.open=true)"); all_.append(u.p.inner_text(".sheet"))
    return all_
def plate_texts(u):
    """AI가 추천한 것, 직접 담은 것, 붙여 넣은 답의 말을 재료마다 모은다. AI가 한 말을 그대로 옮긴 칸(.lines)은 우리가 쓴 글이 아니라 뺀다."""
    u.open(); all_ = []; u.p.click("[data-do=sample]"); u.p.wait_for_selector(".found .cell"); u.pick("밀"); u.p.click("[data-way=ai]"); poured(u); u.p.click("[data-do=more]")
    for k in NAMES: u.p.click(f'.chip[data-no="{k}"]'); all_ += [u.p.inner_text(".say"), u.p.evaluate("[...document.querySelectorAll('.found > :not(.lines)')].map(e=>e.innerText).join('\\n')"), u.p.inner_text(".act")]; u.p.click(f'.chip[data-no="{k}"]')
    u.pick("새우", "달걀"); u.p.click("[data-way=free]")
    for f in u.p.locator("[data-food]").evaluate_all("l=>l.map(e=>e.dataset.food)"): u.p.click(f'[data-food="{f}"]'); all_.append(u.p.inner_text(".say"))
    return all_
def page_texts(u):
    all_ = []
    for f in EVERY: u.open(f); all_.append(u.p.inner_text("main"))
    return all_
WORDS = {f"첫 화면 {i + 1}/3": lambda u, i=i: home_texts(u, list(NAMES.values())[i::3]) for i in range(3)} | {"먹을 것 화면": eat_texts, "나머지 화면": page_texts, "급식판에 담은 뒤": plate_texts}
for where, get in WORDS.items(): case(f"문장: 조사가 맞고, 줄인 말과 이상한 글자와 금지한 말이 없다({where})", **PHONE)(lambda u, get=get: right_words(u, "\n".join(get(u))))
def right_words(u, text):
    t = re.sub(r"(?<=\d)~(?=\d)", "에서 ", text.replace("식품의약품안전처", "")); batchim = lambda w: (ord(w[-1]) - 0xAC00) % 28 > 0
    for w, j in re.findall(r"([가-힣]{2,}?)(을|를) (?:못|넣지|빼)", t): u.ok(batchim(w) == (j == "을"), f"조사: {w}{j}")
    for w, j in re.findall(r"([가-힣]{2,}?)(이|가) (?:안 들어간|든|보이는)", t): u.ok(batchim(w) == (j == "이"), f"조사: {w}{j}")
    for bad in ["undefined", "NaN", "null", "[object", "안전", "인증", "보증", "치료", "~", "사서 ", "  ,", ", ,", "..", " .", "한눈에", "AI 기반", "인사이트"]: u.ok(bad not in t, f"나오면 안 되는 말 {bad!r}: " + (t[max(0, t.find(bad) - 20):t.find(bad) + 20] if bad in t else ""))
@case("문장: 우리가 쓴 문장은 끝에 마침표나 물음표가 있다", **PHONE)
def _(u):
    eat(u, "새우"); u.bad += u.p.evaluate("()=>[...document.querySelectorAll('header p,.say p,.sheet>p')].map(e=>e.innerText.trim()).filter(t=>t&&!/[.?!]$/.test(t))")

# 9. 보안과 개인정보
@case("보안: 인터넷에 올릴 파일에 키와 내 컴퓨터 주소가 없다")
def _(u):
    env = env_lines(); keys = [l.split("=", 1)[1].strip().strip('"') for l in env if "=" in l and not l.startswith("#")]; keys = [k for k in keys if len(k) > 9]
    for f in [f for d in (DIST, ROOT / "src", ROOT / "tools", ROOT / "tests") for f in d.rglob("*") if f.is_file() and f.suffix in (".html", ".mjs", ".css", ".json", ".py")]:
        t = f.read_text(encoding="utf8"); u.ok(not any(k in t for k in keys), f"{f.name}에 키"); f.is_relative_to(DIST) and u.ok(not re.search(r"C:[\\/]|Users[\\/]|127\.0\.0\.1|localhost|@[a-z]+\.(com|co\.kr)", t), f"{f.name}에 내 컴퓨터 주소")
@case("보안: 고른 것과 적은 것을 밖으로 보내지 않는다", **PHONE)
def _(u):
    out = []; u.p.on("request", lambda r: out.append((r.method, r.url, r.post_data))); u.open(); u.write("오이"); u.pick("새우"); u.next_with_out(); u.to_eat(); u.fill(["새우"]); u.p.wait_for_timeout(200)
    for m, x, d in out: u.ok(m == "GET" and not d and "%EC%98%A4" not in x and "?" not in x.replace("?family=", "").replace("?again", ""), f"{m} {x[:90]}"); u.ok(re.match(re.escape(u.url) + "|https://(fonts.googleapis.com|fonts.gstatic.com|cdn.jsdelivr.net)/|data:", x), f"모르는 곳: {x[:80]}")
    u.ok(not u.c.cookies(), "쿠키를 남김")
for bad in ["<script>window.x=1</script>가", "\"><svg onload=window.x=1>나", "'+window.x+'다"]: case(f"보안: 태그를 적어도 글로만 나온다 {bad[:12]}", **PHONE)(lambda u, bad=bad: (u.open(), u.write(bad), u.ok(u.p.evaluate("window.x") is None and not u.p.locator(".chip svg,.chip script").count(), "태그가 실행됨"), u.look("첫 화면"), u.to_eat(), u.ok(u.p.evaluate("window.x") is None, "다음 화면에서 실행됨")))

# 10. 공모전 규칙과 검색
class Head(HTMLParser):
    def __init__(self, text): super().__init__(); self.meta, self.links, self.title, self.on = {}, [], "", False; self.feed(text)
    def handle_starttag(self, t, a):
        a = dict(a); self.on = t == "title"
        if t == "meta" and (a.get("name") or a.get("property")): self.meta[a.get("name") or a["property"]] = a.get("content", "")
        if t == "a": self.links.append(a.get("href", ""))
    def handle_data(self, d): self.title += d if self.on else ""
    def handle_endtag(self, t): self.on = False
for page in EVERY:
    @case(f"규칙: {page}의 첫 HTML에 내용, 제목, 설명, 출처가 있다")
    def _(u, page=page):
        t = (DIST / page).read_text(encoding="utf8"); h = Head(t); u.ok(10 < len(h.title) < 60, f"제목 {h.title}"); u.ok(40 < len(h.meta.get("description", "")) < 170, "설명 길이"); u.ok("<h1>" in t and t.count("<li") >= 5, "내용이 비어 있음"); u.ok("나이스 교육정보 개방 포털" in t, "나이스 출처 없음"); u.ok("GenRank.com" in t or page.startswith("no-") and "genrank" not in t, "젠랭크 출처 없음"); u.ok(not re.search("한눈에|AI 기반|인사이트", t), "흔한 말")
        for l in h.links: u.ok(l.startswith("https://") or l.startswith("./#/") or (DIST / (l.split("#")[0] or "index.html").replace("./", "index.html")).is_file(), f"없는 곳으로 가는 링크 {l}")
@case("규칙: 화면마다 제목과 설명이 다르다")
def _(u): h = [Head((DIST / (p or "index.html")).read_text(encoding="utf8")) for p in EVERY]; u.ok(len({x.title for x in h}) == len({x.meta["description"] for x in h}) == len(EVERY) == 58, "겹침")
@case("규칙: 공유 그림(og:image)이 화면마다 있다")
def _(u): u.bad += [f"{p}에 없음" for p in EVERY if "og:image" not in Head((DIST / (p or "index.html")).read_text(encoding="utf8")).meta]
@case("규칙: 젠랭크 자료마다 질문 링크와 측정 주가 있다", **PHONE)
def _(u):
    for no in (["밀"], ["새우"]):
        u.p.goto(u.url); u.p.evaluate("localStorage.clear();sessionStorage.clear()"); eat(u, *no); u.fill(no); u.p.click("[data-tab=buy]")
        for i in range(u.p.locator("[data-ask]").count()): u.p.locator("[data-ask]").nth(i).get_attribute("aria-expanded") == "true" or u.p.locator("[data-ask]").nth(i).click(); [u.ok(re.search(r"\d+월 \d+일 주", f.inner_text()) and "genrank.com/ko-kr/q/" in f.inner_html(), "링크나 주가 없음: " + f.inner_text()[:40]) for f in u.p.locator(".from").all()]
@case("규칙: 추천을 순위라고 하지 않고 AI 이름을 앞세우지 않는다", **PHONE)
def _(u): t = "".join(f.read_text(encoding="utf8") for f in (ROOT / "src/screens").glob("*.mjs")); [u.ok(w not in t, f"쓴 말: {w}") for w in ("1위", "순위", "베스트", "최고의", "가장 좋은")]

if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf8"); A = sys.argv[1:]; part = A[A.index("--part") + 1] if "--part" in A else "1/1"; word = next((a for i, a in enumerate(A) if not a.startswith("--") and (not i or A[i - 1] != "--part")), ""); i, n = map(int, part.split("/"))
    todo = [c for c in CASES if (word in c[0] if word else not c[0].startswith("속도"))][i - 1::n]; url, fail, start = serve(DIST), 0, time.time()
    if "--list" in A: print(len(CASES), *[c[0] for c in CASES], sep="\n"); sys.exit()
    with sync_playwright() as pw:
        b = pw.chromium.launch(channel="chrome")
        for name, how, fn in todo:
            u = Person(b, url, how); u.note = ""
            try: fn(u)
            except Exception as e: u.bad.append("멈춤: " + str(e).split("\n")[0][:160])
            u.bad += [f"오류 {e}" for e in u.errors]; u.c.close()
            if u.bad: fail += 1; print("✗", name, *["    " + str(x)[:220] for x in list(dict.fromkeys(u.bad))[:7]], sep="\n")
            elif u.note: print("○", name, "|", u.note)
    print(f"{part}: {len(todo)}가지 가운데 통과 {len(todo) - fail}, {time.time() - start:.0f}초"); sys.exit(bool(fail))
