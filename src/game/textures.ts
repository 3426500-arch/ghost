import * as THREE from 'three';

export interface ProceduralTexturePack {
  groundColor: THREE.CanvasTexture;
  groundBump: THREE.CanvasTexture;
  stoneColor: THREE.CanvasTexture;
  stoneBump: THREE.CanvasTexture;
  hedgeColor: THREE.CanvasTexture;
  woodColor: THREE.CanvasTexture;
  boundaryWard: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function configureTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  repeatX: number,
  repeatY: number,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

/** Generate 100% procedural PBR albedo, bump, ward, and contact shadow textures */
export function createProceduralTextures(renderer: THREE.WebGLRenderer): ProceduralTexturePack {
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  // 1. Moonlit Courtyard Flagstone Ground (Color + Bump)
  const [gCanvas, gCtx] = makeCanvas(512);
  const [gbCanvas, gbCtx] = makeCanvas(512);
  gCtx.fillStyle = '#1d2430';
  gCtx.fillRect(0, 0, 512, 512);
  gbCtx.fillStyle = '#252525';
  gbCtx.fillRect(0, 0, 512, 512);

  const rows = 8;
  const cols = 8;
  const cellW = 512 / cols;
  const cellH = 512 / rows;

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (cellW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const x = c * cellW + offset;
      const y = r * cellH;
      const shade = 44 + ((r * 17 + c * 31) & 15);
      const blueTint = shade + 12;
      gCtx.fillStyle = `rgb(${shade}, ${shade + 5}, ${blueTint})`;
      gCtx.fillRect(x + 3, y + 3, cellW - 6, cellH - 6);

      // Subtle moss flecks in mortar seams
      if ((r * 7 + c * 13) % 5 === 0) {
        gCtx.fillStyle = 'rgba(54, 78, 62, 0.35)';
        gCtx.fillRect(x + 2, y + 2, cellW - 4, 5);
      }

      // Bump height
      const bVal = 175 + ((r * 11 + c * 23) & 31);
      gbCtx.fillStyle = `rgb(${bVal}, ${bVal}, ${bVal})`;
      gbCtx.fillRect(x + 3, y + 3, cellW - 6, cellH - 6);
    }
  }
  // Fine surface grain
  for (let i = 0; i < 1600; i++) {
    const gx = (i * 97) % 512;
    const gy = (i * 53) % 512;
    gCtx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.06)';
    gCtx.fillRect(gx, gy, 3, 3);
  }

  const groundColor = configureTexture(gCanvas, true, 26, 26, maxAniso);
  const groundBump = configureTexture(gbCanvas, false, 26, 26, maxAniso);

  // 2. Ancient Sanctuary Stone Masonry (Color + Bump)
  const [sCanvas, sCtx] = makeCanvas(512);
  const [sbCanvas, sbCtx] = makeCanvas(512);
  sCtx.fillStyle = '#1b2029';
  sCtx.fillRect(0, 0, 512, 512);
  sbCtx.fillStyle = '#303030';
  sbCtx.fillRect(0, 0, 512, 512);

  const brickRows = 8;
  const brickCols = 4;
  const bw = 512 / brickCols;
  const bh = 512 / brickRows;
  for (let r = 0; r < brickRows; r++) {
    const shift = (r % 2) * (bw * 0.5);
    for (let c = -1; c <= brickCols; c++) {
      const bx = c * bw + shift;
      const by = r * bh;
      const lum = 68 + ((r * 29 + c * 19) & 23);
      sCtx.fillStyle = `rgb(${lum + 6}, ${lum + 4}, ${lum})`;
      sCtx.fillRect(bx + 3, by + 3, bw - 6, bh - 6);
      // Top bevel highlight
      sCtx.fillStyle = 'rgba(220, 215, 200, 0.08)';
      sCtx.fillRect(bx + 3, by + 3, bw - 6, 4);

      const bLum = 185 + ((r * 13 + c * 29) & 31);
      sbCtx.fillStyle = `rgb(${bLum}, ${bLum}, ${bLum})`;
      sbCtx.fillRect(bx + 3, by + 3, bw - 6, bh - 6);
    }
  }
  const stoneColor = configureTexture(sCanvas, true, 2, 2, maxAniso);
  const stoneBump = configureTexture(sbCanvas, false, 2, 2, maxAniso);

  // 3. Courtyard Hedge Foliage Texture
  const [hCanvas, hCtx] = makeCanvas(256);
  hCtx.fillStyle = '#1d3326';
  hCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 650; i++) {
    const lx = (i * 67) % 256;
    const ly = (i * 113) % 256;
    const g = 52 + (i % 38);
    hCtx.fillStyle = `rgb(${24 + (i % 14)}, ${g}, ${32 + (i % 16)})`;
    hCtx.beginPath();
    hCtx.ellipse(lx, ly, 7 + (i % 5), 4 + (i % 3), (i % 6) * 0.5, 0, Math.PI * 2);
    hCtx.fill();
  }
  const hedgeColor = configureTexture(hCanvas, true, 2, 1, maxAniso);

  // 4. Timber Crate Planks
  const [wCanvas, wCtx] = makeCanvas(256);
  wCtx.fillStyle = '#4e3723';
  wCtx.fillRect(0, 0, 256, 256);
  for (let p = 0; p < 6; p++) {
    const py = p * (256 / 6);
    wCtx.fillStyle = p % 2 === 0 ? '#5c4129' : '#4a3320';
    wCtx.fillRect(0, py + 2, 256, 256 / 6 - 4);
  }
  // Iron border frame
  wCtx.strokeStyle = '#252a32';
  wCtx.lineWidth = 14;
  wCtx.strokeRect(7, 7, 242, 242);
  wCtx.beginPath();
  wCtx.moveTo(14, 14);
  wCtx.lineTo(242, 242);
  wCtx.lineWidth = 8;
  wCtx.strokeStyle = '#3c2a1a';
  wCtx.stroke();
  const woodColor = configureTexture(wCanvas, true, 1, 1, maxAniso);

  // 5. Boundary Ward Rune Strip (high-contrast glowing warning pattern along perimeter walls)
  const [bCanvas, bCtx] = makeCanvas(256);
  bCtx.fillStyle = '#1b1410';
  bCtx.fillRect(0, 0, 256, 256);
  bCtx.fillStyle = '#e5a446';
  for (let i = 0; i < 4; i++) {
    const x = i * 64 + 12;
    bCtx.fillRect(x, 48, 40, 22);
    bCtx.fillRect(x + 12, 92, 16, 72);
    bCtx.fillRect(x, 184, 40, 22);
  }
  bCtx.fillStyle = '#f59e0b';
  bCtx.fillRect(0, 12, 256, 12);
  bCtx.fillRect(0, 232, 256, 12);
  const boundaryWard = configureTexture(bCanvas, true, 18, 1, maxAniso);

  // 6. Soft Radial Contact Shadow Disc
  const [cCanvas, cCtx] = makeCanvas(128);
  const grad = cCtx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.34)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  cCtx.fillStyle = grad;
  cCtx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(cCanvas);
  contactShadow.needsUpdate = true;

  return {
    groundColor,
    groundBump,
    stoneColor,
    stoneBump,
    hedgeColor,
    woodColor,
    boundaryWard,
    contactShadow,
    dispose: () => {
      groundColor.dispose();
      groundBump.dispose();
      stoneColor.dispose();
      stoneBump.dispose();
      hedgeColor.dispose();
      woodColor.dispose();
      boundaryWard.dispose();
      contactShadow.dispose();
    },
  };
}
