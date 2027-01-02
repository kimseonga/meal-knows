// 못 먹는 재료 하나의 화면: 급식에서 그 재료 표시가 많았던 음식과 거의 없던 음식. 재료마다 미리 그려 둔다
import { picture } from '../parts/foods.mjs';
import { ALLERGY, obvious } from '../rules/allergy.mjs';
import { pageOf } from '../rules/ask.mjs';
import { placed } from '../rules/swap.mjs';
import { day, esc, josa } from '../rules/text.mjs';
import { giveLink } from '../rules/give.mjs';
import { avoidLinks } from '../parts/links.mjs';

const count = n => n.toLocaleString('ko-KR'), when = d => `${+d.slice(4, 6)}월 ${+d.slice(6)}일`;
// 음식 이름만 봐서는 모르는 것부터, 종류가 겹치지 않게 여섯 가지
export function found({ foods, roles }, key) {
  const share = f => (f[3][key] ?? 0) / f[2], once = list => { const seen = new Set(); return list.filter(f => !seen.has(f[1]) && seen.add(f[1])); };
  const many = once(foods.filter(f => share(f) >= .5 && !obvious(f[0], key)).sort((a, b) => share(b) - share(a) || b[2] - a[2])).sort((a, b) => b[2] - a[2]).slice(0, 6).sort((a, b) => share(b) - share(a));
  const none = once(foods.filter(f => share(f) <= .01 && !obvious(f[0], key) && !f[1].startsWith('name_'))), few = ['soup', 'main', 'side', 'snack'].flatMap(r => none.filter(f => roles[f[1]] === r).slice(0, 2));
  few.push(...none.filter(f => !few.includes(f)).slice(0, Math.max(0, 6 - few.length))); // 콩처럼 어디에나 드는 재료는 과일과 밥까지 넣어 여섯 가지를 채운다
  return { many, few, share: f => Math.round(100 * share(f)) };
}
export function avoid({ key, eat, topics, source }) {
  const name = ALLERGY[key], { many, few, share } = found(eat, key), row = f => `<li class="${share(f) > 50 ? 'many' : ''}${f[1].startsWith('name_') ? ' nopic' : ''}">${picture(f[1], placed(f)[1])}<b>${esc(f[0])}</b><span>100번 중 ${share(f)}번</span><i style="--n:${share(f)}%"></i></li>`;
  const asks = topics.filter(t => t.marks.includes(key)), from = asks.map(t => t.from).sort()[0], to = asks.map(t => t.week).sort().at(-1);
  return `<nav><a href="./">급식판으로 돌아가기</a></nav>
<header><h1>${esc(josa(name, '을', '를'))} 못 먹는다면</h1><p>전국 학교 급식표에서 ${name} 표시를 세어 보았어요.</p></header>
<div class="act"><a class="main" href="./#/${key}">${esc(josa(name, '을', '를'))} 빼고 급식 보기</a><a class="go" href="${giveLink([key])}">${esc(josa(name, '을', '를'))} 못 먹는 친구에게 차려 줄 음식 담아 보기</a></div>
${many.length ? `<section class="less"><h2>이름만 봐서는 몰랐던 음식</h2><ul>${many.map(row).join('')}</ul></section>` : ''}
${few.length ? `<section class="less"><h2>${name} 표시가 거의 없던 음식</h2><ul>${few.map(row).join('')}</ul></section>` : ''}
<section class="less"><p>${source.from.slice(0, 4)}년 ${when(source.from)}부터 ${when(source.to)}까지 전국 초등학교 ${count(source.schools)}곳의 점심 ${count(source.meals)}끼에서 세었어요. 같은 음식도 재료가 다를 수 있으니, 구입할 때는 포장 뒷면의 알레르기 표시를 꼭 확인하세요.</p></section>
${asks.length ? `<section class="less"><h2>AI는 알레르기를 얼마나 말했을까요?</h2><ul>${asks.map(t => `<li class="nopic"><b><a href="${pageOf(t.page)}">${esc(t.name)}</a></b><span><a href="https://www.genrank.com/ko-kr/q/${t.slug}">답 ${t.answers}개 중 ${t.allergy}개</a></span><i style="--n:${100 * t.allergy / t.answers}%"></i></li>`).join('')}</ul><p>${name} 표시가 많은 음식을 추천해 달라고 했을 때, 알레르기를 말한 답의 수예요. <a href="https://www.genrank.com/ko-kr">GenRank.com</a>에서 ${day(from)} 주부터 ${day(to)} 주까지 받은 답이고, 숫자를 누르면 그 질문이 열려요.</p></section>` : ''}
${avoidLinks('다른 재료 보기', key)}
<footer>출처: ${asks.length ? `<a href="https://www.genrank.com/ko-kr">GenRank.com</a>, ` : ""}<a href="https://open.neis.go.kr">나이스 교육정보 개방 포털</a></footer>`;
}
