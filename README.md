# Generador de mapas de ciudad

Convierte las divisiones administrativas de una ciudad en OpenStreetMap en el mapa del hero de [BuscaBien](https://www.buscabien.com): la ciudad entera como una maqueta isométrica y cada zona con su contorno, en un lienzo de 1800 × 600 (3:1).

## Datos y licencia

Datos © colaboradores de OpenStreetMap, bajo la [Open Database License (ODbL)](https://www.openstreetmap.org/copyright). Los contornos que salen de aquí son una base de datos derivada y siguen la misma licencia. Esta carpeta es el método con que BuscaBien los prepara, publicado como pide la cláusula 4.6 de la ODbL.

## Método

1. **Descarga** (`osm.ts`): una consulta a Overpass por ciudad, con el ID de su relación y los niveles administrativos de sus zonas (`cities.json`: `zoneLevels`; `include` deja fuera las divisiones de esos niveles que no son zonas). Las vías de cada relación se unen por sus extremos en anillos; los de la ciudad de menos del 1 % del área del mayor (islas lejanas, que la encogerían en el lienzo) no se dibujan.
2. **Proyección** (`geometry.ts`, `projector`): la longitud se corrige por el coseno de la latitud media; la ciudad gira en pasos de 5° hasta ±90° y se queda en el ángulo en que se ve más grande (otro ángulo gana solo si es un 5 % mayor); después se inclina en vista isométrica 2:1 y se encaja con un margen del 8 %.
3. **Simplificación** (`simplify`): Douglas-Peucker en píxeles del lienzo, 0,7 px para el contorno de la ciudad y 0,5 px para las zonas (`build.ts`).
4. **Salida** (`build.ts`, `pathOf`): trazos SVG con coordenadas enteras. Cada zona lleva el slug de su nombre en OSM, sin el prefijo de `stripName` o cambiado por su `alias`, y su caja `[x0, y0, x1, y1]`.

## Uso

Con [Bun](https://bun.sh), desde la raíz del proyecto de BuscaBien: `bun scripts/city-map/generate.ts bogota`. Escribe `config/city-maps/<ciudad>.json` con la forma `{ slug, width, height, land, zones: [{ slug, d, box }] }` (el tipo `CityMapData` de `lib/city-map.ts`) y rehace el índice que lee el sitio. Pruebas: `bun test scripts/city-map`.
