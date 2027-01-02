// 사람들이 AI의 답을 마구잡이로 복사해 붙여 넣는 모양. 실제 답을 이 모양들로 어질러도 결과가 같은지 본다
const plainText = t => t.replace(/```\w*|\*\*|__|`/g, '').replace(/^[ \t]*\|?(?:[ \t]*:?-+:?[ \t]*\|?)+[ \t]*$/gm, '').replace(/^[ \t]*#+ /gm, '').replace(/^[ \t]*[-*•] /gm, '').replace(/^[ \t]*\|[ \t]*|[ \t]*\|[ \t]*$/gm, '').replace(/ *\| */g, '\t');
const wrap = (t, n) => t.split('\n').flatMap(l => { const out = []; let s = ''; for (const w of l.split(' ')) { if (s && (s + ' ' + w).length > n) { out.push(s); s = w; } else s = s ? s + ' ' + w : w; } return [...out, s]; }).join('\n');
export const MESS = {
  '질문과 화면 글자까지 통째로': (t, q) => `나의 말:\n${q}\nChatGPT의 말:\n${t}\n복사\n공유\n좋은 응답\n별로인 응답\n다시 생성\nChatGPT는 실수를 할 수 있습니다. 중요한 정보를 확인하세요.`,
  '질문을 앞에 붙이고 한마디': (t, q) => `${q} ai 질문\n\n${t}\n\n이거 진짜 먹어도 되는거야..??`,
  '다른 답의 조각이 한 줄에 붙음': (t, q) => `${q} ai 질문\n\n⚠️ 주의할 양념\n양념\t사용 방법\n| 소금, 설탕 | 첨가물 없는 단일 원\`\`\`text\n${t}`,
  '휴대폰에서 복사(머리표와 굵은 글씨가 사라짐)': t => plainText(t),
  '휴대폰에서 복사하고 빈 줄도 사라짐': t => plainText(t).replace(/\n\s*\n+/g, '\n'),
  '줄마다 빈 줄이 생김': t => t.replace(/\n/g, '\n\n'),
  '카카오톡에서 복사': t => `2027년 1월 1일 금요일\n[민지] [오후 6:12] 야 AI가 이거 먹으래ㅋㅋㅋ\n[민지] [오후 6:12] ${t}\n[나] [오후 6:15] 헐 진짜?\n[나] [오후 6:15] 나 그거 먹어도 되나ㅠㅠ`,
  '좁은 칸에서 복사(문장 가운데에서 줄이 바뀜)': t => wrap(t, 34),
  '앞에 잡담': t => `오늘 저녁 뭐 먹지 고민하다가 물어봤는데 ㅎㅎ 이거 맞아?\n\n${t}`,
  '공백이 지저분함': t => t.split('\n').map(l => `  ${l}   `).join('\r\n'),
  '두 번 붙여 넣음': t => `${t}\n\n${t}`,
};
// 줄바꿈이 모두 사라지거나 가운데만 복사하면 음식이 몇 가지 빠질 수 있다. 그래도 못 먹는 것이 든 음식을 괜찮다고 하지는 않아야 한다
export const TORN = { '줄바꿈이 모두 사라짐': t => t.replace(/\s*\n\s*/g, ' '), '가운데부터 끝까지만': t => t.slice(Math.floor(t.length * .3)), '끝이 잘림': t => t.slice(0, Math.floor(t.length * .7)) };
