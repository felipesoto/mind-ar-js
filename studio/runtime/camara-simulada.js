/*
 * Cámara simulada para la vista previa del Creador AR: reemplaza la cámara por un video
 * de la imagen objetivo moviéndose suavemente, para probar la experiencia sin cámara ni impresión.
 * Solo se usa en la vista previa; no forma parte del paquete que se descarga.
 */
(() => {
  const config = window.__CAMARA_SIMULADA__;
  if (!config || !config.imagen) return;

  const WIDTH = 480;
  const HEIGHT = 640;
  const image = new Image();
  image.src = config.imagen;

  // Cada pedido de cámara recibe su propio canvas: algunos navegadores solo entregan cuadros
  // a la primera captura de un canvas.
  const createStream = () => {
    const canvas = document.createElement('canvas');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    const ctx = canvas.getContext('2d');
    const startTime = performance.now();
    let frame = 0;

    const draw = () => {
      const t = (performance.now() - startTime) / 1000;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#8f928c';
      ctx.fillRect(0, 0, WIDTH, HEIGHT);

      if (image.complete && image.naturalWidth > 0) {
        const fit = Math.min(WIDTH * 0.68 / image.naturalWidth, HEIGHT * 0.5 / image.naturalHeight);
        const scale = fit * (1 + 0.05 * Math.sin(t * 0.9));
        ctx.translate(WIDTH / 2 + 12 * Math.sin(t * 0.7), HEIGHT / 2 + 10 * Math.cos(t * 0.5));
        ctx.rotate(0.06 * Math.sin(t * 0.6));
        ctx.scale(scale, scale);
        ctx.drawImage(image, -image.naturalWidth / 2, -image.naturalHeight / 2);
        ctx.setTransform(1, 0, 0, 1, 0, 0);
      }

      // un píxel cambia en cada cuadro, para que el navegador siga emitiendo cuadros de video
      ctx.fillStyle = (frame++ % 2) ? '#000' : '#fff';
      ctx.fillRect(0, 0, 1, 1);
    };
    draw();

    const stream = canvas.captureStream(30);
    const timer = setInterval(() => {
      if (stream.getTracks().every((track) => track.readyState === 'ended')) {
        clearInterval(timer);
        return;
      }
      draw();
    }, 1000 / 30);
    return stream;
  };

  // Hay navegadores que no siempre entregan los cuadros de una captura de canvas (visto en el WebKit de
  // Linux). En vez de dejar la vista previa esperando para siempre, se avisa qué hacer.
  const warnIfNoFrames = (stream) => {
    setTimeout(() => {
      const video = [...document.querySelectorAll('video')].find((el) => el.srcObject === stream);
      if (!video || video.videoWidth > 0) return;
      const notice = document.createElement('div');
      notice.id = 'camara-simulada-aviso';
      notice.setAttribute('role', 'alert');
      notice.textContent = 'Este navegador no entrega la imagen de la cámara simulada. Elige «La de este equipo» en el panel, o abre el creador en Chrome o Firefox.';
      notice.style.cssText = 'position:fixed;left:16px;right:16px;bottom:16px;z-index:20;padding:14px 16px;border-radius:10px;background:#fff;color:#12211d;font:600 15px/1.4 system-ui,sans-serif;';
      document.body.append(notice);
    }, 6000);
  };

  Object.defineProperty(navigator, 'mediaDevices', {
    configurable: true,
    value: {
      getUserMedia: async () => {
        const stream = createStream();
        warnIfNoFrames(stream);
        return stream;
      },
      enumerateDevices: async () => [],
    },
  });
})();
