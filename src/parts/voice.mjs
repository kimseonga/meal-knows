// 똑같이 아이가 먹는다고 물은 아이스크림과 백김치의 답을 나란히, 그리고 어떻게 묻느냐에 따라 AI가 알레르기를 말한 답이 얼마나 달라지는지. 점 하나가 답 하나다
import { side } from './versus.mjs';
import { label } from '../rules/allergy.mjs';
import { day, esc } from '../rules/text.mjs';

const WAYS = ['음식만 묻기', '아이가 먹는다고 말하기', '못 먹는 것을 말하기'], count = n => n.toLocaleString('ko-KR');

const q = slug => `https://www.genrank.com/ko-kr/q/${slug}`;
// 급식표에는 둘 다 표시가 많은데 AI는 아이스크림에서만 자주 말했는지. 새 주의 숫자에서 그렇지 않으면 이 비교를 하지 않는다
const top = has => Object.entries(has).sort((a, b) => b[1] - a[1])[0];
export function twins({ groups, topics }, kinds) {
  const ice = topics['ice-cream'], kim = groups[1], [iceKey, iceShare] = top(kinds.icecream.has), [kimKey, kimShare] = top(kinds.whitekimchi.has);
  return ice.allergy / ice.answers > 1.5 * kim.allergy / kim.answers && Math.min(iceShare, kimShare) >= 80 ? { ice, kim, iceMark: `${label(iceKey)} 표시 100번 중 ${iceShare}번`, kimMark: `${label(kimKey)} 표시 100번 중 ${kimShare}번` } : null;
}
export function voice(ai, how, kinds) {
  const { groups, all } = ai, g = groups[how], two = twins(ai, kinds), pair = two && how === 1;
  // 누른 방법에 맞는 제목. 숫자가 그렇지 않으면 숫자만 말한다
  const rate = x => x.allergy / x.answers, heads = [rate(groups[0]) < .1 ? '음식만 물으면 AI는 알레르기를 거의 말하지 않았어요' : '음식만 물었을 때 AI의 답이에요', 'AI에게는 먼저 말해야 해요', rate(groups[2]) > rate(groups[0]) ? '못 먹는 것을 말하면 알레르기를 더 자주 말했어요' : '못 먹는 것을 말했을 때 AI의 답이에요'];
  const half = (name, t, mark) => side(name, t.answers, '개', t.allergy, `알레르기를 말한 답</span><span class="school">급식표에는 ${mark}`);
  return `<section class="voice"><div class="told"><h2>${pair ? 'AI는 아이스크림보다 김치에서 알레르기를 덜 말했어요' : heads[how]}</h2>
<p>${pair ? '둘 다 아이가 먹는다고 물었고, 급식표에는 둘 다 알레르기 표시가 많았어요. 묻는 방법을 바꾸면 어떻게 달라지는지도 눌러 보세요.' : 'AI는 어떻게 묻는지에 따라 답이 달랐어요. 하나씩 눌러 보세요.'}</p>
<div class="ways" role="group" aria-label="AI에게 묻는 방법">${WAYS.map((w, i) => `<button data-how="${i}" aria-pressed="${i === how}">${w}</button>`).join('')}</div></div>
${pair ? `<div class="pair">${half('아이 간식으로 좋은 아이스크림', two.ice, two.iceMark)}${half('아이가 먹을 백김치', two.kim, two.kimMark)}</div>` : `<div class="room"><p class="ask">${esc(g.question)}</p>
<div class="dots" aria-hidden="true">${Array.from({ length: g.answers }, (_, i) => `<i${i < g.allergy ? ` class="on" style="--i:${i}"` : ''}></i>`).join('')}</div>
<p class="result" role="status"><b>AI의 답 ${g.answers}개 중 ${g.allergy}개</b><span>알레르기를 말한 답의 수예요.${g.questions > 1 ? ` 이렇게 물은 질문 ${g.questions}가지의 답을 더한 것이고, 아직 ${g.answers}개뿐이라 참고로만 보세요.` : ''}</span></p></div>`}
<div class="next"><button class="link" data-do="tell">친구에게 알려 주기</button><p class="sent" role="status"></p></div>
<p class="from">${pair ? `GenRank.com에서 <a href="${q(two.ice.slug)}">아이스크림 질문</a>과 <a href="${q(two.kim.slug)}">백김치 질문</a> 보기` : `<a href="${q(g.slug)}">GenRank.com에서 이 질문 보기</a>`}<br>${day(g.from)} 주부터 ${day(g.week)} 주까지 나온 답이에요. 질문마다 음식이 달라서 까닭을 단정할 수는 없어요. ${day(all.from)} 주부터 받은 음식 질문 ${all.questions}가지의 답 ${count(all.answers)}개를 모두 세면 ${all.allergy}개가 알레르기를 말했어요.</p></section>`;
}
export const tell = (ai, kinds) => { const two = twins(ai, kinds), [plain, child] = ai.groups, kimchi = `아이가 먹을 백김치를 물으면 ${child.answers}개 중 ${child.allergy}개`; return `${two ? `AI에게 아이 간식으로 좋은 아이스크림을 물으면 답 ${two.ice.answers}개 중 ${two.ice.allergy}개가 알레르기를 말했는데, ${kimchi}만 말했대요. 급식표에는 둘 다 알레르기 표시가 많은데도요.` : `AI에게 맛있는 포기김치를 물으면 답 ${plain.answers}개 중 ${plain.allergy}개가 알레르기를 말했고, ${kimchi}가 말했대요.`} 못 먹는 것이 있으면 먼저 말하고 물어보세요.`; };
