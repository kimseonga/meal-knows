// 글을 만들 때 함께 쓰는 것
export const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export const josa = (word, closed, open) => { const c = word.charCodeAt(word.length - 1) - 0xac00; return word + (c >= 0 && c <= 11171 && c % 28 ? closed : open); };
export const date = d => `${+d.slice(4, 6)}월 ${+d.slice(6)}일`;
export const day = d => `${+d.slice(5, 7)}월 ${+d.slice(8)}일`; // 2026-12-27
// 긴 음식 이름은 뜻이 끊기는 자리에서 줄을 바꾼다: 삼치데리야끼|구이
const TAIL = /(?=(?:[계달][란걀]말이|(?:채소|야채)?(?:카레라이스|아이스크림|붕어빵|스크램블에그|스크램블|고구마맛탕|맛탕|감자채볶음|까스|채소샐러드|콩나물무침|요구르트|브라우니|볶음밥|비빔밥|덮밥|주먹밥|라이스|구이|볶음|조림|장조림|무침|튀김|강정|샐러드|스테이크|스파게티|파스타|떡볶이|불고기|된장국|미역국|콩나물국|찌개|요거트|야쿠르트|케이크|돈까스|치킨|김치|겉절이|나물|주스|스프|국|탕|찜|밥|전))$)/;
const halves = name => { if (name.length < 5) return [name]; const at = name.search(TAIL), cut = at > 1 && name.length - at > 1 ? at : Math.ceil(name.length / 2); return [name.slice(0, cut), name.slice(cut)]; };
export const breakName = name => halves(name).map(esc).join('<wbr>');
// 급식판 칸의 음식 이름. --n은 긴 쪽 줄의 글자 수로, 그림이 없는 칸에서 글자를 칸에 꽉 차게 키울 때 쓴다
export const nameTag = name => `<b style="--n:${Math.max(...halves(name).map(x => x.length))}">${breakName(name)}</b>`;
