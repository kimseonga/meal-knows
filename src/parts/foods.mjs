// 음식 그림. 종류마다 img/{종류}.webp 한 장이고, 화면에 나올 때만 받는다
// 그림에 눈에 띄게 보이는 재료(1 달걀, 2 우유, 8 게, 10 돼지고기, 12 토마토, 15 닭고기, 16 쇠고기). 급식표에 이 가운데 하나도 없으면 그 재료가 없는 {종류}_plain.webp를 쓴다
export const SHOWN = { bibimbap: [1], noodle: [1], gimbap: [1], fruitsalad: [1, 2], salad: [12], seafoodsoup: [8], clearsoup: [10, 15, 16], redsoup: [10, 15, 16], whitebroth: [10, 16] };
const SAME = { noodlesoup: 'noodle' }; // 그림을 함께 쓰는 종류
export const pictureOf = (type, marks) => { const kind = SAME[type] ?? type; return marks && SHOWN[kind] && !SHOWN[kind].some(k => marks.includes(k)) ? kind + '_plain' : kind; };
// 그림이 없는 종류(name_자리)는 칸에 이름만 크게 보여 준다
export const noPicture = kind => kind.startsWith('name_');
export const picture = (kind, marks) => noPicture(kind) ? '' : `<img src="img/${pictureOf(kind, marks)}.webp" width="200" height="144" alt="">`;

// 그림을 못 받으면 한 번 더 받아 보고, 그래도 안 되면 그림을 빼고 음식 이름을 크게 보여 준다
export function watchPictures(root) {
  const failed = img => { if (img.dataset.again) { img.parentElement.classList.add('nopic'); img.remove(); } else { img.dataset.again = 1; setTimeout(() => { img.src = img.src.split('?')[0] + '?again'; }, 600); } };
  root.addEventListener('error', e => { if (e.target.tagName === 'IMG') failed(e.target); }, true);
  for (const img of root.querySelectorAll('img')) if (img.complete && !img.naturalWidth) failed(img);
}
