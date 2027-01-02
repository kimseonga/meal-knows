// 급식판에 직접 담기: 첫 화면과 친구의 급식판이 함께 쓴다. state에 no, plate, fell, last, sum, list를 두고 draw로 다시 그린다
import { drop } from './parts/drop.mjs';
import { art } from './parts/table.mjs';
import { writtenFoods } from './rules/paste.mjs';
import { BASKET, judge, poured, SPACES } from './rules/serve.mjs';

export const clean = () => ({ plate: Array(SPACES).fill(null), fell: [], last: null, sum: null, pour: false, off: null }); // pour: AI가 추천한 것을 담은 급식판
// 적는 칸에서 받을 수 없는 글이면 그 자리에서 까닭을 말한다
export function say(input, text) { input.setCustomValidity(text); input.reportValidity(); input.addEventListener('input', () => input.setCustomValidity(''), { once: true }); }
export function serving(app, state, draw, getBook) {
  let turn = 0, run = 0; const q = s => app.querySelector(s), KEEP = 7;
  // 급식판이 화면 밖에 있으면 떨어지는 것이 안 보인다
  const show = () => { const r = q('.table').getBoundingClientRect(); if (r.top < 0 || r.bottom > innerHeight) scrollBy({ top: r.top - 10 }); };
  async function put(food, from) {
    const f = judge(food, state.no), twice = state.plate.some(p => p?.name === f.name); if (twice) { Object.assign(state, { last: f, sum: null, off: null }); draw(); return f; }
    const free = state.plate.indexOf(null), at = free < 0 ? turn++ % SPACES : free; show();
    state.off = null; if (f.fell) state.fell = [...state.fell.slice(1 - KEEP), f]; else { state.off = state.plate[at]?.name ?? null; state.plate[at] = f; } // off: 자리가 없어서 덜어 낸 음식
    state.last = f; state.sum = null; draw();
    await drop(q('.tray'), [{ html: art(f), from: from(), well: app.querySelectorAll('.cell')[at], land: f.fell && q(`[data-fell="${state.fell.length - 1}"]`) }]); return f;
  }
  const fall = gone => { if (gone.length) drop(q('.tray'), gone.map(({ f, i, land }) => ({ html: art(f), well: app.querySelectorAll('.cell')[i], land: q(`[data-fell="${land}"]`) }))); };
  const button = name => { const b = q(`[data-food="${name}"]`), l = q('.line'); if (l) l.scrollLeft = b.offsetLeft - l.offsetLeft - l.clientWidth / 2 + b.offsetWidth / 2; return b ?? q('[data-do=basket]'); };
  return {
    food: name => { run++; state.pour = false; return put(state.list.find(f => f.name === name), () => q(`[data-food="${name}"]`)); },
    async write(text) { const mine = ++run; state.pour = false; for (const food of writtenFoods(text, (await getBook()).foods)) { await put(food, () => q('form[data-do=food] button')); if (mine !== run) return; } },
    off(i) { run++; state.pour = false; state.plate[i] = state.last = state.sum = state.off = null; draw(); },
    empty() { run++; Object.assign(state, clean()); draw(); }, stop() { run++; Object.assign(state, clean()); },
    // AI가 추천한 음식을 차례로 담는다. 도중에 다른 것을 누르면 멈춘다
    async basket() {
      const mine = ++run, all = []; Object.assign(state, clean(), { pour: true }); draw();
      for (const name of BASKET) { if (state.plate.every(Boolean)) break; all.push(await put(state.list.find(f => f.name === name), () => button(name))); if (mine !== run) return; }
      state.sum = { all: all.length, fell: all.filter(f => f.fell) }; draw();
    },
    // 못 먹는 것이 바뀌면 이미 담은 음식도 다시 본다
    settle() {
      run++; if (state.pour) { const was = state.plate, next = poured(state.list, state.no), gone = was.flatMap((f, i) => f && next.fell.some(x => x.name === f.name) ? [{ f, i }] : []); Object.assign(state, next); draw(); return fall(gone.map(x => ({ ...x, land: next.fell.findIndex(y => y.name === x.f.name) }))); }
      const now = state.plate.map(f => f && judge(f, state.no)), gone = now.map((f, i) => ({ f, i })).filter(x => x.f?.fell), seen = state.fell.map(f => judge(f, state.no)), kept = seen.filter(f => f.fell).slice(gone.length - KEEP);
      state.plate = now.map(f => f?.fell ? null : f);
      for (const f of seen) if (!f.fell && state.plate.includes(null) && !state.plate.some(p => p?.name === f.name)) state.plate[state.plate.indexOf(null)] = f; // 이제 먹을 수 있게 된 음식은 급식판으로 돌아온다
      state.off = null; state.fell = [...kept, ...gone.map(x => x.f)]; state.last = gone.at(-1)?.f ?? null; state.sum = null; draw();
      fall(gone.map((x, n) => ({ ...x, land: kept.length + n })));
    },
  };
}
