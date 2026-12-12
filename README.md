# El Conserje · Creador de anuncios

App web interna de la agencia El Conserje para crear anuncios estáticos (formatos de Meta 1:1, 4:5 y 9:16) con Nano Banana 3 y otros modelos vía [OpenRouter](https://openrouter.ai).

Estado: prototipo. Incluye acceso con contraseña compartida, generación de un anuncio a partir de un brief, separación en capas y edición de cada capa con texto o voz.

## Variables de entorno

| Variable | Para qué |
| --- | --- |
| `OPENROUTER_API_KEY` | Clave de OpenRouter. Solo se lee en el servidor; nunca va en el código. |
| `TEAM_PASSWORD` | Contraseña compartida del equipo para entrar. |
| `SESSION_SECRET` | Secreto aleatorio (32+ caracteres) para firmar la cookie de sesión. `openssl rand -base64 32` |

Copia `.env.example` a `.env.local` para desarrollo local.

## Desarrollo

```bash
npm install
npm run dev   # http://localhost:3000
```

## Despliegue en Vercel

1. Importa el repo en Vercel (framework: Next.js, sin cambios de build).
2. En *Settings → Environment Variables* agrega las tres variables de arriba.
3. Despliega. Las rutas de generación usan `maxDuration` de 120–180 s; en el plan Hobby el máximo puede ser menor, revisa el límite de tu plan.

## Estructura

- `src/proxy.ts`: exige sesión en todas las rutas salvo `/login` y `/api/login`.
- `src/lib/auth.ts`: cookie firmada con HMAC y comparación de contraseña en tiempo constante.
- `src/lib/openrouter.ts`: cliente de OpenRouter (`generateAd`, `decomposeLayers`).
- `src/app/api/generate`: genera un anuncio (brief + formato).
- `src/app/api/layers`: separa un anuncio en capas PNG transparentes y ubica cada una en el anuncio.
- `src/app/api/edit-layer`: edita una sola capa con un prompt.
- `src/lib/canvas.ts`: en el navegador, recoloca cada capa en su caja y recompone el anuncio.

## Editor de capas

1. *Separar en capas para editar*: Nano Banana 3 devuelve el fondo y una PNG transparente por elemento. Como suele cambiar la escala y posición de cada elemento, una segunda llamada barata (`google/gemini-3.8-flash`, ~US$0,01) da la caja de cada capa en el anuncio original y el navegador la devuelve a su sitio.
2. Toca una capa, escribe o dicta (botón *Voz*, usa el dictado del navegador: Chrome, Edge o Safari) el cambio y *Aplicar cambio*. Solo esa capa se regenera (~US$0,04) y se vuelve a encajar en su caja.
3. *Ocultar/Mostrar* y *Deshacer* por capa. *Descargar* baja el anuncio recompuesto.

## Prueba técnica de Nano Banana 3 (2026-12-12)

Llamadas reales a `google/gemini-nano-banana-3` por OpenRouter:

- **Generación**: funciona, también con `image_config.aspect_ratio` (4:5 devolvió 895×1120). ~US$0,04 por imagen.
- **Capas**: funciona. Pidiendo por prompt "decompose into layers…", devolvió 5 imágenes: el fondo con los objetos borrados y rellenado, y una PNG transparente a lienzo completo por cada elemento (taza, titular, logo, botón). ~US$0,18 por separación.
- **Segmentación de objetos**: las cajas (`box_2d`) que devuelve como JSON son precisas, pero las máscaras en base64 dentro del texto salieron corruptas en la mitad de los objetos. Para seleccionar objetos conviene usar las capas (que ya traen la máscara en el canal alfa) y las cajas solo como apoyo.

Conclusión: no hace falta una clave de Google AI Studio por ahora; OpenRouter basta.

**Pendiente**: las capas pesan varios MB en base64 y Vercel limita las respuestas de funciones a ~4,5 MB. En el paso del editor hay que guardar las imágenes en un almacenamiento (p. ej. Vercel Blob) y devolver URLs.
