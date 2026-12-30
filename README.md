# Portfolio de Virginia Busquets

**https://virginiabusquets.github.io**

La bolita de gel sube la escalera, entra al túnel y llega a las cuatro burbujas con los trabajos.

## Cambiar algo

- **Con Claude:** abrí un chat de Claude Code con este repositorio y pedí el cambio («sumá este proyecto», «sacá tal»), con las fotos y el texto.
- **A mano, desde GitHub:** abrí `content/portfolio.json`, tocá el lápiz, cambiá el texto y guardá con **Commit changes**. El sitio se actualiza solo.
- **En tu compu:** instalá [Node](https://nodejs.org) versión 20 o más nueva, abrí una terminal en esta carpeta y corré `npm run ver`. Te da una dirección para la compu y otra para el celu (en el mismo wifi), y cada vez que guardás se actualiza sola.

## Dónde se edita cada cosa

Todo está en **`content/portfolio.json`**. No hace falta tocar la animación.

| Qué | Dónde |
| --- | --- |
| Saludo, invitación y botón | `inicio` |
| Frases del túnel y «Tranqui que ya llegamos» | `tunel`. Lo que va entre [corchetes] sale en negrita |
| Título de las burbujas | `proyectosTitulo` |
| Correo, LinkedIn y CV | `contacto`. El PDF del CV va en `public/media/perfil/`. Lo que dejes en `null` no aparece en el sitio publicado |
| Nombre y color de cada área | `areas` |
| Colores generales | `colores` |
| Velocidades | `tiempos`, en milisegundos. Más grande es más lento |
| Trabajos | `proyectos` |

### Un trabajo

```json
{
  "id": "nombre-sin-espacios",
  "areaId": "branding",
  "titulo": "Nombre que se ve bajo la lámina",
  "orden": 1,
  "estado": "borrador",
  "miniatura": "miniatura.webp",
  "miniaturaAlt": "Descripción de la miniatura",
  "concepto": "Nombre del concepto",
  "bajada": null,
  "portada": "portada.webp",
  "portadaAlt": "Descripción de la portada",
  "tema": { "fondo": "#F3E6EC", "texto": "#4F1D30", "titulo": "#4F1D30", "acento": "#B4778F" },
  "objetivo": "Texto",
  "idea": "Texto",
  "piezas": [
    { "tipo": "imagen", "archivo": "afiche.webp", "alt": "Qué se ve", "pie": null, "tamano": "completa", "proporcion": "4/5" }
  ]
}
```

- **Agregar:** copiá un bloque, cambiale el `id` y poné sus archivos en `public/media/proyectos/ese-id/`.
- **Reordenar:** cambiá `orden`. **Mover de área:** cambiá `areaId`. **Sacar:** borrá el bloque o ponelo en `borrador`.
- **`areaId`:** `redaccion-publicitaria`, `branding`, `social-media` o `ideas-4am`.
- **Tipos de pieza:** `imagen`, `video`, `audio` (con `archivo`), `galeria` (con `archivos`: lista de `{ "archivo", "alt" }`), `texto` (con `contenido`) y `enlace` (con `url` y `contenido`).
- **`tamano`:** `completa` ocupa todo el ancho; `media` arma pares de la misma altura, en el orden en que están escritas.
- **`portada`** es lo primero que se ve después del título y el objetivo: el concept board o el logotipo. `portadaProporcion` (por ejemplo `"16/9"`) evita saltos al cargar. Con `"portadaTamano": "media"` queda al lado del texto.
- **`titulo`** es el título de la lámina y de la ficha. Si escribís `Nombre - De dónde viene`, el nombre va grande y lo que sigue al guion va abajo, más chico. Con cinco trabajos o más en un área, esa segunda parte se ve solo en la ficha.
- **`piezasTitulo`** cambia el título «Piezas» de una ficha, por ejemplo `"Videocaso de la campaña"`.
- **`subtitulo`**, dentro de `areas`, es el texto que va abajo del nombre del área.
- **Fichas de marca:** si completás `conceptoTexto`, el título grande es el nombre de la marca, después va la portada y después `concepto` con ese texto. Ahí no hacen falta `objetivo` ni `idea`.
- **`"formato": "afiche"`** muestra solo la imagen, grande y sin textos. Alcanza con `titulo`, `miniatura`, `portada` y las dos proporciones (`miniaturaProporcion` y `portadaProporcion`).
- **`"portadaEncabezado": true`** pone la portada arriba de todo, a lo ancho, en lugar del título grande. Es para placas que ya traen el título escrito, como la de Mapsound.
- **`tema`** cambia los colores de esa ficha (`titulo` es opcional). Con `"fuente": { "nombre": "…", "archivo": "….woff2", "mayusculas": true }` también la tipografía de los títulos.
- **`sitio`** tiene el título de la pestaña y la descripción. `public/compartir.jpg` es la imagen que aparece al mandar el link.
- **Videos:** hasta 25 MB por archivo.
- **Datos opcionales:** `tipoProyecto`, `aporte` y `creditos` aparecen solo si los completás.
- Quedan cómodos hasta 6 u 8 trabajos por área.

`npm run revisar` avisa si falta un archivo, una descripción o hay una coma mal puesta.

## Cómo se publica

Cada cambio que se guarda en la rama `main` de GitHub actualiza el sitio solo, en uno o dos minutos (`.github/workflows/publicar.yml`). Si algo del contenido está mal, el sitio queda como estaba y GitHub avisa.

- En **Settings → Pages → Source** tiene que estar elegido **GitHub Actions**.
- `"estado": "publicado"` hace visible un trabajo. `"borrador"` lo saca del sitio sin borrarlo.
- `"oculta": true` en una pieza la saca del sitio y la deja en la vista previa.
- El repositorio es público: lo que esté en borrador no sale en el sitio, pero sí se puede ver entrando a GitHub.
- `npm run publicar` arma a mano la misma carpeta, `dist/`, que sirve para cualquier hosting de sitios estáticos.

## Cómo está hecho

`src/js/materiales.js` (vidrio, gel, túnel y luz), `motor.js` (dibuja la escena con WebGL, sin librerías), `guion.js` (cámara y transiciones), `vistas.js` (textos y fichas) y `app.js` (direcciones, historial y foco). Los textos, links y fichas son HTML común encima de la escena. Si el equipo es lento baja la resolución de los efectos; si no hay WebGL, quedan las burbujas simples con los mismos accesos.
