"""첫 화면을 실제로 눌러 본다. 사용: python tests/check_screen.py [너비 …]"""
import random, sys
from pathlib import Path
from playwright.sync_api import sync_playwright
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'tools'))
from common import DIST, serve
LOOK = """()=>{const o=[],w=innerWidth;if(document.documentElement.scrollWidth>w)o.push('옆으로 넘침');for(const e of document.querySelectorAll('button,a,b,span,h1,h2,p,strong,input')){const r=e.getBoundingClientRect();if(r.width&&!e.closest('.line')&&(r.left<0||r.right>w+.5))o.push('밖으로 나감 '+e.textContent.slice(0,20));if(/BUTTON|INPUT/.test(e.tagName)&&r.height<43.5)o.push('작은 버튼 '+e.textContent)}for(const c of document.querySelectorAll('.cell')){const a=c.getBoundingClientRect();for(const e of c.children){const r=e.getBoundingClientRect();if(r.bottom>a.bottom+1||e.scrollWidth>e.clientWidth+1&&!/IMG|BUTTON/.test(e.tagName))o.push('칸 밖 '+e.textContent)}}for(const g of document.images)if(g.complete&&!g.naturalWidth)o.push('그림 없음 '+g.src);if(/undefined|NaN|\\[object/.test(document.body.innerText))o.push('이상한 글자');return o}"""
READY = "document.readyState=='complete'&&(!document.querySelector('.home,.eat,.give')||document.querySelector('#app').dataset.ready)&&document.fonts.status=='loaded'&&[...document.images].every(g=>g.complete)"
bad = []
def run(b, w):
    c = b.new_context(viewport={'width': w, 'height': 760}, locale='ko-KR'); p = c.new_page(); err = []; p.on('pageerror', lambda e: err.append(str(e))); p.on('console', lambda m: m.type == 'error' and err.append(m.text))
    ready = lambda: p.wait_for_function(READY)   # 자료로 다시 그리고 글꼴과 그림까지 다 받은 때
    ok = lambda t, why: t or bad.append(f'{w}: {why}'); p.goto(URL); ready(); outs = lambda: p.locator('.out').count()
    ok(outs() == 0, '처음부터 빠진 것이 있음'); p.click('[data-no="9"]'); ok(p.get_attribute('[data-no="9"]', 'aria-pressed') == 'true', '새우가 안 눌림'); p.reload(); ready(); ok(p.get_attribute('[data-no="9"]', 'aria-pressed') == 'true', '다시 열면 잊음')
    p.click('[data-do=more]'); ok(p.locator('.chip').count() == 19, '19가지가 아님'); p.fill('.picker input', '계란 오이'); p.keyboard.press('Enter'); ok(p.locator('.chip').count() == 20 and p.get_attribute('[data-no="1"]', 'aria-pressed') == 'true', '적은 것이 안 들어감')
    p.fill('.picker input', '!!'); p.keyboard.press('Enter'); ok(p.locator('.chip').count() == 20, '글자 아닌 것이 들어감'); p.fill('.picker input', '<b>x</b>김'); p.keyboard.press('Enter'); ok(p.locator('.chip b').count() == 0, '태그가 그대로 들어감')
    p.click('[data-do=more]'); ok(p.locator('.chip[aria-pressed=true]').count() == 4, '접으면 고른 것이 안 보임')
    for n in range(4): p.locator('.chip[aria-pressed=true]').first.click()
    ok(outs() == 0, '다 풀어도 남음'); first = p.inner_text('.tray'); p.click('[data-do=other]'); ok(p.inner_text('.tray') != first, '다른 급식이 안 나옴')
    r = random.Random(w)
    for n in range(70):
        q = p.locator('button:not([data-do=eat]):not(form button):visible'); q.nth(r.randrange(q.count())).click()
        p.wait_for_function("document.getAnimations().every(a=>a.playState!='running')")   # 급식판이 기운 동안에는 칸을 재지 않는다
        for x in p.evaluate(LOOK): bad.append(f'{w} {n}번째: {x}')
    # 떨어진 음식의 질문 화면으로 간다. 고른 것이 없으면 떨어진 음식도 없다
    for x in p.locator('.chip[aria-pressed=true]').all(): p.locator('.chip[aria-pressed=true]').first.click()
    p.click('[data-way=meal]'); ok(p.locator('[data-fell]').count() == 0, '고른 것이 없는데 떨어진 음식이 있음'); p.click('[data-no="9"]')
    for n in range(30): ok(p.locator('[data-fell]').count() == outs(), f'다른 급식 {n}번째에 떨어진 수가 다름'); p.click('[data-do=other]')
    while not p.locator('.act a.go').count(): p.click('[data-do=other]')
    to = p.get_attribute('.act a.go', 'href'); c.grant_permissions(['clipboard-read', 'clipboard-write'], origin=URL.rstrip('/')); seen = p.inner_text('.tray'); p.click('.act a.go'); ready(); ok(p.url.endswith(to), '질문 화면으로 안 감'); p.click('[data-do=copy]'); p.wait_for_timeout(200)
    ok(p.evaluate('navigator.clipboard.readText()') == p.inner_text('.phrase'), '복사한 글이 다름'); ok('복사했어요' in p.inner_text('.done'), '복사했다는 말이 없음')
    for x in p.evaluate(LOOK): bad.append(f'{w} 질문: {x}')
    p.click('nav a'); ready(); ok(p.inner_text('.tray') == seen, '돌아오면 급식이 바뀜'); ok(p.get_attribute('[data-no="9"]', 'aria-pressed') == 'true', '돌아오면 고른 것을 잊음')
    # 고른 급식 다음 화면: 채우기, 장볼 것, AI 질문, 만드는 순서, 돌아왔다 다시 와도 그대로인지
    look = lambda where: [bad.append(f'{w} {where}: {x}') for x in p.evaluate(LOOK)]
    for n in range(12):
        while not outs(): p.click('[data-do=other]')
        p.click('[data-do=eat]'); ready(); ok(p.locator('.blank').count() > 0 and p.locator('.picks button').count() > 0, f'채울 것이 없음 {n}'); look('채우기'); p.locator('.more button').first.click(); look('다른 음식')
        for i in range(9):
            if not p.locator('.blank').count(): break
            q = p.locator('.picks button'); q.nth(r.randrange(q.count())).click()
        ok(not p.locator('.blank').count() and p.get_attribute('[data-tab=buy]', 'aria-selected') == 'true', '다 채워도 장볼 것으로 안 감'); look('장볼 것'); q = p.locator('[data-have]').first; gone = q.inner_text(); q.click(); p.click('[data-do=send]'); p.wait_for_timeout(60); t = p.evaluate('navigator.clipboard.readText()'); ok(t.startswith('오늘 먹을 것: ') and gone not in t.split('\n')[1].removeprefix('장볼 것: ').split(', ') and '새우' in t, '보낸 글이 다름 ' + t)
        for i in range(p.locator('[data-ask]').count()): p.locator('[data-ask][aria-expanded=false]').count() and i and p.locator('[data-ask]').nth(i).click(); look('AI 질문'); ok('새우' in p.inner_text('.phrase'), '물을 문장에 새우가 없음')
        if p.locator('.asks button').count(): p.click('[data-do=copy]'); p.wait_for_timeout(60); ok(p.evaluate('navigator.clipboard.readText()') == p.inner_text('.phrase'), '물을 문장이 다르게 복사됨')
        if p.locator('[data-tab=cook]').count(): p.click('[data-tab=cook]'); p.evaluate("document.querySelectorAll('details').forEach(d=>d.open=true)"); look('만드는 순서'); ok(not any('새우' in x for x in p.locator('details ol').all_inner_texts()), '레시피에 새우'); q = p.locator('details .phrase').all_inner_texts(); ok(all('새우 알레르기가 있어. 새우를 넣지 않고' in x for x in q), '만드는 법 문장이 다름')
        if p.locator('details [data-do=copy]').count(): p.locator('details [data-do=copy]').last.click(); p.wait_for_timeout(60); ok(p.evaluate('navigator.clipboard.readText()') == q[-1], '다른 음식의 문장이 복사됨')
        kept = p.inner_text('.tray'); p.reload(); ready(); ok(p.inner_text('.tray') == kept, '새로 고치면 채운 것을 잊음'); p.click('nav a'); ready(); p.click('[data-do=other]')
    # 밀을 고르면 빵 질문이 늘 있고, 밀가루 없는 빵을 물은 답이 이어서 나온다
    p.click('[data-no="6"]'); p.click('[data-do=eat]'); ready(); p.click('[data-tab=buy]'); q = p.locator('[data-ask=supermarket-packaged-bread-brands]'); ok(q.count() == 1, '밀을 골랐는데 빵 질문이 없음'); q.get_attribute('aria-expanded') == 'true' or q.click(); ok(p.locator('.talk').count() == 2 and p.locator('.phrase').count() == 1, '빵 답이 둘이 아님'); look('빵')
    for e in err: bad.append(f'{w}: 오류 {e}')
    c.close(); g = b.new_context(viewport={'width': w, 'height': 760}).new_page(); g.route('**/img/*', lambda x: x.abort()); g.goto(URL); g.wait_for_timeout(2500)
    ok(g.locator('.tray .nopic').count() == g.locator('.cell').count(), '그림을 못 받았을 때 이름이 크게 안 나옴')
    for x in g.evaluate(LOOK): bad.append(f'{w} 그림 없음: {x}')
    q = b.new_context(viewport={'width': w, 'height': 760}).new_page(); q.route('**/data.json', lambda x: x.abort()); q.goto(URL); q.wait_for_selector('[role=alert]', timeout=5000); ok(q.locator('.cell').count() == 0, '자료를 못 받았는데 못 뺀 급식이 남아 있음')
if __name__ == '__main__':
    URL = serve(DIST)
    with sync_playwright() as pw:
        b = pw.chromium.launch(channel='chrome'); W = [int(x) for x in sys.argv[1:]] or [320, 390, 900, 1440]
        for w in W: run(b, w)
    print(W, '이상', len(bad)); print('\n'.join(dict.fromkeys(bad[:15]))); sys.exit(bool(bad))
