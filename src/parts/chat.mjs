import { copyText } from './copy.mjs';

// 채팅창 하나: 창 제목, 내가 물은 말, AI의 답, 아래 입력칸 자리, 창 밖의 출처 설명
export const chat = (title, ask, answer, more, send, from) => `<section class="talk asking"><div class="room"><h2>${title}</h2>
<div class="lines"><p class="ask">${ask}</p><i class="who" aria-hidden="true">AI</i><p class="answer"><b>${answer}</b><span>${more}</span></p></div>${send}</div>
<p class="from">${from}</p></section>`;

// 문장과 복사 버튼. 누른 버튼과 같은 창(.asking)에 있는 문장(.phrase)을 복사한다
export const copySend = (before = '') => `<div class="send">${before}<button class="main" data-do="copy">이 문장 복사하기</button><p class="done" role="status"></p></div>`;
export async function copyAsk(button) {
  const box = button.closest('.asking'), ask = box.querySelector('.phrase'), done = box.querySelector('.done');
  if (await copyText(ask.textContent)) { done.textContent = '복사했어요. 자주 쓰는 AI에 붙여 넣어 보세요.'; return; }
  getSelection().selectAllChildren(ask); done.textContent = '자동으로 복사하지 못했어요. 선택된 문장을 길게 눌러 복사해 주세요.';
}
