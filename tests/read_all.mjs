// 사람이 읽을 것을 한 장으로: 시험이 못 잡는 오류를 눈으로 찾는다. 사용: node tests/read_all.mjs <저장할 파일>. 자료나 규칙을 바꾸면 다시 뽑아, 앞의 것과 달라진 줄만 읽는다
import fs from 'node:fs'; import path from 'node:path';
import { ALLERGY } from '../src/rules/allergy.mjs'; import { shopping } from '../src/rules/shopping.mjs'; import { placed } from '../src/rules/swap.mjs';
const read = f => JSON.parse(fs.readFileSync(path.join(import.meta.dirname, '../data', f), 'utf8')), eat = read('eat.json'), kinds = read('kinds.json'), dishes = read('cache/dishes.json').dishes, all = new Map([...eat.foods.map(placed), ...read('meals.json').flatMap(m => m.items)].map(i => [i[0], i])), out = [], by = {}, made = [], bare = [], ready = [], lack = [];
// 급식표에 거의 늘 표시되는 재료인데 장볼 것에는 그럴 만한 것이 없는 음식
const HINT = { 1: /달걀|메추리|마요|오므|돈가스|튀김|전$/, 2: /우유|크림|치즈|버터|요거트/, 3: /메밀/, 4: /땅콩|견과/, 7: /고등어/, 8: /게|맛살/, 9: /새우|해물|김치|된장/, 10: /돼지|햄|소시지|베이컨|만두|순대|등뼈|등갈비|돈가스|고기/, 12: /토마토|케첩/, 15: /닭/, 16: /소고기|소갈비|사골|소머리|차돌|고기/, 17: /오징어|해물|진미채|어묵/, 18: /조개|바지락|홍합|굴소스|해물|전복|조갯살/ };
for (const i of all.values()) {
  (by[i[2]] ??= []).push(i[0]); const { groups: [g], seasoning } = shopping([i], new Set(), eat), c = dishes[i[0]], names = [...g.names, ...seasoning].join(', ');
  if (g.recipe) made.push(`${i[0]} <- ${g.recipe.name} | ${g.recipe.swap?.join('→') ?? ''} | ${names}`); else (g.ready ? ready : bare).push(g.ready ? i[0] : `${i[0]}: ${names}`);
  if (!g.ready && c?.n >= 5) for (const [a, w] of Object.entries(HINT)) if ((c[a] ?? 0) >= c.n * .9 && !w.test(names)) lack.push(`${i[0]}: ${ALLERGY[a]} ${Math.round(100 * c[a] / c.n)}% | ${names}`);
}
const part = (title, rows) => out.push(`\n# ${title}`, ...rows);
part('그림마다 붙는 음식', Object.entries(by).map(([k, n]) => `[${k}] ${kinds[k]?.label ?? "그림 없이 이름만"}: ${n.join(', ')}`)); part('레시피가 붙는 음식', made); part('이름에서 재료를 뽑은 음식', bare); part('그대로 구입', ready); part('급식에는 늘 드는데 장볼 것에 없는 재료', lack);
part('레시피', Object.values(eat.recipes).map(r => `## ${r.name}\n재료: ${r.buy.join(', ')}\n든 것: ${r.marks.map(a => ALLERGY[a]).join(', ')}\n${r.steps.map((s, n) => `${n + 1}. ${s}`).join('\n')}`)); part('AI에게 물을 것', eat.topics.flatMap(t => [t, t.told].filter(Boolean).map(x => `${t.name} | ${x.question} | ${x.names.join(' / ')} | ${x.note ?? ''}`)));
fs.writeFileSync(process.argv[2], out.join('\n').trim()); console.log(`음식 ${all.size}, 레시피 ${made.length}, 이름에서 ${bare.length}, 그대로 ${ready.length}, 살펴볼 것 ${lack.length}`);
