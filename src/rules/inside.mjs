// AI가 적은 재료와 만드는 법에서 못 먹는 것을 찾는다. SURE는 적혀 있으면 들어간 것이고, MAYBE는 제품이나 만드는 법에 따라 들어 있을 수 있는 것이다
import { wordsOf } from './allergy.mjs';
import { IN, MAYBE_IN, real } from './words.mjs';
const SURE = {
  1: /달걀|계란|노른자|흰자|지단|난백|난황|전란|메추리알|마요|에그|\begg|mayo/i, 2: /우유|(?<!땅콩)버터|치즈|크림|요구르트|요거트|연유|분유|유청|파마산|파르메산|모차렐라|모짜렐라|리코타|마스카포네|milk|(?<!peanut )butter|cheese|cream/i, 3: /메밀|buckwheat/i, 4: /땅콩|피넛|peanut/i,
  5: /두부|간장|된장|고추장|쌈장|춘장|두유|유부|청국장|대두|쯔유|두반장|낫토|템페|(?<![가-힣])미소(?=\s|된장|$)|(?<![가-힣])콩(?!나물)|콩가루|tofu|soy/i,
  6: /밀가루|(?<![가-힣])밀(?![가-힣])|박력분|중력분|강력분|통밀|소맥|글루텐|세몰리나|부침가루|튀김가루|(?<!빵)빵(?!빵)|소면|중면|우동|라면|국수|수제비|파스타|스파게티|마카로니|또띠아|토르티야|밀떡|만두|쯔유|wheat|(?<!rice )flour|bread|pasta|udon/i,
  7: /고등어|mackerel/i, 8: /게살|꽃게|대게|맛살|크래미|crab/i, 9: /새우|쉬림프|XO ?소스|(?<![가-힣])대하|shrimp|prawn/i, 10: /돼지|돈육|삼겹|목살|제육|라드|햄(?!버그)|소시지|베이컨|스팸|pork|bacon|\bham\b/i, 11: /복숭아|황도|백도|peach/i, 12: /토마토|케첩|tomato|ketchup/i, 13: /아황산/,
  14: /호두|walnut/i, 15: /닭|치킨|chicken/i, 16: /소고기|쇠고기|한우|사골|양지|차돌|소갈비|beef/i, 17: /오징어|squid/i, 18: /조개|바지락|홍합|전복|가리비|꼬막|굴(?:소스)?(?![가-힣])|굴소스|clam|oyster|mussel/i, 19: /(?<![가-힣])잣(?![가-힣])|pine nut/i,
};
const MAYBE = {
  1: /빵|케이크|카스텔라|어묵|맛살|튀김가루|부침가루|햄|소시지|돈가스|만두|과자|생면|중화면/, 2: /빵|카레|햄|소시지|마가린|초콜릿|소스|수프|과자/, 3: /냉면|막국수/, 4: /견과|소스|쌈장|과자|카레/, 5: /콩나물|마요네즈|소스|카레|어묵|햄|소시지|빵|양념|조미료|육수|만두/,
  6: /간장|된장|고추장|쌈장|춘장|소스|카레|어묵|맛살|햄|소시지|돈가스|양념|조미료|육수|맥주|과자|떡볶이 ?떡|(?<![가-힣])(?:생|건|중화|볶음|비빔|냉|쫄|넓은 ?)면(?![가-힣])|면 ?사리|noodle|soy sauce/i, 8: /해물|해산물|어묵|액젓|육수|굴소스|소스/, 9: /김치|액젓|젓갈|해물|해산물|어묵|맛살|육수|굴소스|소스|쌈장|양념/, 10: /만두|육수|조미료|라면|어묵|젤라틴|양념/,
  12: /소스|양념/, 13: /와인|식초|건포도|말린|소스/, 14: /견과|소스|과자/, 15: /육수|스톡|조미료|햄|소시지|만두|라면/, 16: /육수|스톡|조미료|라면|카레|햄|소시지|만두|불고기/, 17: /해물|해산물|액젓|젓갈|어묵/, 18: /해물|해산물|육수|액젓|젓갈|어묵/, 19: /견과/,
};
const join = (a, b, skip) => { for (const k of Object.keys(b)) if (+k !== skip) a[k] = a[k] ? RegExp(`${a[k].source}|${b[k].source}`, 'i') : b[k]; };
join(SURE, IN); join(MAYBE, MAYBE_IN, 5);
const ELSE = /소스|양념|육수|조미료|해물|견과|가루/; // 위에 없는 재료는 이런 말이 있으면 모르는 것으로 본다
const FREE = /없|않|말고|대신|빼|빼고|제외|무첨가|프리|생략|안 (?:들|넣|쓰)|피하|피해|금지|free|(?<![A-Za-z])[xX](?![A-Za-z])|[❌✖✕]/, PLAIN = /쌀(?:가루|국수|면|떡|빵)|메밀(?:가루|국수|면)?|rice (?:flour|noodles?)|감자전분|옥수수면|당면/g;
// 이 말들만 적혀 있으면 아는 재료다. 하나라도 모르는 말이 있으면 못 찾았다고 말하지 않는다
// "물 대신 우유", "뼈 없는 닭다리살", "무첨가 땅콩버터"는 앞의 말만 빠진 것이다. 빠진 것을 지우고 남은 글에서 찾는다
const GONE = /(?:\S{1,12}(?:와|과|이랑|랑|이나|나|하고|또는|및)\s)*\S{1,14}\s?(?:(?:하나도|전혀|따로)\s)?(?:없는|없이|없고|뺀|빼고|제외한|제외하고|대신|말고|안 ?(?:넣은|넣고|든|들어간|쓴)|(?:넣지|들어가지|쓰지|들지|사용하지) ?않(?:은|는|고|아))\s+(?=\S)|(?:\S{1,12}\s)?무첨가\s+(?=\S)|(?:글루텐|유당|락토|우유|슈가|설탕|계란|에그|너트)\s?프리\s+(?=\S)|[a-z]{1,12}[- ]free\s+(?=\S)/gi;
export const KNOWN = new Set('쌀 백미 현미 잡곡 보리 찹쌀 흑미 기장 수수 귀리 물 소금 설탕 후추 후춧가루 식용유 기름 참기름 들기름 올리브유 식초 고춧가루 마늘 파 대파 쪽파 실파 양파 생강 무 배추 양배추 당근 오이 호박 애호박 단호박 가지 시금치 감자 고구마 버섯 새송이버섯 새송이 표고버섯 표고 느타리버섯 느타리 팽이버섯 양송이버섯 콩나물 숙주 미나리 부추 깻잎 상추 고추 청양고추 꽈리고추 파프리카 피망 브로콜리 연근 우엉 도라지 고사리 쑥갓 미역 다시마 김 소고기 쇠고기 소갈비 돼지고기 돼지갈비 닭고기 닭 닭가슴살 오리고기 고등어 갈치 삼치 연어 동태 북어 황태 멸치 오징어 낙지 바지락 홍합 굴 새우 두부 달걀 계란 올리고당 물엿 꿀 깨 통깨 참깨 들깨 들깨가루 레몬 레몬즙 사과 배 토마토 전분 감자전분 쌀가루 쌀국수 당면 우유 완두콩 밥 대추 밤'.split(' '));
export const bare = s => s.replace(/\([^)]*\)/g, ' ').replace(/\d[\d./~]*\s*[가-힣a-zA-Z]*|[^가-힣 ]/g, ' ').replace(/(?:^|\s)(?:다진|채 ?썬|얇게 썬|썬|삶은|불린|데친|국물용|국거리|약간|조금|반|개|모|큰술|작은술|한|두|줌|취향껏)(?=\s|$)/g, ' ').trim();
// 어느 음식의 글인지 모르는 곳에 못 먹는 것이 적혀 있는지. 음식 이름과 "밀 알레르기가 있으면" 같은 말은 뺀다
export function spotted(texts, dishes, key) {
  const sure = typeof key === 'number' ? SURE[key] : null; if (!sure) return null;
  for (const t of texts) for (const line of t.split(/(?<=[.!?])\s/)) for (const [free, p] of line.split(/[,;]/).map((p, i, all) => [all.length > 1 && (all.free ??= FREE.test(line.replace(GONE, ' '))), real(p.replace(GONE, ' '), key)])) { if (FREE.test(p) || (free && p.trim().split(/\s+/).length < 3) || /알레르|알러지|못 ?(?:먹|드)|표시|성분/.test(p)) continue; const rest = dishes.reduce((s, d) => s.replaceAll(d, ' '), p).replace(PLAIN, ' '), hit = rest.match(sure); if (hit) return whole(rest, hit); }
  return null;
}
// pieces: 그 음식의 재료와 설명을 쉼표와 문장에서 나눈 것. 돌려주는 것은 { say: 찾은 말, sure } 또는 { clear: true }(아는 재료뿐이고 못 찾음) 또는 null
export function lookInside(pieces, listed, key) {
  const doubt = /확인|수 있|수도|주의|조심/, sure = typeof key === 'number' ? SURE[key] : RegExp(wordsOf(key).map(w => w.length > 1 ? w : `(?<![가-힣])${w}(?![가-힣])`).join('|')), maybe = typeof key === 'number' ? MAYBE[key] ?? ELSE : ELSE; let soft = null;
  for (const was of pieces) { const p = real(was.replace(GONE, ' '), key); if (FREE.test(p)) continue; const t = p.replace(PLAIN, m => sure.test(m) && key !== 6 ? m : ' '), hit = t.match(sure); if (hit && !doubt.test(p)) return { say: whole(t, hit), sure: true }; if (hit) soft ??= { say: whole(t, hit), sure: false }; if (p !== was && (was.match(GONE) ?? []).some(g => sure.test(g))) continue; soft ??= t.match(maybe) && { say: whole(t, t.match(maybe)), sure: false }; }
  return soft || (listed.length > 1 && listed.every(p => FREE.test(p) || bare(p).split(/\s+/).every(w => !w || KNOWN.has(w))) ? { clear: true } : null);
}
const whole = (t, hit) => { const a = t.slice(0, hit.index).match(/[가-힣a-z]*$/i)[0], b = t.slice(hit.index + hit[0].length).match(/^[가-힣a-z]*/i)[0].replace(/(?:을|를|은|는|이나|나|이|가|도|만|와|과|로|으로|에|의|물을)$/, ''); return (a + hit[0] + b).slice(0, 12); };
