// 점으로 센 수를 나란히 보여 주는 칸(side)과, 장 보러 가기 전에 찾는 음식(shop)
import { pageOf } from '../rules/ask.mjs';
import { day, esc } from '../rules/text.mjs';

const dots = (all, on) => `<div class="dots" aria-hidden="true">${Array.from({ length: all }, (_, i) => `<i${i < on ? ` class="on" style="--i:${i}"` : ''}></i>`).join('')}</div>`;
export const side = (who, all, unit, on, what) => `<div><h3>${who}</h3>${dots(all, on)}<p><b>${all}${unit} 중 ${on}${unit}</b><span>${what}</span></p></div>`;

// 장 보러 가기 전에 찾는 음식들. 이번 주에 AI의 추천이 어떻게 바뀌었는지 세 가지를 보여 준다
const few = list => `${esc(list[0])}${list.length > 1 ? ` 외 ${list.length - 1}가지` : ''}`;
export function shop(topics) {
  const all = Object.entries(topics), week = all.map(([, t]) => t.week).sort().at(-1), fresh = all.filter(([, t]) => t.week === week && t.added.length + t.gone.length).sort(([, x], [, y]) => !!(y.added.length && y.gone.length) - !!(x.added.length && x.gone.length)), show = fresh.slice(0, 3), rest = all.filter(x => !show.includes(x)).sort(([, x], [, y]) => (y.week === week) - (x.week === week));
  return `<section class="shop"><h2>무엇을 사러 가세요?</h2><p>AI의 추천은 매주 바뀌어요. ${show.length ? `${day(week)} 주에는 바로 앞 주와 견주어 음식 ${fresh.length}가지의 추천이 바뀌었어요.` : '음식을 눌러 지금의 추천을 확인하세요.'}</p>
${show.length ? `<ul class="moved">${show.map(([page, t]) => `<li><a href="${pageOf(page)}"><b>${esc(t.name)}</b>${t.added.length ? `<span>새로 나온 이름: ${few(t.added)}</span>` : ''}${t.gone.length ? `<span>빠진 이름: ${few(t.gone)}</span>` : ''}</a><a class="src" href="https://www.genrank.com/ko-kr/q/${t.slug}">GenRank.com에서 답 보기</a></li>`).join('')}</ul>` : ''}
<ul>${rest.map(([page, t]) => `<li><a href="${pageOf(page)}">${esc(t.name)}${t.week === week ? '' : `<small>${day(t.week)} 주</small>`}</a></li>`).join('')}</ul>
<p class="from">추천한 이름은 <a href="https://www.genrank.com/ko-kr">GenRank.com</a>에서 AI 둘 이상이 말한 것이에요. 추천이 많다고 품질이 좋다는 뜻은 아니에요.</p></section>`;
}
