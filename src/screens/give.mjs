// 친구가 보낸 급식판: 차려 줄 음식을 담아 본다. 친구가 못 먹는 음식은 떨어진다
import { shelf } from '../parts/shelf.mjs';
import { line, table, wells } from '../parts/table.mjs';
import { picker } from '../parts/picker.mjs';
import { label } from '../rules/allergy.mjs';
import { pageOf } from '../rules/ask.mjs';
import { cannotEat } from '../rules/give.mjs';
import { sayFood, saySum } from '../rules/say.mjs';
import { esc, josa } from '../rules/text.mjs';

export function give({ no, who, plate, fell, last, sum, list, friends, sent, kept, open, quiet, off }) {
  const list2 = [...no].map(label).join(', '), name = who.join(', '), full = plate.some(Boolean), ask = sum?.fell.find(f => f.ai) ?? (last?.fell && last.ai ? last : null);
  const title = !no.size ? '친구의 급식판' : name ? `${name}의 급식판` : `${cannotEat(no)} 친구의 급식판`;
  const lead = !no.size ? '친구가 못 먹는 것을 누르고, 차려 줄 음식을 담아 보세요.' : name ? `${josa(list2, '이', '가')} 자주 들어가는 음식은 떨어져요. 무엇을 차려 줄까요?` : '무엇을 차려 줄까요? 친구가 못 먹는 음식은 담기지 않고 떨어져요.';
  return `<header><h1>${esc(title)}</h1><p>${esc(lead)}</p></header>
${no.size && !open ? '' : picker(no, open)}
${table(wells(plate), fell)}
<section class="say" aria-live="polite">${sum ? saySum(sum, no) : sayFood(last, no, off)}</section>
${line(list)}
<div class="act">${full ? '<button class="main" data-do="reply">이렇게 차려 줄게요 보내기</button>' : '<button class="main" data-do="basket">AI가 추천한 것 담아 보기</button>'}${full ? '<button class="link" data-do="basket">AI가 추천한 것으로 바꿔 담기</button>' : ''}${ask ? `<a class="go" href="${pageOf(ask.page)}">${esc(josa(ask.ai.name, '을', '를'))} 살 때 AI에게 물어볼 말</a>` : ''}<p class="sent" role="status">${esc(sent)}</p></div>
${no.size && !kept && who.length < 2 ? `<form class="keep" data-do="keep"><label for="who">이름을 적어 모아 두면, 다음에 함께 먹을 때 못 먹는 것을 다시 묻지 않아도 돼요.</label><div><input id="who" name="who" placeholder="친구 이름" value="${esc(name)}" autocomplete="off" enterkeyhint="done" maxlength="10"><button>모아 두기</button></div></form>` : ''}
${kept ? '<div class="act"><button class="link" data-do="forget">이 급식판 지우기</button></div>' : ''}
${shelf(friends)}
<div class="act"><a class="link" href="./">내 급식판 만들기</a></div>
<footer>출처: <a href="https://www.genrank.com/ko-kr">GenRank.com</a>, <a href="https://open.neis.go.kr">나이스 교육정보 개방 포털</a><br><button class="link" data-do="quiet" aria-pressed="${quiet}">${quiet ? '소리 켜기' : '소리 끄기'}</button></footer>`;
}
