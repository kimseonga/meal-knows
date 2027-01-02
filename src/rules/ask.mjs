// AI에게 물어볼 문장을 만든다
import { label } from './allergy.mjs';
import { josa } from './text.mjs';

export const ASK_FIRST = '위에서 못 먹는 것을 누르면 AI에게 물어볼 말을 적어 드려요.'; // 질문 화면에서 아직 고른 것이 없을 때
export const names = no => [...no].map(label).join(', ');
export const cannot = no => [...no].every(k => typeof k === 'number') ? `${names(no)} 알레르기가 있어.` : `${josa(names(no), '을', '를')} 못 먹어.`;
export const askFor = (topic, no) => no.size ? `${cannot(no)} ${josa(names(no), '이', '가')} 안 들어간 ${topic.name} 추천해 줘.` : topic.question;
export const askCook = (dish, no) => no.size ? `${cannot(no)} ${josa(names(no), '을', '를')} 넣지 않고 ${dish} 만드는 법 알려 줘. 양념에 든 재료도 확인해 줘.` : `${dish} 만드는 법 알려 줘.`;

// 급식의 음식과 묻는 물건이 다른 질문은 견주지 않는다(스파게티와 파스타 소스, 샐러드와 드레싱, 빵과 케이크, 섞여 있는 냉동식품). 답이 적은 질문도 뺀다
const UNLIKE = ['pasta-sauce', 'salad-dressing', 'bread', 'frozen-food'], ENOUGH = 30;
// 떨어진 음식 가운데 AI에게 추천을 물은 질문이 있는 것. 알레르기를 가장 적게 말한 질문을 고른다
export const topicFor = (fell, topics) => Object.entries(topics).filter(([page, t]) => t.answers >= ENOUGH && !UNLIKE.includes(page) && fell.some(i => t.kinds.includes(i[2]))).sort(([, a], [, b]) => a.allergy / a.answers - b.allergy / b.answers)[0] ?? null;
export const pageOf = page => page === 'kimchi' ? 'kimchi.html' : `ask-${page}.html`;
