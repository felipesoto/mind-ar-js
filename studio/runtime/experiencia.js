/*
 * Lógica de una experiencia AR creada con el Creador AR (MindAR).
 * Se carga después de A-Frame y de mindar-image-aframe. No necesitas editar este archivo:
 * el contenido de la experiencia está en index.html.
 */
(() => {
  const THREE = AFRAME.THREE;

  // ar-model: ajusta un modelo 3D (.glb) a un tamaño conocido, lo apoya sobre la imagen
  // y reproduce sus animaciones. `size` es el lado mayor del modelo, en anchos de la imagen.
  AFRAME.registerComponent('ar-model', {
    schema: {
      size: {default: 0.5},
      base: {default: 'y'}, // eje del modelo que queda apoyado en la imagen: 'y' (de pie) o 'z' (acostado)
      animate: {default: true},
    },

    init() {
      this.mixer = null;
      this.el.addEventListener('model-loaded', (event) => {
        const model = event.detail.model;

        // se mide fuera de la escena: mientras la imagen no se detecta, su matriz es cero
        const parent = model.parent;
        if (parent) parent.remove(model);
        model.position.set(0, 0, 0);
        model.scale.set(1, 1, 1);
        model.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(model);
        if (parent) parent.add(model);
        if (box.isEmpty()) return;

        const size = box.getSize(new THREE.Vector3());
        const center = box.getCenter(new THREE.Vector3());
        const scale = this.data.size / Math.max(size.x, size.y, size.z, 1e-6);
        model.scale.setScalar(scale);
        model.position.set(-center.x * scale, -center.y * scale, -center.z * scale);
        if (this.data.base === 'z') {
          model.position.z = -box.min.z * scale;
        } else {
          model.position.y = -box.min.y * scale;
        }

        const clips = model.animations || [];
        if (this.data.animate && clips.length > 0) {
          this.mixer = new THREE.AnimationMixer(model);
          clips.forEach((clip) => this.mixer.clipAction(clip).play());
        }
      });
    },

    tick(time, delta) {
      if (this.mixer) this.mixer.update(delta / 1000);
    },
  });

  // ar-label: texto o botón dibujado en un canvas (admite tildes, eñes y emojis).
  // Se configura con atributos data-: data-text, data-size (alto de una línea, en anchos de la imagen),
  // data-color, data-background (opcional) y data-href (opcional: lo convierte en un botón con enlace).
  AFRAME.registerComponent('ar-label', {
    init() {
      const {text = '', size = '0.1', color = '#ffffff', background = '', href = ''} = this.el.dataset;
      const lines = text.split('\n');
      const fontSize = 96;
      const padX = background ? fontSize * 0.8 : fontSize * 0.1;
      const padY = background ? fontSize * 0.45 : fontSize * 0.1;
      const lineHeight = fontSize * 1.25;
      const font = `700 ${fontSize}px system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif`;

      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      ctx.font = font;
      const textWidth = Math.max(1, ...lines.map((line) => ctx.measureText(line).width));
      canvas.width = Math.ceil(textWidth + padX * 2);
      canvas.height = Math.ceil(lines.length * lineHeight + padY * 2);

      if (background) {
        const radius = Math.min(fontSize * 0.5, canvas.height / 2);
        ctx.fillStyle = background;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(0, 0, canvas.width, canvas.height, radius);
        else ctx.rect(0, 0, canvas.width, canvas.height);
        ctx.fill();
      }
      ctx.font = font; // cambiar el tamaño del canvas reinicia el contexto
      ctx.fillStyle = color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      lines.forEach((line, index) => {
        ctx.fillText(line, canvas.width / 2, padY + lineHeight * (index + 0.5));
      });

      const texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      const unit = parseFloat(size) / fontSize;
      const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(canvas.width * unit, canvas.height * unit),
        new THREE.MeshBasicMaterial({map: texture, transparent: true})
      );
      this.el.setObject3D('mesh', mesh);

      if (href) {
        this.el.classList.add('clickable');
        this.el.addEventListener('click', () => {
          const opened = window.open(href, '_blank');
          if (opened) opened.opener = null;
          else window.location.href = href;
        });
      }
    },

    remove() {
      const mesh = this.el.getObject3D('mesh');
      if (!mesh) return;
      mesh.material.map.dispose();
      mesh.material.dispose();
      mesh.geometry.dispose();
      this.el.removeObject3D('mesh');
    },
  });

  const whenReady = (callback) => {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', callback);
    else callback();
  };

  whenReady(() => {
    const scene = document.querySelector('a-scene');
    const startScreen = document.getElementById('inicio');
    const errorScreen = document.getElementById('aviso');
    const hint = document.getElementById('pista');
    const startButton = document.getElementById('comenzar');
    const videos = [...document.querySelectorAll('video[data-ar]')];
    const playing = new Set(); // videos de las imágenes que la cámara está viendo
    let started = false;
    let visibleTargets = 0;

    const updateHint = () => {
      if (hint) hint.hidden = !(started && visibleTargets === 0);
    };

    // cada imagen reproduce sus videos mientras la cámara la ve
    document.querySelectorAll('[mindar-image-target]').forEach((target) => {
      const ownVideos = [...target.querySelectorAll('[data-video]')]
        .map((el) => document.getElementById(el.dataset.video))
        .filter(Boolean);
      target.addEventListener('targetFound', () => {
        visibleTargets += 1;
        updateHint();
        ownVideos.forEach((video) => {
          playing.add(video);
          video.play().catch(() => {});
        });
      });
      target.addEventListener('targetLost', () => {
        visibleTargets = Math.max(0, visibleTargets - 1);
        updateHint();
        ownVideos.forEach((video) => {
          playing.delete(video);
          video.pause();
        });
      });
    });

    scene.addEventListener('arReady', () => {
      started = true;
      updateHint();
    });
    scene.addEventListener('arError', () => {
      started = false;
      updateHint();
      if (errorScreen) errorScreen.hidden = false;
    });

    const startAR = () => scene.systems['mindar-image-system'].start();

    startButton.addEventListener('click', () => {
      // los navegadores solo permiten sonido después de un toque: se aprovecha este para habilitar los videos
      videos.forEach((video) => {
        const attempt = video.play();
        if (attempt) attempt.then(() => { if (!playing.has(video)) video.pause(); }).catch(() => {});
      });
      startScreen.hidden = true;
      if (scene.hasLoaded) startAR();
      else scene.addEventListener('loaded', startAR, {once: true});
    });

    const retry = document.getElementById('reintentar');
    if (retry) retry.addEventListener('click', () => window.location.reload());

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) videos.forEach((video) => video.pause());
      else playing.forEach((video) => video.play().catch(() => {}));
    });
  });
})();
