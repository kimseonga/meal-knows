// 첫 화면: 못 먹는 것을 누르면 그 음식이 급식판에서 떨어진다. 급식판에는 학교 급식, AI가 추천한 것, 직접 고른 음식을 담을 수 있다
import { picker } from '../parts/picker.mjs';
import { tray } from '../parts/tray.mjs';
import { line, table, wells } from '../parts/table.mjs';
import { advice } from '../rules/advice.mjs';
import { conflicts } from '../rules/allergy.mjs';
import { pageOf, topicFor } from '../rules/ask.mjs';
import { aiFact, BEAN_ONLY, OTHER_BEAN, sayFood, saySum } from '../rules/say.mjs';
import { esc, josa } from '../rules/text.mjs';
import { avoidLinks } from '../parts/links.mjs';
import { paste } from '../parts/paste.mjs';
import { shelf } from '../parts/shelf.mjs';
import { shop } from '../parts/versus.mjs';
import { voice } from '../parts/voice.mjs';
import { ownMeal } from '../rules/serve.mjs';
import { eatLink, ownLink } from '../store.mjs';

const WAYS = { meal: '학교 급식', ai: 'AI가 추천한 것', free: '직접 담기' };
export const fellOf = (meal, no) => meal.items.filter(i => conflicts(i, no).length);
const moreAsk = (name, page) => `<a class="go" href="${pageOf(page)}">${esc(josa(name, '을', '를'))} 살 때 AI에게 물어볼 말</a>`;

// 급식을 담았을 때: 떨어진 까닭, 그 음식을 추천한 AI의 답, 다음에 할 일
function mealSide({ meal, kinds, no, at, ai }) {
  const fell = fellOf(meal, no), pick = topicFor(fell, ai.topics), say = advice(meal, no, kinds), bean = no.has(5) && meal.items.find(i => OTHER_BEAN.test(i[0]) && !i[1].includes(5)), few = say.left < 3; // 먹을 것이 두 가지도 안 남으면 다른 급식을 먼저 권한다
  const eat = `<a class="${few ? 'link' : 'main'}" href="${esc(at === undefined ? 'eat.html' : eatLink(at, no))}" data-do="eat">${say.out ? '빈칸 채우고 장 보러 가기' : '이걸로 먹을게요'}</a>`;
  const other = `<button class="${few ? 'main' : 'link'}" data-do="other">${few ? '먹을 수 있는 게 더 많은 급식 보기' : '다른 급식 보기'}</button>`;
  return [`<h2>${esc(say.title)}</h2><p>${esc(say.body)}${bean ? ` ${BEAN_ONLY(bean[0])}` : ''}</p>${pick ? aiFact(pick[1]) : ''}`, (few ? other + eat : eat + other) + (pick ? moreAsk(pick[1].name, pick[0]) : '')];
}
function ownSide({ way, no, last, sum, plate, fell, off }) {
  const ask = sum?.fell.find(f => f.ai) ?? (last?.fell && last.ai ? last : null), full = plate.some(Boolean), again = '<button class="link" data-do="basket">AI가 추천한 것 다시 담기</button>';
  const eat = full ? `<a class="main" href="${esc(ownLink(ownMeal(plate, fell), no))}" data-do="eat">${fell.length && plate.includes(null) ? '빈칸 채우고 장 보러 가기' : '담은 음식으로 장 보러 가기'}</a>` : '';
  return [sum ? saySum(sum, no) : sayFood(last, no, off), eat + (way === 'ai' ? again : full || fell.length ? '<button class="link" data-do="empty">급식판 비우기</button>' : '') + (ask ? moreAsk(ask.ai.name, ask.page) : '')];
}

export function home(s) {
  const { meal, kinds, no, open, ai, how, text, book, way, plate, fell, list, friends, sent, quiet } = s, [say, act] = way === 'meal' ? mealSide(s) : ownSide(s);
  return `<header><h1>급식은 알고 있다</h1><p>못 먹는 것을 누르면 급식판에서 떨어져요.</p></header>
${picker(no, open)}
<div class="ways" role="group" aria-label="급식판에 담을 것">${Object.entries(WAYS).map(([k, name]) => `<button data-way="${k}" aria-pressed="${k === way}">${name}</button>`).join('')}</div>
${way === 'meal' ? table(tray(meal, no, true), fellOf(meal, no).map(([name, marks, kind]) => ({ name, marks, kind }))) : table(wells(plate), fell)}
<section class="say" aria-live="polite">${say}</section>
${way === 'free' ? line(list) : ''}
<div class="act">${act}${no.size ? '<button class="go" data-do="send">내 급식판 친구에게 보내기</button><p class="sent" role="status">' + esc(sent) + '</p>' : ''}</div>
${shelf(friends)}
${paste({ no, text, book })}
${voice(ai, how, kinds)}
${shop(ai.topics)}
${avoidLinks('못 먹는 재료마다 보기')}
<footer>출처: <a href="https://www.genrank.com/ko-kr">GenRank.com</a>, <a href="https://open.neis.go.kr">나이스 교육정보 개방 포털</a><br>만든 방법과 코드: <a href="https://github.com/kimseonga/meal-knows">GitHub</a><br><button class="link" data-do="quiet" aria-pressed="${quiet}">${quiet ? '소리 켜기' : '소리 끄기'}</button></footer>`;
}
