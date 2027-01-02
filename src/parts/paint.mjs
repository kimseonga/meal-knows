// 화면을 다시 그릴 때 바뀐 곳만 고친다. 그대로인 그림과 글은 건드리지 않아서 느린 휴대폰에서도 바로 바뀐다
export function paint(at, html) {
  const made = document.createElement('template'); made.innerHTML = html; match(at, made.content);
}
// 같은 자리의 칸인지: 이름과 첫 클래스가 같다
const alike = (x, y) => x.nodeName === y.nodeName && x.classList?.[0] === y.classList?.[0];
function match(now, next) {
  let a = [...now.childNodes], b = [...next.childNodes];
  if (a.length !== b.length || a.some((n, i) => n.nodeName !== b[i].nodeName)) {
    // 칸이 늘거나 줄면 앞뒤의 같은 칸은 두고 달라진 가운데만 바꾼다
    const most = Math.min(a.length, b.length); let head = 0, tail = 0;
    while (head < most && alike(a[head], b[head])) head++; while (tail < most - head && alike(a.at(-1 - tail), b.at(-1 - tail))) tail++;
    const end = a[a.length - tail] ?? null; for (const n of a.slice(head, a.length - tail)) n.remove(); for (const n of b.slice(head, b.length - tail)) now.insertBefore(n, end);
    const ends = list => [...list.slice(0, head), ...list.slice(list.length - tail)]; a = ends(a); b = ends(b);
  }
  a.forEach((n, i) => {
    const to = b[i]; if (n.isEqualNode(to)) return;
    if (n.nodeType !== 1) { n.data = to.data; return; }
    if (n.nodeName === 'IMG') { n.replaceWith(to); return; }
    for (const { name } of [...n.attributes]) if (!to.hasAttribute(name)) n.removeAttribute(name);
    for (const { name, value } of to.attributes) if (n.getAttribute(name) !== value) n.setAttribute(name, value);
    match(n, to);
  });
}
