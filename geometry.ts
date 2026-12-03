/** Proyección a píxeles del lienzo, simplificación y trazos SVG. */
import type { LatLon } from "./osm"

export type Point = [number, number]
/**
 * Vista isométrica (2:1) encajada en el lienzo: la ciudad se ve en diagonal, como una maqueta. `frame`: los
 * puntos que deben caber. Antes de inclinarla, la maqueta gira (como girar la mesa) hasta el ángulo en que se ve
 * más grande, así cualquier forma, alargada o ancha, cabe entera en el hero 3:1 sin ajustes por ciudad. A la
 * escala de una ciudad basta corregir la longitud.
 */
export function projector(frame: LatLon[], width: number, height: number, margin: number) {
  const k = Math.cos((frame.reduce((sum, p) => sum + p.lat, 0) / frame.length) * (Math.PI / 180))
  const view = (degrees: number) => {
    const [cos, sin] = [Math.cos((degrees * Math.PI) / 180), Math.sin((degrees * Math.PI) / 180)]
    const tilt = (p: LatLon): Point => {
      const [x, y] = [p.lon * k * cos - p.lat * sin, p.lon * k * sin + p.lat * cos]
      return [x + y, (x - y) / 2]
    }
    const points = frame.map(tilt)
    const [x0, x1] = [Math.min(...points.map(p => p[0])), Math.max(...points.map(p => p[0]))]
    const [y0, y1] = [Math.min(...points.map(p => p[1])), Math.max(...points.map(p => p[1]))]
    const scale = Math.min(
      (width * (1 - 2 * margin)) / (x1 - x0),
      (height * (1 - 2 * margin)) / (y1 - y0),
    )
    return { tilt, scale, center: [(x0 + x1) / 2, (y0 + y1) / 2] }
  }
  // De la vista sin girar hacia afuera (±90° basta: media vuelta da el mismo tamaño); otra gana solo si se ve
  // un 5 % más grande, para no girar una ciudad que ya cabía.
  const turns = Array.from({ length: 36 }, (_, i) => (i % 2 ? -1 : 1) * Math.ceil(i / 2) * 5)
  const best = turns
    .map(view)
    .reduce((kept, next) => (next.scale > kept.scale * 1.05 ? next : kept))
  return (p: LatLon): Point => {
    const [x, y] = best.tilt(p)
    return [
      (x - best.center[0]) * best.scale + width / 2,
      (y - best.center[1]) * best.scale + height / 2,
    ]
  }
}

/** Área de un anillo en grados², solo para compararlo con otros (fórmula del cordón). */
export function ringArea(ring: LatLon[]): number {
  let sum = 0
  for (let i = 0; i < ring.length - 1; i++)
    sum += ring[i].lon * ring[i + 1].lat - ring[i + 1].lon * ring[i].lat
  return Math.abs(sum / 2)
}

/** Douglas-Peucker: quita los puntos que se apartan menos de `tolerance` píxeles de la línea. */
export function simplify(points: Point[], tolerance: number): Point[] {
  if (points.length < 3) return points
  const [a, b] = [points[0], points.at(-1)!]
  if (a[0] === b[0] && a[1] === b[1]) {
    // Anillo cerrado: sin línea de referencia; se parte en el punto más lejano del inicio.
    const split = points.reduce(
      (far, p, i) =>
        Math.hypot(p[0] - a[0], p[1] - a[1]) >
        Math.hypot(points[far][0] - a[0], points[far][1] - a[1])
          ? i
          : far,
      0,
    )
    if (split === 0) return [a]
    return [
      ...simplify(points.slice(0, split + 1), tolerance).slice(0, -1),
      ...simplify(points.slice(split), tolerance),
    ]
  }
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]]
  const length = Math.hypot(dx, dy) || 1
  let far = 0
  let index = 0
  for (let i = 1; i < points.length - 1; i++) {
    const d = Math.abs(dy * points[i][0] - dx * points[i][1] + b[0] * a[1] - b[1] * a[0]) / length
    if (d > far) [far, index] = [d, i]
  }
  if (far <= tolerance) return [a, b]
  return [
    ...simplify(points.slice(0, index + 1), tolerance).slice(0, -1),
    ...simplify(points.slice(index), tolerance),
  ]
}

/** Trazo SVG con coordenadas enteras; `closed` cierra cada anillo. */
export function pathOf(lines: Point[][], closed: boolean): string {
  return lines
    .map(line => line.map(([x, y]) => [Math.round(x), Math.round(y)]))
    .map(line =>
      line.filter((p, i) => i === 0 || p[0] !== line[i - 1][0] || p[1] !== line[i - 1][1]),
    )
    .filter(line => line.length > (closed ? 2 : 1))
    .map(line => `M${line.map(p => p.join(" ")).join("L")}${closed ? "Z" : ""}`)
    .join("")
}
