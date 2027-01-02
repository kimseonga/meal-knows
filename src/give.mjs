// 친구의 급식판 화면의 시작: 주소에서 못 먹는 것을 읽고, 담은 음식을 상태로 바꾼다
import { quiet, setQuiet } from './parts/drop.mjs';
import { share } from './parts/copy.mjs';
import { watchPictures } from './parts/foods.mjs';
import { paint } from './parts/paint.mjs';
import { label, understand } from './rules/allergy.mjs';
import { friends, giveLink, readGive } from './rules/give.mjs';
import { josa } from './rules/text.mjs';
import { clean, say, serving } from './serving.mjs';
import { give } from './screens/give.mjs';
import { failed, full, getData, load, recall, remember, save } from './store.mjs';

const app = document.querySelector('#app'), state = { ...readGive(location.pathname, location.hash), ...clean(), list: [], friends: [], sent: '', open: false }; let book;
// 새로고침하거나 질문 화면에 다녀와도 담은 음식을 그대로 보여 준다. at: 이 급식판의 주소
const here = () => location.pathname + location.hash;
const draw = () => { remember('give', { at: here(), no: [...state.no], plate: state.plate, fell: state.fell }); const all = friends(load('friends', [])); paint(app, give({ ...state, friends: all, quiet: quiet(), kept: state.who.length === 1 && all.some(f => f.name === state.who[0]) })); };
const plates = serving(app, state, draw, async () => book ??= await getData('paste.json')); watchPictures(app);
const word = async run => { try { await run(); } catch { state.sent = '급식표를 불러오지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.'; draw(); } };

const DO = {
  basket: () => plates.basket(), more() { state.open = !state.open; draw(); }, quiet() { setQuiet(!quiet()); draw(); },
  async reply() {
    const dishes = state.plate.filter(Boolean).map(f => f.name).join(', '), no = [...state.no].map(label).join(', '), look = state.plate.filter(f => f?.look).map(f => f.name);
    state.sent = await share(`${state.who.length ? `${state.who.join(', ')}에게 ` : ''}${josa(dishes, '을', '를')} 차려 줄게요.${no ? ` ${josa(no, '이', '가')} 자주 들어가는 음식은 뺐어요.` : ''} ${look.length ? `${josa(look.join(', '), '은', '는')} 들어가는 재료를 꼭 살펴볼게요.` : '들어가는 재료는 한 번 더 확인할게요.'}\n${new URL('./', location.href)}`); draw();
  },
  forget() { if (!confirm(`모아 둔 ${state.who[0]}의 급식판을 지울까요?`)) return; save('friends', friends(load('friends', [])).filter(f => f.name !== state.who[0])); state.who = []; history.replaceState(null, '', giveLink(state.no)); draw(); },
};
app.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || !state.list.length) return; const { no, food, off, do: act } = b.dataset; state.sent = '';
  if (no) { const k = /^\d+$/.test(no) ? +no : no; state.no.has(k) ? state.no.delete(k) : state.no.add(k); state.open = true; plates.settle(); } else if (food) plates.food(food); else if (off) plates.off(+off); else DO[act]?.();
});
app.addEventListener('submit', e => {
  e.preventDefault(); const { word: no, food, who } = e.target.elements;
  if (no) { const words = understand(no.value); if (!words.length) return say(no, '못 먹는 음식의 이름만 적어 주세요. 예: 오이'); for (const w of words) state.no.add(w); e.target.reset(); plates.settle(); return; }
  if (food) { const text = food.value; if (!/[가-힣]/.test(text)) return say(food, '음식 이름을 한글로 적어 주세요. 예: 김치찌개'); e.target.reset(); word(() => plates.write(text)); return; }
  const name = who.value.replace(/[,/]/g, ' ').trim(), all = friends(load('friends', [])); if (!name) return say(who, '친구의 이름을 적어 주세요.');
  if (all.some(f => f.name === name)) return say(who, `모아 둔 급식판에 ${josa(name, '이', '가')} 이미 있어요. 다른 이름으로 적어 주세요.`);
  save('friends', [{ name, no: [...state.no] }, ...all].slice(0, 12)); state.who = [name]; history.replaceState(null, '', giveLink(state.no, state.who)); draw(); scrollTo(0, 0);
});
addEventListener('hashchange', () => location.reload()); // 모아 둔 다른 친구를 누르면 주소의 뒤만 바뀐다
try { state.list = full(await getData('serve.json')); const own = recall('give'); if (own?.at === here() && own.plate?.length) { Object.assign(state, { no: new Set(own.no), plate: own.plate, fell: own.fell }); plates.settle(); } else draw(); app.dataset.ready = 1; } catch (why) { failed(app, why); }
