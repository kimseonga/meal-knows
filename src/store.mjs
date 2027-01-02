// 이 기기에만 저장한다. 저장이 막혀 있어도 화면은 그대로 쓴다
const PREFIX = 'meal-knows.';
export const load = (key, fallback) => { try { return JSON.parse(localStorage.getItem(PREFIX + key)) ?? fallback; } catch { return fallback; } };
export const save = (key, value) => { try { localStorage.setItem(PREFIX + key, JSON.stringify(value)); } catch { /* 저장 없이 계속 */ } };
// 이 창에서만 기억하는 것: 보던 급식(at), 채운 급식판(plate). 다른 화면에 갔다 와도 그대로 보여 준다
export const recall = key => { try { return JSON.parse(sessionStorage.getItem(PREFIX + key)); } catch { return null; } };
export const remember = (key, value) => { try { sessionStorage.setItem(PREFIX + key, JSON.stringify(value)); } catch { /* 저장 없이 계속 */ } };
export const dayNumber = (d = new Date()) => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
// 지금 볼 급식의 순서: 오늘 이 창에서 고른 것이 있으면 그것, 없으면 날마다 다른 것
export const mealToday = meals => { const link = fromLink(); if (link && meals[link.at]) return link.at; const [day, at] = [recall('at')].flat(); return day === dayNumber() && meals[at] ? at : dayNumber() % meals.length; };
// 담은 급식판의 주소: #own/못 먹는 것/이름:그림 종류:든 재료,...
export const ownLink = ({ items }, no) => `eat.html#own/${[...no].map(encodeURIComponent).join(',')}/${items.map(([name, marks, kind]) => `${encodeURIComponent(name)}:${kind}:${marks.join('.')}`).join(',')}`;
export function ownFromLink() {
  const [own, , list] = location.hash.slice(1).split('/'); if (own !== 'own' || !list) return null;
  try { const items = list.split(',').slice(0, 7).map(t => t.split(':')).map(([name, kind, marks]) => [decodeURIComponent(name).replace(/[^가-힣]/g, '').slice(0, 20), (marks ?? '').split('.').map(Number).filter(n => n > 0 && n < 20), /^[a-z_]+$/.test(kind ?? '') ? kind : 'name_side']).filter(i => i[0]); return items.length ? { own: true, items } : null; } catch { return null; }
}
export async function getData(file) { const r = await fetch(file, { signal: AbortSignal.timeout(12000) }); if (!r.ok) throw Error(r.status); return r.json(); }
// 미리 그려 둔 급식은 만든 날의 것이고 아무것도 빼지 않은 것이다. 오늘 것이 아니거나 고른 것이 있으면 다시 그릴 때까지 가린다
export const hideOld = (app, no) => app.classList.toggle('wait', no.size > 0 || +app.dataset.day !== dayNumber());
// 자료를 못 받으면 못 먹는 것을 뺄 수 없으므로 급식을 보여 주지 않는다
// 받았는데 비어 있으면(EMPTY) 인터넷 탓이 아니므로 다르게 알린다
export const EMPTY = 'empty', full = list => { if (!list?.length) throw EMPTY; return list; };
export const failed = (app, why) => { app.classList.remove('wait'); app.innerHTML = `<header><h1>급식은 알고 있다</h1></header><p class="alert" role="alert">${why === EMPTY ? '받은 급식표가 비어 있어요. 잠시 뒤에 다시 불러와 주세요.' : '급식을 불러오지 못했어요. 인터넷 연결을 확인하고 다시 불러와 주세요.'}</p>` + '<button class="main" id="again">다시 불러오기</button>'; app.querySelector('#again').onclick = () => location.reload(); };
// 못 먹는 것과 보던 급식. 저장이 막힌 브라우저에서도 이어지게 다음 화면의 주소(#급식 순서/못 먹는 것)에도 싣는다
const real = list => (Array.isArray(list) ? list : []).filter(k => (Number.isInteger(k) && k > 0 && k < 20) || (typeof k === 'string' && /^[^\d].{0,9}$/.test(k)));
export const eatLink = (at, no) => `eat.html#${at}/${[...no].map(encodeURIComponent).join(',')}`;
function fromLink() { try { const [at, list] = location.hash.slice(1).split('/'); return list === undefined ? null : { at: at === '' ? -1 : +at, no: real(list.split(',').filter(Boolean).map(decodeURIComponent).map(k => /^\d+$/.test(k) ? +k : k)) }; } catch { return null; } }
// 재료 화면에서 온 주소(#/9)는 한 번만 쓰고 지운다. 남겨 두면 다시 열 때마다 고른 것이 되돌아간다
export function takeLink() { const link = fromLink(); if (link?.at !== -1) return; save('no', link.no); history.replaceState(null, '', location.pathname); }
export const picked = () => new Set(fromLink()?.no ?? real(load('no', [])));
