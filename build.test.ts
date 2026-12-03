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
    { osm: 1, zoneLevels: [8], stripName: "^Comuna \\d+ - ", alias: { oriental: "centro-oriental" } },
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

test("las zonas pueden venir de varios niveles y solo cuentan las que pasan el filtro de nombre", () => {
  const map = build("ciudad", { osm: 1, zoneLevels: [8, 7], include: "^(?!Perímetro)" }, [
    area(1, "Ciudad", square(0, 0, 1)),
    area(2, "Norte", square(0.5, 0, 0.5), "8"),
    area(3, "Santa Elena", square(0, 0.5, 0.5), "7"),
    area(4, "Perímetro Urbano", square(0, 0, 0.6), "7"),
    area(5, "Barrio", square(0, 0, 0.2), "9"),
  ])
  expect(map.zones.map(z => z.slug)).toEqual(["norte", "santa-elena"])
})

test("una isla lejana y diminuta no encoge la ciudad: no se dibuja", () => {
  const city: OsmElement = {
    type: "relation",
    id: 1,
    members: [
      { type: "way", role: "outer", geometry: square(0, 0, 1) },
      { type: "way", role: "outer", geometry: square(-5, -5, 0.05) },
    ],
  }
  expect(build("ciudad", { osm: 1, zoneLevels: [8] }, [city]).land.match(/M/g)).toHaveLength(1)
})
