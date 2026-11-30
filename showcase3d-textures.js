import * as THREE from 'three';

function createCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return { canvas, ctx: canvas.getContext('2d') };
}

function configureTexture(texture, { isColor = false, repeatX = 1, repeatY = 1, maxAnisotropy = 4 } = {}) {
  texture.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

export function createProceduralTextures(renderer) {
  const maxAnisotropy = renderer
    ? Math.min(renderer.capabilities.getMaxAnisotropy(), 8)
    : 4;

  // 1. Carbon-Fiber Twill Weave (Albedo + Bump)
  const carbonColor = createCanvas(256, 256);
  const carbonBump = createCanvas(256, 256);
  {
    const { ctx } = carbonColor;
    const { ctx: bctx } = carbonBump;
    ctx.fillStyle = '#141923';
    ctx.fillRect(0, 0, 256, 256);
    bctx.fillStyle = '#555555';
    bctx.fillRect(0, 0, 256, 256);

    const tile = 16;
    for (let y = 0; y < 256; y += tile) {
      for (let x = 0; x < 256; x += tile) {
        const diag = ((x / tile) + (y / tile)) % 4;
        const horizontal = diag < 2;
        const grad = horizontal
          ? ctx.createLinearGradient(x, y, x + tile, y)
          : ctx.createLinearGradient(x, y, x, y + tile);
        grad.addColorStop(0, '#10151f');
        grad.addColorStop(0.5, '#252d3e');
        grad.addColorStop(1, '#121822');
        ctx.fillStyle = grad;
        ctx.fillRect(x + 1, y + 1, tile - 2, tile - 2);

        const bgrad = horizontal
          ? bctx.createLinearGradient(x, y, x + tile, y)
          : bctx.createLinearGradient(x, y, x, y + tile);
        bgrad.addColorStop(0, '#3a3a3a');
        bgrad.addColorStop(0.5, '#d8d8d8');
        bgrad.addColorStop(1, '#3a3a3a');
        bctx.fillStyle = bgrad;
        bctx.fillRect(x + 1, y + 1, tile - 2, tile - 2);
      }
    }
  }
  const carbonMap = configureTexture(new THREE.CanvasTexture(carbonColor.canvas), {
    isColor: true,
    repeatX: 4,
    repeatY: 4,
    maxAnisotropy,
  });
  const carbonBumpMap = configureTexture(new THREE.CanvasTexture(carbonBump.canvas), {
    isColor: false,
    repeatX: 4,
    repeatY: 4,
    maxAnisotropy,
  });

  // 2. Brushed CNC Aluminum / Titanium Micro-Grain Bump
  const brushed = createCanvas(256, 256);
  {
    const { ctx } = brushed;
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y++) {
      const shade = 112 + Math.floor((Math.sin(y * 1.9) * 0.5 + 0.5) * 32) + ((y * 37) % 19);
      ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
      ctx.fillRect(0, y, 256, 1);
    }
  }
  const brushedBumpMap = configureTexture(new THREE.CanvasTexture(brushed.canvas), {
    isColor: false,
    repeatX: 3,
    repeatY: 3,
    maxAnisotropy,
  });

  // 3. 8-Layer HDI PCB Copper Traces & Silkscreen (Albedo + Bump)
  const pcbColor = createCanvas(512, 512);
  const pcbBump = createCanvas(512, 512);
  {
    const { ctx } = pcbColor;
    const { ctx: bctx } = pcbBump;

    // Deep aerospace matte navy solder mask
    ctx.fillStyle = '#0c1d36';
    ctx.fillRect(0, 0, 512, 512);
    bctx.fillStyle = '#383838';
    bctx.fillRect(0, 0, 512, 512);

    // Subtle ground-plane copper hatch
    ctx.strokeStyle = 'rgba(32, 78, 146, 0.25)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 512; i += 16) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 512);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(512, i);
      ctx.stroke();
    }

    // Impedance-matched differential bus traces
    const drawTrace = (points, width = 3, color = '#2158ad') => {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      points.forEach(([px, py], idx) => {
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();

      bctx.strokeStyle = '#bcbcbc';
      bctx.lineWidth = width + 1;
      bctx.beginPath();
      points.forEach(([px, py], idx) => {
        if (idx === 0) bctx.moveTo(px, py);
        else bctx.lineTo(px, py);
      });
      bctx.stroke();
    };

    for (let i = 0; i < 10; i++) {
      const offset = 96 + i * 14;
      drawTrace([
        [36, offset],
        [130, offset],
        [168, offset + 28],
        [232, offset + 28],
      ], 2.5, i % 3 === 0 ? '#3b82f6' : '#1e4e99');

      drawTrace([
        [476, 512 - offset],
        [384, 512 - offset],
        [340, 512 - offset - 32],
        [278, 512 - offset - 32],
      ], 2.5, i % 3 === 0 ? '#3b82f6' : '#1e4e99');
    }

    for (let i = 0; i < 8; i++) {
      const x = 140 + i * 32;
      drawTrace([
        [x, 34],
        [x, 128],
        [x + 14, 156],
        [x + 14, 210],
      ], 2.2, '#2864bf');
      drawTrace([
        [x, 478],
        [x, 384],
        [x - 14, 354],
        [x - 14, 300],
      ], 2.2, '#2864bf');
    }

    // Gold ENIG pads & via rings
    const drawVia = (vx, vy, r = 5) => {
      ctx.fillStyle = '#d4a64a';
      ctx.beginPath();
      ctx.arc(vx, vy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#070e1a';
      ctx.beginPath();
      ctx.arc(vx, vy, r * 0.45, 0, Math.PI * 2);
      ctx.fill();

      bctx.fillStyle = '#efefef';
      bctx.beginPath();
      bctx.arc(vx, vy, r, 0, Math.PI * 2);
      bctx.fill();
    };

    for (let i = 0; i < 14; i++) {
      drawVia(34 + i * 34, 28, 4.5);
      drawVia(34 + i * 34, 484, 4.5);
    }
    for (let i = 0; i < 10; i++) {
      drawVia(28, 72 + i * 38, 4);
      drawVia(484, 72 + i * 38, 4);
    }

    // White silkscreen border & reference markers
    ctx.strokeStyle = 'rgba(226, 238, 255, 0.55)';
    ctx.lineWidth = 2;
    ctx.strokeRect(14, 14, 484, 484);

    ctx.fillStyle = 'rgba(226, 238, 255, 0.72)';
    ctx.font = '600 13px monospace';
    ctx.fillText('NES-EDGE-CARRIER', 26, 468);
    ctx.fillText('REV 4.2 · 8L-HDI', 354, 468);
  }
  const pcbMap = configureTexture(new THREE.CanvasTexture(pcbColor.canvas), {
    isColor: true,
    repeatX: 1,
    repeatY: 1,
    maxAnisotropy,
  });
  const pcbBumpMap = configureTexture(new THREE.CanvasTexture(pcbBump.canvas), {
    isColor: false,
    repeatX: 1,
    repeatY: 1,
    maxAnisotropy,
  });

  // 4. Laser-Etched NPU Heat-Spreader Lid Texture
  const npuLid = createCanvas(256, 256);
  {
    const { ctx } = npuLid;
    const grad = ctx.createLinearGradient(0, 0, 256, 256);
    grad.addColorStop(0, '#c8d1de');
    grad.addColorStop(0.5, '#9ba8bc');
    grad.addColorStop(1, '#bcc6d6');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
    ctx.lineWidth = 3;
    ctx.strokeRect(16, 16, 224, 224);

    ctx.fillStyle = '#1e293b';
    ctx.font = '700 22px sans-serif';
    ctx.fillText('TERMINAL NES', 38, 108);
    ctx.font = '600 16px monospace';
    ctx.fillStyle = '#0f4fff';
    ctx.fillText('NPU-X8 CORE', 38, 138);
    ctx.fillStyle = '#334155';
    ctx.font = '500 12px monospace';
    ctx.fillText('4.2MS · INT8 · 2.5W', 38, 168);

    // Pin 1 triangle
    ctx.fillStyle = '#0f4fff';
    ctx.beginPath();
    ctx.moveTo(26, 230);
    ctx.lineTo(44, 230);
    ctx.lineTo(26, 212);
    ctx.closePath();
    ctx.fill();
  }
  const npuLidMap = configureTexture(new THREE.CanvasTexture(npuLid.canvas), {
    isColor: true,
    repeatX: 1,
    repeatY: 1,
    maxAnisotropy,
  });

  // 5. Soft Radial Contact Shadow Texture
  const shadowCanvas = createCanvas(256, 256);
  {
    const { ctx } = shadowCanvas;
    const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 124);
    grad.addColorStop(0, 'rgba(0, 4, 12, 0.72)');
    grad.addColorStop(0.5, 'rgba(0, 4, 12, 0.32)');
    grad.addColorStop(1, 'rgba(0, 4, 12, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const contactShadowMap = new THREE.CanvasTexture(shadowCanvas.canvas);
  contactShadowMap.colorSpace = THREE.NoColorSpace;
  contactShadowMap.needsUpdate = true;

  // 6. Calibrated Precision Engineering Turntable Grid Texture
  const gridCanvas = createCanvas(512, 512);
  {
    const { ctx } = gridCanvas;
    ctx.clearRect(0, 0, 512, 512);

    // Concentric technical rings
    [95, 165, 228].forEach((radius, idx) => {
      ctx.strokeStyle = idx === 2 ? 'rgba(59, 130, 246, 0.36)' : 'rgba(148, 179, 255, 0.16)';
      ctx.lineWidth = idx === 2 ? 2 : 1.2;
      ctx.beginPath();
      ctx.arc(256, 256, radius, 0, Math.PI * 2);
      ctx.stroke();
    });

    // Radial degree ticks around outer ring
    for (let deg = 0; deg < 360; deg += 10) {
      const rad = (deg * Math.PI) / 180;
      const major = deg % 30 === 0;
      const r0 = major ? 214 : 220;
      const r1 = 228;
      ctx.strokeStyle = major ? 'rgba(96, 165, 250, 0.48)' : 'rgba(148, 179, 255, 0.2)';
      ctx.lineWidth = major ? 2 : 1;
      ctx.beginPath();
      ctx.moveTo(256 + Math.cos(rad) * r0, 256 + Math.sin(rad) * r0);
      ctx.lineTo(256 + Math.cos(rad) * r1, 256 + Math.sin(rad) * r1);
      ctx.stroke();
    }

    // Subtle orthogonal crosshairs
    ctx.strokeStyle = 'rgba(148, 179, 255, 0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(28, 256);
    ctx.lineTo(484, 256);
    ctx.moveTo(256, 28);
    ctx.lineTo(256, 484);
    ctx.stroke();
  }
  const turntableGridMap = new THREE.CanvasTexture(gridCanvas.canvas);
  turntableGridMap.colorSpace = THREE.SRGBColorSpace;
  turntableGridMap.anisotropy = maxAnisotropy;
  turntableGridMap.needsUpdate = true;

  const allTextures = [
    carbonMap,
    carbonBumpMap,
    brushedBumpMap,
    pcbMap,
    pcbBumpMap,
    npuLidMap,
    contactShadowMap,
    turntableGridMap,
  ];

  return {
    carbonMap,
    carbonBumpMap,
    brushedBumpMap,
    pcbMap,
    pcbBumpMap,
    npuLidMap,
    contactShadowMap,
    turntableGridMap,
    dispose() {
      allTextures.forEach((tex) => tex.dispose());
    },
  };
}
