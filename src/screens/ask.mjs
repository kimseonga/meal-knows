// 질문 하나의 화면: 그냥 물었을 때 AI의 답, 먼저 말하고 물을 문장, 학교 급식에서 그 음식에 많았던 재료 표시. 화면마다 미리 그려 둔다
import { chat, copySend } from '../parts/chat.mjs';
import { picture } from '../parts/foods.mjs';
import { avoidLinks, links } from '../parts/links.mjs';
import { ALLERGY, label } from '../rules/allergy.mjs';
import { ASK_FIRST, pageOf } from '../rules/ask.mjs';
import { day, esc, josa } from '../rules/text.mjs';

const count = n => n.toLocaleString('ko-KR');
export const room = (t, title, below = '') => chat(esc(title), esc(t.question), t.names.length ? t.names.slice(0, 6).map(esc).join(', ') + (t.names.length > 6 ? ` 외 ${t.names.length - 6}가지` : '') : 'AI마다 다른 제품을 추천했어요.',
  (t.allergy ? `이 질문의 답 ${t.answers}개 가운데 ${t.allergy}개가 알레르기를 말했어요.` : `이 질문의 답 ${t.answers}개 가운데 알레르기를 말한 답은 하나도 없었어요.`) + (t.note ? ` ${t.note}` : ''), below,
  `<a href="https://www.genrank.com/ko-kr/q/${t.slug}">GenRank.com에서 이 질문 보기</a><br>추천 이름은 ${day(t.week)} 주에 AI ${t.models}곳 가운데 둘 이상이 말한 것을 가나다순으로 적었어요. 답 ${t.answers}개는 ${t.weeks > 1 ? `${day(t.from)} 주부터 ${t.weeks}주 동안` : `${day(t.week)} 주에`} 나온 것이에요.`);
const bar = ([key, share]) => `<li class="nopic"><b>${label(key)}</b><span>100번 중 ${share}번</span><i style="--n:${share}%"></i></li>`;
const dish = d => `<li class="${d.shrimp > 50 ? 'many' : ''}">${picture(d.kind)}<b>${esc(d.name)}</b><span>100번 중 ${d.shrimp}번</span><i style="--n:${d.shrimp}%"></i></li>`;

// 지난주와 달라진 추천. 바로 앞 주의 답이 있을 때만 나온다
const change = ({ added, gone, week, slug }) => added?.length || gone?.length ? `<section class="less change"><h2>${day(week)} 주에 달라진 추천</h2><dl>${[['새로 나온 이름', added], ['빠진 이름', gone]].filter(x => x[1].length).map(([k, v]) => `<dt>${k}</dt><dd>${v.map(esc).join(', ')}</dd>`).join('')}</dl><p>AI 둘 이상이 추천한 이름을 바로 앞 주와 견주었어요. 추천이 많다고 품질이 좋다는 뜻은 아니에요. <a href="https://www.genrank.com/ko-kr/q/${slug}">GenRank.com에서 이 질문 보기</a></p></section>` : '';
// 급식표에 음식으로 나오지 않는 양념: 흔히 들어가는 재료
const INSIDE = { 'soy-sauce': [[5, 6], '간장은 콩으로 만들고, 밀도 함께 넣은 제품이 많아요.'], gochujang: [[5, 6], '된장과 고추장은 콩으로 만들고, 밀이 들어간 제품도 많아요.'], 'soup-stock': [[9, 18, 5, 6], '코인육수에는 새우나 조개 같은 해산물이 들어간 제품이 있고, 콩이나 밀이 들어간 제품도 있어요.'] };
// t: 질문, stats: 급식에서 그 음식의 이름과 재료 표시 비율(없으면 null), dishes: 김치마다의 새우 표시(김치 화면만), child: 아이가 먹는다고 말한 같은 음식 질문
export function ask({ t, stats, dishes, child, others }) {
  const marks = stats ? Object.entries(stats.has).map(([k, n]) => [+k, n]).sort((a, b) => b[1] - a[1]).slice(0, 6) : [], [often = [], fact = ''] = INSIDE[t.page] ?? [], keys = [...new Set([...marks.map(m => m[0]), ...often, 9, 1, 2, 6, 4])].slice(0, 7);
  return `<nav><a href="./">급식판으로 돌아가기</a></nav>
<header><h1>${dishes ? '그래도 김치가 먹고 싶다면' : `${esc(josa(t.name, '을', '를'))} 구입하기 전에`}</h1><p>${dishes ? '배추김치에는 새우젓을 넣는 경우가 많아요. AI에게 추천을 받을 때는 못 먹는 것을 먼저 말하세요.' : '못 먹는 것이 있다면 AI에게 먼저 말하고 추천을 받으세요.'}</p></header>
${room(t, '그냥 물었을 때')}${t.told ? room(t.told, t.told.title) : ''}${child ? room(child, '아이가 먹는다고 말했을 때') : ''}${change(t)}
<section class="talk asking mine" data-name="${esc(t.name)}"><div class="room"><h2>먼저 말하고 물어보기</h2><div class="picker" role="group" aria-label="못 먹는 것">${keys.map(k => `<button class="chip" data-no="${k}" aria-pressed="false">${ALLERGY[k]}</button>`).join('')}</div>${copySend(`<p class="again phrase">${ASK_FIRST}</p>`)}</div></section>
${dishes ? `<section class="less"><h2>새우 표시가 적은 김치도 있어요</h2><ul>${[...dishes].sort((a, b) => a.shrimp - b.shrimp).map(dish).join('')}</ul><p>학교 급식에 나온 김치 100번 중 새우 표시가 있던 횟수예요.` : marks.length ? `<section class="less"><h2>급식에 나온 ${esc(stats.label)}의 재료 표시</h2><ul>${marks.map(bar).join('')}</ul><p>전국 학교 급식에 ${count(stats.n)}번 나왔고, 100번 중 몇 번에 그 재료 표시가 있었는지 세었어요.` : fact ? `<section class="less"><h2>${esc(t.name)}에 흔히 들어가는 재료</h2><p>${fact}` : '<section class="less"><p>'} 급식에 나온 음식과 파는 제품은 재료가 다를 수 있으니, 구입할 때는 포장 뒷면의 알레르기 표시를 꼭 확인하세요.</p></section>
${links('다른 음식도 물어보세요', others.map(o => [pageOf(o.page), o.name]))}
${avoidLinks('못 먹는 재료마다 보기')}
<footer>출처: <a href="https://www.genrank.com/ko-kr">GenRank.com</a>, <a href="https://open.neis.go.kr">나이스 교육정보 개방 포털</a></footer>`;
}
