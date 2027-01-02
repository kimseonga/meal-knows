// 시작: 자료를 받아 화면을 그리고, 누른 것을 상태로 바꾼다
import { fellOf, home } from './screens/home.mjs';
import { drop, quiet, setQuiet } from './parts/drop.mjs';
import { art } from './parts/table.mjs';
import { cannotEat, friends, giveLink } from './rules/give.mjs';
import { judge, poured, SPACES } from './rules/serve.mjs';
import { clean, say, serving } from './serving.mjs';
import { copyAsk } from './parts/chat.mjs';
import { share } from './parts/copy.mjs';
import { sampleFor } from './parts/paste.mjs';
import { tell } from './parts/voice.mjs';
import { understand } from './rules/allergy.mjs';
import { watchPictures } from './parts/foods.mjs';
import { paint } from './parts/paint.mjs';
import { another } from './rules/advice.mjs';
import { dayNumber, failed, full, getData, hideOld, load, mealToday, picked, recall, remember, save, takeLink } from './store.mjs';

const app = document.querySelector('#app');
takeLink();
const state = { meals: [], kinds: {}, at: 0, no: picked(), open: false, how: 1, seen: new Set(), text: '', book: null, way: 'meal', list: [], sent: '', ...clean() };

hideOld(app, state.no);
watchPictures(app);

// 다시 그린 뒤에도 누르던 버튼에 머문다
function draw() {
  remember('own', { way: state.way, plate: state.plate, fell: state.fell, last: state.last, sum: state.sum, pour: state.pour, no: [...state.no] });
  const { no, how, way, do: act } = document.activeElement?.dataset ?? {};
  paint(app, home({ ...state, meal: state.meals[state.at], friends: friends(load('friends', [])), quiet: quiet() })); const box = app.querySelector('textarea'); if (box.value !== state.typed) box.value = state.typed ?? '';
  (no ? app.querySelector(`[data-no="${CSS.escape(no)}"]`) : way ? app.querySelector(`[data-way="${way}"]`) : how ? app.querySelector(`[data-how="${how}"]`) : act && app.querySelector(`button[data-do="${act}"]`))?.focus({ preventScroll: true });
}
// 급식에서 새로 떨어지는 음식을 움직인다. before: 이미 떨어져 있던 음식
function fall(before = []) {
  const { items } = state.meals[state.at], out = fellOf(state.meals[state.at], state.no), cells = app.querySelectorAll('.cell');
  const list = out.map((item, n) => ({ item, n })).filter(x => !before.includes(x.item)).map(({ item: i, n }) => ({ html: art({ name: i[0], marks: i[1], kind: i[2] }), well: cells[items.indexOf(i)], land: app.querySelector(`[data-fell="${n}"]`) })); if (list.length) drop(app.querySelector('.tray'), list);
}
// 장볼 것이나 질문 화면에 갔다 오면 담은 급식판을 그대로 보여 준다. 그사이 못 먹는 것이 바뀌었으면 다시 본다
function back() {
  const own = recall('own'); if (!['ai', 'free'].includes(own?.way) || own.plate?.length !== SPACES) return;
  const again = f => f && judge(f, state.no); state.way = own.way;
  if (own.pour) return Object.assign(state, poured(state.list, state.no), { pour: true });
  const plate = own.plate.map(again), fell = own.fell.map(again); Object.assign(state, { plate: plate.map(f => f?.fell ? null : f), fell: [...fell, ...plate].filter(f => f?.fell).slice(-7), last: again(own.last) });
}
const plates = serving(app, state, draw, getBook);
async function getBook() { return state.book ??= await getData('paste.json'); }
// 못 먹는 것을 바꾼다. 지금 급식판에 담긴 것 가운데 걸리는 음식이 떨어진다
function change(run) { const before = fellOf(state.meals[state.at], state.no); run(); save('no', [...state.no]); if (state.way === 'meal') { draw(); fall(before); } else plates.settle(); }
const toggle = key => state.no.has(key) ? state.no.delete(key) : state.no.add(key);

// 붙여 넣은 답을 급식판에 올린다. 음식 표는 처음 쓸 때 한 번만 받는다
async function read(text) {
  const found = app.querySelector('.found'); if (!state.book) { found.textContent = '급식표를 펼치고 있어요.'; try { await getBook(); } catch { found.textContent = '급식표를 불러오지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.'; return; } }
  state.typed = state.text = text ?? sample(); draw(); app.querySelector('.found').scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
}
function sample() { const key = sampleFor(state.no); if (!state.no.size) { toggle(key); save('no', [...state.no]); } return state.book.asked.answers[key]; }

const ACTIONS = {
  more() { state.open = !state.open; },
  other() { state.seen.add(state.at); state.at = another(state.meals, state.at, state.no, state.seen); remember('at', [dayNumber(), state.at]); draw(); fall(); },
  basket: () => plates.basket(), empty: () => plates.empty(), quiet() { setQuiet(!quiet()); },
  async send() { state.sent = await share(`저는 ${cannotEat(state.no).replace(/는$/, '어요')}. 차려 줄 음식을 제 급식판에 담아 보세요. 제가 못 먹는 음식은 급식판에서 떨어져요.\n${new URL(giveLink(state.no), location.href)}`); draw(); },
};
app.addEventListener('click', async e => {
  const button = e.target.closest('button'); if (!button || !state.meals.length) return;
  const { no, how, way, food, off, do: act } = button.dataset; state.sent = '';
  if (act === 'copy') return copyAsk(button);
  if (act === 'sample') return read();
  if (act === 'tell') { const said = await share(`${tell(state.ai, state.kinds)}\n${location.href}`); app.querySelector('.voice .sent').textContent = said; return; }
  if (no) return change(() => toggle(/^\d+$/.test(no) ? +no : no));
  if (food) return plates.food(food); if (off) return plates.off(+off);
  if (way) {
    if (way === 'free' && state.way === way) return; if (state.way === 'free') state.mine = { plate: state.plate, fell: state.fell }; // 직접 담은 것은 다른 급식판을 보고 와도 그대로 둔다
    state.way = way; plates.stop(); if (way === 'ai') return plates.basket(); if (way === 'meal') { draw(); return fall(); } if (state.mine) { Object.assign(state, state.mine); return plates.settle(); }
  }
  else if (how) state.how = +how; else if (act === 'more' || act === 'quiet') ACTIONS[act](); else return ACTIONS[act]?.();
  draw();
});
app.addEventListener('input', e => { if (e.target.name === 'answer') { state.typed = e.target.value; } });
app.addEventListener('submit', e => {
  e.preventDefault(); const { answer, food } = e.target.elements;
  if (food) { const text = food.value; if (!/[가-힣]/.test(text)) return say(food, '음식 이름을 한글로 적어 주세요. 예: 김치찌개'); e.target.reset(); plates.write(text).catch(() => { state.sent = '급식표를 불러오지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.'; draw(); app.querySelector('[name=food]').value = text; }); return; }
  if (answer) { if (answer.value.trim()) return read(answer.value); return say(answer, 'AI의 답을 먼저 붙여 넣어 주세요.'); }
  const input = e.target.elements.word, words = understand(input.value);
  if (!words.length) return say(input, '못 먹는 음식의 이름만 적어 주세요. 예: 오이');
  e.target.reset(); change(() => { for (const w of words) state.no.add(w); }); app.querySelector('.picker input')?.focus({ preventScroll: true });
});

try {
  Object.assign(state, await getData('data.json')); full(state.meals); state.at = mealToday(state.meals); back(); draw(); app.classList.remove('wait'); app.dataset.ready = 1;
} catch (why) { failed(app, why); }
