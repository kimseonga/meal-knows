// 직접 담았을 때 급식판 아래에 할 말. 떨어졌으면 까닭과 근거를 함께 적는다
import { label } from './allergy.mjs';
import { OFTEN, SOME } from './serve.mjs';
import { day, esc, josa } from './text.mjs';

const list = no => [...no].map(label).join(', ');
// AI의 답에서 센 수와 그 질문. 숫자가 나오는 곳마다 링크와 주를 함께 둔다
export const aiFact = ({ name, answers, allergy, slug, week }) => `<p class="fact">${esc(josa(name, '을', '를'))} 추천한 AI의 답 ${answers}개 중 알레르기를 말한 답은 <b>${allergy}개</b>였어요. <a href="https://www.genrank.com/ko-kr/q/${slug}">GenRank.com, ${day(week)} 주</a></p>`;
export const OTHER_BEAN = /(강낭|완두|병아리|렌틸)콩/, BEAN_ONLY = name => `급식표의 콩 표시는 대두만 가리켜서 ${name.match(OTHER_BEAN)[0]}에는 표시가 없어요.`;
const why = ({ top, name, base, also }) => (top.key === 5 && top.share < OFTEN && OTHER_BEAN.test(name) ? BEAN_ONLY(name) : typeof top.key === 'string' ? `이름에 ${josa(top.key, '이', '가')} 들어 있어요.` : top.of === null ? `이름을 보면 ${josa(label(top.key), '이', '가')} ${top.share < OFTEN ? '들어갈 수 있는' : '들어가는'} 음식이에요.` : `급식에 나온 ${top.of ?? base ?? name} 100번 중 ${top.share}번에 ${label(top.key)} 표시가 있었어요.`) + (also?.length ? ` ${also.map(label).join(', ')}도 들어 있을 수 있어요.` : '');
// 직접 적은 말은 급식표에 표시가 없어서 음식 이름에서만 찾는다
export const onlyName = no => { const words = [...no].filter(k => typeof k === 'string'); return words.length ? ` 직접 적은 ${josa(words.join(', '), '은', '는')} 음식 이름에 들어 있을 때만 찾을 수 있어요.` : ''; };
const marked = no => [...no].filter(k => typeof k === 'number').map(label).join(', ');

export function sayFood(f, no, off) {
  const say = (title, body, fact = '') => `<h2>${esc(title)}</h2><p>${esc(body)}${off ? ` 급식판이 가득 차서 ${esc(josa(off, '은', '는'))} 덜어 냈어요.` : ''}</p>${fact}`;
  if (!no.size) return say(f ? `${josa(f.name, '을', '를')} 담았어요` : '무엇을 담을까요?', '못 먹는 것을 누르면 떨어지는 음식을 볼 수 있어요.');
  if (!f) return say('무엇을 담을까요?', `음식을 누르면 급식판에 담겨요. ${josa(list(no), '이', '가')} 자주 들어가는 음식은 떨어져요.`);
  if (f.fell) return say(`${josa(f.name, '이', '가')} 떨어졌어요`, why(f), f.ai ? aiFact(f.ai) : '');
  if (f.top?.share >= SOME) return say(`${josa(f.name, '은', '는')} 재료를 살펴보세요`, f.top.of === null ? `${why(f)} 들어간 재료를 확인하고 차려 주세요.` : `${why(f)} 만드는 법에 따라 들어갈 수 있어요.`);
  if (f.unsure) return say(`${josa(f.name, '은', '는')} 재료를 살펴보세요`, `급식표에는 ${f.base}만 있고, ${josa(f.unsure, '이', '가')} 무엇인지는 알 수 없어요. 들어간 재료를 확인하고 차려 주세요.`);
  if (f.unknown) return say(`${josa(f.name, '은', '는')} 급식표에 없어요`, '들어간 재료를 확인하고 차려 주세요.');
  return say(`${josa(f.name, '을', '를')} 담았어요`, `${marked(no) ? `급식에서는 ${marked(no)} 표시가 거의 없던 음식이에요. ` : ''}넣는 재료는 한 번 더 확인하세요.${onlyName(no)}`);
}
export function saySum({ all, fell }, no) {
  if (!no.size) return `<h2>AI에게 추천을 물은 ${all}가지를 담았어요</h2><p>못 먹는 것을 누르면 떨어지는 음식을 볼 수 있어요.</p>`;
  if (!fell.length) return `<h2>AI에게 추천을 물은 ${all}가지가 모두 담겼어요</h2><p>${marked(no) ? `급식에서는 ${marked(no)} 표시가 많지 않던 음식이에요. ` : ''}넣는 재료는 한 번 더 확인하세요.${esc(onlyName(no))}</p>`;
  const quiet = [...fell].filter(f => f.ai).sort((a, b) => a.ai.allergy / a.ai.answers - b.ai.allergy / b.ai.answers)[0];
  return `<h2>AI에게 추천을 물은 ${all}가지 중 ${fell.length}가지가 떨어졌어요</h2><p>급식 100번 중 표시가 있던 횟수: ${fell.map(f => `${esc(f.name)}에 ${esc(label(f.top.key))} ${f.top.share}번`).join(', ')}.</p>${aiFact(quiet.ai)}`;
}
