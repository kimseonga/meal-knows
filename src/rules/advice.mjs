// 급식 하나와 못 먹는 것을 보고, 급식판 아래에 할 말을 정한다
import { conflicts, label, plain } from './allergy.mjs';
import { date, josa } from './text.mjs';

const KIMCHI = ['kimchi', 'kkakdugi', 'greenkimchi', 'cucumberkimchi', 'whitekimchi'];
const why = (key, kind) => key === 9 && KIMCHI.includes(kind) ? '김치에는 새우젓을 자주 넣어요.' : '';
const list = words => words.length > 2 ? `${words.slice(0, 2).join(', ')} 외 ${words.length - 2}가지` : words.join(', ');

export function advice(meal, no, kinds) {
  const out = meal.items.map(item => ({ item, hits: conflicts(item, no) })).filter(x => x.hits.length);
  const left = meal.items.length - out.length;
  if (!no.size) return { left, out: 0, title: '오늘 한 끼, 이렇게 어때요?', body: `${date(meal.date)} ${meal.school} 급식이에요. 음식 이름 아래는 급식표에 적힌 알레르기 재료예요.` };
  const marks = [...no].filter(k => typeof k === 'number'), words = [...no].filter(k => typeof k === 'string');
  const note = words.length ? ` 직접 적은 ${josa(list(words), '은', '는')} 음식 이름에 들어 있을 때만 찾을 수 있어요.` : '';
  if (!out.length) return { left, out: 0, title: marks.length ? `이 급식에는 뺄 음식이 없어요.` : `이름에 ${josa(list(words), '이', '가')} 들어간 음식은 없어요.`, body: `${marks.length ? `급식표에 ${list(marks.map(label))} 표시가 없어요. ` : ''}재료를 구입해서 만들 때는 포장 뒷면의 알레르기 표시도 확인하세요.${note}` };

  // 이름만 봐서는 모르는 것 가운데, 급식에서 그 재료 표시가 가장 많았던 음식을 골라 알려 준다
  const share = (item, key) => kinds[item[2]]?.has[key] ?? 0;
  const hidden = out.flatMap(({ item, hits }) => hits.filter(k => !plain(item[0], k)).map(key => ({ item, key, share: share(item, key) }))).sort((a, b) => b.share - a.share)[0];
  if (!hidden) return { left, out: out.length, title: `${josa(list(out.map(x => x.item[0])), '은', '는')} 빼고 드세요.`, body: `급식표에 적힌 알레르기 재료를 보고 골랐어요.${note}` };
  const { item: [name, , kind], key } = hidden, fact = hidden.share ? `급식에 나온 ${kinds[kind].label} 100번 중 ${hidden.share}번에 ${label(key)} 표시가 있었어요.` : `급식표에 적힌 ${name} 재료에 ${josa(label(key), '이', '가')} 있어요.`;
  return { left, out: out.length, title: `${josa(label(key), '을', '를')} 못 먹으면 ${name}도 빼세요.`, body: `${[why(key, kind), fact].filter(Boolean).join(' ')}${note}` };
}

// 다음에 보여 줄 급식: 아직 안 본 것 가운데, 떨어지는 음식이 있고 먹을 것도 세 가지 넘게 남는 것부터. 지금 급식에 먹을 것이 거의 없으면 뺄 것이 가장 적은 것부터
export function another(meals, now, no, seen) {
  const count = m => m.items.filter(i => conflicts(i, no).length).length, order = i => (i - now + meals.length) % meals.length;
  const fresh = meals.map((_, i) => i).filter(i => i !== now && !seen.has(i));
  const left = m => m.items.length - count(m), few = left(meals[now]) < 3, rank = m => few ? count(m) : !count(m) ? 1 : left(m) >= 3 ? 0 : 2;
  return (fresh.length ? fresh : meals.map((_, i) => i).filter(i => i !== now)).sort((a, b) => rank(meals[a]) - rank(meals[b]) || order(a) - order(b))[0];
}
