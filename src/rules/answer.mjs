// AI가 쓴 답을 음식마다 묶는다. 음식 이름부터 다음 음식 이름 전까지의 재료와 만드는 법은 모두 그 음식의 글이다
import { bare, KNOWN } from './inside.mjs';

const KIND = '(?:밥|국물|국|찌개|탕|찬|반찬|주찬|부찬|주식|주메뉴|메인|김치|후식|간식|디저트|과일|음료|아침|점심|저녁|메뉴|추천|안심|요리|음식|밥상|사이드|스타터|main|soup|side|rice|menu|dish|dessert|recommended|dinner|lunch|breakfast)';
// "반찬 1:", "국/찌개:", "A안 (든든하게):", "월요일:"처럼 음식 이름 앞에 붙는 말
const LABEL = new RegExp(`^(?:(?:(?:첫|두|세) ?번째 |오늘의? |주요 |밑|곁들임 ?)?(?:메인|아침|점심|저녁)?${KIND}(?:(?:[ /·]|또는|및)+${KIND})*(?: ?(?:세|네|다섯|\\d+) ?(?:가지|종)?)? ?[\\d①-⑩]*|곁들임|[월화수목금토일](?:요일)?|[A-Da-d가나다] ?안|\\d+일차|\\d+단계|첫째|둘째|셋째|넷째|다섯째)\\s*(?:\\([^)]*\\)\\s*)?(?:[:：=]|(?<=째),|\\s(?:[–—-]|→|=?>)\\s)\\s*`, 'i');
const ONLY = new RegExp(`^(?:오늘의 )?(?:메인|아침|점심|저녁)?${KIND}(?:(?:[ /·]|및)+${KIND})*(?: ?(?:세|네|다섯|\\d+) ?(?:가지|종)?)?[:：]?$`, 'i');
const MARKER = /^(?:[-*>•·▪◦●○■□▶▷◆◇★☆✔✓→–—]|\(?\d+\s?[.)]|[①-⑩]|(?:\p{Extended_Pictographic}|\u200d|\ufe0f)+)\s*/u;
const HEAD = /^(?:#+ |\*\*|[[<■□▶▷◆◇★☆※]|\p{Extended_Pictographic})/u;
export const PLACE = /(?:국|탕|찌개|전골|밥|죽|면|국수|구이|볶음|조림|찜|무침|나물|전|부침|튀김|김치|겉절이|깍두기|소박이|샐러드|말이|불고기|강정|까스|가스|스테이크|카레|파스타|스파게티|잡채|장아찌|쌈|회|숙회|수육|보쌈|만두|떡볶이|탕수육|스프|수프|스튜|요거트|요구르트|주스|케이크|아이스크림|빵|떡|젤리|백숙|삼겹살|찜닭|냉채|자반|피클|포테이토|수정과|식혜|생채|누룽지|바비큐|리조또|리소토|포케|팟타이|고렝|꿍|타코|카오팟|훠궈|부리토|부리토볼|케밥|플레이트|샤브샤브|아히요|감바스|인절미|과자|컵누들|완자|뇨끼|커틀릿|롤|화채|초밥|절임|주물럭|꼬치|부꾸미|군밤|도시락|파에야|비리야니|팔라펠|후무스|지리|개장|수제비|소면|옹심이|묵|동그랑땡|마탕|미음|유과|푸딩|카르파초|퓌레|그라탱|피자|라자냐|뼈|부침개|쿠키|머핀|카스텔라|카스테라|타르트|버거|샌드위치|토스트|와플|도넛|치킨|짜장면?|순대|족발|게장|티라미수|브라우니)$/; // 급식표에 없어도 음식으로 볼 이름의 끝
export const COOKED = /^(?:찐|구운|삶은|군)\s?[가-힣]{1,4}$/;
const ODD = /버전|완전|안전|오전|직전|이전|후회|기회|사회|대회|교회|국회|결국|한국|중국|미국|외국|전국|지금밥|볶음$(?<=^볶음)/; // 음식 이름처럼 끝나지만 음식이 아닌 말
const ASIDE = /비추|위험|주의|유의|조심|숨어|먹을 수 없|못 먹는|skip|양념(?: 정리)?$|피해야|피할|피하|안 ?되는|안 ?돼|금지|확인|참고|꿀?팁|이유|대체(?!로)|장보기|장볼|장 ?볼 때|장 볼|살 것|출처|보충|챙기|숨은|체크|물어(?!봤|본|보니|보았)|알려 ?주시면|걸리지|할 일|avoid/i; // 이 말로 된 제목 아래에는 추천한 음식이 없다
const GOOD = /추천|먹을 수 있|안심|try|드셔도|먹어도|좋은|괜찮|밥상|식단|상차림|차림|메뉴/, DETAIL = /^(?:주 ?|주요 |필요한 )?(?:재료|양념장?|소스|고명|육수|선택|특징|포인트|맛(?=\s*[:：])|이유|(?:조리|안전|요리)? ?팁|만드는 ?(?:법|방법)|조리 ?(?:법|방법|순서)?|요리법|레시피|순서|ingredients?|how to|recipe)[^:：]{0,6}(?:[:：]\s*|$)/i;
const NEG = /않|마세요|마시고|안 ?(?:되|돼|됩|좋)|못 ?(?:드|먹)|위험|조심|참아|비추|어렵|어려|금지|피하|피해|제외|빼세요|빼기|들어가니|들어 ?있|들었|숨어|아웃|패스|탈락|뺐|건너뛰|내려놓|아쉽|불가|skip|함유|가능성|지겨우|확인|혹시|식은 죽|떡 줄|그림의/, CROSS = /[❌✖✕🚫⛔🔴]|(?:^|\s)[xX]$/u, FOODY = /요리|음식|메뉴|식단|밥상|안주|도시락|차림|간식|반찬/;
const SPLIT = /[,·+/&、]|\s(?:또는|혹은)\s|(?<=[가-힣])(?:와|과|이랑|하고)\s+|\s그리고\s/, AMOUNT = /\s*(?:(?:한|두|세|반|\d[\d./]*)\s*(?:그릇|접시|공기|조각|인분|컵|큰술|작은술|스푼|장|개|줌|대|쪽|봉지|잔|종|g|kg|ml|kcal)(?![가-힣]).*|[✅⭕👍🙆]+\ufe0f?)$/iu;
const trim = s => s.replace(/\([^()]*\)?|\[[^[\]]*\]/g, ' ').replace(AMOUNT, '').replace(/^["'“‘]|["'”’.]$/g, '').trim(), bold = s => s.replace(/\*\*|__|`+(?:text)?/g, '').trim();
export const unmark = line => { let s = bold(line).replace(/^#+ /, ''), was; do { was = s; s = s.replace(MARKER, ''); } while (s !== was); return s; };
const title = s => s.length < 30 && !/[.!?,]$|요$|다$/.test(s);
const style = line => line.match(/^#+ |^\(?\d+\s?\.|^\(?\d+\s?\)|^[①-⑩]|^[-*•·▪◦–—●○]/)?.[0].replace(/\d+\s?/, '0') ?? ''; // 줄 머리의 모양. 음식 번호와 만드는 순서의 번호를 가린다
const pieces = s => s.split(/[,·、;]|(?<=[.!?])\s|[()]/).map(x => x.trim()).filter(Boolean);

// "나물: 시금치나물, 콩나물무침"처럼 비슷한 음식을 묶어 부르는 말과, "1일차"처럼 날만 적은 제목
const GROUP = /^((?:[-*•·]|\d+[.)])?\s*(?:\*\*)?)(?:(?:찐|구운|삶은|부드러운|익힌) )?(?:전|나물|볶음|조림|무침|구이|찜|튀김|채소|과일|곡물|단백질|탄수화물|기타|고기|생선|해산물|면|빵|떡|죽)류?(?:\*\*)?\s*[:：](?:\*\*)?\s*(?=\S)/, DAY = /^(?:\d+일 ?차|\d+일째|(?:첫|둘|셋|넷)째 ?날|[월화수목금토일]요일)$/;
// 사람들은 질문, 다른 메모, 복사 버튼의 글자까지 함께 복사한다. 물은 문장을 지우고, 코드 칸이 시작되는 곳은 새 밥상으로 본다
const ASKED = /(?:[^\n.!?]{0,60}(?:있어|있어요|있는데|있음|못 ?먹어|못 ?먹어요|못 ?먹는데)[.,!]?\s+)?(?:"[^"\n]{1,30}"|[^\n.!?"]){0,120}(?:추천해|알려|적어|말해|골라|짜|만들어|정리해|찾아) ?(?:줘|주세요|줄래|줘요|주라)(?:요)?[.?!~]*(?: ?(?:ai|AI) ?질문)?/g;
const split1 = text => text.length > 60 && text.length < 6000 && (text.match(/\n/g) ?? []).length < 2 ? text.replace(/(?<!\s)\s+(?=(?:#{1,4} |[-*•■▶✔✅🍚🍲🥗] ?|\*\*|\(?\d{1,2}[.)] |[①-⑩])\S)/gu, '\n').replace(/ (?=([가-힣]+(?: [가-힣]+)?) ?[:：] )/g, (m, name) => PLACE.test(name) ? '\n' : m) : text; // 줄바꿈이 사라진 글
// 좁은 칸에서 복사해 문장 가운데에서 바뀐 줄을 잇는다. 다음 낱말이 들어갈 자리가 없어서 바뀐 줄만 고친다
const STARTS = /^\s*(?:#|[-*•■▶|>]|\*\*|\(?\d+[.)]|[①-⑩]|\p{Extended_Pictographic}|[^:：]{1,14}[:：](?:\s|$))/u;
function unwrap(text) {
  const rows = text.split('\n'), full = rows.filter(r => r.trim()), max = Math.max(0, ...full.map(r => r.length)); if (full.length < 5 || max < 20 || max > 60 || text.length > 6000) return text;
  const cut = i => { const a = rows[i], b = rows[i + 1]; return a?.trim() && b?.trim() && !STARTS.test(b) && !/[.!?:：。]\s*$|[|\t]/.test(a) && !/\t/.test(b) && a.length + 1 + b.trim().split(' ')[0].length > max; }, hits = rows.filter((_, i) => cut(i)).length;
  return hits < 3 ? text : rows.reduce((s, r, i) => s + (i ? cut(i - 1) ? ' ' : '\n' : '') + (i && cut(i - 1) ? r.trim() : r), '');
}
const MINE = /(?:나의 말|You said)\s*[:：]?[\s\S]{0,2000}?(?=(?:ChatGPT|Claude|Gemini|제미나이|클로드)(?:의 말| said))/g;
export const unasked = whole => { const text = whole.replace(MINE, ''); return /줘|주세요|줄래|주라/.test(text) ? text.split('\n').map(l => l.length < 400 ? l.replace(ASKED, '\n') : l).join('\n') : text; };
const clean = text => { let inside = false; return split1(unasked(unwrap(text)).replace(/```[a-z]*/g, () => (inside = !inside) ? '\n추천 메뉴\n' : '\n')); };
// 글을 줄로 나눈다: 괄호의 모양, 카카오톡의 이름과 시각, 복사하면서 사라진 줄바꿈을 바로잡는다
const NEXT = new RegExp(`(?<![ \\t])[ \\t,]+(?=(?:[-*•] +)?(?:\\*\\*)?(?:밥|국|찌개|반찬|메뉴|간식|후식)[^:：\\n가-힣]{0,4}[:：])|(?<![ \\t])[ \\t]+(?=반찬 \\d+[.)]\\s)|(?<![ \\t])[ \\t]+(?=(?:주의|참고)[^:：\\n]{0,6}[:：])`, 'g');
const tidy = text => clean(text).replace(/[\u200b\ufeff\r]/g, '').replace(/[½⅓¼⅔¾⅛]/g, '1').replace(/\u00a0/g, ' ').replace(/(\d)\ufe0f?\u20e3/g, '$1.').replace(/(\S) {2,}/g, '$1 ').replace(/\t{2,}/g, '\t').replace(/[【〔「『]/g, '[').replace(/[】〕」』]/g, ']').replace(/\[\d+\]/g, '').replace(/~~[^~\n]+~~(?:\s*→)?/g, '').replace(/[│┃]/g, '|').replace(/["“][^"”\n]*\?["”]/g, ' ')
  .replace(/^\[[^\]\n]{1,20}\] \[[^\]\n]{1,12}\] |^\d{4}(?:년|\.) ?\d+(?:월|\.) ?\d+(?:일|\.) 오[전후] [\d:]+, [^:\n]{1,20} : |^-{3,}.*$/gm, '').replace(/^\s*\{.*\}\s*$/s, s => s.replace(/[{}"[\]]/g, ' ')).replace(/^([ \t]*)\*\*([^*:：\n]{1,8})\*\* (?=[^\s:：–—-])/gm, (m, a, b) => ONLY.test(b) ? `${a}${b}: ` : m).split('\n').flatMap(l => (l.match(NEXT) ?? []).length > 1 || /^[^:：]*[:：].*[:：]/.test(l) ? l.replace(NEXT, '\n').split('\n') : [l])
  .flatMap(l => (l.match(/(?:^|\s)\d+[.)]\s/g) ?? []).length > 2 ? l.split(/\s+(?=\d+[.)]\s)/) : (l.match(/[①-⑩]/g) ?? []).length > 1 ? l.split(/\s*(?=[①-⑩])/) : [l]);

// 음식을 적은 글에서 이름을 꺼낸다. 설명 앞까지가 이름이고, "빵 → 쌀떡"은 바꾼 쪽이 이름이다
function dishes(body, is) {
  const named = LABEL.test(body), rest = body.replace(LABEL, '').replace(/^[^→]*\S\s*→\s*(?=\S)/, '').replace(/^[^(:：–—]*(?:\s대신|[가-힣]지만,?|[가-힣]다면,?)\s+(?=\S)/, '').split(/\s[—–-]\s|[—–]/)[0], whole = trim(named ? rest : rest.split(/[:：]/)[0]);
  const all = is(whole) ? [whole] : (named ? rest : rest.split(/[:：]/)[0]).replace(/\([^()]*\)/g, ' ').split(SPLIT).map(s => trim(s.trim().replace(LABEL, '').split(/[:：]/)[0]));
  return all.filter(Boolean).map(name => ({ name, named }));
}
// 줄글에서는 음식 이름처럼 끝나는 말만 찾는다. "쌀밥 대신 감자밥"의 쌀밥처럼 바꾸거나 빼라고 한 말은 지운다
const DROP = /(?<!\S)(?:\S+(?:이나|나|와|과|이랑|랑)\s)*\S+(?:\s\S+지)?\s(?:대신|말고|빼고|없이|없는|아닌|제외하고|않은|않고|않는)(?=\s|$)|^.*[가-힣]다면\s/g;
const prose = (line, is) => line.split(/[.!?:()\n]|(?<=고|고요|지만|는데|니|니까|며|면),\s|(?<=시고|되고|이고|고요|지만|는데)\s/).map(s => (s.includes('넣') ? s.replace(/(^|,)(?:[^,은는]*,)*[^,]*넣(?:고|어|은|으면)\s/, '$1 ') : s).replace(DROP, ' ')).filter(s => !NEG.test(s)).flatMap(s => s.split(SPLIT)).flatMap(s => {
  const raw = s.trim().replace(/(?:입니다|이에요|예요|이야|이요|이면 돼)$/, '').split(/\s+/), w = raw.map(x => x.replace(/["'“”‘’~]/g, '').replace(/(?<=..)(?:을|를|은|는|(?<!구|말|볶|타)이|가|도|만|에|에는|에도|로|으로|(?<!구|말|볶|타)이나|나)$/, ''));
  return w.flatMap((x, i) => x.length < 2 || !(PLACE.test(x) || (x.length > 2 && is(x) && !KNOWN.has(x) && !/(?:가루|소스|액젓|드레싱)$/.test(x))) || ODD.test(x) || (/면$/.test(x) && !is(x)) ? [] : [{ name: w[i - 1] === raw[i - 1] && /[가-힣]$/.test(w[i - 1] ?? '') && !/[은는한운인낸린든면서게]$|(?:하|시)고$|^(?:오늘|저녁|점심|아침|반찬|국|밥|맑|다)/.test(w[i - 1]) && !is(x) ? `${w[i - 1]} ${x}` : x, named: false }]);
});
// 돌려주는 것: found와 said는 [{ name, named(음식이라고 밝힌 줄인지), note: 그 음식의 글을 나눈 것, listed: 그 가운데 재료로 적은 것 }], rest는 먹지 말라는 말을 뺀 나머지 글. is는 급식표에 있는 이름인지 보는 함수
export function readLines(text, is) {
  const found = [], talk = [], rest = [], open = { aside: false, good: false, detail: false, one: null, style: '', indent: 0, gap: false }, rows = tidy(text);
  const make = d => ({ ...d, note: [], listed: [] }), foody = s => PLACE.test(trim(s)) || COOKED.test(trim(s)) || (is(trim(s)) && !KNOWN.has(trim(s))), mostlyNot = parts => parts.length > 1 && parts.filter(foody).length * 2 < parts.length;
  const write = (d, s, list) => { const p = list ? pieces(s) : s.split(/[,;()]|(?<=[.!?])\s/).map(x => x.trim()).filter(Boolean); d.note.push(...p); if (list) d.listed.push(...p); };
  const INGR = /^(?:주 ?|주요 |필요한 )?(?:재료|ingr|준비물|필요한 것|건더기)/i;
  for (let [at, raw] of rows.entries()) {
    const group = !open.aside && raw.trim().match(GROUP); if (group) { const list = bold(raw.trim().slice(group[0].length)).replace(/\([^()]*\)/g, ' ').split(SPLIT).map(s => s.trim()).filter(Boolean); if (list.length > 1 && list.filter(s => foody(s.replace(/^.*\s대신\s/, '')) || (open.good && s.length < 9 && !/\d/.test(s))).length * 2 > list.length) raw = `${raw.match(/^\s*/)[0]}${group[1].replace(/\*/g, '')}반찬: ${raw.trim().slice(group[0].length)}`; }
    const line = raw.trim(), indent = raw.length - raw.trimStart().length, body = unmark(line), mark = style(bold(line)); if (!body || /^[\s|:\-=_]+$/.test(body)) { open.gap = true; continue; }
    const label = LABEL.test(body) && !(open.detail && /^..?째,/.test(body)) && !(open.aside && /^(?:김치|국물|간식|음식|요리|음료)/.test(body)), head = HEAD.test(line) || /[:：]$/.test(body), cells = body.split(/\||\t/).map(s => s.trim()).filter(Boolean), table = cells.length > 1, first = table && !open.table, sign = /^(?:[❌✖✕🚫⛔🔴🟡⚠]\ufe0f?)/u.test(line), gap = open.gap; open.gap = false; open.table = table;
    // 표의 첫 줄: "밥|메인|반찬"처럼 끼니나 자리를 적은 표는 칸마다 음식이고, "조심할 것" 아래 칸은 음식이 아니다
    if (first) { open.menu = cells.filter(c => ONLY.test(c)).length > 1 && !cells.some(c => /재료|방법|만드는/.test(c)); open.care = cells.map(c => /주의|조심|확인|비추|피할|피하/.test(c) && !foody(c)); if (cells.some(c => ONLY.test(c)) || open.care.some(Boolean)) { open.aside = false; open.one = null; if (!cells.some(foody)) continue; } }
    // "땅콩·호두 알레르기 도시락 반찬 5가지", "돼지고기 없는 저녁상", "계란 못 먹는 사람 아침 국 추천"은 추천의 제목이다
    if (!table && !/[:：]/.test(body) && title(body) && (/(?<!비)추천(?:드려요|드릴게요|해요)?(?: ?(?:ai|AI) ?질문)?$|(?:저녁|아침|점심|생일|손님|밥)상(?: ?차림)?$|상차림$|(?:아침|점심|저녁) (?:국|죽|반찬|메뉴)$|저녁상(?: ?\([^()]*\))?$/.test(body) || (/알레르기|알러지/.test(body) && /반찬|도시락|메뉴|식단|음식|요리|간식|가지$/.test(body) && !ASIDE.test(body)))) { Object.assign(open, { aside: false, detail: false, one: null, fresh: false }); continue; }
    // 바로 아래에 목록이 오는 줄은 그 목록의 제목이다
    const next = rows.slice(at + 1, at + 4).find(r => r.trim()) ?? '', leads = !mark && !table && !/^[^:：]{1,12}[:：]\s*\S/.test(body) && (style(next.trim()) || next.length - next.trimStart().length > indent) && !foody(body);
    if (/(?:메뉴|음식|반찬|한식|요리|집밥|밥상|[다이])라면[:：]?$|[가-힣]다면[:：]$/.test(body)) { Object.assign(open, { aside: false, good: true, detail: false, one: null }); continue; } // "새우 없이도 맛있는 메뉴라면:"
    if ((/^#|^\*\*[^*]+\*\*/.test(line) || (!mark && !table)) && /(?:많은|편인|괜찮은|좋은|만한|쉬운|드문|아침|점심|저녁) (?:김치|국|반찬|밥|음식|죽|국[·/ ]죽)$/.test(body.replace(/\s*\([^()]*\)$/, ''))) { Object.assign(open, { aside: false, good: true, detail: false, one: null }); continue; } // "비교적 괜찮은 편인 김치"는 제목이다
    const big = /^#/.test(line) || /^\*\*[^*]+\*\*[:：]?$/.test(line); // 줄 전체가 제목인 줄은 "확인하세요"처럼 끝나도 제목이다
    if (!table && !/[:：]\s*\S/.test(body) && ASIDE.test(body) && !foody(body) && (big || pieces(body).length < 3) && (((title(body) || (big && body.length < 30)) && (!mark || head || /^0/.test(mark))) || (leads && !/추천|구성|이렇게|드셔 ?보|(?:들어가지 않은|안 들어간|없는) (?:반찬|음식|메뉴|요리)(?:입니다|이에요|예요)|골라|골랐|짰/.test(body)))) { open.aside = open.fresh = true; open.one = null; continue; }
    const under = open.fresh && leads && !/(?<!비)추천|드셔 ?보/.test(body); open.fresh = false; if (under) continue; // "칼슘 보충" 바로 아래의 "우유 대신 먹을 수 있는 음식입니다"는 추천이 아니다
    if (/^(?:비추천|주의|참고|금지|확인|피할|피하|주문하면 안|avoid|skip|요약)[^:：]{0,12}[:：]/i.test(body) || (sign && !table)) continue;
    if (leads || label || (ONLY.test(body) && !(open.aside && mark && /^(?:김치|국물|간식|과일|음료|디저트)$/.test(body))) || (head && !/^※/.test(line) && !ASIDE.test(body)) || (title(body) && GOOD.test(body) && !ASIDE.test(body))) { open.aside = false; if (leads) open.good = FOODY.test(body) || /먹을 수 있|드셔도|먹어도|드세요/.test(body); }
    if (open.aside) continue;
    if (!NEG.test(body)) rest.push(body);
    if (ONLY.test(body) || DAY.test(body)) { open.one = null; open.detail = false; open.good ||= !DAY.test(body); continue; } // "반찬 3가지"처럼 이름 없는 제목
    const how = body.match(/^(.{2,14}?) ?(?:만들기|만드는 (?:법|방법|순서)|담그는 (?:법|순서)|레시피)$/); // "양송이수프 만들기"
    if (how && foody(how[1])) { const d = make({ name: how[1], named: true }); found.push(d); Object.assign(open, { one: d, detail: true, list: false, flat: true, style: mark, indent }); continue; }
    const inner = body.match(/^(?:준비물|필요한 것|건더기|육수|양념|고명)[^:：—–-]{0,6}[:：—–-]+\s*/)?.[0] ?? body.match(DETAIL)?.[0];
    if (inner !== undefined && !label && !table) { const s = body.slice(inner.length); open.detail = true; open.flat = !s && mark === open.style; open.list = INGR.test(body); if (open.one) write(open.one, s, open.list); continue; }
    if (open.one && !label && !table) {
      const same = mark && mark === open.style && indent <= open.indent, list = !/[:：]/.test(body) && mostlyNot(pieces(body.replace(/\([^()]*\)/g, ' ')));
      if (open.detail && (!same || open.flat) && !(head && title(body)) && !(gap && !mark)) { write(open.one, body, open.list); continue; } // 재료나 만드는 법 아래의 줄
      if (indent > open.indent && !same) { write(open.one, body, list ? !/[.!?요다]$/.test(body) : mark && pieces(body).length < 2); continue; } // 들여 쓴 줄
      if ((list && title(body)) || (mark && mark !== open.style && pieces(body).length < 2 && body.length < 16 && !foody(body))) { write(open.one, body, true); continue; } // 쉼표로 이은 재료, 음식과 다른 머리표로 적은 재료
    }
    open.detail = open.flat = false;
    if (table && cells.some(c => /^(?:[xX]|[❌✖✕]️?|불가|안 ?(?:돼요?|됨|됩니다)|아니요?)$/u.test(c))) continue;
    const row1 = pieces(body.replace(/\([^()]*\)/g, ' ')), item = mark || table || label || head || foody(body.match(/^([^:：,+]{2,20})(?:[:：]|\s[—–-]\s)\s*\S/)?.[1] ?? '') || (row1.length > 1 && !/[.!?요다]$/.test(body.replace(/\([^()]*\)$/, '').trim()) && row1.filter(foody).length > row1.length * .7) || (body.replace(/\([^()]*\)$/, '').length < 16 && !/[.!?:：]$/.test(body)) || (/\S \+ \S/.test(body) && !/추천|조합/.test(body) && body.split(/[:：]/)[0].split(' + ').some(foody)); let row = null;
    if (!item) { talk.push(body); if (open.one && !gap && !NEG.test(body) && !prose(body, is).length) write(open.one, body, false); continue; }
    for (let [n, cell] of cells.entries()) {
      const turn = cell.match(/^([^→]+?)\s*→\s*(.+)$/); if (turn && foody(turn[1]) && !foody(turn[2])) cell = `${turn[1]}: ${turn[2]}`; // "가지덮밥 → 양념은 미소"
      if (table && ((!n && ONLY.test(cell)) || DAY.test(cell))) continue;
      if (table && open.care?.[n]) { if (row) write(row, pieces(cell).map(p => `${p} 확인`).join(', '), false); continue; }
      const cut = cell.replace(LABEL, ''), name = cut.split(/\s[—–-]\s|[—–]|[(:：]|\.\s/)[0], parts = pieces(cut.replace(/\([^()]*\)/g, ' '));
      if (row && !(table && open.menu) && (!foody(name) || mostlyNot(parts))) { write(row, cell, parts.length > 1); continue; }
      if (NEG.test(name.replace(DROP, '')) || CROSS.test(/[:：]/.test(cut) ? name.trim() : cut.trim())) continue;
      if (/(?:요|다|까)[.!?~]*$/.test(name)) { if (!table) talk.push(body); continue; }
      // "현미밥: 쌀, 현미"나 "밥: 현미밥: 쌀, 현미"처럼 이름 뒤에 재료를 적은 줄
      const pair = cut.match(/^([^:：,+]{2,20})[:：]\s*(.+)$/), plain = pair && !LABEL.test(pair[2]) ? pair : null;
      if (label && !foody(name) && parts.length > 1 && !parts.some(foody) && parts.filter(p => KNOWN.has(bare(p))).length * 2 > parts.length) { if (/^밥\s*[:：]/.test(cut === cell ? cell : body)) { const d = make({ name: parts.some(p => /잡곡|현미|보리|콩|흑미/.test(p)) ? '잡곡밥' : '흰밥', named: true }); write(d, parts.join(', '), true); found.push(d); } continue; } // "국: 소고기, 무, 대파"처럼 이름 없이 재료만 적은 줄. "밥: 쌀, 물"은 흰밥이다
      const got = (plain ? plain[1].split(/\s(?:또는|혹은)\s/).map(s => ({ name: trim(s.replace(/^.*\s대신\s+/, '')), named: label })) : dishes(cell.split(/(?<=[가-힣])\.\s/)[0], is)).map(d => make({ ...d, named: d.named || (open.good && !!mark && d.name.length < 12) })); if (!got.length) continue;
      found.push(...got);
      const one = got.length === 1 && (foody(got[0].name) || got[0].named) ? got[0] : null;
      if (one) {
        const paren = cut.match(/\(([^()]*)\)/)?.[1] ?? '', after = cut.slice(name.length).replace(/^\s*(?:[—–:：-]|\.(?=\s))\s*/, ''), list = !/[.!?]|[요다]$/.test(after) && !/[가-힣](?:을|를|은|는)\s/.test(after);
        write(one, after, false); if (/[,·、]/.test(paren)) one.listed.push(...pieces(paren)); else if (after && !paren && list && (plain || /,/.test(after))) one.listed.push(...pieces(after), ...(pieces(after).length < 2 ? ['물'] : []));
        if (/^[가-힣]+가루 |^글루텐프리 /.test(one.name)) one.note.push(one.name.split(' ')[0]);
      }
      row = one ?? row; Object.assign(open, { one, style: mark, indent });
    }
  }
  // 줄글: 음식이 하나 나온 문장과, 다음 음식이 나오기 전까지의 문장은 그 음식의 글이다
  const said = []; let now = null;
  for (const s of [...new Set(talk)].flatMap(t => t.split(/(?<=[.!?])\s/))) {
    const got = prose(s, is).map(make); said.push(...got); if (got.length) now = got.length === 1 ? got[0] : null; if (now && !NEG.test(s)) write(now, s, false);
  }
  // 음식 이름이 나오는 문장은 그 음식의 설명으로도 본다: "호박전은 애호박에 밀가루를 묻혀요"
  for (const s of text.split(/\n|(?<=[.!?])\s/)) for (const d of found) if (d.name.length > 1 && !d.note.length && s.includes(d.name) && /(?:은|는|에|에는)\s/.test(s.slice(s.indexOf(d.name) + d.name.length, s.indexOf(d.name) + d.name.length + 4))) write(d, s, false);
  return { found, said, rest };
}
