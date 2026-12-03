/**
 * Genera el mapa del hero de una ciudad desde OpenStreetMap: bun scripts/city-map/generate.ts <ciudad>...
 * Una ciudad es solo su entrada en `cities.json` (la relación de OSM y los niveles de sus zonas), nunca código.
 * Escribe `config/city-maps/<ciudad>.json` y rehace su índice (`index.ts`, el que lee el sitio) con los mapas que
 * haya. Datos © colaboradores de OpenStreetMap (ODbL): el mapa lleva el crédito.
 */
import { readdirSync, writeFileSync } from "node:fs"
import { build, type CityConfig } from "./build"
import cities from "./cities.json"
import { download } from "./osm"

const configs: Record<string, CityConfig> = cities
for (const slug of process.argv.slice(2)) {
  const config = configs[slug]
  if (!config)
    throw new Error(
      `${slug} no está en scripts/city-map/cities.json. Ciudades: ${Object.keys(configs).join(", ")}`,
    )
  const map = build(slug, config, await download(config.osm, config.zoneLevels))
  const json = JSON.stringify(map)
  writeFileSync(`config/city-maps/${slug}.json`, `${json}\n`)
  console.log(
    `${slug}: ${map.zones.length} zonas (${map.zones.map(z => z.slug).join(", ")}), ${(json.length / 1024).toFixed(0)} KB`,
  )
}

const dir = "config/city-maps"
const slugs = readdirSync(dir)
  .filter(file => file.endsWith(".json"))
  .map(file => file.slice(0, -".json".length))
  .sort()
const name = (slug: string) => slug.replace(/-(.)/g, (_, letter: string) => letter.toUpperCase())
writeFileSync(
  `${dir}/index.ts`,
  [
    "// Lo genera scripts/city-map/generate.ts con los mapas de esta carpeta: no se edita a mano.",
    'import type { CityMapData } from "~/lib/city-map"',
    ...slugs.map(slug => `import ${name(slug)} from "./${slug}.json"`),
    "",
    "export const cityMaps: Record<string, CityMapData> = {",
    ...slugs.map(slug => `  ${slug === name(slug) ? slug : `"${slug}": ${name(slug)}`},`),
    "}",
    "",
  ].join("\n"),
)
