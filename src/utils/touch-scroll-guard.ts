// كبح النقر بعد سحب لمسي (3.1.9): وصف محمد «عندما اريد التمرير يضغط
// على الصف ولا يمرر». سحب عمودي يمرّر دائماً ولا يفعّل الصف/البطاقة،
// وضغطة قصيرة بلا حركة تفعّله كالمعتاد.
export const DRAG_THRESHOLD_PX = 10;

export function isDrag(startX: number, startY: number, x: number, y: number): boolean {
  return Math.hypot(x - startX, y - startY) > DRAG_THRESHOLD_PX;
}

let installed = false;
export function installTouchScrollGuard(doc: Document = document): void {
  if (installed) return;
  installed = true;
  let startX = 0, startY = 0, dragging = false, suppressUntil = 0;
  const point = (e: Event): { x: number; y: number } | null => {
    const t = (e as TouchEvent).touches?.[0] || (e as TouchEvent).changedTouches?.[0];
    if (t) return { x: t.clientX, y: t.clientY };
    const p = e as PointerEvent;
    return typeof p.clientX === 'number' ? { x: p.clientX, y: p.clientY } : null;
  };
  const begin = (e: Event) => { const p = point(e); if (p) { startX = p.x; startY = p.y; dragging = false; } };
  const move = (e: Event) => { const p = point(e); if (p && isDrag(startX, startY, p.x, p.y)) dragging = true; };
  const end = () => { if (dragging) suppressUntil = Date.now() + 400; dragging = false; };
  doc.addEventListener('touchstart', begin, { capture: true, passive: true });
  doc.addEventListener('touchmove', move, { capture: true, passive: true });
  doc.addEventListener('touchend', end, { capture: true, passive: true });
  doc.addEventListener('pointerdown', begin, { capture: true, passive: true });
  doc.addEventListener('pointermove', move, { capture: true, passive: true });
  doc.addEventListener('pointerup', end, { capture: true, passive: true });
  doc.addEventListener('click', (e) => {
    if (Date.now() < suppressUntil) { e.preventDefault(); e.stopPropagation(); suppressUntil = 0; }
  }, { capture: true });
}
