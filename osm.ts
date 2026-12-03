/** Datos de OpenStreetMap: una consulta por ciudad, guardada en la carpeta temporal para no repetirla. */
import { existsSync, readFileSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

export type LatLon = { lat: number; lon: number }
type Member = { type: string; role: string; geometry?: LatLon[] }
export type OsmElement = {
  type: "node" | "way" | "relation"
  id: number
  tags?: Record<string, string>
  members?: Member[]
}

const ENDPOINT = "https://overpass-api.de/api/interpreter"

/** La ciudad por su ID de relación (clave estable, no su nombre) y sus divisiones de esos niveles administrativos. */
const query = (osm: number, levels: number[]) =>
  `[out:json][timeout:180];rel(${osm})->.city;.city map_to_area->.a;(.city;rel(area.a)["boundary"="administrative"]["admin_level"~"^(${levels.join("|")})$"];);out geom;`

export async function download(osm: number, levels: number[]): Promise<OsmElement[]> {
  const file = join(tmpdir(), `buscabien-osm-${osm}-${levels.join("-")}.json`)
  if (!existsSync(file)) {
    const response = await fetch(ENDPOINT, {
      method: "POST",
      body: new URLSearchParams({ data: query(osm, levels) }),
      headers: { "User-Agent": "city-map-generator/1.0" },
    })
    if (!response.ok)
      throw new Error(`Overpass respondió ${response.status}; vuelve a intentarlo en un minuto`)
    writeFileSync(file, await response.text())
  }
  return JSON.parse(readFileSync(file, "utf8")).elements
}

const same = (a: LatLon, b: LatLon) => a.lat === b.lat && a.lon === b.lon

/** Anillos de una relación: OSM la parte en vías sueltas y aquí se unen por sus extremos. */
export function rings(relation: OsmElement): LatLon[][] {
  const pool = (relation.members ?? [])
    .filter(m => m.type === "way" && m.geometry?.length)
    .map(m => [...m.geometry!])
  const result: LatLon[][] = []
  while (pool.length) {
    let ring = pool.shift()!
    while (!same(ring[0], ring.at(-1)!)) {
      const end = ring.at(-1)!
      const next = pool.findIndex(way => same(way[0], end) || same(way.at(-1)!, end))
      if (next < 0) break // anillo abierto: el borde sale del área consultada
      const way = pool.splice(next, 1)[0]
      ring = ring.concat((same(way[0], end) ? way : way.reverse()).slice(1))
    }
    if (ring.length > 3) result.push(ring)
  }
  return result
}
