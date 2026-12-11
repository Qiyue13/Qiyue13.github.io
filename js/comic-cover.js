(() => {
  "use strict";

  const scene = document.querySelector('[data-comic-scene]');
  if (!scene) return;

  const art = scene.querySelector('.interactive-comic__art');
  const key = scene.querySelector('.interactive-comic__key');
  const keyFrame = scene.querySelector('.interactive-comic__frame--key');
  const earFrame = scene.querySelector('.interactive-comic__frame--ear');
  const sound = scene.querySelector('.interactive-comic__sound');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  let opening = false;
  let soundAnimation;
  let earAnimation;

  const limit = (value, min, max) => Math.max(min, Math.min(max, value));

  // Draw each moving patch in the original illustration's pixel coordinates.
  // The displacement feathers to zero at the edges so the surrounding ink stays put.
  function drawFrame(canvas, bounds, shiftX, shiftY, strength) {
    const { x, y, width, height } = bounds;
    canvas.width = width;
    canvas.height = height;
    canvas.style.left = `${x / art.naturalWidth * 100}%`;
    canvas.style.top = `${y / art.naturalHeight * 100}%`;
    canvas.style.width = `${width / art.naturalWidth * 100}%`;
    canvas.style.height = `${height / art.naturalHeight * 100}%`;

    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) return false;
    context.drawImage(art, x, y, width, height, 0, 0, width, height);

    const source = context.getImageData(0, 0, width, height).data;
    const ink = new Uint8ClampedArray(width * height);
    for (let pixel = 0; pixel < ink.length; pixel++) {
      const offset = pixel * 4;
      ink[pixel] = source[offset] * .2126 + source[offset + 1] * .7152 + source[offset + 2] * .0722;
    }

    const frame = context.createImageData(width, height);
    for (let row = 0; row < height; row++) {
      for (let column = 0; column < width; column++) {
        const amount = strength(column, row);
        const sampleX = limit(column - shiftX * amount, 0, width - 1);
        const sampleY = limit(row - shiftY * amount, 0, height - 1);
        const left = Math.floor(sampleX);
        const top = Math.floor(sampleY);
        const right = Math.min(left + 1, width - 1);
        const bottom = Math.min(top + 1, height - 1);
        const horizontal = sampleX - left;
        const vertical = sampleY - top;
        const upper = ink[top * width + left] * (1 - horizontal) + ink[top * width + right] * horizontal;
        const lower = ink[bottom * width + left] * (1 - horizontal) + ink[bottom * width + right] * horizontal;
        const shade = upper * (1 - vertical) + lower * vertical;
        const offset = (row * width + column) * 4;
        frame.data[offset] = shade;
        frame.data[offset + 1] = shade;
        frame.data[offset + 2] = shade;
        frame.data[offset + 3] = 255;
      }
    }
    context.putImageData(frame, 0, 0);
    return true;
  }

  function prepareFrames() {
    const cap = { x: 139, y: 577, width: 278, height: 115 };
    const capReady = drawFrame(keyFrame, cap, 1, 6, (x, y) => limit(Math.min(
      x / 19, (cap.width - 1 - x) / 19, y / 32, (cap.height - 1 - y) / 27
    ), 0, 1));
    const earReady = drawFrame(earFrame, { x: 1279, y: 781, width: 61, height: 60 }, 10, 4,
      (x, y) => Math.max(0, 1 - ((x - 28) / 28) ** 2 - ((y - 28) / 27) ** 2));
    if (capReady && earReady) scene.classList.add('has-frames');
  }

  function showSound(lettering, x, y) {
    soundAnimation?.cancel();
    sound.textContent = lettering;
    sound.style.left = `${limit(x, 7, 93)}%`;
    sound.style.top = `${limit(y, 6, 94)}%`;

    const frames = reducedMotion.matches ? [
      { opacity: 1, transform: 'translate(-50%, -50%)' },
      { opacity: 1, transform: 'translate(-50%, -50%)' },
    ] : [
      { opacity: 0, transform: 'translate(-50%, -32%) rotate(-8deg) scale(.84)' },
      { opacity: 1, offset: .13, transform: 'translate(-50%, -47%) rotate(-8deg) scale(1.04)' },
      { opacity: 1, offset: .63, transform: 'translate(-50%, -53%) rotate(-8deg)' },
      { opacity: 0, transform: 'translate(-50%, -78%) rotate(-8deg)' },
    ];
    soundAnimation = sound.animate(frames, { duration: 460, easing: 'ease-out' });
  }

  function reactCat() {
    showSound('ピクッ', 81, 79);
    if (reducedMotion.matches || !scene.classList.contains('has-frames')) return;

    earAnimation?.cancel();
    earAnimation = earFrame.animate([
      { opacity: 0 },
      { opacity: 0, offset: .11 },
      { opacity: 1, offset: .12 },
      { opacity: 1, offset: .56 },
      { opacity: 0, offset: .57 },
      { opacity: 0 },
    ], { duration: 170 });
  }

  function explore(event, rightClick) {
    if (opening || key.contains(event.target)) return;

    const box = scene.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width * 100;
    const y = (event.clientY - box.top) / box.height * 100;

    if (x >= 77 && x <= 96 && y >= 78 && y <= 93) {
      reactCat();
      return;
    }

    const nearBooks = y >= 9 && y <= 36 && x >= 40 && x <= 59;
    const deskEdge = x <= 65 && Math.abs(y - (8 + x * .6)) < 5;
    const lettering = nearBooks ? 'カサッ' : deskEdge ? 'コツ' : 'トン';
    const offsetX = rightClick ? -34 : 22;
    showSound(lettering, x + offsetX / box.width * 100, y - 22 / box.height * 100);
  }

  scene.addEventListener('click', (event) => explore(event, false));
  scene.addEventListener('pointerdown', (event) => {
    if (event.button === 2) explore(event, true);
  });

  key.addEventListener('click', (event) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (opening) {
      event.preventDefault();
      return;
    }
    if (reducedMotion.matches) return;

    event.preventDefault();
    opening = true;
    scene.classList.add('is-opening', 'is-pressed');
    showSound('カチッ', 12.5, 54);

    window.setTimeout(() => scene.classList.remove('is-pressed'), 150);
    window.setTimeout(reactCat, 165);
    window.setTimeout(() => window.location.assign(key.href), 465);
  });

  window.addEventListener('pageshow', (event) => {
    if (!event.persisted) return;
    opening = false;
    scene.classList.remove('is-opening', 'is-pressed');
    soundAnimation?.cancel();
    earAnimation?.cancel();
  });

  art.decode().then(prepareFrames).catch(() => {
    // The regular link and lettering are independent of the image motion frames.
  });
})();
