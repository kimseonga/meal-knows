// 뺀 음식 자리에 넣을 음식 고르기: 전국 급식에서 못 먹는 재료 표시가 가장 적었던 것
import { conflicts, plain } from './allergy.mjs';
import { noPicture } from '../parts/foods.mjs';

const MOST = 0.02, ONCE = 3, NEXT = ['side', 'fruit', 'snack', 'main'];
const LATER = new Set(['cream', 'pickle']); // 국 자리에는 크림스프보다 국을, 김치 자리에는 피클보다 겉절이를 먼저 권한다

// 100번 중 2번 넘게(MOST) 표시된 음식은 권하지 않는다. 한 번도 없는 음식만 권하지 않는 것은 급식표에 잘못 적은 것이 조금씩 섞여 있기 때문이다
// 고른 재료 가운데 표시가 가장 많았던 것 하나
export const worst = ([, , times, marks], no) => [...no].filter(k => typeof k === 'number').map(key => ({ key, count: marks[key] ?? 0, share: (marks[key] ?? 0) / times })).sort((a, b) => b.share - a.share)[0] ?? null;

// 급식판에 놓을 모양으로 바꾼다. 절반 넘게 표시된 재료를 그 음식에 든 재료로 본다
export const placed = ([name, kind, times, marks]) => [name, Object.keys(marks).filter(k => marks[k] * 2 >= times).map(Number), kind];

// items: 급식판의 칸들(뺀 칸은 null), out: 뺀 음식, turn: "다른 음식 보기"를 누른 횟수
export function swaps({ foods, roles }, items, out, no, turn = 0) {
  const used = new Set(items.filter(Boolean).flatMap(i => noPicture(i[2]) ? [] : i[2])), role = roles[out[2]];
  const near = items.filter(Boolean).map(i => i[0].slice(0, 2)); // 그림이 없는 음식은 종류로 겹침을 알 수 없어 이름 앞 두 글자로 본다
  const fit = foods.filter(f => !used.has(f[1]) && !(noPicture(f[1]) && near.includes(f[0].slice(0, 2))) && f[0] !== out[0] && (worst(f, no)?.share ?? 0) <= MOST && !conflicts([f[0], []], no).length && ![...no].some(k => typeof k === 'number' && plain(f[0], k)));
  // 같은 자리에 맞는 음식이 없으면 반찬, 과일, 간식 순으로 본다. 같은 자리에서는 그림이 있는 음식이 먼저다
  const score = f => (roles[f[1]] === role ? 0 : 4 * (1 + (NEXT.indexOf(roles[f[1]]) + 5) % 5)) + (f[1] === out[2] ? 0 : 0.5) + (LATER.has(f[1]) && f[1] !== out[2] ? 2 : 0) + (noPicture(f[1]) ? 0.7 : 0);
  // 같은 그림의 음식은 뒤로 보내, 세 가지가 서로 다르게 보이게 한다
  const seen = new Set(), times = {}, list = fit.map(f => [score(f), f]).sort((a, b) => a[0] - b[0]).map(([n, f]) => [n + (noPicture(f[1]) ? 0 : .6 * (times[f[1]] = (times[f[1]] ?? -1) + 1)), f]).sort((a, b) => a[0] - b[0]).map(x => x[1]).filter(f => { const k = f[0].slice(0, 3); return !seen.has(k) && seen.add(k); });
  const same = list.filter(f => roles[f[1]] === role), from = same.length ? same : list.filter(f => NEXT.includes(roles[f[1]])), at = (turn * ONCE) % Math.max(from.length, 1);
  return { list: from.slice(at, at + ONCE), same: !!same.length, more: from.length > ONCE };
}
