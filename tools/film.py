"""앱을 직접 써 보는 세로 영상(1080×1920)을 찍는다. 네이버 클립은 위아래를 8%쯤 잘라 보여 주므로 자막을 그만큼 아래에 둔다. 화면을 1/30초씩 멈춰 가며 찍으므로 컴퓨터가 느려도 끊기지 않는다.
사용: python film.py <저장할 폴더> [--sound 음악파일]. 먼저 node tools/build.mjs. 결과: <폴더>/meal_knows.mp4, 장면마다의 확인용 사진"""
import shutil, subprocess, sys, time
from pathlib import Path
from playwright.sync_api import sync_playwright
from common import DIST, HERE, serve

FFMPEG = HERE.parents[2] / "Shared/Tools/ffmpeg/ffmpeg.exe"
STAGE = """<!DOCTYPE html><meta charset=utf-8><link rel=stylesheet href="https://fonts.googleapis.com/css2?family=Jua&display=swap"><style>
*{margin:0;box-sizing:border-box}body{width:540px;height:960px;overflow:hidden;background:#ffd84a;color:#1d2d29;word-break:keep-all}
#say{position:absolute;inset:0 0 auto;height:256px;padding:92px 20px 0;display:grid;place-content:center;text-align:center;font:400 39px/1.28 Jua}#say em{font-style:normal;color:#e02718}
#phone{position:absolute;left:40px;top:262px;width:460px;height:860px;border:10px solid #1d2d29;border-bottom:0;border-radius:44px 44px 0 0;overflow:hidden;background:#256959}
iframe{border:0;width:390px;height:760px;transform:scale(1.1282);transform-origin:0 0}
#tap{position:absolute;width:64px;height:64px;margin:-32px;border-radius:50%;background:#ffffffb0;border:4px solid #1d2d29;opacity:0}
#end{position:absolute;inset:0;display:none;place-content:center;justify-items:center;gap:26px;text-align:center;background:#256959;color:#fff;font:400 30px/1.4 Jua}#end b{font-size:74px;font-weight:400;line-height:1.15}#end i{font-style:normal;padding:12px 24px;border-radius:14px;background:#ffd84a;color:#1d2d29;font-size:29px}#end small{font-size:22px;color:#cfe6df}
</style><div id=say></div><div id=phone><iframe src="/"></iframe></div><div id=tap></div>
<div id=end><b>급식은<br>알고 있다</b><span>못 먹는 것을 누르면<br>급식판에서 떨어져요.</span><i>kimseonga.github.io/meal-knows</i><small>출처: GenRank.com API,<br>나이스 교육정보 개방 포털</small></div>"""
STEP = """k=>{const w=document.querySelector('iframe').contentWindow;let on=0;for(const a of w.document.getAnimations()){a.pause();const end=a.effect.getComputedTiming().endTime;a.now=(a.now??0)+k*1000/30;if(a.now>=end)a.finish();else{a.currentTime=a.now;on++}}return on}"""

# 앱이 내는 소리의 시각을 적어 둔다. 낮은 소리(150)는 담기는 소리, 높은 소리(612)는 급식판이 부딪히는 소리
RINGS = "top.rings??=[];const S=OscillatorNode.prototype.start;OscillatorNode.prototype.start=function(t){const f=Math.round(this.frequency.value);if(f==150||f==612)top.rings.push([f==150?'thud':'clang',t-this.context.currentTime]);return S.call(this,t)}"


class Film:
    def __init__(self, p, out): self.p, self.out, self.n, self.last, self.list = p, out, 0, None, []; self.app = p.frame_locator("iframe"); self.marks = []
    def shot(self): self.last = self.out / f"{self.n:05}.jpg"; self.p.screenshot(path=self.last, type="jpeg", quality=93); self.n += 1; self.list.append([self.last.name, 1])
    def play(self, seconds):
        """움직이는 것이 있으면 한 장씩 찍고, 없으면 마지막 사진을 이어 쓴다."""
        for i in range(round(seconds * 30)):
            for name, wait in self.p.evaluate("rings.splice(0)"): self.marks.append((sum(x[1] for x in self.list) / 30 + max(0, wait), name))
            if self.p.evaluate(STEP, 1) or not i: self.shot()
            else: self.list[-1][1] += 1
    def say(self, html): self.p.evaluate("h=>{document.querySelector('#say').innerHTML=`<p>${h}</p>`}", html); self.marks.append((sum(x[1] for x in self.list) / 30, html))
    def box(self, css, i=0): b = self.app.locator(css).nth(i).bounding_box(); return b["x"] + b["width"] / 2, b["y"] + b["height"] / 2
    def scroll(self, css, top, seconds=.9):
        a, b = self.p.evaluate("([c,t])=>{const w=document.querySelector('iframe').contentWindow,y=w.scrollY,e=w.document.querySelector(c);return [y,Math.max(0,Math.min(w.document.documentElement.scrollHeight-w.innerHeight,y+e.getBoundingClientRect().top-t))]}", [css, top]); n = round(seconds * 30)
        for i in range(1, n + 1): x = i / n; self.p.evaluate("y=>document.querySelector('iframe').contentWindow.scrollTo(0,y)", a + (b - a) * (x * x * (3 - 2 * x))); self.p.evaluate(STEP, 1); self.shot()
    def tap(self, css, i=0, after=1.0, wait=None):
        x, y = self.box(css, i); show = lambda o, s: self.p.evaluate("([x,y,o,s])=>{const t=document.querySelector('#tap');t.style.cssText=`left:${x}px;top:${y}px;opacity:${o};transform:scale(${s})`}", [x, y, o, s])
        for o, s in [(.3, 1.5), (.6, 1.3), (.9, 1.1), (1, .95), (1, .8)]: show(o, s); self.shot()
        self.marks.append((sum(q[1] for q in self.list) / 30, "tap")); self.app.locator(css).nth(i).evaluate("e=>e.click()")
        if wait: self.app.locator(wait).first.wait_for(); self.p.wait_for_function("(()=>{const d=document.querySelector('iframe').contentDocument;return d.querySelector('[data-ready]')&&d.fonts.status=='loaded'&&[...d.images].every(i=>i.complete)})()")
        for o, s in [(.8, .9), (.5, 1.1), (.2, 1.3), (0, 1.5)]: show(o, s); self.p.evaluate(STEP, 1); self.shot()
        self.play(after)
    def check(self, name): shutil.copyfile(self.last, self.out.parent / f"check_{name}.jpg")


LOADED = "(()=>{const d=document.querySelector('iframe').contentDocument;return d&&d.querySelector('[data-ready]')&&d.fonts.status=='loaded'&&document.fonts.status=='loaded'&&[...d.images].every(i=>i.complete)})()"
def until(f, js, most=20):
    """화면이 그렇게 될 때까지 찍는다."""
    for _ in range(round(most * 10)):
        if f.p.evaluate("js=>new Function('d','return '+js)(document.querySelector('iframe').contentDocument)", js): return
        f.play(.1)
    raise SystemExit("기다려도 안 됨: " + js)


def story(f):
    f.p.wait_for_function(LOADED)
    f.say("새우를 못 먹으면<br><em>김치</em>는 괜찮을까요?"); f.play(1.5); f.tap('[data-no="9"]', after=1.9); f.check("1")
    f.say("급식에 나온 깍두기와 총각김치<br>100번 중 <em>97번</em> 새우 표시"); f.play(2.6)
    f.scroll(".floor", 60, .7); f.say("추천한 AI의 답 72개 중<br>알레르기를 말한 답은 <em>0개</em>"); f.play(3.2); f.check("2")
    f.scroll("h1", 24, .7); f.say("AI가 추천한 음식만<br>담아 보면?"); f.play(.8); f.tap("[data-way=ai]", after=.3); until(f, "d.querySelector('.say h2').textContent.includes('추천한')"); f.play(1.2)
    f.say("우유까지 못 먹으면<br><em>더 많이 떨어져요</em>"); f.play(.6); f.tap('[data-no="2"]', after=2.6); f.check("3")
    f.scroll(".act", 380, .7); f.say("내 급식판을<br>친구에게 보내면"); f.play(.8); f.tap("[data-do=send]", after=1.5); f.check("4")
    f.p.evaluate("document.querySelector('iframe').src='/give.html#9,2'"); f.app.locator(".line").wait_for(); f.p.wait_for_function(LOADED); f.say("친구가 차려 줄 음식을<br>담아 볼 수 있어요"); f.play(1.4)
    f.tap('[data-food="잡채"]', after=.9); f.tap('[data-food="배추김치"]', after=1.9); f.say("내가 못 먹는 음식은<br><em>친구 화면에서도 떨어져요</em>"); f.play(2.2); f.check("5")
    f.p.evaluate("document.querySelector('iframe').src='/'"); f.app.locator("[data-do=eat]").wait_for(); f.p.wait_for_function(LOADED); f.scroll(".act", 420, .01); f.say("빈칸은<br>다른 음식으로 채우고"); f.tap("[data-do=eat]", after=.8, wait=".picks button"); f.scroll(".tray", 20, .5)
    while f.app.locator(".blank").count(): f.tap(".picks button", after=.7)
    f.check("6"); f.scroll(".desk", 20); f.say("장볼 것까지<br>바로 나와요"); f.play(2.2); f.check("7")
    f.p.evaluate("document.querySelector('#end').style.display='grid'"); f.say(""); f.play(4); f.check("8")


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf8"); began = time.time(); OUT = Path(sys.argv[1]); SHOTS = OUT / "frames"; shutil.rmtree(SHOTS, ignore_errors=True); SHOTS.mkdir(parents=True)
    with sync_playwright() as pw:
        c = pw.chromium.launch(channel="chrome").new_context(viewport={"width": 540, "height": 960}, device_scale_factor=2, locale="ko-KR", permissions=["clipboard-read", "clipboard-write"]); c.add_init_script(RINGS); p = c.new_page(); url = serve(DIST)
        p.route("**/film.html", lambda r: r.fulfill(body=STAGE, content_type="text/html")); p.goto(url + "film.html"); f = Film(p, SHOTS); story(f); c.browser.close()
    (SHOTS / "list.txt").write_text("".join(f"file '{n}'\nduration {k / 30:.5f}\n" for n, k in f.list) + f"file '{f.list[-1][0]}'\n", encoding="utf8"); (OUT / "marks.txt").write_text("\n".join(f"{t:.2f}\t{x}" for t, x in f.marks), encoding="utf8")
    sound = sys.argv[sys.argv.index("--sound") + 1] if "--sound" in sys.argv else None; total = sum(k for _, k in f.list) / 30
    subprocess.run([str(FFMPEG), "-y", "-v", "error", "-f", "concat", "-i", str(SHOTS / "list.txt"), *(["-i", sound] if sound else []), "-vf", "fps=30,format=yuv420p", "-c:v", "libx264", "-crf", "18", "-preset", "medium", *(["-c:a", "aac", "-b:a", "192k"] if sound else []), "-t", f"{total:.3f}", "-movflags", "+faststart", str(OUT / "meal_knows.mp4")], check=True)
    print(f"{total:.1f}초, 사진 {f.n}장, 만드는 데 {time.time() - began:.0f}초")
