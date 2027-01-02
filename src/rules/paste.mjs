// AI의 답을 붙여 넣으면 음식 이름을 찾아, 학교 급식에서 그 음식에 못 먹는 재료 표시가 얼마나 많았는지 견준다. 글은 이 기기 밖으로 나가지 않는다
import { ALLERGY, inName, maybeIn, obvious, wordsOf } from './allergy.mjs';
import { cannot, names } from './ask.mjs';
import { COOKED, PLACE, readLines, unasked, unmark } from './answer.mjs';
import { KNOWN, lookInside, spotted } from './inside.mjs';
import { hitsOf, OFTEN, SOME } from './serve.mjs';
import { josa } from './text.mjs';
import { IN, MAYBE_IN, simple } from './words.mjs';

export const askMenu = no => `${cannot(no)} ${josa(names(no), '이', '가')} 안 들어간 오늘 저녁 밥상을 밥, 국, 반찬 세 가지로 추천해 줘. "김구이: 김, 소금"처럼 한 줄에 음식 하나씩, 이름 뒤에 들어가는 재료를 적어 줘.`;
// 빼라고 한 음식을 다시 물을 문장. 못 먹는 것이 여럿이면 그 음식들에서 걸린 것만 말한다
export function askAgain(bad, no) {
  const word = names(new Set([...no].filter(k => bad.some(f => f.keys.includes(k)))));
  return `${josa(bad.map(f => f.name).join(', '), '을', '를')} 추천했는데, ${josa(word, '이', '가')} 들어 있을 수 있는 음식이야. ${josa(word, '을', '를')} 넣지 않고 만드는 법을 알려 주거나 다른 음식으로 바꿔 줘.`;
}
// 급식표와 AI가 다르게 적는 같은 말. tools/names_data.py의 SAME과 같아야 한다
const SAME = [[/쇠고기/g, '소고기'], [/계란/g, '달걀'], [/뭇국/g, '무국'], [/배춧국/g, '배추국'], [/([추대파])춧국/g, '$1추국'], [/돈까스|돈가쓰|돈까쓰/g, '돈가스'], [/쥬스/g, '주스'], [/케익/g, '케이크'], [/^(흰쌀밥|쌀밥|백미밥)$/, '흰밥']];
const TYPO = [[/찌게/g, '찌개'], [/떡[복뽁]이|떡뽂이/g, '떡볶이'], [/육계장/g, '육개장'], [/깍[뚜두]기/g, '깍두기']]; // 사람들이 자주 틀리게 적는 말
const one = name => [...SAME, ...TYPO].reduce((s, [a, b]) => s.replace(a, b), name.replace(/[^가-힣]/g, ''));
const ENDS = /(?:요|다|죠|까|함|줘|다면|이라면|르라면|으면|거나|세트|구성|추천|밥상|식단|메뉴|주의|확인|사용|가지|재료|예시|것|점|역할|반죽)$/;

// 이름 하나를 급식표에서 찾는다. 그대로 없으면 앞의 꾸미는 말을 하나씩 떼고, 그래도 없으면 이름의 끝(세 글자 이상)으로 찾는다
export function findFood(written, table) {
  const words = written.trim().split(/\s+/);
  for (let i = 0; i < words.length; i++) { const name = one(words.slice(i).join('')); if (name.length > 1 && table[name]) return name; }
  const way = { 구운: '구이', 찐: '찜', 볶은: '볶음' }[words[0]]; if (way && table[one(words.slice(1).join('') + way)]) return one(words.slice(1).join('') + way); // 구운 고등어
  if (words.length === 2 && table[one(words[1] + words[0])]) return one(words[1] + words[0]); // 소금구이 고등어
  const whole = one(written); for (let i = 1; whole.length - i > 2; i++) if (table[whole.slice(i)] && PLACE.test(whole)) return whole.slice(i);
  return null;
}
const SIMPLE = simple(KNOWN), BEAN = /(?<!땅)콩(?!나물|쥐)/; // 급식표의 콩은 대두다. 강낭콩처럼 표시가 없는 콩도 콩을 못 먹는 사람에게는 살펴보라고 한다
// 적은 이름 하나를 급식표의 음식으로 바꾼다. "새우 비빔밥"은 비빔밥의 숫자에 새우를 더하고, "김치비빔밥"은 김치의 숫자도 함께 본다
// base: 숫자를 가져온 음식, unsure: 앞에 붙은 말 가운데 뜻을 모르는 것(있으면 괜찮다고 하지 않는다)
const WITHOUT = /\S+ ?(?:안 ?(?:들어간|넣은|든)|없는|뺀|빼고) /g;
function foodOf(written, table) {
  const name = findFood(written, table); if (!name) return { name: written, marks: {}, unknown: true };
  const [, marks, kind] = table[name], whole = one(written.replace(WITHOUT, '')), head = whole.endsWith(name) ? whole.slice(0, -name.length) : '', bean = (marks[5] ?? 0) < OFTEN && BEAN.test(whole) ? { 5: IN[5].test(whole) ? 100 : OFTEN - 1 } : null;
  if (!head) return { name: written, marks: { ...marks, ...bean }, kind, base: name, from: bean && { 5: null } };
  const words = [...new Set([head, ...written.replace(WITHOUT, '').split(/\s+/).map(one).filter(w => w && head.includes(w))])], all = { ...marks, ...bean }, from = bean ? { 5: null } : {}; let left = head;
  for (const w of words) { const other = findFood(w, table); if (!other) continue; left = left.replace(other, ' '); for (const [k, n] of Object.entries(table[other][1])) if (n > (all[k] ?? 0)) { all[k] = n; from[k] = other; } }
  for (const k of Object.keys(ALLERGY)) { const n = inName(head, k) ? 100 : maybeIn(head, k) ? OFTEN - 1 : 0; if (n > (all[k] ?? 0)) { all[k] = n; from[k] = null; } }
  for (const k of Object.keys(ALLERGY)) for (const r of [IN[k], MAYBE_IN[k]]) if (r) left = left.replace(r, ' ');
  const unsure = left.replace(SIMPLE, ' ').split(' ').filter(w => w.length > 1).join(' ').replace(/^한 ?/, '');
  return { name: written, marks: all, kind, base: name, from, ...(unsure.length > 1 ? { unsure } : {}) };
}
// 직접 적은 글을 음식으로 나눈다. "밥, 국, 김치"는 셋이고 "김치 볶음밥"은 하나다. 한 글자로 적은 음식은 급식표의 이름으로 바꾼다
const MEAL = /^(?:치킨|피자|햄버거|순대|족발|보쌈|김밥|라면|푸딩|쿠키|샌드위치|토스트|도넛|와플|과자)$/; // 음식 하나로 보는 말
const SHORTLY = { 밥: '흰밥', 떡: '꿀떡', 빵: '모닝빵', 김: '김구이', 귤: '감귤' };
export function writtenFoods(text, table) {
  const known = p => p === '국' || !!(SHORTLY[p] ?? findFood(p, table)), joined = t => t.replace(/\s그리고(?=\s)/g, ',').replace(/([가-힣]+?)(이?랑|하고)(?=\s)/g, (m, a, end) => `${end === '이랑' && known(`${a}이`) ? `${a}이` : a},`).replace(/([가-힣]+)([와과])(?=\s)/g, (m, a) => known(a) && !known(m) ? `${a},` : m);
  const parts = joined(text.replace(/\d+ ?(?:인분|그릇|접시|공기|조각|마리|개|잔|판|줄)(?:(이랑|랑|하고|과|와)(?=\s))?/g, (m, and) => and ? ',' : '')).split(/[,.·/\n+&]+/).map(p => p.replace(WITHOUT, '').replace(/[^가-힣 ]/g, '').replace(/\s+/g, ' ').trim()).filter(Boolean);
  return [...new Set(parts.flatMap(p => { const words = p.split(/\s+/); return words.length > 1 && !table[one(p)] && (words.every(known) || (words.every(w => w.length > 1 && (known(w) || PLACE.test(w) || MEAL.test(w))) && (words.length > 2 || !/^(?:치킨|피자|햄버거)$/.test(words[0])))) ? words : [p]; }))].slice(0, 7).map(name => SHORTLY[name] && table[SHORTLY[name]] ? { ...foodOf(SHORTLY[name], table), name } : foodOf(name, table));
}
// 한 글자 재료는 다른 낱말의 일부(안전한 게, 소금)와 헷갈리지 않는 것만 찾는다
const SHORT = Object.fromEntries(['밀', '콩', '닭', '잣'].map(w => [w, new RegExp(`(?<![가-힣])${w}(?![가-힣])|(?<![가-힣])${w}(?:은|는|이|을|를|과|의|도|이나)(?![가-힣])`)]));
// 못 먹는 것마다 급식표의 숫자와 AI가 적은 글을 함께 본다. 아는 재료만 적혀 있고 못 먹는 것이 없으면 "빼세요"를 "살펴보세요"로 낮춘다(spared)
function weigh(food, { note, listed }, no) {
  const all = [...no].map(key => {
    const { share = 0, of } = hitsOf(food, [key])[0] ?? {}, seen = note.length ? lookInside(note, listed, key) : null, name = obvious(food.name.replace(FREED, ''), key);
    if (seen?.say && seen.sure) return { key, share, of, say: seen.say, out: true };
    const out = share >= OFTEN && !(seen?.clear && typeof key === 'number' && !name);
    return { key, share, of, out, ...(seen?.say && !out ? { say: seen.say } : {}), look: !out && (share >= SOME || !!seen?.say), spared: !out && share >= OFTEN };
  }).sort((a, b) => (b.out ?? false) - (a.out ?? false) || (b.look ?? false) - (a.look ?? false) || b.share - a.share);
  const sure = !food.unsure || (note.length && [...no].every(key => lookInside(note, listed, key)?.clear)), top = all.find(h => h.out || h.look || (sure && h.share)) ?? null, fell = !!top?.out;
  return { ...food, unsure: sure ? null : food.unsure, top, fell, keys: all.filter(h => h.out).map(h => h.key), look: !fell && (food.unknown || !sure || !!top?.look), spared: !fell && all.some(h => h.spared) };
}
const FREED = /^(?:글루텐 ?프리|쌀가루|전분|감자전분|쌀)\s/;
function foodsOf(list, no, table) {
  const foods = [], at = new Map();
  for (const d of list) {
    const bare = d.name.replace(/[^가-힣 ]/g, ' ').replace(/\s+/g, ' ').replace(/ ?(?:속 ?재료|으깬 것)\s*$/, '').trim(), name = findFood(bare, table), freed = FREED.test(bare);
    if (/^(?:소금|설탕|간장|된장|고추장|쌈장|참기름|식용유|소금구이|후식|간식|반찬|곁들임|양념|나물|조림|볶음|무침|구이|튀김|찌개|국물|고기|채소|기타|곡물)$/.test(bare) || (!name && (/^(?:칼슘|비타민|단백질|탄수화물|지방|철분|영양소?|칼로리|열량)(?:\s|$)/.test(bare) || bare.replace(/ /g, '').length > 14 || ENDS.test(bare) || !(PLACE.test(bare) || COOKED.test(bare) || (d.named && bare.length > 1))))) continue;
    const key = one(bare); if (key.length < 2 || (!d.named && !d.note.length && [...no].some(k => wordsOf(k).includes(bare)))) continue; // 못 먹는 것의 이름만 적힌 말은 추천이 아니다
    const same = at.has(key) ? key : [...at.keys()].find(k => name && at.get(k).table === name && !freed && (k.endsWith(key) || key.endsWith(k))); // "매콤한 제육볶음"과 "제육볶음"은 하나다
    if (same) { const was = at.get(same); was.d.note.push(...d.note); was.d.listed.push(...d.listed); continue; }
    const food = name && !freed ? foodOf(bare, table) : { name: bare, marks: {}, unknown: true, freed }; at.set(key, { food, table: freed ? null : name, d: { note: [...d.note], listed: [...d.listed] } });
  }
  for (const { food, d } of at.values()) foods.push(weigh(food, d, no));
  return foods;
}
// 답 하나를 읽은 결과. foods: 음식과 판단. lines: 못 먹는 재료를 말한 문장 그대로
export function readAnswer(text, no, table) {
  const is = s => !!table[one(s)], { found, said, rest } = readLines(text, is), listed = foodsOf(found, no, table), all = listed.length < 3 ? foodsOf([...found, ...said], no, table) : listed, foods = all.length > listed.length ? all : listed;
  const say = [...no].flatMap(k => wordsOf(k)).map(w => w.length > 1 ? w : SHORT[w]).filter(Boolean);
  // 쉼표로 끝난 줄은 다음 줄과 한 문장이다. 제목과 표, 사용자가 물은 말은 AI가 한 말로 치지 않는다
  const lines = unasked(text).replace(/__|`/g, '').replace(/,\s*\n\s*(?=[가-힣])/g, ', ').split(/\n+|(?<=[.!?])\s+/).filter(s => !/^\s*(?:#|\[|[■□▶◆⚠](?!.*[:：].*\S)|제목)|\||\t|[:：]\s*$|^\s*\*\*[^*]+\*\*\s*$/.test(s)).map(s => unmark(s)).filter(s => s.length > 8 && !/\?$|^\[[^\]]+\] \[|알레르기(?:가|도)? ?있(?:어|음|는데)[.!]?$/.test(s) && say.some(w => w.test ? w.test(s) : s.includes(w)));
  // 어느 음식의 재료인지 못 가렸어도, 못 먹는 것이 적혀 있으면 알려 준다
  const loose = [...no].map(key => ({ key, say: spotted(rest, [...found, ...said].map(d => d.name).filter(n => foods.some(f => n.includes(f.name) || f.name.includes(n))), key) })).filter(x => x.say && !foods.some(f => f.fell && f.keys.includes(x.key) && f.top.say));
  return { foods, loose, lines: [...new Set(lines)] };
}
