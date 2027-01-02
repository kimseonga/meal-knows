// 질문 화면과 재료 화면에서 누르는 것: 못 먹는 것 고르기, 문장 복사
import { copyAsk } from './parts/chat.mjs';
import { watchPictures } from './parts/foods.mjs';
import { label } from './rules/allergy.mjs';
import { ASK_FIRST, askFor } from './rules/ask.mjs';
import { picked, save } from './store.mjs';

const root = document.querySelector('main'), box = root.querySelector('.mine'); watchPictures(root);
if (box) {
  const no = picked(), here = [...box.querySelectorAll('.chip')], keyOf = c => /^\d+$/.test(c.dataset.no) ? +c.dataset.no : c.dataset.no;
  for (const key of no) if (!here.some(c => keyOf(c) === key)) { const more = here[0].cloneNode(); more.dataset.no = key; more.textContent = label(key); box.querySelector('.picker').append(more); } // 여기 없는 것을 이미 골랐으면 그것도 보인다
  const chips = [...box.querySelectorAll('.chip')];
  const draw = () => { for (const c of chips) c.setAttribute('aria-pressed', no.has(keyOf(c))); box.querySelector('.phrase').textContent = askFor({ name: box.dataset.name, question: ASK_FIRST }, no); box.querySelector('[data-do=copy]').disabled = !no.size; box.querySelector('.done').textContent = ''; };
  box.addEventListener('click', e => {
    const chip = e.target.closest('.chip'), key = chip && keyOf(chip); if (key) { no.has(key) ? no.delete(key) : no.add(key); save('no', [...no]); draw(); }
    if (e.target.closest('[data-do=copy]')) copyAsk(e.target.closest('button'));
  });
  draw();
}
root.dataset.ready = 1;
