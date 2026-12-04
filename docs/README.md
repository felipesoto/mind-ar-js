# Documentación de MindAR

MindAR muestra contenido digital (video, modelos 3D, texto, enlaces) sobre una imagen impresa o sobre un rostro, usando solo la cámara y el navegador del teléfono. No hay que instalar ninguna app.

Hay dos formas de usarlo. Elige la tuya:

| Quiero… | Camino | Guía |
| --- | --- | --- |
| Crear una experiencia sin programar | El **Creador AR**: subes la imagen, le pones contenido y descargas una carpeta lista para publicar | [creador.md](creador.md) |
| Integrar AR en mi propio sitio o app | La **biblioteca**, con A-Frame (HTML) o three.js (JavaScript) | [integracion.md](integracion.md) |

Y para cualquiera de los dos caminos:

- [imagenes-objetivo.md](imagenes-objetivo.md): cómo elegir una imagen que la cámara reconozca bien.
- [publicar.md](publicar.md): dónde subir la experiencia, cómo probarla en el teléfono y qué hacer si algo falla.
- [hoja-de-ruta.md](hoja-de-ruta.md): mejoras propuestas para el proyecto.

## Tu primera experiencia en 5 minutos

Necesitas [Node.js](https://nodejs.org) 20.19 o superior y este repositorio.

```
npm install
npm run build
npm run studio
```

Abre `http://localhost:8090/studio/` y sigue los cuatro pasos:

1. **Imágenes.** Suelta la imagen de tu tarjeta (o usa la tarjeta de ejemplo). En unos segundos verás su calidad y los puntos que usará la cámara.
2. **Contenido.** Agrega una imagen, un video, un modelo 3D, un texto o un botón con enlace, y arrástralo donde lo quieras.
3. **Probar.** La vista previa usa una cámara simulada: no necesitas imprimir nada ni tener cámara.
4. **Descargar.** Obtienes un `.zip` con todo. Súbelo a un hosting con https y ábrelo en el teléfono.

## Qué necesita quien la usa

- Un teléfono o computador con cámara.
- Un navegador de 2023 en adelante: Safari / iOS 16.4+, Chrome o Edge 111+, Firefox 114+.
- Que la página esté publicada con **https**. Los navegadores no entregan la cámara a páginas sin https (la única excepción es `localhost`, para desarrollar).

## Conceptos en una línea

- **Imagen objetivo** (*target*): la imagen que la cámara debe reconocer. Una tarjeta, un afiche, una etiqueta.
- **Archivo `.mind`**: las imágenes objetivo ya analizadas ("compiladas"). Es lo que la biblioteca carga para reconocerlas. Un `.mind` puede contener varias imágenes; cada una tiene un número, empezando en 0 (`targetIndex`).
- **Ancla** (*anchor*): el punto de la escena pegado a la imagen (o al rostro). Lo que pongas dentro se mueve con ella.
- **Unidades**: sobre una imagen, `1` equivale a su ancho. El centro de la imagen es `0 0 0`, y `z` separa el contenido de la superficie.
