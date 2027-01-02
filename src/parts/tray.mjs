// 급식판: 칸마다 음식 그림, 이름, 든 재료. 못 먹는 것이 든 칸에는 "빼세요"가 붙는다
import { noPicture, picture } from './foods.mjs';
import { conflicts, label } from '../rules/allergy.mjs';
import { esc, nameTag } from '../rules/text.mjs';

export const inside = marks => !marks.length ? '표시 없음' : marks.slice(0, 3).map(label).join(', ') + (marks.length > 3 ? ' 등' : '');
const cell = (no, gone) => item => {
  const [name, marks, kind] = item, hits = conflicts(item, no);
  return `<li class="cell${hits.length ? ' out' : ''}${noPicture(kind) || (gone && hits.length) ? ' nopic' : ''}">${gone && hits.length ? '' : picture(kind, marks)}${nameTag(name)}<span>${esc(hits.length ? hits.map(label).join(', ') : inside(marks))}</span>${hits.length ? '<strong>빼세요</strong>' : ''}</li>`;
};
// gone이면 못 먹는 음식의 그림을 칸에서 비운다. 그 그림은 바닥에 떨어져 있다
export const tray = (meal, no, gone) => `<ul class="tray n${meal.items.length}" aria-label="급식판">${meal.items.map(cell(no, gone)).join('')}</ul>`;
