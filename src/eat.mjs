// 고른 급식 다음 화면의 시작: 채운 음식과 지운 재료를 이 창에 기억한다
import { copyAsk } from './parts/chat.mjs';
import { share } from './parts/copy.mjs';
import { watchPictures } from './parts/foods.mjs';
import { paint } from './parts/paint.mjs';
import { conflicts } from './rules/allergy.mjs';
import { placed } from './rules/swap.mjs';
import { eat, letter } from './screens/eat.mjs';
import { dayNumber, failed, full, getData, hideOld, mealToday, ownFromLink, picked, recall, remember } from './store.mjs';

const app = document.querySelector('#app');
const s = { no: picked(), fill: {}, have: new Set(), tab: 'buy', at: -1, turn: 0, ask: null, sent: '', skip: new Set(), check: new Set() };
let key = '';
hideOld(app, s.no);
watchPictures(app);

const outs = () => s.meal.items.map((m, i) => conflicts(m, s.no).length ? i : -1).filter(i => i >= 0);
const nextBlank = () => outs().find(i => !s.fill[i] && !s.skip.has(i)) ?? -1;
// 채울 자리가 남아 있으면 그 자리로, 다 채웠으면 장볼 것으로 간다
function go() { s.at = nextBlank(); s.turn = 0; s.tab = s.at < 0 ? 'buy' : 'fill'; }

function draw() {
  const data = { ...document.activeElement?.dataset }, open = [...app.querySelectorAll('details')].map(d => d.open);
  paint(app, eat(s)); remember('plate', { key, fill: s.fill, have: [...s.have], check: [...s.check], skip: [...s.skip], tab: s.tab, at: s.at });
  if (s.tab === 'cook' && open.length) app.querySelectorAll('details').forEach((d, i) => { d.open = open[i]; });
  const [name] = Object.keys(data); if (name) app.querySelector(`button[data-${name}="${CSS.escape(data[name])}"]`)?.focus({ preventScroll: true });
}

const send = () => share(letter(s));

const PRESS = {
  at: v => { s.at = +v; s.turn = 0; s.tab = 'fill'; s.skip.delete(s.at); },
  food: v => { s.fill[s.at] = placed(s.foods.find(f => f[0] === v)); go(); },
  tab: v => { if (v === 'fill' && s.at < 0) s.at = nextBlank() < 0 ? outs()[0] : nextBlank(); s.tab = v; },
  have: v => { s.have.has(v) ? s.have.delete(v) : s.have.add(v); s.sent = ''; },
  ask: (v, open) => { s.ask = open ? '' : v; },
  brand: v => { s.check.has(v) ? s.check.delete(v) : s.check.add(v); s.sent = ''; },
};
const DO = {
  turn() { s.turn++; },
  skip() { delete s.fill[s.at]; s.skip.add(s.at); go(); },
  async send() { s.sent = await send(); },
};
app.addEventListener('click', async e => {
  const button = e.target.closest('button'); if (!button || !s.foods) return;
  if (button.dataset.do === 'copy') { copyAsk(button); return; }
  const [name, value] = Object.entries(button.dataset)[0] ?? [];
  if (name === 'do') await DO[value](); else if (PRESS[name]) PRESS[name](value, button.ariaExpanded === 'true'); else return;
  draw();
});

try {
  const [a, b] = await Promise.all([getData('data.json'), getData('eat.json')]), own = ownFromLink(), index = own ? location.hash : mealToday(full(a.meals));
  Object.assign(s, b, { meal: own ?? a.meals[index] }); key = JSON.stringify([dayNumber(), index, [...s.no]]);
  const old = recall('plate'); go(); if (old?.key === key) Object.assign(s, { fill: old.fill, tab: old.tab, at: old.at, have: new Set(old.have), check: new Set(old.check), skip: new Set(old.skip) });
  draw(); app.classList.remove('wait'); app.dataset.ready = 1;
} catch (why) { failed(app, why); }
