const ILE = 22

export const ograniczonyRuch = () =>
  typeof window === 'undefined' || typeof window.matchMedia !== 'function' || window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Rozbija wiersz na cząsteczki, które wpadają do licznika. Czysta ozdoba: poza
 * Reactem, bo wiersz znika w tej samej chwili. Tylko transform i opacity, więc
 * liczy to karta graficzna.
 */
export function rozbij(skad: Element | null | undefined, dokad: Element | null | undefined): void {
  if (!skad || !dokad || ograniczonyRuch() || typeof document.body.animate !== 'function') return
  const a = skad.getBoundingClientRect()
  const b = dokad.getBoundingClientRect()
  const cel = { x: b.left + b.width / 2, y: b.top + b.height / 2 }
  const warstwa = document.createElement('div')
  warstwa.setAttribute('aria-hidden', 'true')
  warstwa.style.cssText = 'position:fixed;inset:0;pointer-events:none;overflow:hidden;z-index:70'
  document.body.append(warstwa)
  const ruchy = Array.from({ length: ILE }, (_, i) => {
    const x = a.left + (a.width * (i + Math.random())) / ILE
    const y = a.top + a.height * Math.random()
    const s = 3 + Math.random() * 4
    const c = document.createElement('i')
    c.style.cssText = `position:absolute;left:0;top:0;width:${s}px;height:${s}px;border-radius:50%;background:${i % 5 ? '#2EE6A6' : '#d9b06a'};box-shadow:0 0 10px currentColor`
    warstwa.append(c)
    const odskok = { x: x + (Math.random() - 0.5) * 90, y: y + (Math.random() - 0.5) * 70 }
    return c.animate(
      [
        { transform: `translate(${x}px, ${y}px) scale(1)`, opacity: 1, easing: 'cubic-bezier(0.1, 0.8, 0.3, 1)' },
        { transform: `translate(${odskok.x}px, ${odskok.y}px) scale(1.3)`, opacity: 1, offset: 0.35, easing: 'cubic-bezier(0.6, 0, 0.9, 0.4)' },
        { transform: `translate(${cel.x}px, ${cel.y}px) scale(0.3)`, opacity: 0.6 },
      ],
      { duration: 620 + Math.random() * 260, fill: 'both' },
    ).finished
  })
  void Promise.allSettled(ruchy).then(() => warstwa.remove())
}
