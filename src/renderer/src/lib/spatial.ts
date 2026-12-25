export type Box = Pick<DOMRect, 'x' | 'y' | 'width' | 'height'>

export const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1]
}

export function nearest(from: Box, boxes: Box[], [dx, dy]: [number, number]): number {
  let best = -1
  let bestScore = Infinity
  boxes.forEach((to, i) => {
    const gap = dx
      ? dx > 0
        ? to.x - (from.x + from.width)
        : from.x - (to.x + to.width)
      : dy > 0
        ? to.y - (from.y + from.height)
        : from.y - (to.y + to.height)
    if (gap < 0) return
    const aside = dx
      ? Math.abs(to.y + to.height / 2 - (from.y + from.height / 2))
      : Math.abs(to.x + to.width / 2 - (from.x + from.width / 2))
    const score = gap + aside * 2
    if (score < bestScore) {
      bestScore = score
      best = i
    }
  })
  return best
}
