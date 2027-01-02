// 음식을 급식판에 담는 움직임과 소리. 못 먹는 음식이면 급식판이 기울고 음식이 미끄러져 바닥으로 떨어진다.
// 화면은 먼저 끝난 모습으로 그려 두고, 그 위에 음식 그림만 따로 움직인다. 그래서 움직이는 동안에도 누를 수 있다
import { load, save } from '../store.mjs';

const W = 84, H = 62, HOP = 340, SLIDE = 520, calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
const middle = el => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
let ear, flying = [];
export const quiet = () => load('quiet', false);
export const setQuiet = on => save('quiet', on);

// 소리는 그 자리에서 만든다. 낮은 소리는 담기는 소리, 높은 소리 여럿은 쇠 급식판이 부딪히는 소리. wait: 몇 초 뒤에 낼지
// 소리 장치를 처음 만들 때 느린 휴대폰은 0.2초까지 멈춘다. 그래서 처음 한 번은 화면이 바뀐 뒤에 만들고, 늦은 만큼 빼서 제때 낸다
function ring(tones, long, loud, wait = 0) {
  if (quiet()) return;
  if (ear) return sound(tones, long, loud, wait);
  const asked = performance.now(); setTimeout(() => sound(tones, long, loud, Math.max(0, wait - (performance.now() - asked) / 1000)), 120);
}
function sound(tones, long, loud, wait) {
  try {
    ear ??= new AudioContext(); ear.resume(); const t = ear.currentTime + wait, out = ear.createGain(); out.gain.value = loud; out.connect(ear.destination);
    tones.forEach((hz, i) => { const o = ear.createOscillator(), g = ear.createGain(); o.frequency.value = hz; g.gain.setValueAtTime(0, 0); g.gain.setValueAtTime(1 / (i + 1.5), t); g.gain.exponentialRampToValueAtTime(.0008, t + long / (1 + i * .35)); o.connect(g).connect(out); o.start(t); o.stop(t + long); });
  } catch { /* 소리 없이 계속 */ }
}
const thud = wait => ring([150, 96], .16, .3, wait);
const clang = wait => { ring([612, 1187, 1769, 2713, 3840], .75, .11, wait); if (!quiet()) setTimeout(() => navigator.vibrate?.([35, 45, 80]), wait * 1000); };
const late = (el, ms) => el?.animate([{ opacity: 0 }, { opacity: 0 }], { duration: ms });

// list: [{html: 음식 그림, from: 날아오는 곳(없으면 칸에서 시작), well: 칸, land: 바닥의 자리(떨어질 때만)}]
export async function drop(tray, list) {
  for (const f of flying) f.remove(); flying = [];
  const fell = list.some(x => x.land), hop = list.some(x => x.from) ? HOP : 0, slow = 90;
  if (calm()) { if (fell) clang(0); else thud(0); return; }
  if (hop) thud(hop / 1000); if (fell) clang((hop + SLIDE + 130) / 1000);
  const moves = list.map(({ html, from, well, land }, i) => {
    const fly = document.createElement('div'), [wx, wy] = middle(well), [x, y] = from ? middle(from) : [wx, wy]; fly.className = 'fly'; fly.ariaHidden = true; fly.innerHTML = html; fly.style.cssText = `left:${x - W / 2}px;top:${y - H / 2}px;width:${W}px;height:${H}px`; document.body.append(fly); flying.push(fly);
    const at = (px, py, more = '') => `translate(${(px - x).toFixed(1)}px,${(py - y).toFixed(1)}px) ${more}`, frames = [], add = (ms, transform, easing) => frames.push({ ms, transform, easing });
    add(0, at(x, y), 'ease-in-out'); if (from) { add(hop * .55, at((x + wx) / 2, Math.min(y, wy) - 44), 'ease-in-out'); add(hop, at(wx, wy), 'ease-in'); }
    let end = hop + 20;
    if (land) {
      const [lx, ly] = middle(land), t = tray.getBoundingClientRect(), side = wx < t.left + t.width / 2 ? -1 : 1, lip = Math.max(t.left + 40, Math.min(t.right - 40, (wx + lx) / 2)), a = hop + i * slow; // 여럿이면 하나씩 차례로 미끄러진다
      if (i) add(a + 1, at(wx, wy), 'ease-in'); add(a + 190, at(wx, wy, `rotate(${side * 5}deg)`), 'ease-in'); add(a + 440, at(lip, t.bottom - 22, `rotate(${side * 46}deg)`), 'ease-in'); add(a + SLIDE + 130, at(lx, ly, `rotate(${side * 170}deg) scale(.85)`), 'ease-out'); add(a + SLIDE + 260, at(lx, ly - 15, `rotate(${side * 270}deg) scale(.82)`), 'ease-in'); add(end = a + SLIDE + 390, at(lx, ly, `rotate(${side * 360}deg) scale(.78)`), 'linear');
      late(land, end);
    } else for (const el of well.children) late(el, hop);
    return fly.animate(frames.map(f => ({ transform: f.transform, easing: f.easing, offset: f.ms / end })), { duration: end, fill: 'forwards' }).finished.catch(() => {}).then(() => fly.remove());
  });
  if (fell) { const s = middle(list.find(x => x.land).well)[0] < middle(tray)[0] ? -1 : 1; tray.animate([{ transform: 'none' }, { transform: `rotate(${s * 7}deg)`, offset: .25 }, { transform: `rotate(${s * 7}deg)`, offset: .6 }, { transform: `rotate(${s * -2}deg)`, offset: .82 }, { transform: 'none' }], { duration: 900, delay: hop, easing: 'ease-in-out' }); }
  await Promise.all(moves);
}
