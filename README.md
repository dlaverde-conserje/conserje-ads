# El Conserje · Creador de anuncios

App web interna de la agencia El Conserje para crear anuncios estáticos (formatos de Meta 1:1, 4:5 y 9:16) con Nano Banana 3 y otros modelos vía [OpenRouter](https://openrouter.ai).

Estado: **base del prototipo** (paso 1 del plan). Incluye acceso con contraseña compartida, generación de un anuncio a partir de un brief y separación del anuncio en capas (beta).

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
- `src/app/api/layers`: separa un anuncio en capas PNG transparentes.

## Prueba técnica de Nano Banana 3 (2026-12-12)

Llamadas reales a `google/gemini-nano-banana-3` por OpenRouter:

- **Generación**: funciona, también con `image_config.aspect_ratio` (4:5 devolvió 895×1120). ~US$0,04 por imagen.
- **Capas**: funciona. Pidiendo por prompt "decompose into layers…", devolvió 5 imágenes: el fondo con los objetos borrados y rellenado, y una PNG transparente a lienzo completo por cada elemento (taza, titular, logo, botón). ~US$0,18 por separación.
- **Segmentación de objetos**: las cajas (`box_2d`) que devuelve como JSON son precisas, pero las máscaras en base64 dentro del texto salieron corruptas en la mitad de los objetos. Para seleccionar objetos conviene usar las capas (que ya traen la máscara en el canal alfa) y las cajas solo como apoyo.

Conclusión: no hace falta una clave de Google AI Studio por ahora; OpenRouter basta.

**Pendiente**: las capas pesan varios MB en base64 y Vercel limita las respuestas de funciones a ~4,5 MB. En el paso del editor hay que guardar las imágenes en un almacenamiento (p. ej. Vercel Blob) y devolver URLs.
