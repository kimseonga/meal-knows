// 급식판 보내기: 못 먹는 것을 담은 주소와, 받은 급식판을 이 기기에 모아 두는 규칙
import { ALLERGY, label } from './allergy.mjs';
import { josa } from './text.mjs';
export const FILES = { 1: 'egg', 2: 'milk', 3: 'buckwheat', 4: 'peanut', 5: 'soybean', 6: 'wheat', 7: 'mackerel', 8: 'crab', 9: 'shrimp', 10: 'pork', 11: 'peach', 12: 'tomato', 13: 'sulfite', 14: 'walnut', 15: 'chicken', 16: 'beef', 17: 'squid', 18: 'shellfish', 19: 'pine-nut' };
export const avoidPage = key => `no-${FILES[key]}.html`; // 재료 하나를 설명하는 화면
// 하나만 못 먹으면 그 재료의 화면으로 보낸다. 카카오톡 미리보기에 무엇을 못 먹는지 보인다. who: 모아 둔 이름. 이 기기에서만 쓴다
export const giveLink = (no, who = []) => { const list = [...no], one = list.length === 1 && FILES[list[0]], more = who.length ? `/${who.map(encodeURIComponent).join(',')}` : ''; return one ? `give-${one}.html${more && `#${one && list[0]}${more}`}` : `give.html#${list.map(encodeURIComponent).join(',')}${more}`; };
const words = text => (text ?? '').split(',').filter(Boolean).map(t => { try { return decodeURIComponent(t); } catch { return ''; } }).filter(Boolean);
const real = list => list.map(k => /^\d+(?:\s|$)/.test(k) ? parseInt(k) : k.slice(0, 10)).filter(k => typeof k === 'string' || ALLERGY[k]);
export function readGive(file, hash) {
  const [list, who] = hash.replace(/^#/, '').split('/'), own = Object.keys(FILES).find(k => file.endsWith(`give-${FILES[k]}.html`) || file.endsWith(`give-${FILES[k]}`));
  return { no: new Set(own ? [+own] : real(words(list))), who: words(who).map(w => w.slice(0, 10)) };
}
export const cannotEat = no => { const list = [...no].map(label).join(', '); return `${josa(list, '을', '를')} 못 먹는`; };
export const friends = list => (Array.isArray(list) ? list : []).filter(f => typeof f?.name === 'string' && f.name && Array.isArray(f.no)).map(f => ({ name: f.name.slice(0, 10), no: real(f.no.map(String)) })).filter(f => f.no.length).slice(0, 12);
export const together = list => new Set(list.flatMap(f => f.no));
