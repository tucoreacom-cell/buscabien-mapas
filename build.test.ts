import { expect, test } from "bun:test"
import { build } from "./build"
import type { OsmElement } from "./osm"

const square = (lat: number, lon: number, size: number) => [
  { lat, lon },
  { lat, lon: lon + size },
  { lat: lat + size, lon: lon + size },
  { lat: lat + size, lon },
  { lat, lon },
]
const area = (
  id: number,
  name: string,
  ring: ReturnType<typeof square>,
  level?: string,
): OsmElement => ({
  type: "relation",
  id,
  tags: { name, ...(level && { admin_level: level }) },
  members: [{ type: "way", role: "outer", geometry: ring }],
})

test("cada zona sale con el slug del sitio: sin el prefijo de OSM y con su alias", () => {
  const map = build(
    "ciudad",
    { osm: 1, zoneLevel: 8, stripName: "^Comuna \\d+ - ", alias: { oriental: "centro-oriental" } },
    [
      area(1, "Ciudad", square(0, 0, 1)),
      area(2, "Comuna 1 - Norte", square(0.5, 0, 0.5), "8"),
      area(3, "Comuna 2 - Oriental", square(0, 0.5, 0.5), "8"),
      area(4, "Vereda", square(0, 0, 0.2), "9"),
    ],
  )
  expect(map.zones.map(z => z.slug)).toEqual(["norte", "centro-oriental"])
  expect(map.zones.every(z => z.d.startsWith("M") && z.box[2] > z.box[0])).toBe(true)
})
