// 급식판에 직접 담는 음식과, 담은 음식을 못 먹는 것과 견주는 규칙
import { conflicts, inName, maybeIn } from './allergy.mjs';

// page가 있으면 젠랭크에서 AI에게 추천을 물은 음식이고, 없으면 집에서 흔히 차리는 음식이다. [급식표의 이름, 그림 종류, 젠랭크 질문의 화면 주소]
export const FOODS = [['배추김치', 'kimchi', 'kimchi'], ['흰밥', 'whiterice', 'instant-rice'], ['떡국', 'ricecakesoup'], ['아이스크림', 'icecream', 'ice-cream'], ['잡채', 'japchae'], ['군만두', 'dumpling', 'dumpling'], ['소불고기', 'meat'], ['요구르트', 'yogurt', 'yogurt'], ['깍두기', 'kkakdugi', 'kkakdugi'],
  ['달걀말이', 'egg'], ['돈가스', 'cutlet', 'frozen-food'], ['소고기미역국', 'seaweedsoup'], ['토마토스파게티', 'spaghetti', 'pasta-sauce'], ['백김치', 'whitekimchi', 'white-kimchi'], ['두부조림', 'tofu'], ['오렌지주스', 'drink', 'juice'], ['돼지갈비찜', 'ribs'], ['약과', 'yakgwa', 'yakgwa'], ['떡볶이', 'tteokbokki'], ['카레라이스', 'curry'], ['젤리', 'jelly', 'jelly'], ['바나나', 'banana']];
// "AI가 추천한 것"을 누르면 차례로 담는 것. 급식판이 차면 멈춘다
export const BASKET = ['흰밥', '배추김치', '군만두', '돈가스', '요구르트', '아이스크림', '오렌지주스'];
export const SPACES = 5, OFTEN = 50, SOME = 10; // 급식 100번 중 이만큼 표시가 있으면 떨어진다(OFTEN), 살펴보라고 말한다(SOME)
// 만들 때 급식표의 표시와 젠랭크의 숫자를 붙인다
export const serveList = (table, topics) => FOODS.map(([name, kind, page]) => ({ name, kind, marks: table[name][1], ...(page ? { page, ai: (({ name, answers, allergy, slug, week }) => ({ name, answers, allergy, slug, week }))(topics.find(t => t.page === page)) } : {}) }));
// 표시가 많은 재료(절반 넘게)를 그 음식에 든 재료로 본다. 그림을 고를 때도 쓴다
export const mostly = marks => Object.keys(marks).filter(k => marks[k] >= OFTEN).map(Number);

// of: 그 숫자가 나온 음식의 이름. 이름만 보고 안 것이면 null이다
// 못 먹는 것 가운데 이 음식에 표시가 가장 많았던 것. 직접 적은 말과 급식표에 없는 음식(unknown)은 이름에서 찾는다
export const hitsOf = (food, no) => [...no].map(key => ({ key, of: food.unknown ? null : food.from?.[key], share: typeof key === 'number' ? (food.unknown ? !(food.freed && key === 6) && (inName(food.name, key) ? 100 : maybeIn(food.name, key) && OFTEN - 1) : food.marks[key]) || 0 : conflicts([food.name.replace(/ /g, ''), []], new Set([key])).length ? 100 : 0 })).filter(h => h.share).sort((a, b) => b.share - a.share);
export const worstOf = (food, no) => hitsOf(food, no)[0] ?? null;
// 담은 급식판을 다음 화면으로 넘길 급식으로 바꾼다. 떨어진 음식은 빈칸에 넣어, 대신 먹을 것을 고를 수 있게 한다
export function ownMeal(plate, fell) {
  const gone = [...fell].reverse().filter((f, i, all) => all.findIndex(x => x.name === f.name) === i && !plate.some(p => p?.name === f.name));
  const item = f => [f.name.replace(/ /g, ''), [...new Set([...mostly(f.marks), ...(f.fell && typeof f.top.key === 'number' ? [f.top.key] : [])])], f.unknown ? 'name_none' : f.kind ?? 'name_side'];
  return { own: true, items: plate.map(f => f ?? gone.shift()).filter(Boolean).map(item) };
}
// "AI가 추천한 것"을 모두 담고 난 급식판. 떨어진 음식 대신 다음 음식을 담고, 급식판이 차면 멈춘다
export function poured(list, no) {
  const all = [], plate = []; for (const name of BASKET) { if (plate.length === SPACES) break; const f = judge(list.find(x => x.name === name), no); all.push(f); if (!f.fell) plate.push(f); }
  const fell = all.filter(f => f.fell); return { plate: [...plate, ...Array(SPACES - plate.length).fill(null)], fell, sum: { all: all.length, fell }, last: null };
}
export function judge(food, no) { const [top = null, ...more] = hitsOf(food, no); return { ...food, top, also: more.filter(h => h.share >= OFTEN).map(h => h.key), fell: top?.share >= OFTEN, look: food.unknown || !!food.unsure || (top?.share >= SOME && top.share < OFTEN) }; }
