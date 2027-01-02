// 글을 복사한다. 새 방법이 막힌 곳(카카오톡 안에서 열린 창, 오래된 휴대폰, http 주소)이 있어 예전 방법도 함께 쓴다.
// 사파리는 누른 순간이 지나면 둘 다 막으므로 기다리지 않고 한꺼번에 부른다. 하나라도 됐으면 true
export async function copyText(text) {
  const now = Promise.race([(async () => { await navigator.clipboard.writeText(text); return true; })(), new Promise(done => setTimeout(done, 1000, false))]).catch(() => false);
  return old(text) || now;
}
function old(text) {
  const box = document.createElement('textarea'), had = document.activeElement;
  box.value = text; box.readOnly = true; box.style.cssText = 'position:fixed;top:0;left:0;opacity:0;font-size:16px'; document.body.append(box);
  try { box.focus({ preventScroll: true }); box.setSelectionRange(0, text.length); return document.execCommand('copy'); } catch { return false; } finally { box.remove(); had?.focus?.({ preventScroll: true }); }
}

// 휴대폰은 보내기 창을 열고, 창이 없거나 안 열리면 복사한다. 복사도 막히면 글을 보여 주어 직접 복사하게 한다. 돌려주는 것은 버튼 아래에 보여 줄 말
export async function share(text) {
  if (navigator.share && matchMedia('(pointer:coarse)').matches) try { await navigator.share({ text }); return ''; } catch (e) { if (e.name === 'AbortError') return ''; }
  return await copyText(text) ? '복사했어요. 카카오톡이나 메모에 붙여 넣으세요.' : `자동으로 복사하지 못했어요. 아래 글을 길게 눌러 복사해 주세요.\n${text}`;
}
