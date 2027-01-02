// src와 data를 인터넷에 올릴 dist로 만든다. 사용: node tools/build.mjs
// 올릴 주소를 환경 변수 SITE(예: https://이름.github.io/저장소/)로 주면 대표 주소, 공유 그림, sitemap.xml, robots.txt도 넣는다
import fs from 'node:fs'; import path from 'node:path';
import { home } from '../src/screens/home.mjs';
import { ask } from '../src/screens/ask.mjs';
import { avoid, found } from '../src/screens/avoid.mjs';
import { avoidPage } from '../src/rules/give.mjs';
import { ALLERGY } from '../src/rules/allergy.mjs';
import { pageOf } from '../src/rules/ask.mjs';
import { esc, josa } from '../src/rules/text.mjs';
import { eat } from '../src/screens/eat.mjs';
import { give } from '../src/screens/give.mjs';
import { judge, serveList } from '../src/rules/serve.mjs';
import { cannotEat, giveLink } from '../src/rules/give.mjs';
import { clean } from '../src/serving.mjs';
import { dayNumber } from '../src/store.mjs';

const ROOT = path.resolve(import.meta.dirname, '..'), DONE = path.join(ROOT, 'dist'), OUT = DONE + '.new', SRC = path.join(ROOT, 'src');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8'), write = (f, s) => { const p = path.join(OUT, f); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, s); };
const files = fs.readdirSync(SRC, { recursive: true }).map(f => f.replaceAll('\\', '/')).sort(), modules = files.filter(f => f.endsWith('.mjs'));
const meals = JSON.parse(read('data/meals.json')), kinds = JSON.parse(read('data/kinds.json'));

// 화면이 부르는 파일을 따라가 미리 받을 목록을 만든다
const uses = (f, seen = new Set()) => { if (!seen.has(f)) { seen.add(f); for (const [, to] of read('src/' + f).matchAll(/from '(\.[^']+)'/g)) uses(path.posix.join(path.posix.dirname(f), to), seen); } return [...seen]; };
const first = meals[dayNumber() % meals.length], early = f => `<link rel="preload" href="${f}" as="fetch" crossorigin>`;

const FONTS = ['https://fonts.googleapis.com/css2?family=Jua&display=swap', 'https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/static/pretendard-dynamic-subset.min.css'];
const ICON = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='8' fill='%23256959'/%3E%3Crect x='5' y='8' width='22' height='16' rx='5' fill='%23dfe6e8'/%3E%3Ccircle cx='16' cy='16' r='5' fill='%23e02718'/%3E%3C/svg%3E";
// 화면 하나를 주소 하나로 만든다. 첫 HTML에 내용을 미리 그려 넣는다
const SITE = (process.env.SITE ?? '').replace(/\/*$/, '/').replace(/^\/$/, ''), cards = new Set(files.filter(f => f.startsWith('og/')).map(f => f.slice(3, -4)));
const share = file => { const own = file.replace('.html', ''), card = cards.has(own) ? own : 'index', url = SITE + (file === 'index.html' ? '' : file); return `<meta property="og:image" content="${SITE}og/${card}.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">${SITE ? `<link rel="canonical" href="${url}"><meta property="og:url" content="${url}">` : ''}`; };
const page = (file, { title, description, body, script, name = '', head = '' }) => `<!DOCTYPE html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title><meta name="description" content="${esc(description)}">
<meta property="og:title" content="${title}"><meta property="og:description" content="${esc(description)}"><meta property="og:site_name" content="급식은 알고 있다">${share(file)}<meta property="og:type" content="website"><meta property="og:locale" content="ko_KR"><meta name="theme-color" content="#256959">
<link rel="icon" href="${ICON}"><link rel="stylesheet" href="style.css">${head}
${FONTS.map(f => `<link rel="stylesheet" href="${f}" media="print" onload="this.media='all'">`).join('\n')}
${uses(script).map(f => `<link rel="modulepreload" href="${f}">`).join('\n')}
</head><body><main id="app" class="${name}" data-day="${dayNumber()}">${body}</main>
<script type="module" src="${script}"></script></body></html>`;
// 질문 화면: 급식에서 그 음식에 많았던 재료를 함께 쓴다
const EAT = JSON.parse(read('data/eat.json')), AI = JSON.parse(read('data/voice.json')), KIMCHI = JSON.parse(read('data/kimchi.json'));
const TOPICS = EAT.topics.map(t => { const s = t.kinds.map(k => kinds[k]).filter(Boolean).sort((a, b) => b.n - a.n)[0]; return { ...t, stats: s && Object.keys(s.has).length ? s : null, marks: s ? Object.keys(s.has).map(Number) : [] }; });
const SERVE = serveList(JSON.parse(read('data/names.json')), EAT.topics);
const givePage = no => ({ body: give({ no: new Set(no), who: [], ...clean(), list: SERVE, friends: [], sent: '' }), script: 'give.mjs', name: 'home give', head: early('serve.json') });
const words = t => {
  const top = t.stats ? Object.entries(t.stats.has).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([k, n]) => `${ALLERGY[k]} 표시가 100번 중 ${n}번`).join(', ') : '', isKimchi = t.page === 'kimchi';
  return { title: isKimchi ? '새우 알레르기가 있을 때 김치 고르는 법: 급식은 알고 있다' : `${t.name}, 알레르기가 있을 때 AI에게 묻는 법: 급식은 알고 있다`,
    description: `"${t.question}"라고 물은 AI의 답 ${t.answers}개 가운데 알레르기를 말한 답은 ${t.allergy ? `${t.allergy}개였어요` : '하나도 없었어요'}.${top ? ` 학교 급식에 나온 ${t.stats.label}에는 ${top} 있었어요.` : ''} 못 먹는 것을 먼저 말하고 묻는 문장을 만들어 드려요.`,
    body: ask({ t, stats: t.stats, dishes: isKimchi ? KIMCHI.dishes : null, child: isKimchi ? EAT.topics.find(x => x.page === 'white-kimchi') : null, others: EAT.topics.filter(x => x !== t && x.page !== t.page) }) };
};
const avoidWords = key => { const { many, share } = found(EAT, key), name = ALLERGY[key]; return `전국 학교 급식에서 ${name} 표시가 많았던 음식과 거의 없던 음식을 모았어요.${many.length ? ` ${many.slice(0, 2).map(f => `${f[0]} 100번 중 ${share(f)}번`).join(', ')}.` : ''} ${josa(name, '을', '를')} 뺀 급식도 바로 볼 수 있어요.`; };
const PAGES = {
  'index.html': {
    title: '급식은 알고 있다: 못 먹는 것을 빼고 정하는 오늘 한 끼', description: '새우, 달걀, 우유, 밀처럼 못 먹는 것을 누르면 전국 학교 급식에서 빼야 할 음식을 알려 드려요. 뺀 자리에 넣을 음식과 장볼 것, AI에게 물어볼 문장까지 만들 수 있어요.',
    body: home({ meal: first, kinds, no: new Set(), open: false, ai: AI, how: 1, way: 'meal', list: SERVE, sent: '', ...clean() }), script: 'main.mjs', name: 'home', head: early('data.json') },
  'eat.html': {
    title: '오늘 먹을 것과 장볼 것: 급식은 알고 있다', description: '못 먹는 음식을 뺀 자리에 넣을 음식을 고르고, 장볼 것과 만드는 순서를 볼 수 있어요. 재료를 구입할 때 AI에게 물어볼 문장도 만들어 드려요.',
    body: eat({ ...JSON.parse(read('data/eat.json')), meal: first, no: new Set(), fill: {}, have: new Set(), tab: 'buy', at: -1, turn: 0, ask: null, sent: '', check: new Set() }), script: 'eat.mjs', name: 'eat', head: early('data.json') + early('eat.json') },
  'give.html': { title: '친구가 못 먹는 음식은 담기지 않는 급식판: 급식은 알고 있다', description: '친구에게 차려 줄 음식을 담아 보세요. 학교 급식표에 그 재료 표시가 많던 음식은 급식판에서 떨어져요. 받은 급식판은 모아 두고 다시 열 수 있어요.', ...givePage([]) },
  ...Object.fromEntries(Object.keys(ALLERGY).map(Number).map(key => { const fell = SERVE.map(f => judge(f, new Set([key]))).filter(f => f.fell).slice(0, 3).map(f => f.name); return [giveLink([key]), { title: `${cannotEat([key])} 친구의 급식판: 급식은 알고 있다`, description: `차려 줄 음식을 담아 보세요. ${josa(ALLERGY[key], '이', '가')} 자주 들어가는 음식은 급식판에서 떨어져요.${fell.length ? ` ${josa(fell.join(', '), '은', '는')} 떨어지고, 다른 음식은 담겨요.` : ' 직접 적은 음식도 학교 급식표와 견주어 드려요.'}`, ...givePage([key]) }]; })),
  ...Object.fromEntries(TOPICS.map(t => [pageOf(t.page), { ...words(t), script: 'ask.mjs', name: 'kimchi' }])),
  ...Object.fromEntries(Object.keys(ALLERGY).map(Number).map(key => [avoidPage(key), {
    title: `${josa(ALLERGY[key], '을', '를')} 못 먹을 때 살펴볼 급식 음식: 급식은 알고 있다`, description: avoidWords(key), body: avoid({ key, eat: EAT, topics: TOPICS, source: EAT.source }), script: 'ask.mjs', name: 'kimchi' }])),
};

fs.rmSync(OUT, { recursive: true, force: true });
for (const f of modules) write(f, fs.readFileSync(path.join(SRC, f), 'utf8'));
for (const d of ['img', 'og']) if (fs.existsSync(path.join(SRC, d))) fs.cpSync(path.join(SRC, d), path.join(OUT, d), { recursive: true });
write('style.css', files.filter(f => f.endsWith('.css')).map(f => fs.readFileSync(path.join(SRC, f), 'utf8')).join(''));
write('eat.json', read('data/eat.json')); write('serve.json', JSON.stringify(SERVE)); write('paste.json', JSON.stringify({ foods: JSON.parse(read('data/names.json')), asked: JSON.parse(read('data/asked.json')) })); write('data.json', JSON.stringify({ meals, kinds, ai: AI, list: SERVE })); for (const [f, p] of Object.entries(PAGES)) write(f, page(f, p));
if (SITE) { write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${Object.keys(PAGES).map(f => `<url><loc>${SITE}${f === 'index.html' ? '' : f}</loc></url>`).join('\n')}\n</urlset>\n`); write('robots.txt', `User-agent: *\nAllow: /\nSitemap: ${SITE}sitemap.xml\n`); }
const made = fs.readdirSync(OUT, { recursive: true, withFileTypes: true }).filter(f => f.isFile()), size = made.reduce((n, f) => n + fs.statSync(path.join(f.parentPath, f.name)).size, 0);
// 다 만든 뒤에 바꿔 놓는다. 만들다 멈추거나 바꾸지 못하면 앞의 dist가 그대로 남는다
const OLD = DONE + '.old', move = (from, to) => { for (let n = 0; ; n++) try { return fs.renameSync(from, to); } catch (e) { if (n > 24) throw e; Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 200); } }; // 윈도우는 방금 쓴 폴더를 백신이 잠깐 잡고 있어 다시 해 본다
fs.rmSync(OLD, { recursive: true, force: true, maxRetries: 10 }); if (fs.existsSync(DONE)) move(DONE, OLD);
try { move(OUT, DONE); } catch (e) { if (fs.existsSync(OLD)) move(OLD, DONE); throw e; }
fs.rmSync(OLD, { recursive: true, force: true, maxRetries: 10 });
console.log(`파일 ${made.length}개, ${(size / 1024).toFixed(0)}KB, ${(performance.now() / 1000).toFixed(2)}초`);
