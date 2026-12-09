// Curated procedural luminous winter-night Polaroid sample cards shown on first launch
// before the user uploads their own 100+ photos. Automatically replaced upon first upload.

const DEMO_SCENES = [
  { caption: '雪夜里的暖金色灯光', c1: '#181424', c2: '#5c3c4c', c3: '#f6d28b', accent: '#f3b0c4' },
  { caption: '冬日窗前的热红酒', c1: '#1c1218', c2: '#6b2f38', c3: '#f7c580', accent: '#ffdcb4' },
  { caption: '圣诞集市的星光摩天轮', c1: '#111626', c2: '#2d3b5c', c3: '#f5d896', accent: '#c9dcff' },
  { caption: '初雪落在松枝上', c1: '#141b24', c2: '#394f63', c3: '#edf4ff', accent: '#f7dfb2' },
  { caption: '壁炉旁的温暖午夜', c1: '#1e1310', c2: '#7a3d24', c3: '#ffcb7d', accent: '#ffe7c4' },
  { caption: '平安夜的玫瑰香槟', c1: '#21141e', c2: '#6e3b54', c3: '#f8c8d8', accent: '#fce4b8' },
  { caption: '零点钟声与流星', c1: '#0f1220', c2: '#283154', c3: '#f9e3ad', accent: '#d6e3ff' },
  { caption: '手写给明年的明信片', c1: '#1c1714', c2: '#594638', c3: '#f2d9b1', accent: '#e8b4c2' },
  { caption: '街道尽头的圣诞橱窗', c1: '#1a141c', c2: '#5c3d3c', c3: '#ffd994', accent: '#f5c4cf' },
  { caption: '银河下的愿望清单', c1: '#101424', c2: '#333b61', c3: '#f8df9c', accent: '#e3c8f5' },
  { caption: '姜饼屋与肉桂香气', c1: '#1f1512', c2: '#6e452e', c3: '#f5cc8c', accent: '#fff0d6' },
  { caption: '飘雪时的温柔拥抱', c1: '#181622', c2: '#4d3c57', c3: '#f6c9d6', accent: '#fce3b4' },
  { caption: '松木香薰与烛火', c1: '#141a18', c2: '#324d43', c3: '#f5d28c', accent: '#ffe8c2' },
  { caption: '十二月的最后一场雪', c1: '#121826', c2: '#344763', c3: '#eef5ff', accent: '#f2d59e' },
  { caption: '糖霜饼干与热可可', c1: '#201614', c2: '#694134', c3: '#f5c795', accent: '#f5bac7' },
  { caption: '把这一年的光都收好', c1: '#151321', c2: '#4a3552', c3: '#fadd9b', accent: '#f5bfd0' }
];

function seededRandom(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function renderWinterBokehCanvas(scene, idx, size = 512) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const rand = seededRandom((idx + 1) * 7919);

  // Rich atmospheric gradient backdrop
  const bg = ctx.createLinearGradient(0, 0, size * 0.6, size);
  bg.addColorStop(0, scene.c1);
  bg.addColorStop(0.58, scene.c2);
  bg.addColorStop(1, scene.c1);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  // Soft warm golden focal glow
  const cx = size * (0.35 + rand() * 0.3);
  const cy = size * (0.32 + rand() * 0.32);
  const glow = ctx.createRadialGradient(cx, cy, size * 0.02, cx, cy, size * 0.56);
  glow.addColorStop(0, `${scene.c3}cc`);
  glow.addColorStop(0.38, `${scene.accent}44`);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, size, size);

  // Layered photographic bokeh circles (out-of-focus holiday lights)
  ctx.globalCompositeOperation = 'lighter';
  const bokehCount = 26;
  for (let i = 0; i < bokehCount; i++) {
    const bx = rand() * size;
    const by = rand() * size;
    const br = size * (0.025 + rand() * 0.11);
    const alpha = 0.08 + rand() * 0.28;
    const col = i % 3 === 0 ? scene.accent : scene.c3;
    const rad = ctx.createRadialGradient(bx, by, br * 0.1, bx, by, br);
    rad.addColorStop(0, `${col}${Math.round(alpha * 255).toString(16).padStart(2, '0')}`);
    rad.addColorStop(0.75, `${col}${Math.round(alpha * 110).toString(16).padStart(2, '0')}`);
    rad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rad;
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fill();
  }

  // Crisp foreground starlight sparkles
  for (let i = 0; i < 42; i++) {
    const sx = rand() * size;
    const sy = rand() * size;
    const sr = 1 + rand() * 2.4;
    ctx.fillStyle = `rgba(255, 250, 238, ${0.35 + rand() * 0.6})`;
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle 4-point star flare at focal point
  ctx.strokeStyle = 'rgba(255, 248, 232, 0.52)';
  ctx.lineWidth = 1.6;
  const flareLen = size * 0.12;
  ctx.beginPath();
  ctx.moveTo(cx - flareLen, cy);
  ctx.lineTo(cx + flareLen, cy);
  ctx.moveTo(cx, cy - flareLen);
  ctx.lineTo(cx, cy + flareLen);
  ctx.stroke();

  ctx.globalCompositeOperation = 'source-over';
  return canvas;
}

export function createDemoPhotos() {
  return DEMO_SCENES.map((scene, idx) => {
    const demoCanvas = renderWinterBokehCanvas(scene, idx, 512);
    return {
      id: `demo_${idx}`,
      isDemo: true,
      caption: scene.caption,
      createdAt: idx,
      demoCanvas,
      demoUrl: demoCanvas.toDataURL('image/jpeg', 0.88)
    };
  });
}
