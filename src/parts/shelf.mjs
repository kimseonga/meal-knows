// 모아 둔 친구들의 급식판. 손님을 부를 때마다 다시 연다
import { label } from '../rules/allergy.mjs';
import { giveLink, together } from '../rules/give.mjs';
import { esc } from '../rules/text.mjs';

export const shelf = friends => friends?.length ? `<section class="shelf"><h2>모아 둔 급식판</h2><ul>${friends.map(f => `<li><a href="${esc(giveLink(f.no, [f.name]))}"><b>${esc(f.name)}</b><span>${esc(f.no.map(label).join(', '))} 빼기</span></a></li>`).join('')}</ul>
${friends.length > 1 ? `<a class="go" href="${esc(giveLink(together(friends), friends.map(f => f.name)))}">모두 함께 먹을 음식 담아 보기</a>` : ''}</section>` : '';
