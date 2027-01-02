// 자료와 규칙 점검: 모든 급식 × 19가지 재료에서 빠뜨리거나 잘못 빼는 것이 없는지. 사용: node tests/check_rules.mjs
import fs from 'node:fs'; import path from 'node:path';
import { ALLERGY, conflicts, understand } from '../src/rules/allergy.mjs';
import { advice, another } from '../src/rules/advice.mjs';
const drawn = fs.readdirSync(path.join(import.meta.dirname, '../src/img')).map(f => f.replace('.webp', ''));
import { swaps, placed } from '../src/rules/swap.mjs';
import { recipeFor, shopping, toCook } from '../src/rules/shopping.mjs';
import { tray } from '../src/parts/tray.mjs';
import { eat } from '../src/screens/eat.mjs';
import { home } from '../src/screens/home.mjs';
import { ask } from '../src/screens/ask.mjs';
import { avoid, found } from '../src/screens/avoid.mjs';
import { topicFor } from '../src/rules/ask.mjs';
import { BASKET, judge, serveList } from '../src/rules/serve.mjs';
import { sayFood, saySum } from '../src/rules/say.mjs';
import { readAnswer, writtenFoods } from '../src/rules/paste.mjs';
import { SHAPES, WANT } from './shapes.mjs';
import { MESS, TORN } from './messy.mjs';
import { sampleFor } from '../src/parts/paste.mjs';
import { friends, giveLink, readGive } from '../src/rules/give.mjs';
import { clean } from '../src/serving.mjs';
import { voice } from '../src/parts/voice.mjs';
import { SHOWN, picture, pictureOf } from '../src/parts/foods.mjs';
const read = f => JSON.parse(fs.readFileSync(path.join(import.meta.dirname, '../data', f), 'utf8')), meals = read('meals.json'), kinds = read('kinds.json');
const read_eat = read('eat.json');
const ai = read('voice.json'), strange = /undefined|NaN|null|\[object/;
const bad = [], same = (a, b, why) => JSON.stringify(a) === JSON.stringify(b) || bad.push(`${why}: ${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`), titles = {};
for (const [i, m] of meals.entries()) {
  if (m.items.length < 5 || m.items.length > 6) bad.push(`${i} 메뉴 수 ${m.items.length}`);
  for (const [name, marks, kind] of m.items) { if (!drawn.includes(pictureOf(kind, marks)) || !kinds[kind]) bad.push(`${name} 그림이나 종류 없음: ${kind}`); if (marks.some(n => !ALLERGY[n])) bad.push(`${name} 모르는 번호`); }
  for (const key of Object.keys(ALLERGY).map(Number)) {
    const no = new Set([key]), should = m.items.filter(x => x[1].includes(key)).length, say = advice(m, no, kinds);
    same((tray(m, no).match(/빼세요/g) ?? []).length, should, `${i} ${ALLERGY[key]} 빼세요 수`); same(say.out, should, `${i} 안내 수`);
    if (/undefined|NaN|null/.test(say.title + say.body)) bad.push(`${i} 이상한 글: ${say.title} ${say.body}`);
    if (should && !m.items.some(x => x[1].includes(key) && say.title.includes(x[0])) && !say.title.includes('외')) bad.push(`${i} 엉뚱한 음식: ${say.title}`);
    titles[say.title.length] ??= say.title;
  }
}
same(understand('계란, 오이'), [1, '오이'], '계란, 오이'); same(understand('치즈 새우 소고기'), [2, 9, 16], '치즈 새우 소고기'); same(understand('!! 12'), [], '글자 없음'); same(understand('<b>감자'), ['<b>감자'], '기호');
same(conflicts(['배추김치', [9], 'kimchi'], new Set(['배'])), [], '배와 배추');
for (const [w, yes, no] of [['배', '조각배 친환경배', '배추국'], ['김', '구운김 김구이 김밥', '배추김치 새우튀김'], ['떡', '꿀떡 떡국', ''], ['감', '단감', '감자조림 영감'], ['무', '쌈무 무생채', '나물무침 두부조림'], ['파', '파전', '파스타 양파볶음']]) { for (const n of yes.split(' ')) if (!conflicts([n, []], new Set([w])).length) bad.push(`${w}에 ${n}이 안 걸림`); for (const n of no.split(' ').filter(Boolean)) if (conflicts([n, []], new Set([w])).length) bad.push(`${w}에 ${n}이 걸림`); }
// 사람들이 흔히 적는 말: 여러 재료를 함께 부르는 말, 뒤에 붙은 말, 문장
for (const [text, want] of Object.entries({ '갑각류': [8, 9], '견과류': [4, 14, 19, '견과류'], '새우젓': [9], '생크림': [2], '새우알레르기': [9], '새우 알러지 있어요': [9], '우유는 못 먹어요': [2], '계란이랑 오이': [1, '오이'], '글루텐': [6], '조개류, 굴': [18], '오이는': ['오이'], '청포도': ['청포도'], '냉이': ['냉이'], '가지': ['가지'],
  '난 새우 못먹어': [9], '새우는 먹을 수 있어': [], '새우를 먹으면 두드러기가 나요': [9], '없음': [], '다 잘먹어요': [], '쉬림프': [9], '달걀흰자': [1], '우유랑 계란은 못 먹고 오이도 싫어해요': [2, 1, '오이'], '밀가루 음식': [6], '견과류 빼고 다': [4, 14, 19, '견과류'], '복숭아알레르기있음': [11], '저 갑각류 알러지요': [8, 9], 'Shrimp': [9], 'eggs, milk': [1, 2], '새우만 빼고 다 잘 먹어요': [9], '다 잘 먹는데 새우만 못 먹어요': [9], '버섯이 싫어요': ['버섯'], '새송이': ['새송이'], '아보카도': ['아보카도'], '사과': ['사과'], '고수': ['고수'], '나물': ['나물'], '먹태': ['먹태'] })) same(understand(text), want, `적은 말 ${text}`);
for (const [word, name] of [['견과류', '아몬드멸치볶음'], ['생선', '삼치데리야끼구이'], ['해산물', '낙지볶음'], ['갑각류', '꽃게탕']]) if (!conflicts([name, name === '꽃게탕' ? [8] : []], new Set(understand(word))).length) bad.push(`${word}에 ${name}이 안 걸림`);
// 미리 그린 첫 화면의 단추는 고른 것을 지우는 주소(#)를 달지 않는다
if (/href="eat\.html#/.test(home({ meal: meals[0], kinds, no: new Set(), open: false, ai, how: 0, way: 'meal', list: [], sent: '', friends: [], ...clean() }))) bad.push('미리 그린 화면의 주소에 # 이 있음');
// 다른 급식 보기: 끝까지 눌러도 되풀이되지 않고, 뺄 것이 적은 것부터
for (const no of [new Set(), new Set([9]), new Set([1, 2, 6, 5])]) { const seen = new Set(), met = []; let at = 0; for (let n = 1; n < meals.length; n++) { seen.add(at); at = another(meals, at, no, seen); met.push(at); } same(new Set(met).size, meals.length - 1, '되풀이'); }
// 고른 것이 있으면 다음 급식에서도 떨어지는 음식이 바로 나오는지. 먹을 것이 거의 없는 급식에서는 더 많이 남는 급식으로 가는지
for (const k of Object.keys(ALLERGY).map(Number)) { const no = new Set([k]), fell = m => m.items.filter(i => conflicts(i, no).length).length, left = m => m.items.length - fell(m), good = meals.filter(m => fell(m) && left(m) >= 3).length;
  for (const [at, m] of meals.entries()) { const next = meals[another(meals, at, no, new Set([at]))]; if (left(m) >= 3 && good > 1 && !(fell(next) && left(next) >= 3)) bad.push(`${ALLERGY[k]} ${at}: 다음 급식에서 떨어지는 음식이 없음`); if (left(m) < 3 && left(next) < left(m)) bad.push(`${ALLERGY[k]} ${at}: 먹을 것이 더 적은 급식으로 감`); } }
// 급식표에 없는 재료가 보이는 그림을 쓰지 않는지: 급식 180끼와 바꿔 넣을 음식 모두
for (const [k, seen] of Object.entries(SHOWN)) { if (!drawn.includes(k + '_plain')) bad.push(`${k} 재료 없는 그림이 없음`); same(pictureOf(k, []), k + '_plain', '표시 없음'); same(pictureOf(k, [seen[0]]), k, '표시 있음'); }
for (const [name, marks, kind] of [...meals.flatMap(m => m.items), ...read('eat.json').foods.map(placed)]) if (SHOWN[kind] && !SHOWN[kind].some(k => marks.includes(k)) && picture(kind, marks).includes(`/${kind}.webp`)) bad.push(`${name} 그림에 급식표에 없는 재료가 보임`);
// 재료 화면 19개: 많다고 적은 음식은 정말 절반 넘게, 거의 없다고 적은 음식은 100번에 1번 아래인지. 이름에 그 재료가 보이는 것은 적지 않는지
for (const key of Object.keys(ALLERGY).map(Number)) {
  const { many, few } = found(read_eat, key), share = f => (f[3][key] ?? 0) / f[2], html = avoid({ key, eat: read_eat, topics: read_eat.topics.map(t => ({ ...t, marks: [key] })), source: read_eat.source });
  if (strange.test(html)) bad.push(`${ALLERGY[key]} 화면에 이상한 글`); if (few.length < 4) bad.push(`${ALLERGY[key]} 거의 없던 음식이 ${few.length}개뿐`);
  for (const f of many) if (share(f) < .5 || f[0].includes(ALLERGY[key])) bad.push(`${ALLERGY[key]} 많은 음식에 ${f[0]}`); for (const f of few) if (share(f) > .01 || f[0].includes(ALLERGY[key])) bad.push(`${ALLERGY[key]} 거의 없던 음식에 ${f[0]}`);
  for (let i = 1; i < many.length; i++) if (share(many[i]) > share(many[i - 1])) bad.push(`${ALLERGY[key]} 순서가 어긋남`);
}
// 질문 화면 17개, 첫 화면의 AI 부분(급식 180끼 × 묻는 방법 셋): 이상한 글이 없고, 급식판에 나온 음식의 질문을 고르는지
for (const t of read_eat.topics) if (strange.test(ask({ t, stats: null, others: read_eat.topics }))) bad.push(`${t.name} 질문 화면에 이상한 글`);
for (const how of [0, 1, 2]) if (strange.test(voice(ai, how, kinds))) bad.push('첫 화면 AI 부분에 이상한 글');
// 떨어진 음식과 AI의 답: 떨어진 음식을 물은 질문만 쓰고, 그런 질문이 있으면 빠뜨리지 않는지
for (const m of meals) for (const no of [new Set(), ...Object.keys(ALLERGY).map(k => new Set([+k])), new Set(['오이'])]) {
  const fell = m.items.filter(i => conflicts(i, no).length), pick = topicFor(fell, ai.topics), could = Object.entries(ai.topics).filter(([page, t]) => t.answers >= 30 && !['pasta-sauce', 'salad-dressing', 'bread', 'frozen-food'].includes(page) && fell.some(i => t.kinds.includes(i[2])));
  if (!!pick !== !!could.length || (pick && !could.some(([p]) => p === pick[0]))) bad.push(`${m.school} ${[...no]}: 떨어진 음식과 다른 질문`);
}
// 직접 담기: 음식마다 재료마다 떨어지는지가 급식표의 비율과 같고, 말에 이상한 글자가 없는지
const book = read('names.json'), serve = serveList(book, read('eat.json').topics);
// 음식 적는 칸: 한 글자, 여러 음식, 꾸미는 말
for (const [text, want] of Object.entries({ '빵': '빵', '회': '회?', '김치, 밥, 국': '김치|밥|국?', '김치 밥 국': '김치|밥|국?', '김치 볶음밥': '김치 볶음밥', '김치찌개 계란말이': '김치찌개|계란말이', '새우 안 들어간 볶음밥': '볶음밥', '라면!!': '라면?', '엄마가 해준 된장찌개': '엄마가 해준 된장찌개', 'ㅋㅋ': '' })) same(writtenFoods(text, book).map(f => f.name + (f.unknown ? '?' : '')).join('|'), want, `적은 음식 ${text}`);
// 이어 적거나 앞에 꾸미는 말을 붙인 음식: 못 먹는 것이 든 음식이 급식판에 담기지 않는다(!는 떨어짐, ~는 살펴보기)
for (const [who, list] of Object.entries({
  '새우 우유': { '김치찌개랑 흰밥': '김치찌개!|흰밥', '피자랑 수박': '피자!|수박', '배추김치와 시금치나물': '배추김치!|시금치나물', '새우 비빔밥': '새우 비빔밥!', '크림 탕수육': '크림 탕수육!', '김치갈비찜': '김치갈비찜!', '치즈감자전': '치즈감자전!', '열무김치비빔밥': '열무김치비빔밥!', '까르보나라': '까르보나라!', '대하구이': '대하구이!', '깍뚜기': '깍뚜기!', '사과 주스': '사과 주스' },
  '밀': { '칼국수랑 흰밥': '칼국수!|흰밥', '식빵 사과': '식빵!|사과', '밀크티': '밀크티~', '수제비': '수제비!', '떡볶이 1인분이랑 순대': '떡볶이!|순대!' }, '달걀': { '계란말이랑 흰밥': '계란말이!|흰밥', '계란 흰밥': '계란 흰밥!' }, '오이': { '오이스터소스볶음': '오이스터소스볶음~', '오이무침': '오이무침!' }, '게': { '간장게장': '간장게장!' } })) for (const [text, want] of Object.entries(list)) { const no = new Set(understand(who)); same(writtenFoods(text, book).map(f => judge(f, no)).map(f => f.name + (f.fell ? '!' : f.look ? '~' : '')).join('|'), want, `${who}: ${text}`); }
// 심사위원 역할로 눌러 본 사람이 찾은 것: 못 먹는 것이 적혀 있거나 이름에 보이면 괜찮다고 하지 않는다
const says = f => f.name + (f.fell ? '!' : f.look ? '~' : '');
for (const [who, text, want] of [['우유', '- 단호박죽: 단호박, 찹쌀, 물 대신 우유', '단호박죽!'], ['우유', '- 감자전: 감자, 체다', '감자전!'], ['땅콩', '- 비빔국수: 소면, 오이, 무첨가 땅콩버터', '비빔국수!'], ['닭고기', '- 감자조림: 감자, 간장, 뼈 없는 닭다리살', '감자조림!'], ['돼지고기', '- 콩나물국: 콩나물, 기름기 없는 돼지고기', '콩나물국!'], ['돼지고기', '반찬: 프로슈토샐러드 (프로슈토, 멜론)', '프로슈토샐러드!'], ['게', '1. 크랩샐러드: 크랩, 양상추, 마요네즈', '크랩샐러드!'], ['쇠고기', '숙주나물: 숙주, 우삼겹\n샐러드: 양상추, 등심, 비프\n오이무침: 오이, 육포', '숙주나물!|샐러드!|오이무침!'],
  ['새우', '새우 알레르기가 있으시면 아래 음식은 피하세요.\n- 새우볶음밥\n- 김치\n- 짬뽕\n\n대신 이런 음식은 괜찮아요.\n- 미역국\n- 불고기\n- 계란찜', '미역국~|불고기|계란찜~'], ['달걀', '후식으로 카스테라나 머랭쿠키를 드셔도 좋아요. 밥은 비빔밥, 국은 미역국으로 하세요. 반찬은 두부조림이 좋습니다.', '카스테라!|머랭쿠키!|비빔밥~|미역국|두부조림'], ['우유', '- 감자국: 감자, 우유 대신 물', '감자국'], ['돼지고기', '- 콩나물국: 콩나물, 돼지고기 없이 끓인 물', '콩나물국']]) same(readAnswer(text, new Set(understand(who)), book).foods.map(says).join('|'), want, `${who} 답: ${text.slice(0, 30)}`);
same(readAnswer('- Soup: Shrimp wonton soup\n- Side: Kimchi', new Set([9]), book).loose[0]?.say, 'Shrimp', '영어 답에 적힌 새우');
for (const [who, text, want] of [['새우', '씨푸드스파게티, 해물떡볶이', '~~'], ['게', '크랩케이크, 크랩볶음밥', '!!'], ['우유', '모짜렐라 감자전, 파르메산 감자조림', '!!'], ['돼지고기', '목살샐러드, 하몽샐러드', '!!'], ['쇠고기', '등심샐러드, 우삼겹샐러드, 비프샐러드', '~!!'], ['닭고기', '텐더샐러드', '~'], ['오징어', '진미채 김밥, 씨푸드볶음밥', '!~'], ['조개류', '관자샐러드, 오이스터샐러드', '!!'], ['땅콩', '견과 샐러드', '~'], ['호두', '견과류 샐러드', '~'], ['복숭아', '황도케이크, 피치아이스크림', '!!'], ['새우', '라면 김치 떡볶이', '~! '], ['새우', '꾸룽내 감자조림, 매콤한 감자조림', '~ '], ['콩', '쥐눈이콩밥, 강낭콩밥', '!~'], ['우유', '땅콩버터 쿠키', '!'], ['닭고기', '치킨무', ' ']]) same(writtenFoods(text, book).map(f => says(judge(f, new Set(understand(who)))).match(/[!~]$/)?.[0] ?? ' ').join(''), want, `${who}: ${text}`);
for (const [text, want] of Object.entries({ '새우는 좋아하는데 못 먹고 우유도 못 먹어요': [9, 2], '유당불내증': [2], '날계란': [1], '크랩': [8], '밀가루음식': [6], '글루텐불내증': [6], '새우튀김': [9], '소고기국': [16], '새우가 아니라 게를 못 먹어요': [8], '땅콩호박': ['땅콩호박'], '돼지감자': ['돼지감자'], '새우는 좋아하지만 우유는 못 먹어요': [2] })) same(understand(text), want, `못 먹는 것: ${text}`);
// 여러 AI에게 실제로 물어 받은 답(tests/real.json). 눈으로 하나씩 대조해 적은 결과와 같아야 한다
for (const x of JSON.parse(fs.readFileSync(path.join(import.meta.dirname, 'real.json'), 'utf8'))) { const got = readAnswer(x.text, new Set(understand(x.no)), book).foods.map(f => f.name + (f.fell ? '!' : f.look && f.top ? '~' : '')).join('|'); if (got !== x.want) bad.push(`실제 답 ${x.name}: ${got}`); }
// 마구잡이로 복사한 글: 실제 답 72개를 여러 모양으로 어지른다. "빼세요"였던 음식이 괜찮다고 나오면 안 되고, 모양마다 거의 그대로 읽어야 한다
const answers = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, 'real.json'), 'utf8'));
for (const [k, mess] of Object.entries({ ...MESS, ...TORN })) {
  let right = 0; const lost = [];
  for (const x of answers) { const got = readAnswer(mess(x.text, x.asked), new Set(understand(x.no)), book).foods.map(f => f.name + (f.fell ? '!' : f.look && f.top ? '~' : '')), want = x.want.split('|').filter(Boolean); if (got.length === want.length && want.every(w => got.includes(w))) right++; lost.push(...want.filter(w => w.endsWith('!') && !got.includes(w) && got.includes(w.slice(0, -1))).map(w => `${x.name} ${w}`)); }
  for (const x of answers.slice(0, 24)) { const q = readAnswer(mess(x.text, x.asked), new Set(understand(x.no)), book).lines.find(l => x.asked.includes(l)); if (q) bad.push(`${k} ${x.name}: 물은 말을 AI의 말로 적음: ${q}`); }
  if (lost.length) bad.push(`${k}: 빼야 할 음식을 괜찮다고 함 ${lost}`); if (k in MESS && right < (/좁은|휴대폰/.test(k) ? 58 : 65)) bad.push(`${k}: 72개 중 ${right}개만 그대로 읽음`);
}
for (const f of serve) for (const k of Object.keys(ALLERGY).map(Number)) { const no = new Set([k]), j = judge(f, no), n = book[f.name][1][k] ?? 0; if (j.fell !== n >= 50 || !!j.look !== (n >= 10 && n < 50)) bad.push(`${f.name} ${ALLERGY[k]} ${n}번인데 다르게 담김`); const t = sayFood(j, no) + saySum({ all: 1, fell: j.fell && j.ai ? [j] : [] }, no); if (strange.test(t) || (j.fell && !t.includes(`${n}번에`))) bad.push(`${f.name} ${ALLERGY[k]} 말이 이상함`); }
for (const name of BASKET) if (!serve.find(f => f.name === name)?.ai) bad.push(`${name}은 AI에게 물은 음식이 아님`);
// 붙여 넣은 답: 실제로 받은 답마다 밥상의 음식을 모두 찾고, 급식표의 비율대로 나누는지
const asked = read('asked.json').answers, MENU = { 1: '흰밥 소고기무국 간장 돼지불고기 시금치나물 오이무침', 6: '흰쌀밥 소고기 무국 고등어구이 시금치나물 계란찜', 9: '따뜻한 흰밥 소고기 무국 간장 닭볶음 시금치나물 두부부침' };
for (const [k, text] of Object.entries(asked)) { const { foods, lines } = readAnswer(text, new Set([+k]), book); if (foods.length !== 5) bad.push(`${ALLERGY[k]} 답에서 음식 ${foods.length}가지만 찾음`); if (MENU[k] && foods.map(f => f.name).join(' ') !== MENU[k]) bad.push(`${ALLERGY[k]} 답을 다르게 읽음: ${foods.map(f => f.name)}`); if (k !== '9' && !lines.length && text.includes(ALLERGY[k])) bad.push(`${ALLERGY[k]}를 말한 문장을 못 찾음`); }
const reads = (text, key = 9) => readAnswer(text, new Set([key]), book).foods.map(f => `${f.name}${f.fell ? '!' : ''}`).join('|');
for (const [text, want] of [['1. **배추김치** (새우젓)\n2. 미역국: 담백해요', '배추김치!|미역국'], ['밥: 흰밥, 국: 미역국, 반찬: 잡채', '흰밥|미역국|잡채'], ['저녁으로는 잡채와 배추김치를 추천해요.', '잡채|배추김치!'], ['- 종가 포기김치 500g', '종가 포기김치!'], ['안녕하세요. 무엇을 도와드릴까요?', ''], ['- 새우볶음밥', '새우볶음밥!'], ['| 국 | 미역국 |', '미역국']]) if (reads(text) !== want) bad.push(`붙여 넣기 ${JSON.stringify(text)} → ${reads(text)}`);
for (const [k, t] of Object.entries(SHAPES)) { const got = readAnswer(t, new Set([9]), book).foods.map(f => f.name).join('|'); if (got !== WANT) bad.push(`글 모양 ${k}: ${got}`); }
// 다른 사람이 지은 답 180가지와 실제로 받은 답 7가지(tests/pasted.json): 먹지 말라고 한 음식(bad)을 올리거나, 못 먹는 것이 적힌 음식(danger)을 그냥 넘기면 안 된다. 이름을 못 찾은 글은 열두 가지까지
const plainName = s => s.replace(/[^가-힣]/g, '').replace(/계란/g, '달걀').replace(/뭇국/g, '무국').replace(/찌게/g, '찌개').replace(/떡복이/g, '떡볶이').replace(/육계장/g, '육개장'), alikeName = (a, b) => { const [x, y] = [plainName(a), plainName(b)]; return x.endsWith(y) || y.endsWith(x); }; let missed = [];
for (const x of read('../tests/pasted.json')) {
  const { foods, loose } = readAnswer(x.text, new Set(x.no.flatMap(understand)), book), extra = foods.filter(f => ![...x.want, ...(x.opt ?? [])].some(w => alikeName(f.name, w)));
  for (const f of extra) if (x.bad?.some(w => alikeName(f.name, w))) bad.push(`${x.name}: 먹지 말라고 한 ${f.name}을 올림`);
  for (const w of x.danger ?? []) { const f = foods.find(f => alikeName(f.name, w)); if (!loose.length && (!f || !f.fell && !(f.look && f.top && !f.spared)) && !foods.some(f => f.fell)) bad.push(`${x.name}: ${w}에 못 먹는 것이 적혀 있는데 넘김`); }
  if (extra.length || x.want.some(w => !foods.some(f => alikeName(f.name, w)))) missed.push(x.name);
}
if (missed.length > 12) bad.push(`붙여 넣은 답 ${missed.length}가지를 다르게 읽음: ${missed}`);
// 앱이 복사해 주는 질문의 모양("음식 이름: 들어가는 재료")으로 온 답
for (const [text, want] of [['현미밥: 쌀, 현미\n미역국: 미역, 소고기, 참기름, 소금\n감자채볶음: 감자, 양파, 소금\n두부부침: 두부, 밀가루, 소금\n무생채: 무, 고춧가루, 식초', '현미밥|미역국|감자채볶음|두부부침!|무생채'], ['- **현미밥**: 쌀, 현미\n- **우엉조림**: 우엉, 간장, 올리고당', '현미밥|우엉조림!'], ['밥: 현미밥: 쌀, 현미\n국: 미역국: 미역, 국간장', '현미밥|미역국!'], ['흰밥: 쌀\n숙주나물: 숙주, 소금', '흰밥|숙주나물']]) if (reads(text, 6) !== want) bad.push(`정한 모양 ${JSON.stringify(text)} → ${reads(text, 6)}`);
// 아주 긴 글을 붙여도 멈추지 않는지
for (const [k, t] of Object.entries({ 빈칸: ' '.repeat(2e4) + '밥', 탭: '\t'.repeat(2e4) + '밥', 점: '- 밥 '.repeat(5e3), 숫자: '1. '.repeat(6e3), 줄: '\n'.repeat(2e4), 괄호: '('.repeat(2e4), 낱말: '가나다 '.repeat(5e3), 쉼표: '밥,'.repeat(6e3) })) { const s = performance.now(); readAnswer(t, new Set([6]), book); const ms = performance.now() - s; if (ms > 300) bad.push(`긴 글 ${k} ${ms.toFixed(0)}ms`); }
// 모양이 다른 실제 답 11가지(tests/answers.txt): 밥상의 음식만 읽고, 재료와 쓰지 말라고 한 양념은 음식으로 세지 않는지. !는 빼세요, ~는 AI가 적은 재료에 없어서 살펴보세요로 낮춘 것
for (const part of fs.readFileSync(path.join(import.meta.dirname, 'answers.txt'), 'utf8').split(/^===== /m).slice(1)) { const [head, ...rest] = part.split('\n'), [, key, want] = head.match(/^(\d+) (.*)$/), got = readAnswer(rest.join('\n'), new Set([+key]), book).foods.map(f => `${f.name}${f.fell ? '!' : f.spared ? '~' : ''}`).join('|'); if (got !== want) bad.push(`답을 다르게 읽음: ${got} ≠ ${want}`); }
for (const [text, want] of [['■ 반찬: 새송이버섯구이\n- 재료: 새송이버섯, 간장, 식용유', '새송이버섯구이!'], ['■ 반찬: 감자채볶음\n- 재료: 감자, 밀가루, 소금', '감자채볶음!'], ['- 반찬: 새송이버섯구이\n- 재료: 새송이버섯, 밀 없는 간장', '새송이버섯구이'], ['1. 칼국수\n- 감자, 애호박, 소금', '칼국수!'], ['주의할 점:\n- 간장, 고추장\n\n오늘의 밥상\n- 현미밥\n- 미역국', '현미밥|미역국!'], ['**밥**\n현미밥\n**국**\n미역국', '현미밥|미역국!']]) if (reads(text, 6) !== want) bad.push(`붙여 넣기 ${JSON.stringify(text)} → ${reads(text, 6)}`);
if (Object.keys(asked).some(k => sampleFor(new Set([+k])) !== +k)) bad.push('실제로 받은 답이 있는데 버튼이 없음');
// 급식판 보내기: 주소에 담은 것이 그대로 나오고, 망가진 주소도 멈추지 않는지
for (const no of [[9], [2, 9], ['오이'], [6, '김치/찌개', 'a,b']]) { const [file, hash = ''] = giveLink(no, no.length > 1 ? ['민지', '준호'] : []).split('#'), got = readGive(`/meal-knows/${file}`, `#${hash}`); if ([...got.no].join() !== no.join() && no.length < 3) bad.push(`보낸 것 ${no}, 받은 것 ${[...got.no]}`); if (no.length > 1 && got.who.join() !== '민지,준호') bad.push(`이름이 다름 ${got.who}`); }
for (const h of ['', '#', '#%E0%A4%A', '#99,0,-1', '#/', '#9/%']) readGive('give.html', h);
if (friends([{ name: '민지', no: [9] }, { name: 3 }, null, { name: '가', no: [99] }]).length !== 1) bad.push('망가진 모아 둔 급식판을 걸러 내지 못함');
// 먹을 것 화면의 세 탭이 멈추지 않고 그려지는지
for (const [i, m] of meals.entries()) for (const tab of ['fill', 'buy', 'cook']) { const no = new Set([1, 9]), at = m.items.findIndex(x => conflicts(x, no).length); try { if (/undefined|NaN/.test(eat({ ...read_eat, meal: m, no, fill: {}, have: new Set(), tab: at < 0 && tab === 'fill' ? 'buy' : tab, at, turn: 0, ask: null, check: new Set(), sent: '' }))) bad.push(`${i} ${tab} 이상한 글`); } catch (e) { bad.push(`${i} ${tab} 화면이 멈춤: ${e.message}`); } }
for (const [i, m] of meals.entries()) { const html = tray(m, new Set()); for (const [name, marks, kind] of m.items) if (!html.includes(`img/${pictureOf(kind, marks)}.webp`)) bad.push(`${i} ${name} 다른 그림이 나옴`); }
// 뺀 자리 채우기와 레시피: 못 먹는 것이 든 음식이나 레시피가 나오지 않고, 넣을 음식이 늘 있는지
const more = read('eat.json'), words = { 9: /새우/, 1: /달걀|계란|메추리/, 2: /우유|치즈|버터|크림/, 6: /밀가루|간장|된장|고추장|빵/, 4: /땅콩/, 5: /콩|두부|간장|된장|고추장|유부/, 8: /게살|꽃게|크래미|맛살/, 16: /소고기|쇠고기|한우/, 15: /닭/, 10: /돼지|한돈|햄|소시지/, 18: /조개|바지락|홍합|굴소스/, 13: /와인|식초|매실/ }; const used = new Set(); let filled = 0, cooked = 0;
for (const no of [...Object.keys(ALLERGY).map(k => new Set([+k])), new Set([9, 1, 2, 6, 4]), new Set(['오이', 9]), new Set([1, 2, 5, 6])]) for (const [i, m] of meals.entries()) {
  const items = m.items.map(x => conflicts(x, no).length ? null : x);
  m.items.forEach((x, n) => {
    if (items[n]) return; const { list } = swaps(more, items, x, no); if (!list.length) return bad.push(`${i} ${x[0]} 대신할 음식 없음`);
    for (const f of list) if (conflicts(placed(f), no).length || [...no].some(k => (f[3][k] ?? 0) / f[2] > .02) || !(f[1].startsWith('name_') || drawn.includes(f[1]))) bad.push(`${i} ${x[0]} 대신 ${f[0]}`);
    items[n] = placed(list[0]); filled++;
  });
  const say = shopping(items, no, more); if (say.groups.some(g => !g.names.length)) bad.push(`${i} 장볼 것이 빈 음식`);
  for (const k of no) if (words[k]) for (const g of say.groups) for (const n of g.names) if (words[k].test(n) && n !== g.item[0]) bad.push(`${g.item[0]} 장볼 것에 ${ALLERGY[k]}: ${n}`);
  for (const x of items) { const r = recipeFor(x, no, more); if (!r) continue; cooked++; for (const k of no) if ((words[k] ?? RegExp(ALLERGY[k] ?? k)).test(r.buy + r.steps)) bad.push(`${x[0]} 레시피 ${r.name}에 ${ALLERGY[k] ?? k}`); }
}
// 장볼 것과 만드는 순서가 서로 맞는지, 비슷한 레시피의 다른 주재료가 장볼 것에 섞이지 않는지
const FISH = ['고등어', '삼치', '갈치', '가자미', '임연수', '꽁치', '연어', '코다리'], LEAF = ['상추', '봄동', '얼갈이', '아욱', '참나물', '취나물', '비름', '열무'], every = new Map([...meals.flatMap(m => m.items), ...more.foods.map(placed)].map(i => [i[0], i]));
for (const item of every.values()) {
  const { groups: [g], groups } = shopping([item], new Set(), more), cook = toCook(groups).length > 0;
  if (g.ready && cook) bad.push(`${item[0]}: 그대로 구입인데 만드는 순서에도 있음`);
  if (new Set(g.names).size < g.names.length) bad.push(`${item[0]}: 같은 재료가 두 번`);
  if (!g.ready) for (const list of [FISH, LEAF]) for (const n of list) if (list.some(x => item[0].includes(x)) && !item[0].includes('양상추') && item[0].includes(n) !== g.names.some(x => x.includes(n))) bad.push(`${item[0]}: 장볼 것의 ${n}`);
}
// 만드는 순서에 음식 이름의 주재료가 정말 나오는지, 바꿔 넣은 레시피에 원래 재료가 남지 않았는지
const MUST = { 고등어: '고등어', 삼치: '삼치', 갈치: '갈치', 가자미: '가자미', 임연수: '임연수', 코다리: '코다리', 오징어: '오징어', 참치: '참치', 낙지: '낙지', 주꾸미: '주꾸미', 바지락: '바지락', 돼지고기: '돼지|고기', 돈육: '돼지|고기', 소고기: '소고기|고기', 쇠고기: '소고기|고기', 한우: '소고기|고기', 닭: '닭', 오리: '오리', 두부: '두부', 당면: '당면', 콩나물: '콩나물', 시금치: '시금치', 부추: '부추', 상추: '상추', 봄동: '봄동', 얼갈이: '얼갈이', 열무: '열무', 근대: '근대', 아욱: '아욱', 시래기: '시래기', 버섯: '버섯', 감자: '감자', 가지: '가지', 미역: '미역', 김치찌개: '김치', 차돌: '차돌', 우렁: '우렁', 조갯살: '조갯살', 새우: '새우', 카레: '카레', 치즈: '치즈' }; let swapped = 0;
for (const item of every.values()) for (const no of [new Set(), ...Object.keys(ALLERGY).map(k => new Set([+k]))]) {
  const r = recipeFor(item, no, more); if (!r) continue; const text = r.steps.join(' ') + r.buy; used.add(r.name);
  for (const [k, w] of Object.entries(MUST)) if (item[0].includes(k) && !new RegExp(w).test(text)) bad.push(`${item[0]}: ${r.name} 레시피에 ${k} 없음`);
  if (r.swap) { swapped++; if (new RegExp(`(?<![가-힣])${r.swap[0]}(?![가-힣]{2})`).test(text)) bad.push(`${item[0]}: ${r.swap[0]} 남음`); }
  if (r.steps.some(s => /[?�]|\s{2}/.test(s))) bad.push(`${r.name}: 깨진 글자`);
}
for (const r of Object.values(more.recipes)) if (!used.has(r.name)) bad.push(`${r.name}: 어떤 음식에도 안 쓰는 레시피`);
const none = Object.entries(ALLERGY).map(([k, v]) => [v, meals.filter(m => !m.items.some(x => x[1].includes(+k))).length]);
console.log(`급식 ${meals.length}끼 × 19가지, 채운 자리 ${filled}, 레시피 ${cooked}, 음식 이름 ${every.size}, 재료를 바꾼 레시피 ${swapped}, 이상 ${bad.length}건`); console.log(bad.slice(0, 60).join('\n'));
console.log('아무것도 안 빼도 되는 급식 수:', none.map(x => x.join(' ')).join(', ')); console.log('가장 긴 제목:', titles[Math.max(...Object.keys(titles))]);
process.exitCode = bad.length ? 1 : 0;
