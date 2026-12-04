# Publicar y probar

Una experiencia de MindAR es una carpeta de archivos estáticos: no necesita base de datos ni servidor propio. Solo tiene una exigencia.

## La regla del https

Los navegadores entregan la cámara únicamente a páginas **seguras**:

- direcciones que empiezan con `https://`, o
- `http://localhost` en tu propio computador (para desarrollar).

Por eso **no funciona**:

- abrir `index.html` con doble clic (`file://…`);
- entrar desde el teléfono a `http://192.168.1.20:3000` (la IP de tu computador en la red local): no es https ni localhost.

## Dónde publicarla

Cualquier hosting de archivos estáticos con https sirve. Sube **la carpeta completa**, sin cambiar su estructura.

| Servicio | Cómo | Bueno para |
| --- | --- | --- |
| [Netlify Drop](https://app.netlify.com/drop) | Arrastras la carpeta al navegador y entrega una dirección | Lo más rápido para una prueba o un evento |
| GitHub Pages | Subes la carpeta a un repositorio y activas Pages en *Settings → Pages* | Proyectos que quieres mantener y versionar |
| Cloudflare Pages, Vercel | Conectas un repositorio o subes la carpeta | Sitios con dominio propio y mucho tráfico |
| El hosting de tu sitio | Subes la carpeta por FTP o el administrador de archivos, por ejemplo a `tusitio.cl/ar/` | Tener la experiencia bajo tu propio dominio |

Si la carpeta queda en `tusitio.cl/ar/`, esa es la dirección de la experiencia. Las rutas internas del paquete son relativas, así que funciona en cualquier subcarpeta.

## Probarla en tu computador

Con Node.js, dentro de la carpeta de la experiencia:

```
npx serve
```

y abre `http://localhost:3000`. La cámara del computador funciona porque es `localhost`.

## Probarla en el teléfono antes de publicar

El teléfono necesita una dirección https. Un túnel crea una temporal que apunta a tu computador:

```
npx serve
cloudflared tunnel --url http://localhost:3000
```

[cloudflared](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/) imprime una dirección `https://….trycloudflare.com`: ábrela en el teléfono. Dura mientras el comando esté corriendo. [ngrok](https://ngrok.com) hace lo mismo.

Para desarrollar la biblioteca misma, `npm run dev` levanta un servidor https con certificado autofirmado, accesible desde la red local (el teléfono mostrará una advertencia de certificado que hay que aceptar).

## Llevar a la gente hasta la experiencia

Quien ve tu tarjeta no sabe que tiene realidad aumentada, ni la dirección. Lo habitual:

- **Un código QR** junto a la imagen, con la dirección de la experiencia. Se genera gratis en muchos sitios, y Chrome lo incluye en *Compartir → Código QR*.
- **Una instrucción corta**: "Escanea el QR y apunta la cámara a esta tarjeta".
- No uses el QR **como** imagen objetivo, ni lo pongas dentro de ella: los QR son patrones repetitivos que se siguen mal, y cambiarían la imagen compilada.

## Rendimiento

- **Archivos livianos.** La experiencia tarda en comenzar lo que tarden en bajar sus archivos. Videos en MP4 (H.264) de 720p o menos; modelos `.glb` de pocos megabytes, con texturas de 1024 px o menos.
- **Una imagen a la vez** (`maxTrack: 1`) salvo que de verdad necesites varias simultáneas.
- **Menos imágenes en el `.mind`** hace más rápida la detección.
- En apps de una sola página, llama a `stop()` al salir de la vista AR.

## Solución de problemas

### La cámara no enciende

| Síntoma | Causa | Solución |
| --- | --- | --- |
| Aparece "No se pudo abrir la cámara" o un error de permisos | La página no es https | Publícala con https o usa un túnel |
| | El permiso fue denegado antes | En el candado de la barra de direcciones, permite la cámara y recarga |
| | Otra app está usando la cámara | Cierra videollamadas y otras pestañas con cámara |
| Funciona en Safari pero no dentro de Instagram, Facebook o WhatsApp | Los navegadores internos de algunas apps bloquean la cámara | Indica "Abrir en el navegador" (menú ⋯ de la app) |
| En iPhone no pasa nada al tocar "Comenzar" | iOS anterior a 16.4 | Actualizar iOS |

### La imagen no se detecta

- Revisa su calidad en el [Creador AR](creador.md). Bajo 42 puntos es poco probable que funcione: mira [imagenes-objetivo.md](imagenes-objetivo.md).
- Comprueba que el `.mind` publicado sea el de **esa** imagen. Si cambiaste la imagen, hay que compilar de nuevo.
- Mejora la luz y evita reflejos. Prueba con la imagen completa en cuadro, ocupando buena parte de la pantalla.
- Si la imagen impresa fue recortada o tiene un marco distinto al archivo que compilaste, ya no es la misma imagen.

### El contenido tiembla o se despega

- La imagen tiene pocos puntos de seguimiento ("Contraste para seguirla" bajo en el creador).
- Con código, suaviza más el movimiento bajando `filterMinCF` (por ejemplo `0.0001`) y `filterBeta` (por ejemplo `10`). A cambio, el contenido sigue a la imagen con un poco de retraso.
- Para que no parpadee cuando la detección se pierde un instante, sube `missTolerance` (por ejemplo `10`).

### El video no se reproduce o no suena

- Usa MP4 con códec H.264 y audio AAC. Los `.mov` de iPhone en HEVC y los `.webm` no abren en todos los teléfonos.
- El sonido requiere un toque previo del usuario: no quites la pantalla de inicio del paquete.
- El teléfono puede estar en silencio.

### El modelo 3D no aparece

- Debe ser `.glb`. Ábrelo en [gltf.report](https://gltf.report) para confirmar que es válido.
- Si lo agregaste a mano y no se ve, casi siempre es la escala: un modelo puede medir 100 unidades o 0,01. El componente `ar-model` del paquete lo ajusta solo; con `<a-gltf-model>` hay que probar valores de `scale`.
- Si aparece acostado, gíralo con `rotation="90 0 0"`.

### Pantalla en blanco o nada carga

- Abre la consola del navegador (F12). Un error 404 indica un archivo que no se subió o una ruta mal escrita. Los nombres distinguen mayúsculas de minúsculas en la mayoría de los servidores.
- `targets.mind` debe servirse como archivo binario. Algunos hostings bloquean extensiones desconocidas: si da 404 solo ese archivo, renómbralo a `targets.bin` y cambia la ruta en `index.html`.
- La experiencia carga A-Frame desde `aframe.io`. En redes que lo bloqueen, descarga `aframe.min.js`, ponlo en `lib/` y cambia la etiqueta `<script>`.

### Va lento

- Revisa el peso de videos y modelos.
- En seguimiento de rostro, el primer inicio descarga unos 7 MB (motor y modelo de MediaPipe), que luego quedan en caché.
- Algunos teléfonos usan la CPU para el seguimiento de rostro cuando su gpu entrega resultados inválidos: mira [KnownIssues.md](../KnownIssues.md).

## Depurar en el teléfono

- **Android**: conecta el teléfono por USB, abre `chrome://inspect` en Chrome de escritorio y verás la consola de la página.
- **iPhone**: activa *Ajustes → Safari → Avanzado → Inspector web*, conecta el teléfono a un Mac y usa el menú *Desarrollo* de Safari.
