// 못 먹는 것 고르기: 자주 찾는 다섯 가지, 더 보기를 누르면 19가지 전부와 직접 적는 칸
import { ALLERGY, COMMON, label } from '../rules/allergy.mjs';
import { esc, josa } from '../rules/text.mjs';

const chip = no => key => `<button class="chip" data-no="${esc(key)}" aria-pressed="${no.has(key)}">${esc(label(key))}</button>`;
export function picker(no, open) {
  const all = Object.keys(ALLERGY).map(Number), words = [...no].filter(k => typeof k === 'string');
  const shown = open ? [...COMMON, ...all.filter(k => !COMMON.includes(k)), ...words] : [...COMMON, ...[...no].filter(k => !COMMON.includes(k))];
  return `<section class="picker" aria-label="못 먹는 것">${shown.map(chip(no)).join('')}<button class="link" data-do="more" aria-expanded="${open}">${open ? '접기' : '더 보기'}</button>
${open ? '<form data-do="write"><input name="word" placeholder="목록에 없으면 적어 주세요" aria-label="못 먹는 것 적기" autocomplete="off" enterkeyhint="done" maxlength="30"><button>추가</button></form>' : ''}${words.length ? `<p class="heard">${esc(josa(words.join(', '), '은', '는'))} 급식표에 표시하는 19가지 재료가 아니에요. 음식 이름에 들어 있을 때만 찾아요.</p>` : ''}</section>`;
}
