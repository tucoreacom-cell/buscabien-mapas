import { expect, test } from "bun:test"
import { pathOf, projector, simplify, type Point } from "./geometry"

test("un anillo cerrado conserva su forma", () => {
  const square: Point[] = [
    [0, 0],
    [5, 0.1],
    [10, 0],
    [10, 10],
    [0, 10],
    [0, 0],
  ]
  const ring = simplify(square, 1)
  expect(ring).toEqual([
    [0, 0],
    [10, 0],
    [10, 10],
    [0, 10],
    [0, 0],
  ])
  expect(pathOf([ring], true)).toBe("M0 0L10 0L10 10L0 10L0 0Z")
})

test("una línea abierta pierde solo los puntos casi alineados", () => {
  expect(
    simplify(
      [
        [0, 0],
        [5, 0.4],
        [10, 0],
        [10, 8],
      ],
      1,
    ),
  ).toEqual([
    [0, 0],
    [10, 0],
    [10, 8],
  ])
})

test("una ciudad larga gira hasta caber a lo ancho del lienzo; una que ya cabe no gira", () => {
  const strip = [
    { lat: 0, lon: 0 },
    { lat: 1, lon: 0 },
    { lat: 1, lon: 0.1 },
    { lat: 0, lon: 0.1 },
  ]
  const spread = (frame: typeof strip) => {
    const points = frame.map(projector(frame, 1800, 600, 0.08))
    return Math.max(...points.map(p => p[0])) - Math.min(...points.map(p => p[0]))
  }
  expect(spread(strip)).toBeGreaterThan(1800 * 0.84 * 0.95) // ocupa el ancho útil, no una tira
  const flat = strip.map(p => ({ lat: p.lon * 0.3, lon: p.lat }))
  const project = projector(flat, 1800, 600, 0.08)
  const [a, b] = [project(flat[0]), project(flat[1])]
  expect(Math.sign(b[0] - a[0])).toBe(1) // sin girar: el este sigue a la derecha
})
