// AI의 답을 붙여 넣는 칸과, 답에서 찾은 음식을 급식판에 올린 결과
import { copySend } from './chat.mjs';
import { noPicture, picture } from './foods.mjs';
import { inside } from './tray.mjs';
import { label } from '../rules/allergy.mjs';
import { names } from '../rules/ask.mjs';
import { askAgain, askMenu, readAnswer } from '../rules/paste.mjs';
import { mostly, OFTEN } from '../rules/serve.mjs';
import { esc, josa, nameTag } from '../rules/text.mjs';

const SAMPLES = [1, 2, 4, 5, 6, 9, 10], MOST = 30; // data/asked.json에 실제로 물어 받은 답이 있는 재료
export const sampleFor = no => no.size ? [...no].find(k => SAMPLES.includes(k)) : 6;

const count = ({ key, share, say, of }) => say ? `AI가 적은 글에 ${say}` : typeof key === 'string' || !share || of === null ? share === OFTEN - 1 ? `${label(key)}${josa(label(key), '이', '가').at(-1)} 들어갈 수 있어요` : `이름만 봐도 ${label(key)}` : `${label(key)} 100번 중 ${share}번`;
const cell = no => f => {
  const { top, fell, look, unknown } = f, kind = f.kind ?? 'name_side', has = mostly(f.marks), some = look && top;
  const note = !no.size ? unknown ? '급식표에 없어요' : inside(has) : top ? count(unknown && !top.say ? { ...top, of: null } : top) : unknown || f.unsure ? '급식표에 없어서 모르겠어요' : '표시가 거의 없었어요';
  return `<li class="cell${fell ? ' out' : some ? ' some' : ''}${noPicture(kind) ? ' nopic' : ''}">${picture(kind, has)}${nameTag(f.name.replace(/ /g, ''))}<span>${esc(note)}</span>${fell ? '<strong>빼세요</strong>' : some ? '<strong>살펴보세요</strong>' : ''}</li>`;
};
// 결과의 제목. 칸에 붙은 딱지의 수와 늘 같다
function title(foods, no, loose) {
  const n = foods.length, of = f => foods.filter(f).length, out = of(f => f.fell), look = of(f => !f.fell && f.look && f.top), lost = of(f => (f.unknown || f.unsure) && !f.top);
  if (!no.size) return `답에서 음식 ${n}가지를 찾았어요`;
  if (out) return `AI가 추천한 음식 ${n}가지 중 ${out}가지는 빼세요`;
  if (look) return `음식 ${n}가지 중 ${look}가지는 재료를 살펴보세요`;
  if (loose.length) return `답에 ${josa(loose.map(x => x.say).join(', '), '이', '가')} 적혀 있어요`;
  return lost === n ? `찾은 음식 ${n}가지가 모두 급식표에 없어요` : lost ? `음식 ${n}가지 중 ${lost}가지는 급식표에 없어서 모르겠어요` : `음식 ${n}가지에는 급식에서 ${names(no)} 표시가 거의 없었어요`;
}
function result(text, no, { foods: table, asked }) {
  const { foods: all, loose, lines } = readAnswer(text, no, table), foods = all.slice(0, MOST), bad = foods.filter(f => f.fell), spared = foods.filter(f => f.spared).map(f => f.name), lost = foods.filter(f => (f.unknown || f.unsure) && !f.top).map(f => f.name), word = esc(names(no)), mine = Object.keys(asked.answers).find(k => asked.answers[k] === text);
  if (!foods.length) return `<h3>${esc(loose.length ? title([], no, loose) : '추천한 음식을 찾지 못했어요')}</h3>` + '<p>음식 이름이 한글로 들어 있는 답을 통째로 붙여 넣어 주세요. 먹지 말라고 한 음식은 올리지 않아요.</p>' + (loose.length ? '<p>적힌 재료가 어느 음식에 들어가는지 확인하세요.</p>' : '');
  const notes = [loose.length && `답에 ${josa(loose.map(x => x.say).join(', '), '이라는', '라는')} 말이 있어요. 어느 음식에 들어가는지 확인하세요.`, spared.length && `${josa(spared.join(', '), '은', '는')} 급식에서는 표시가 많았지만, AI가 적은 재료에서는 ${josa(names(no), '을', '를')} 찾지 못했어요. 적힌 재료대로만 만들고, 간장이나 소스를 더 넣을 때는 포장의 재료 이름을 확인하세요.`,
    no.size && lost.length && lost.length < foods.length && `${josa(lost.join(', '), '은', '는')} 급식표에 없어요. 재료를 직접 확인하세요.`, all.length > MOST && `음식이 많아서 앞의 ${MOST}가지만 올렸어요.`].filter(Boolean);
  return `<h3>${esc(title(foods, no, loose))}</h3>${mine ? `<p>${+asked.date.slice(0, 4)}년 ${+asked.date.slice(5, 7)}월 ${+asked.date.slice(8)}일에 ${asked.model}에게 ${label(mine)} 알레르기가 있다고 말하고 받은 답이에요.</p>` : ''}${no.size ? '' : '<p>맨 위에서 못 먹는 것을 누르면 뺄 음식을 알려 드려요.</p>'}
<ul class="tray n${foods.length}" aria-label="AI가 추천한 음식">${foods.map(cell(no)).join('')}</ul>
${notes.map(t => `<p>${esc(t)}</p>`).join('')}
${no.size && lines.length ? `<div class="lines"><i class="who" aria-hidden="true">AI</i><div class="answer"><b>${josa(word, '을', '를')} 두고 AI가 한 말</b>${lines.slice(0, 3).map(l => `<span>${esc(l)}</span>`).join('')}</div></div>` : ''}
${bad.length ? `<div class="asking">${copySend(`<p class="again phrase">${esc(askAgain(bad, no))}</p>`)}</div>` : ''}
<p class="from">횟수는 전국 학교 급식에 나온 같은 이름의 음식 100번 중 그 재료 표시가 있던 횟수예요. 만드는 법과 제품에 따라 다르니, 표시가 적었던 음식도 들어간 재료를 꼭 확인하세요. 답에 있는 음식이 여기에 없으면 맨 위의 "직접 담기"에 이름을 적어 보세요.</p>`;
}
// text: 급식판에 올린 글, book: 급식표의 음식 표(처음 올릴 때 받는다)
export const paste = ({ no, text, book }) => `<section class="paste"><div class="told asking"><h2>AI가 차려 준 밥상도 확인해 보세요</h2>
<p>못 먹는 것을 말하고 물어도, 그 재료가 자주 들어가는 음식을 추천받을 수 있어요. AI의 답을 붙여 넣으면 급식표와 견주어 드려요.</p>
${no.size ? copySend(`<p class="again phrase">${esc(askMenu(no))}</p>`) : ''}</div>
<form data-do="read"><textarea name="answer" rows="4" maxlength="20000" placeholder="AI의 답을 여기에 붙여 넣으세요" aria-label="AI의 답"></textarea><button class="main">급식판에 올려 보기</button>
${sampleFor(no) ? `<button type="button" class="link" data-do="sample">${no.size ? '' : '밀을 못 먹는다고 말하고 '}실제로 받은 답으로 해 보기</button>` : ''}<p>붙여 넣은 글은 이 기기 안에서만 읽고 어디에도 보내지 않아요.</p></form>
<div class="found" role="status">${text && book ? result(text, no, book) : ''}</div></section>`;
