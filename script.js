const button = document.querySelector('button');
const label = button.querySelector('small');
let context, volume, source, enabled = false;

async function startLoop() {
  const response = await fetch('satella.mp3');
  if (!response.ok) throw new Error('Audio unavailable');
  const buffer = await context.decodeAudioData(await response.arrayBuffer());
  // End in the pause before the last partial whisper. Smooth both edges once.
  const end = Math.round(56.98 * buffer.sampleRate);
  const fade = Math.round(.1 * buffer.sampleRate);
  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    const samples = buffer.getChannelData(channel);
    for (let i = 0; i < fade; i++) {
      samples[i] *= i / fade;
      samples[end - 1 - i] *= i / fade;
    }
  }
  source = context.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  source.loopEnd = end / buffer.sampleRate;
  source.connect(volume);
  source.start();
}

button.onclick = async () => {
  button.disabled = true;
  try {
    if (!context) {
      context = new AudioContext();
      volume = context.createGain();
      volume.gain.value = 0;
      volume.connect(context.destination);
    }
    await context.resume();
    if (!source) {
      label.textContent = 'loading…';
      await startLoop();
    }
    enabled = !enabled;
    volume.gain.setTargetAtTime(enabled ? .55 : 0, context.currentTime, .045);
    button.setAttribute('aria-pressed', String(enabled));
    label.textContent = enabled ? 'sound on' : 'sound off';
  } catch (error) {
    console.error(error);
    label.textContent = 'retry sound';
  } finally {
    button.disabled = false;
  }
};

// Follow the pointer with frame-rate independent easing.
const canvas = document.querySelector('.dust');
const ctx = canvas.getContext('2d');
const motion = document.querySelector('#motion');
let paused = false;

// Reuse a soft radial halo instead of blurring each star every frame.
const halo = document.createElement('canvas');
halo.width = halo.height = 64;
const brush = halo.getContext('2d');
const gradient = brush.createRadialGradient(32, 32, 0, 32, 32, 32);
gradient.addColorStop(0, '#dbbaff');
gradient.addColorStop(.3, '#b586ff66');
gradient.addColorStop(1, '#995aff00');
brush.fillStyle = gradient;
brush.fillRect(0, 0, 64, 64);
const title = document.querySelector('h1');
title.setAttribute('aria-label', title.textContent);
const letters = [...title.textContent].map((char, index) => {
  const letter = document.createElement('span');
  letter.textContent = char;
  letter.style.animationDelay = -index * .65 + 's';
  return letter;
});
title.replaceChildren(...letters);

let width, height, stars, bounds, frame, last, time = 0;
let target = null;
const lights = letters.map(() => 0);
window.addEventListener('pointermove', e => {
  if (e.pointerType !== 'touch') target = { x: e.clientX, y: e.clientY };
});
document.documentElement.addEventListener('pointerleave', () => target = null);
window.addEventListener('blur', () => target = null);

function resize() {
  width = canvas.clientWidth;
  height = canvas.clientHeight;
  const ratio = Math.min(devicePixelRatio, 2);
  canvas.width = width * ratio;
  canvas.height = height * ratio;
  ctx.scale(ratio, ratio);
  bounds = title.getBoundingClientRect();
  stars = Array.from({length: Math.min(380, 75 + width * height / 4400)}, () => ({
    x: Math.random() * (width + 200),
    y: Math.random() * (height + 200),
    pullX: 0, pullY: 0, light: 0,
    phase: Math.random() * Math.PI * 2,
    depth: .22 + Math.random() ** 1.6 * .78
  }));
  restart();
}

function draw(now) {
  const dt = Math.min(.05, (now - last) / 1000);
  last = now;
  time += dt;
  const ease = 1 - Math.exp(-dt * 10);
  const pointer = paused ? null : target;
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = '#e3ccff';
  for (const star of stars) {
    const {depth, phase} = star;
    const wave = Math.sin(time * (.6 + depth) + phase);
    let sx = star.x - 100 + Math.sin(time * (.19 + depth * .27) + phase) * 38;
    let sy = (star.y + height + 200 - (time * (8 + 19 * depth)) % (height + 200)) % (height + 200) - 100;
    // Ease each star independently so quick sweeps barely disturb its drift.
    const dx = pointer ? pointer.x - sx : 0;
    const dy = pointer ? pointer.y - sy : 0;
    const influence = pointer ? Math.max(0, 1 - Math.hypot(dx, dy) / 160) ** 2 : 0;
    star.pullX += (dx * influence * .35 - star.pullX) * ease;
    star.pullY += (dy * influence * .35 - star.pullY) * ease;
    star.light += (influence - star.light) * ease;
    sx += star.pullX;
    sy += star.pullY;
    const near = star.light;
    const r = .5 + depth + near * .9;
    ctx.globalAlpha = Math.min(1, (.7 + .28 * wave) * depth + near * .7);
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, 2 * Math.PI);
    ctx.fill();
    if (depth > .65 || near > .03) {
      const radius = r * 5;
      ctx.globalAlpha *= depth > .65 ? .56 + near * .25 : near * .8;
      ctx.drawImage(halo, sx - radius, sy - radius, radius * 2, radius * 2);
    }
  }
  letters.forEach((letter, i) => {
    const cx = bounds.left + bounds.width * (i + .5) / letters.length;
    const distance = pointer
      ? Math.hypot(pointer.x - cx, pointer.y - bounds.top - bounds.height / 2)
      : Infinity;
    const intensity = Math.exp(-((distance / (bounds.height * 1.25)) ** 2));
    lights[i] += (intensity - lights[i]) * ease;
    const glow = lights[i];
    letter.style.transform = 'translateY(' + (-.075 * bounds.height * glow) + 'px) scale(' + (1 + glow * .075) + ')';
    letter.style.setProperty('--light', glow.toFixed(3));
  });
  if (!paused) frame = requestAnimationFrame(draw);
}

function restart() {
  cancelAnimationFrame(frame);

  last = performance.now();
  draw(last);
}
motion.onclick = () => {
  paused = !paused;
  document.body.classList.toggle('paused', paused);
  motion.title = paused ? 'Resume motion' : 'Pause motion';
  motion.setAttribute('aria-label', motion.title);
  if (paused) cancelAnimationFrame(frame);
  else restart();
};
window.addEventListener('resize', resize);
resize();