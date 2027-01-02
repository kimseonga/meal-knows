// 급식판의 음식을 보고 만드는 순서, 장볼 것, AI에게 물어볼 것을 정한다. 음식마다 장볼 재료와 레시피는 사람이 확인한 표(tools/dishes.json)에서 온다
import { alike, conflicts, obvious } from './allergy.mjs';
import { josa } from './text.mjs';

// 재료 이름에 못 먹는 것이 드는지
const has = (name, key, inside) => typeof key === 'number' ? obvious(name, key) || new RegExp(inside[key]).test(`${name} `) : alike(key).some(w => name.includes(w));
// 표에 적힌 레시피 가운데 못 먹는 것이 조금도 들지 않은 첫 번째 것
export function recipeFor(item, no, { recipes, dishes, inside }) {
  for (const use of dishes[item[0]]?.recipes ?? []) {
    const [id, change] = use.split(':'), r = recipes[id], swap = change?.split('→');
    if (conflicts(['', r.marks], no).length || [...no].some(k => typeof k === 'string' && alike(k).some(w => (r.name + r.buy + r.steps).includes(w)))) continue;
    if (!swap) return r;
    if (![...no].some(k => has(swap[1], k, inside))) return changed(r, swap);
  }
  return null;
}
// 주재료 하나를 바꾼 레시피: 재료와 순서의 글을 조사까지 맞춰 바꾼다
const PAIR = { 은: '은는', 는: '은는', 을: '을를', 를: '을를', 이: '이가', 가: '이가', 과: '과와', 와: '과와' };
function changed(r, [from, to]) {
  const word = new RegExp(`(?<![가-힣])${from}(?:(은|는|을|를|이|가|과|와)(?![가-힣]))?`, 'g');
  return { ...r, swap: [from, to], buy: r.buy.map(b => b === from ? to : b), steps: r.steps.map(s => s.replace(word, (_, p) => p ? josa(to, ...PAIR[p]) : to)) };
}
const READY = new Set(['cutlet', 'yakgwa', 'jelly']); // 표에 없어도 만들어 파는 것을 구입하는 음식
const PLAIN_RICE = new Set(['rice', 'whiterice']);
// 만들어야 하는 음식: 레시피가 있거나 재료를 따로 구입하는 것. 맨밥은 만드는 순서를 묻지 않는다
export const toCook = groups => groups.filter(g => g.recipe || (!g.ready && !PLAIN_RICE.has(g.item[2])));
export const sameName = (item, recipe) => recipe.name.replaceAll(' ', '') === item[0];

const SEASONING = new Set('간장 된장 고추장 소금 설탕 후추 참기름 들기름 식용유 카놀라유 현미유 올리브오일 마늘 생강 통깨 들깨가루 들깨 고춧가루 식초 물엿 올리고당 매실청 미림 맛술 청주 정종 와인 다시마 멸치 케첩 꿀 굴소스 어간장 노두유 발사믹식초 녹말가루 밀가루 찹쌀가루 빵가루 까나리액젓 새우젓 유자청 생강청 함초가루 마른고추'.split(' '));

export function shopping(items, no, data) {
  const { topics, dishes, inside } = data, seasoning = new Set(), groups = items.map(item => {
    const recipe = recipeFor(item, no, data), { buy, ready } = dishes[item[0]] ?? { buy: [], ready: READY.has(item[2]) };
    if (recipe) { for (const n of recipe.buy) if (SEASONING.has(n)) seasoning.add(n); return { item, recipe, names: recipe.buy.filter(n => !SEASONING.has(n)) }; }
    const can = buy.filter(n => ![...no].some(k => has(n, k, inside))); // 급식표에는 없어도 흔히 넣는 재료(떡국의 달걀)는 못 먹는 사람에게 권하지 않는다
    return { item, names: can.length ? can : [item[0]], ready };
  });
  // 음식 종류가 맞는 질문을 가장 먼저, 그다음 못 먹는 것을 넣어 물은 답이 있는 질문(밀과 빵), 재료 이름이 맞는 질문
  const names = [...groups.flatMap(g => g.names), ...seasoning], kinds = groups.filter(g => !g.recipe).map(g => g.item[2]);
  const ask = [...topics.filter(t => t.kinds.some(k => !PLAIN_RICE.has(k) && kinds.includes(k))), ...topics.filter(t => no.has(t.need)), ...topics.filter(t => t.word && names.some(n => new RegExp(t.word).test(n))), ...topics.filter(t => t.kinds.some(k => PLAIN_RICE.has(k) && kinds.includes(k)))];
  return { groups, seasoning: [...seasoning], ask: [...new Set(ask)].slice(0, 5) };
}
