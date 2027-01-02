// 고른 급식 다음 화면: 뺀 자리를 채우고, 장볼 것과 만드는 순서를 본다
import { chat, copySend } from '../parts/chat.mjs';
import { noPicture, picture } from '../parts/foods.mjs';
import { inside } from '../parts/tray.mjs';
import { conflicts, label } from '../rules/allergy.mjs';
import { askCook, askFor, names } from '../rules/ask.mjs';
import { sameName, shopping, toCook } from '../rules/shopping.mjs';
import { placed, swaps, worst } from '../rules/swap.mjs';
import { breakName, date, day, esc, josa, nameTag } from '../rules/text.mjs';

const TABS = { fill: '빈칸 채우기', buy: '장볼 것', cook: '만드는 순서' };
const count = n => n.toLocaleString('ko-KR');

// 급식판의 칸들: 뺀 칸은 채운 음식이나 null
export const plate = ({ meal, no, fill }) => meal.items.map((item, i) => conflicts(item, no).length ? fill[i] ?? null : item);

const cell = (s, items) => (item, i) => {
  const now = items[i], picked = s.tab === 'fill' && s.at === i;
  if (now === item) return `<li class="cell${noPicture(item[2]) ? ' nopic' : ''}">${picture(item[2], item[1])}${nameTag(item[0])}<span>${item[2] === 'name_none' ? '급식표에 없어요' : esc(inside(item[1]))}</span></li>`;
  const inner = now ? `${picture(now[2], now[1])}${nameTag(now[0])}<span>바꿔 넣었어요</span>` : `<b>${breakName(item[0])}</b><span>뺀 자리예요</span><em>채우기</em>`;
  return `<li class="cell ${now ? 'new' : 'blank'}"><button${now && noPicture(now[2]) ? ' class="nopic"' : ''} data-at="${i}" aria-pressed="${picked}">${inner}</button></li>`;
};

function fillPanel(s, items) {
  const out = s.meal.items[s.at], { list, same, more } = swaps(s, items, out, s.no, s.turn), marks = [...s.no].filter(k => typeof k === 'number'), what = marks.map(label).join(', ');
  const rate = f => { const w = worst(f, s.no); if (!w) return `급식에 ${count(f[2])}번 나옴`; const n = Math.round(w.share * 100); return `${esc(label(w.key))} 표시 <i>${n ? `100번 중 ${n}번` : w.count ? '거의 없음' : '없음'}</i>`; };
  return `<h2>${esc(out[0])} 대신 무엇을 먹을까요?</h2>
<p>${marks.length ? `학교 급식에서 ${esc(what)} 표시가 적었던 음식이에요. 같은 음식도 재료가 다를 수 있으니 구입할 때 포장을 확인하세요.` : '학교 급식에 자주 나온 음식이에요.'}${same ? '' : ` 비슷한 음식에는 ${esc(josa(what, '이', '가'))} 든 것이 많아서 다른 음식으로 골랐어요.`}</p>
<ul class="picks">${list.map(f => `<li><button${noPicture(f[1]) ? ' class="nopic"' : ''} data-food="${esc(f[0])}">${picture(f[1], placed(f)[1])}${nameTag(f[0])}<span>${rate(f)}</span></button></li>`).join('')}</ul>
<div class="more">${more ? '<button class="link" data-do="turn">다른 음식 보기</button>' : ''}<button class="link" data-do="skip">이 자리는 비워 둘게요</button></div>`;
}

// AI에게 물어볼 것 하나: 그냥 물었을 때의 답과, 못 먹는 것을 넣어 새로 물을 문장
const send = text => copySend(`<p class="again phrase">${esc(text)}</p>`);
// 질문 하나의 답을 채팅창으로. told가 있고 그 재료를 골랐으면 못 먹는 것을 넣어 물은 답을 먼저 보여 주고, 그냥 물은 답의 제품은 담지 못하게 한다
function talk(topic, no, check) {
  const pair = topic.told && no.has(topic.need);
  return pair ? room(topic.told, no, check, topic.told.title, send(askFor(topic, no))) + room(topic, no, check, `${topic.name}, 그냥 물었을 때`, '', false) : room(topic, no, check, `${topic.name}, 그냥 물었을 때`, send(askFor(topic, no)));
}
function room(topic, no, check, title, below, pick = true) {
  const shown = topic.names.slice(0, 6), hit = n => [...no].map(label).find(w => w.length > 1 && n.includes(w));
  const said = shown.length ? shown.map(n => hit(n) ? `<s>${esc(n)}</s><mark>${esc(josa(hit(n), '이', '가'))} 들어요</mark>` : !pick ? esc(n) : `<button data-brand="${esc(n)}" aria-pressed="${check.has(n)}">${esc(n)}</button>`).join(pick ? ' ' : ', ') + (topic.names.length > 6 ? ` 외 ${topic.names.length - 6}가지` : '') : 'AI마다 다른 제품을 추천했어요.';
  const warned = topic.allergy ? `알레르기를 말한 답은 ${topic.answers}개 중 ${topic.allergy}개였어요.` : `이 질문의 답 ${topic.answers}개 가운데 알레르기를 말한 답은 하나도 없었어요.`;
  return chat(esc(title), esc(topic.question), said, `${warned}${topic.note ? ` ${topic.note}` : ''}${no.size && below && !topic.note ? ' 아래 문장처럼 못 먹는 것을 넣어 다시 물어보세요.' : ''}`,
    below,
    `<a href="https://www.genrank.com/ko-kr/q/${topic.slug}">GenRank.com</a>이 ${day(topic.week)} 주에 AI ${topic.models}곳에서 받은 답이에요. 둘 이상이 추천한 이름만 가나다순으로 적었어요.${topic.weeks > 1 ? ` ${topic.answers}개는 ${day(topic.from)} 주부터 ${topic.weeks}주 동안 나온 답이에요.` : ''}`);
}

function buyPanel(s, { groups, seasoning, ask }) {
  const topic = s.ask === null ? ask[0] : ask.find(t => t.slug === s.ask), marks = names(s.no); // 아직 누르지 않았으면 첫 질문을 펼쳐 둔다
  const chips = names => `<div class="chips">${names.map(n => `<button data-have="${esc(n)}" aria-pressed="${s.have.has(n)}">${esc(n)}</button>`).join('')}</div>`;
  const make = groups.filter(g => !g.ready), ready = groups.filter(g => g.ready).flatMap(g => g.names), part = (name, names) => names.length ? `<dt>${name}</dt><dd>${chips(names)}</dd>` : '';
  return `<h2>장볼 것</h2><p>집에 있는 것은 눌러서 지우세요.</p>
<dl>${part('그대로 구입', ready)}${make.map(g => part(`${breakName(g.item[0])}${!g.recipe ? '<small>주재료</small>' : sameName(g.item, g.recipe) ? '' : `<small>${esc(g.recipe.name)} 재료</small>`}`, g.names)).join('')}${part('양념', seasoning)}${s.check.size ? `<dt>포장 확인<small>AI가 추천한 제품</small></dt><dd><div class="chips">${[...s.check].map(n => `<button data-brand="${esc(n)}" aria-label="${esc(n)} 빼기">${esc(n)} ×</button>`).join('')}</div></dd>` : ''}</dl>
<button class="main" data-do="send">장볼 것 보내기</button><p class="sent" role="status">${esc(s.sent)}</p>
${ask.length ? `<h3>AI가 추천한 제품 담기</h3><p>제품을 누르면 장볼 것에 담겨요. ${marks ? `${esc(josa(marks, '이', '가'))} 들었는지는` : '든 재료는'} 매장에서 포장을 보고 확인하세요.</p><div class="asks">${ask.map(t => `<button data-ask="${t.slug}" aria-expanded="${t === topic}">${esc(t.name)}</button>`).join('')}</div>${topic ? talk(topic, s.no, s.check) : ''}` : ''}
<p class="note">구입할 때는 포장 뒷면의 알레르기 표시를 꼭 확인하세요.</p>`;
}

function cookPanel(s, { groups }) {
  const rows = toCook(groups).map(g => ({ item: g.item, r: g.recipe })).sort((a, b) => !a.r - !b.r);
  const title = ({ item, r }) => !r ? `${esc(item[0])}<small>AI에게 물어볼 문장</small>` : sameName(item, r) ? esc(r.name) : `${esc(item[0])}<small>비슷한 레시피: ${esc(r.name)}${r.swap ? `, ${r.swap[0]} 대신 ${r.swap[1]}` : ''}</small>`;
  const none = names(s.no), some = rows.some(x => x.r), lack = rows.some(x => !x.r);
  return `<h2>만드는 순서</h2><p>${some && none ? `${esc(josa(none, '이', '가'))} 든 레시피는 뺐어요. ` : ''}${lack ? `${some ? '맞는 레시피가 없는 음식은' : '이 급식에는 맞는 레시피가 없어요.'} AI에게 물어볼 문장을 만들어 두었어요.` : '음식 이름을 누르면 순서가 나와요.'}</p>
${rows.map((x, i) => `<details${i ? '' : ' open'}><summary>${title(x)}</summary>${x.r ? `<p>${esc(x.r.buy.join(', '))}</p><ol>${x.r.steps.map(t => `<li>${esc(t)}</li>`).join('')}</ol>` : `<div class="asking">${send(askCook(x.item[0], s.no))}</div>`}</details>`).join('')}
<p class="note">${some ? '레시피: 식품의약품안전처 조리식품 레시피. ' : ''}재료의 포장에 적힌 알레르기 표시도 확인하세요.</p>`;
}

export function eat(s) {
  const items = plate(s), blank = s.meal.items.some((m, i) => items[i] !== m), what = [...s.no].map(label).join(', '), plan = shopping(items.filter(Boolean), s.no, s), cook = toCook(plan.groups).length > 0, tabs = Object.keys(TABS).filter(t => t === 'buy' || (t === 'fill' ? blank : cook)), tab = tabs.includes(s.tab) ? s.tab : 'buy'; // 만들 음식이 없으면 만드는 순서를 숨긴다
  return `<nav><a href="./">${s.meal.own ? '급식판으로 돌아가기' : '다른 급식 고르기'}</a></nav>
<header><h1>오늘은 이렇게 드세요</h1><p>${s.meal.own ? '급식판에 담은 음식으로 차린 한 끼예요.' : `${date(s.meal.date)} ${esc(s.meal.school)} 급식을 보고 정한 한 끼예요.`}${blank ? ` ${esc(josa(what, '이', '가'))} 든 음식은 뺐어요.` : ''}</p></header>
<ul class="tray n${items.length}" aria-label="오늘 먹을 급식판">${s.meal.items.map(cell(s, items)).join('')}</ul>
<section class="desk"><div class="tabs" role="tablist">${tabs.map(t => `<button role="tab" data-tab="${t}" aria-selected="${tab === t}">${TABS[t]}</button>`).join('')}</div>
<div class="sheet" role="tabpanel">${{ fill: fillPanel, buy: buyPanel, cook: cookPanel }[tab](s, tab === 'fill' ? items : plan)}</div></section>
<footer>출처: <a href="https://www.genrank.com/ko-kr">GenRank.com</a>, <a href="https://open.neis.go.kr">나이스 교육정보 개방 포털</a>, <a href="https://www.foodsafetykorea.go.kr">식품의약품안전처</a></footer>`;
}

// 카톡 등으로 보낼 글
export function letter(s) {
  const items = plate(s).filter(Boolean), { groups, seasoning } = shopping(items, s.no, s), left = [...new Set([...groups.flatMap(g => g.names), ...seasoning])].filter(n => !s.have.has(n)), what = [...s.no].map(label).join(', ');
  return `오늘 먹을 것: ${items.map(i => i[0]).join(', ')}\n장볼 것: ${left.join(', ') || '없음'}${s.check.size ? `\n포장을 확인할 제품: ${[...s.check].join(', ')}` : ''}${what ? `\n${josa(what, '은', '는')} 못 먹어요. 포장 뒷면의 알레르기 표시를 확인해 주세요.` : ''}`;
}
