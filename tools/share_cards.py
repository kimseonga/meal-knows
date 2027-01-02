"""카카오톡 같은 곳에 주소를 붙였을 때 뜨는 그림(1200×630)을 화면마다 만든다. 결과: src/og/<화면>.jpg
사용: python share_cards.py (먼저 node tools/build.mjs). 네이버 미리보기는 양옆을 잘라 보여 주므로 글과 급식판을 90px 넘게 안쪽에 둔다. 매주 바뀌는 숫자는 그림에 넣지 않으므로, 음식 그림이나 제목을 바꿨을 때만 다시 만든다."""
import sys, time
from playwright.sync_api import sync_playwright
from common import DIST, HERE, serve

STYLE = """html,body{margin:0;background:#256959;scrollbar-gutter:auto}.card{display:grid;grid-template-columns:1fr 540px;gap:36px;align-items:center;box-sizing:border-box;width:1200px;height:630px;padding:44px 92px;color:#fff;overflow:hidden}
.card h1{font:400 70px/1.16 Jua;margin:0;text-wrap:balance;word-break:keep-all}.card.first h1{font-size:88px}.card p{font:600 30px/1.45 Pretendard;margin:22px 0 0;text-wrap:balance;word-break:keep-all}.card small{display:block;margin-top:38px;font:400 30px/1 Jua;color:#ffd84a}
.card .tray{margin:0;padding:18px;gap:12px;border-radius:38px}.card .cell{min-height:236px}.card .room{padding:38px 34px 30px;border-radius:38px;display:grid;grid-template-columns:100%;justify-items:end}.card .ask{text-wrap:wrap;font-size:31px;line-height:1.4;padding:20px 26px;margin:0;max-width:430px}.card .table{margin:0}.card .table .tray{padding:16px;gap:12px}.card .table .cell{min-height:188px;padding:10px 6px}.card .table .cell img{height:104px}.card .floor{height:104px}.card .floor .empty{font-size:20px;bottom:30px}.card .room img{width:290px;height:auto;margin:24px auto 0;justify-self:center}"""
MAKE = """async () => {
  const at = f => import(new URL(f, location.href)), json = f => fetch(f).then(r => r.json());
  const [{ tray }, { found, avoidPage }, { ALLERGY }, { pageOf }, { josa, esc }, { pictureOf }, { placed }, { poured }, { table, wells }, { giveLink }, eat, { meals, list }] = await Promise.all([at('parts/tray.mjs'), at('screens/avoid.mjs'), at('rules/allergy.mjs'), at('rules/ask.mjs'), at('rules/text.mjs'), at('parts/foods.mjs'), at('rules/swap.mjs'), at('rules/serve.mjs'), at('parts/table.mjs'), at('rules/give.mjs'), json('eat.json'), json('data.json')]);
  const card = (title, say, right, home) => `<div class="card${home ? ' first' : ''}"><div><h1>${title}</h1><p>${say}</p>${home ? '' : '<small>급식은 알고 있다</small>'}</div>${right}</div>`, out = {};
  const givePage = key => giveLink([key]).split('.')[0], falling = no => { const p = poured(list, new Set(no)); return table(wells(p.plate), p.fell); };
  const drawn = m => m.items.length === 6 && m.items.every(i => !i[2].startsWith('name_')) && new Set(m.items.map(i => i[2])).size === 6, n = m => m.items.filter(i => i[1].includes(9)).length;
  const best = (key, k = 2) => meals.filter(drawn).sort((a, b) => Math.abs(a.items.filter(i => i[1].includes(key)).length - k) - Math.abs(b.items.filter(i => i[1].includes(key)).length - k))[0];
  out['index'] = card('급식은<br>알고 있다', '못 먹는 것을 누르면<br>급식판에서 떨어져요.', falling([9]), true);
  out['give'] = card('친구의 급식판', '차려 줄 음식을 담아 보세요. 못 먹는 음식은 떨어져요.', falling([9, 2]));
  for (const key of Object.keys(ALLERGY).map(Number)) out[givePage(key)] = card(`${josa(ALLERGY[key], '을', '를')} 못 먹는<br>친구의 급식판`, '차려 줄 음식을 담아 보세요. 못 먹는 음식은 떨어져요.', falling([key]));
  for (const key of Object.keys(ALLERGY).map(Number)) out[avoidPage(key).replace('.html', '')] = card(`${josa(ALLERGY[key], '을', '를')}<br>못 먹는다면`, '급식표에서 빼야 할 음식을 찾아보세요.', tray(best(key), new Set([key])));
  const pic = { 'soy-sauce': 'tofu', gochujang: 'miso', 'soup-stock': 'anchovy', 'frozen-food': 'cutlet' };
  for (const t of eat.topics) { const k = pic[t.page] ?? t.kinds[0]; out[pageOf(t.page).replace('.html', '')] = card(t.page === 'kimchi' ? '그래도 김치가<br>먹고 싶다면' : `${esc(josa(t.name, '을', '를'))}<br>구입하기 전에`, '못 먹는 것을 AI에게 먼저 말하세요.', `<div class="room"><p class="ask">${esc(t.question)}</p><img src="img/${pictureOf(k, [])}.webp"></div>`); }
  return out;
}"""

if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf8"); began = time.time(); OUT = HERE / "src" / "og"; OUT.mkdir(exist_ok=True); size = 0
    with sync_playwright() as pw:
        p = pw.chromium.launch(channel="chrome").new_page(viewport={"width": 1200, "height": 630}); p.goto(serve(DIST)); p.wait_for_selector("[data-ready]"); cards = p.evaluate(MAKE); p.add_style_tag(content=STYLE)
        for name, html in cards.items():
            p.evaluate("h=>{document.body.innerHTML=h}", html); p.wait_for_function("document.fonts.status=='loaded'&&[...document.images].every(i=>i.complete)"); p.wait_for_function("document.getAnimations().every(a=>a.playState!='running')")
            f = OUT / f"{name}.jpg"; p.screenshot(path=f, type="jpeg", quality=84); size += f.stat().st_size
            for bad in p.evaluate("[...document.images].filter(i=>!i.naturalWidth).map(i=>i.src)"): print("그림 없음", name, bad)
    print(f"{len(cards)}장, {size / 1024:.0f}KB, {time.time() - began:.0f}초")
