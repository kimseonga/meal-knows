// 급식판과 그 아래 바닥. 떨어진 음식은 바닥에 남는다
import { noPicture, picture } from './foods.mjs';
import { mostly, SPACES } from '../rules/serve.mjs';
import { esc, nameTag } from '../rules/text.mjs';

export const art = ({ name, kind = 'name_side', marks }) => noPicture(kind) ? `<b class="word">${esc(name)}</b>` : picture(kind, Array.isArray(marks) ? marks : mostly(marks));
const PLACES = [50, 30, 70, 14, 86, 41, 60], TURNS = [-14, 11, -7, 19, -21, 8, 15];
const floor = fell => `<ul class="floor" aria-label="떨어진 음식">${fell.length ? fell.map((f, i) => `<li data-fell="${i}" style="left:${PLACES[i % 7]}%;rotate:${TURNS[i % 7]}deg">${art(f)}</li>`).join('') : '<li class="empty">못 먹는 음식은 여기로 떨어져요</li>'}</ul>`;
export const table = (tray, fell) => `<div class="table">${tray}${floor(fell)}</div>`;

// 직접 담는 급식판의 칸. 담은 음식을 누르면 덜어 낸다
const well = (f, i) => `<li class="cell well${f?.look ? ' some' : ''}">${f ? `<button data-off="${i}"${f.kind && !noPicture(f.kind) ? '' : ' class="nopic"'} aria-label="${esc(f.name)} 덜어 내기">${f.kind && !noPicture(f.kind) ? art(f) : ''}${nameTag(f.name)}</button>${f.look ? '<strong>살펴보세요</strong>' : ''}` : ''}</li>`;
export const wells = plate => `<ul class="tray n${SPACES}" aria-label="급식판">${plate.map(well).join('')}</ul>`;
// 담을 음식 줄과 직접 적는 칸
export const line = list => `<div class="line" role="group" aria-label="담을 음식">${list.map(f => `<button data-food="${esc(f.name)}">${art(f)}<b>${esc(f.name)}</b></button>`).join('')}</div>
<form data-do="food"><input name="food" placeholder="다른 음식 적기" aria-label="다른 음식 적기" autocomplete="off" enterkeyhint="done" maxlength="40"><button>담기</button></form>`;
