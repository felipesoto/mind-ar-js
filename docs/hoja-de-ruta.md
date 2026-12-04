# Hoja de ruta: mejoras propuestas

Qué se hizo en esta ronda y qué conviene hacer después, ordenado por cuánto ayuda a que cualquiera pueda crear una experiencia. El esfuerzo es una estimación gruesa: **bajo** (horas), **medio** (días), **alto** (semanas).

## Hecho

- **Creador AR** (`studio/`): subir imágenes, medir su calidad, ubicar contenido (imagen, video, modelo 3D, texto, botón con enlace), probar con cámara simulada o real y descargar un paquete listo para publicar. Sin servidor: todo ocurre en el navegador.
- **Documentación en español** (`docs/`): guía rápida, creador, imágenes objetivo, integración con código y publicación.
- **Prueba automática del creador** (`testing/e2e/pages/studio.html`): recorre el flujo completo en navegadores reales y valida el paquete descargado.
- **Compilador más robusto**:
  - ya no se pausa cuando la pestaña queda en segundo plano (esperaba un `requestAnimationFrame` que ahí no llega);
  - un error al compilar rechaza la promesa en vez de dejarla pendiente para siempre;
  - cada compilación dejaba un *web worker* sin cerrar.

## Creador AR

| # | Mejora | Por qué | Esfuerzo |
| --- | --- | --- | --- |
| 1 | **Guardar y reabrir proyectos** (autoguardado en IndexedDB; abrir un `.zip` ya descargado) | Hoy recargar la página pierde el trabajo, y un paquete publicado no se puede seguir editando | Medio |
| 2 | **Código QR y hoja imprimible** en el paso de descarga: la imagen, el QR con la dirección y una instrucción | Es lo que falta entre "tengo la carpeta" y "la gente la usa" | Bajo |
| 3 | **Plantillas de inicio**: tarjeta de presentación (foto + botones de contacto), afiche con video, catálogo con modelo 3D | Partir de un ejemplo que funciona es más fácil que partir de cero | Bajo |
| 4 | **Vista 3D en el editor** en lugar de la vista desde arriba, mostrando el modelo real y con controles para moverlo | Hoy un modelo 3D es un recuadro hasta llegar a "Probar" | Alto |
| 5 | **Efectos de rostro** como segundo modo: lentes, sombreros, máscaras | La biblioteca ya lo hace; solo se puede usar con código | Medio |
| 6 | **Animaciones y sonido**: aparición con escala o desvanecido, audio al encontrar la imagen | Da vida a contenido estático sin exigir un video | Bajo |
| 7 | **Captura de foto** dentro de la experiencia, con botón para compartir | Es lo que la gente quiere hacer con un efecto AR | Medio |
| 8 | **Paquete sin dependencias externas**: incluir A-Frame en `lib/` | Hoy la experiencia depende de que `aframe.io` responda | Bajo |
| 9 | **Publicar en un clic** (Netlify o GitHub Pages con el token del usuario) | Subir archivos a un hosting es el paso donde más gente se detiene | Medio |
| 10 | **Interfaz en inglés** y textos de la experiencia traducibles | El proyecto original tiene una comunidad en inglés | Bajo |
| 11 | **Conteo de usos opcional**: avisar a una dirección configurable cuando se encuentra una imagen | Saber si una campaña impresa se usa | Bajo |

## Biblioteca

| # | Mejora | Por qué | Esfuerzo |
| --- | --- | --- | --- |
| 1 | **Publicar en npm y en GitHub Releases** | Es el mayor freno para un proyecto nuevo: hoy hay que clonar y compilar. Publicada, basta `npm install` o una etiqueta `<script>` a un CDN | Bajo |
| 2 | **Tipos de TypeScript** (`.d.ts`) para `MindARThree`, `Controller` y `Compiler` | Autocompletado y errores antes de ejecutar | Bajo |
| 3 | **Misma API en A-Frame y three.js** para imágenes: `switchCamera()`, elegir cámara por `deviceId`, `start()` que devuelva una promesa y `arError` con el error real | Hoy A-Frame siempre pide la cámara trasera y solo informa `VIDEO_FAIL` o `START_FAIL` | Bajo |
| 4 | **Resolución de cámara configurable** | Se pide la cámara sin tamaño y el navegador suele entregar 640 × 480: el video de fondo se ve borroso en pantallas actuales. Se puede mostrar en alta resolución y procesar a escala reducida | Medio |
| 5 | **`.mind` comprimido** (formato v3 con deflate nativo, leyendo también el v2) | Guarda píxeles sin comprimir. Con gzip, `card.mind` baja de 257 kB a 61 kB y `raccoon.mind` de 753 kB a 357 kB, y los hostings no comprimen extensiones que no conocen | Bajo |
| 6 | **Compilador más rápido y cancelable**: reutilizar el detector entre escalas (pendiente anotado en el código), compilar por imagen y unir, `AbortSignal` | Agregar una imagen a un proyecto no debería recompilar las demás. El creador ya lo hace por fuera, asignando `compiler.data` | Medio |
| 7 | **Análisis de calidad dentro de la biblioteca** (`Compiler.analyze()`), hoy en `studio/js/targets.js` | Para usarlo en Node.js y rechazar imágenes débiles en un proceso automático | Bajo |
| 8 | **Seguimiento más firme**: mantener el contenido unos instantes con la última posición y el giroscopio cuando la imagen se pierde; ajustes predefinidos de suavizado ("estable", "rápido") | El parpadeo al perder la imagen es la queja más común en AR sobre imágenes | Alto |
| 9 | **Manos y cuerpo** con MediaPipe Tasks, reutilizando la infraestructura del rostro | Está en la hoja de ruta original del proyecto | Alto |
| 10 | **Textos de la interfaz incluida traducibles** (la pantalla de compatibilidad está en inglés) | Experiencias para público que no lee inglés | Bajo |
| 11 | **Componentes listos**: `<MindARImage>` para React y un *web component* | Evita reescribir el ciclo `start()` / `stop()` en cada proyecto | Medio |

## Proyecto

| # | Mejora | Por qué | Esfuerzo |
| --- | --- | --- | --- |
| 1 | **Integración continua** (GitHub Actions): build, pruebas unitarias y e2e en cada cambio | Las pruebas existen, pero solo corren a mano | Bajo |
| 2 | **Publicar el creador en GitHub Pages** en cada cambio de `master` (`npm run build:studio`) | Una dirección pública que cualquiera puede usar sin instalar nada | Bajo |
| 3 | **Quitar la etiqueta de orientación de `card.png`** | El archivo de ejemplo lleva una orientación EXIF: los navegadores actuales lo muestran girado 90°, distinto de como fue compilado `card.mind`. El creador usa una copia corregida (`studio/ejemplos/tarjeta.png`) | Bajo |
| 4 | **Limpieza**: `custom_tfjs/` y `custom_tfjs_config.json` no participan del build; las páginas de `testing/*.html` son anteriores a las pruebas e2e | Menos código que mantener y entender | Bajo |
| 5 | **Reemplazar `examples/image-tracking/compile.html`** por un enlace al creador | Hace lo mismo con menos funciones y depende de un CDN | Bajo |

## Orden sugerido

1. Publicar en npm y dejar el creador en una dirección pública (biblioteca 1, proyecto 1 y 2): quita la instalación del camino.
2. Guardar proyectos, QR e inclusión de A-Frame en el paquete (creador 1, 2 y 8): cierran el flujo de punta a punta.
3. `.mind` comprimido y resolución de cámara (biblioteca 4 y 5): mejoras que nota quien usa la experiencia.
4. Efectos de rostro y vista 3D en el creador.
