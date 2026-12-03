/**
 * Arma el mapa de una ciudad (`CityMapData`) con sus divisiones de OpenStreetMap, en vista isométrica y en el
 * lienzo 3:1 del hero. Cada zona queda con el slug del sitio: el nombre de OSM sin el prefijo que se le quite,
 * pasado a slug, o su alias cuando el sitio la llama distinto.
 */
import type { CityMapData, ZoneShape } from "~/lib/city-map"
import { pathOf, projector, simplify } from "./geometry"
import { rings, type LatLon, type OsmElement } from "./osm"

export type CityConfig = {
  osm: number
  zoneLevel: number
  /** Prefijo que OSM pone al nombre de cada zona (por ejemplo, `^Localidad `). */
  stripName?: string
  /** Nombre de OSM pasado a slug → slug del sitio, cuando no coinciden. */
  alias?: Record<string, string>
}

const WIDTH = 1800 // lienzo 3:1 del hero (lib/portal-image.ts)
const HEIGHT = 600
const MARGIN = 0.08 // deja sitio al grosor de la losa y a su sombra

export const slugify = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")

export function build(slug: string, config: CityConfig, elements: OsmElement[]): CityMapData {
  const city = elements.find(e => e.type === "relation" && e.id === config.osm)
  if (!city) throw new Error(`OSM no devolvió la relación ${config.osm} de ${slug}`)
  const strip = new RegExp(config.stripName ?? "^$")
  const areas = elements
    .filter(
      e =>
        e.type === "relation" &&
        e.id !== config.osm &&
        e.tags?.admin_level === String(config.zoneLevel),
    )
    .map(e => {
      const key = slugify((e.tags?.name ?? "").replace(strip, ""))
      return { slug: config.alias?.[key] ?? key, rings: rings(e) }
    })
    .filter(z => z.slug && z.rings.length)

  // Cabe la ciudad entera, con sus zonas rurales: `projector` la gira hasta que quepa.
  const cityRings = rings(city)
  const project = projector(cityRings.flat(), WIDTH, HEIGHT, MARGIN)
  const toPixels = (lines: LatLon[][], tolerance: number) =>
    lines.map(l => simplify(l.map(project), tolerance))

  const zones = areas.map((z): ZoneShape => {
    // Con detalle para verse nítida con la cámara cerca (hasta 6 veces, `camera`).
    const shape = toPixels(z.rings, 0.5)
    const xs = shape.flat().map(p => p[0])
    const ys = shape.flat().map(p => p[1])
    const box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)].map(Math.round)
    return { slug: z.slug, d: pathOf(shape, true), box }
  })
  return { slug, width: WIDTH, height: HEIGHT, land: pathOf(toPixels(cityRings, 0.7), true), zones }
}
