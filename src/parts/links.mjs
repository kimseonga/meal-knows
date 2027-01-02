// 다른 화면으로 가는 링크를 모아 둔 칸. 재료 화면 19개는 여기서 찾는다
import { ALLERGY } from '../rules/allergy.mjs';
import { avoidPage } from '../rules/give.mjs';
import { esc } from '../rules/text.mjs';

export const links = (title, list) => `<section class="links"><h2>${title}</h2><p>${list.map(([to, name]) => `<a href="${to}">${esc(name)}</a>`).join('')}</p></section>`;
export const avoidLinks = (title, but) => links(title, Object.keys(ALLERGY).filter(k => +k !== but).map(k => [avoidPage(k), ALLERGY[k]]));
