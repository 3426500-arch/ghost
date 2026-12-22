import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export type DeskMenuItemId =
  | 'ears'
  | 'paper'
  | 'folder'
  | 'case'
  | 'phone'
  | 'cup'
  | 'pen'
  | 'lamp';

export interface DeskItemMeta {
  id: DeskMenuItemId;
  title: string;
  desc: string;
}

export const DESK_ITEM_META: Record<DeskMenuItemId, DeskItemMeta> = {
  ears: {
    id: 'ears',
    title: '降燥除煩',
    desc: '調節遊戲音效、背景音樂與各項聲音開關',
  },
  paper: {
    id: 'paper',
    title: '初步還原',
    desc: '開啟單人模擬設定，自由調整地圖與鬼魂數量',
  },
  folder: {
    id: 'folder',
    title: '線索拼湊',
    desc: '進入多人連線大廳，建立房間或加入同伴調查',
  },
  case: {
    id: 'case',
    title: '回顧舊檔',
    desc: '查閱異度世界觀、案件碎片與各角色背景解析',
  },
  phone: {
    id: 'phone',
    title: '聯繫人',
    desc: '查看自己的 UID、搜尋好友並開啟文字聊天室',
  },
  cup: {
    id: 'cup',
    title: '返回登入',
    desc: '收起書桌檔案，退回「尋跡異度」登入主畫面',
  },
  pen: {
    id: 'pen',
    title: '帳號與戰績',
    desc: '連結雲端帳號、編輯暱稱並檢視歷次對局紀錄',
  },
  lamp: {
    id: 'lamp',
    title: '調整燈光',
    desc: '點擊微調右側手提燈的照明亮度',
  },
};

const ITEM_ORDER: DeskMenuItemId[] = ['ears', 'paper', 'pen', 'phone', 'case', 'folder', 'cup', 'lamp'];

// Module-scope reusable math helpers (zero per-frame GC)
const _baseLook = new THREE.Vector3(0, 0.85, -0.5);
const _offset = new THREE.Vector3(0, 2.9, 8.4);
const _goal = new THREE.Vector3();
const _camGoal = new THREE.Vector3();
const _box = new THREE.Box3();
const _boxCenter = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

interface StudyDeskMenuProps {
  activeModalId: DeskMenuItemId | null;
  playerName: string;
  unreadBadgeCount?: number;
  pendingRequestCount?: number;
  onSelectItem: (id: DeskMenuItemId) => void;
  onPointerFlash: () => void;
}

export function StudyDeskMenu({
  activeModalId,
  playerName,
  unreadBadgeCount = 0,
  pendingRequestCount = 0,
  onSelectItem,
  onPointerFlash,
}: StudyDeskMenuProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const vigRef = useRef<HTMLDivElement | null>(null);
  const cursorRef = useRef<HTMLDivElement | null>(null);
  const flameRef = useRef<SVGPathElement | null>(null);
  const haloRef = useRef<HTMLDivElement | null>(null);

  const activeModalRef = useRef<DeskMenuItemId | null>(activeModalId);
  activeModalRef.current = activeModalId;

  const onSelectRef = useRef(onSelectItem);
  onSelectRef.current = onSelectItem;

  const onFlashRef = useRef(onPointerFlash);
  onFlashRef.current = onPointerFlash;

  const [hoveredId, setHoveredId] = useState<DeskMenuItemId | null>(null);
  const [cursorPos, setCursorPos] = useState({ x: -200, y: -200, visible: false });
  const [cursorOverText, setCursorOverText] = useState(false);
  const [lampFlicker, setLampFlicker] = useState(false);
  const [lampLevelLabel, setLampLevelLabel] = useState<'微暗' | '適中' | '明亮'>('適中');
  const [webglLost, setWebglLost] = useState(false);

  const flickerTimerRef = useRef<number | null>(null);
  const lampLevelRef = useRef<number>(1.0);
  const openGroupRef = useRef<THREE.Group | null>(null);
  const itemsMapRef = useRef<Map<DeskMenuItemId, THREE.Group>>(new Map());

  // Sync open camera focus target when active modal changes
  useEffect(() => {
    if (activeModalId && itemsMapRef.current.has(activeModalId)) {
      openGroupRef.current = itemsMapRef.current.get(activeModalId) ?? null;
    } else {
      openGroupRef.current = null;
    }
  }, [activeModalId]);

  // Global custom lantern cursor tracking & click-to-dim flicker (left & right mouse buttons)
  useEffect(() => {
    const move = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      const isTextControl = Boolean(
        target?.closest('input, textarea, select, [contenteditable="true"]'),
      );
      setCursorOverText(isTextControl);
      setCursorPos({ x: e.clientX, y: e.clientY, visible: true });
      if (cursorRef.current) {
        cursorRef.current.style.transform = `translate3d(${e.clientX - 18}px, ${e.clientY - 22}px, 0)`;
      }
    };

    const leave = () => {
      setCursorPos((p) => ({ ...p, visible: false }));
    };

    const triggerFlicker = () => {
      setLampFlicker(true);
      onFlashRef.current();
      if (flickerTimerRef.current !== null) clearTimeout(flickerTimerRef.current);
      flickerTimerRef.current = window.setTimeout(() => {
        setLampFlicker(false);
        flickerTimerRef.current = null;
      }, 340);
    };

    const down = (e: PointerEvent) => {
      if (e.button === 0 || e.button === 2) {
        triggerFlicker();
      }
    };

    window.addEventListener('pointermove', move, { passive: true });
    document.addEventListener('pointerleave', leave);
    window.addEventListener('pointerdown', down, { passive: true });

    return () => {
      window.removeEventListener('pointermove', move);
      document.removeEventListener('pointerleave', leave);
      window.removeEventListener('pointerdown', down);
      if (flickerTimerRef.current !== null) {
        clearTimeout(flickerTimerRef.current);
      }
    };
  }, []);

  // Mount Three.js antique wooden study desk & bookshelf scene once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    const calm = reducedMotion ? 0.25 : 1;

    // Seeded-ish random helper for rich organic wood grain & slip scatter
    const rnd = (a = 1, b = 0) => b + Math.random() * (a - b);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy?.() || 1);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglLost(true);
    };
    const onContextRestored = () => {
      setWebglLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0c0806);
    scene.fog = new THREE.FogExp2(0x0c0806, 0.042);

    const camera = new THREE.PerspectiveCamera(
      38,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      60,
    );
    camera.position.copy(_baseLook).add(_offset);

    // Studio environment reflection so brass, pewter, ink glass catch realistic highlights
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.28;
    pmremGenerator.dispose();

    // Track disposable GPU resources for clean unmount
    const texturesToDispose: THREE.Texture[] = [];
    const geometriesToDispose: THREE.BufferGeometry[] = [];
    const materialsToDispose: THREE.Material[] = [];

    const tex = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const g = c.getContext('2d');
      if (g) draw(g);
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = maxAniso;
      texturesToDispose.push(t);
      return t;
    };

    const grain = (
      g: CanvasRenderingContext2D,
      base: string,
      w: number,
      h: number,
      n = (w * h) / 60,
    ) => {
      g.fillStyle = base;
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < n; i++) {
        g.fillStyle =
          Math.random() < 0.6
            ? `rgba(35,18,5,${rnd(0.28)})`
            : `rgba(255,230,180,${rnd(0.14)})`;
        g.fillRect(rnd(w), rnd(h), rnd(3, 1), rnd(3, 1));
      }
    };

    const wood = (base: string) =>
      tex(1024, 256, (g) => {
        grain(g, base, 1024, 256);
        for (let i = 0; i < 130; i++) {
          g.strokeStyle = `rgba(20,8,2,${rnd(0.45, 0.08)})`;
          g.lineWidth = rnd(2.5, 0.4);
          const y = rnd(256);
          const p = rnd(9);
          g.beginPath();
          for (let x = 0; x <= 1024; x += 32) {
            g.lineTo(x, y + Math.sin(x / 110 + p) * 5);
          }
          g.stroke();
        }
        for (let i = 0; i < 25; i++) {
          g.strokeStyle = `rgba(230,190,130,${rnd(0.3)})`;
          g.lineWidth = 1;
          const x = rnd(1024);
          const y = rnd(256);
          g.beginPath();
          g.moveTo(x, y);
          g.lineTo(x + rnd(80, -80), y + rnd(14, -14));
          g.stroke();
        }
        for (let i = 0; i < 3; i++) {
          const x = rnd(1024);
          const y = rnd(256);
          const r = rnd(60, 20);
          const s = g.createRadialGradient(x, y, 0, x, y, r);
          s.addColorStop(0, '#0f050299');
          s.addColorStop(1, '#0000');
          g.fillStyle = s;
          g.fillRect(x - r, y - r, r * 2, r * 2);
        }
      });

    const parch = (w: number, h: number, draw?: (g: CanvasRenderingContext2D) => void) =>
      tex(w, h, (g) => {
        grain(g, '#d6bf8c', w, h);
        const s = g.createRadialGradient(
          w / 2,
          h / 2,
          Math.min(w, h) * 0.3,
          w / 2,
          h / 2,
          Math.max(w, h) * 0.7,
        );
        s.addColorStop(0, '#0000');
        s.addColorStop(1, '#5a3a1299');
        g.fillStyle = s;
        g.fillRect(0, 0, w, h);
        draw?.(g);
      });

    const M = (o: THREE.MeshStandardMaterialParameters) => {
      const m = new THREE.MeshStandardMaterial({ roughness: 0.8, ...o });
      materialsToDispose.push(m);
      return m;
    };

    const leather = (c: string) =>
      M({
        map: tex(256, 256, (g) => grain(g, c, 256, 256, 4800)),
        roughness: 0.65,
      });

    const brass = M({ color: 0xa8813c, metalness: 0.78, roughness: 0.34 });
    const pewter = M({ color: 0x8d8a84, metalness: 0.82, roughness: 0.4 });
    const dark = M({ map: wood('#341d0e'), roughness: 0.6 });
    const oak = M({ map: wood('#4d2d16'), roughness: 0.6 });
    const pages = M({ color: 0xc7ae78, roughness: 0.88 });
    const gild = M({ color: 0xb8903f, metalness: 0.65, roughness: 0.42 });
    const wx = M({ color: 0xe3cf9e, roughness: 0.32 });
    const red = M({ color: 0x8e1b12, roughness: 0.34 });
    const iron = M({ color: 0x4a4540, metalness: 0.82, roughness: 0.48 });

    const mesh = (
      geo: THREE.BufferGeometry,
      mat: THREE.Material | THREE.Material[],
      x = 0,
      y = 0,
      z = 0,
      p: THREE.Object3D = scene,
    ) => {
      geometriesToDispose.push(geo);
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.castShadow = !isSoftwareGl;
      m.receiveShadow = !isSoftwareGl;
      p.add(m);
      return m;
    };

    const box = (
      w: number,
      h: number,
      d: number,
      mat: THREE.Material | THREE.Material[],
      x: number,
      y: number,
      z: number,
      p: THREE.Object3D = scene,
    ) => mesh(new THREE.BoxGeometry(w, h, d), mat, x, y, z, p);

    const cyl = (
      a: number,
      b: number,
      h: number,
      mat: THREE.Material,
      x: number,
      y: number,
      z: number,
      p: THREE.Object3D = scene,
    ) => mesh(new THREE.CylinderGeometry(a, b, h, 32), mat, x, y, z, p);

    const ring = (
      r: number,
      t: number,
      mat: THREE.Material,
      x: number,
      y: number,
      z: number,
      p: THREE.Object3D = scene,
      flat = true,
    ) => {
      const m = mesh(new THREE.TorusGeometry(r, t, 10, 40), mat, x, y, z, p);
      if (flat) m.rotation.x = Math.PI / 2;
      return m;
    };

    const sheet = (
      w: number,
      h: number,
      map: THREE.Texture,
      x: number,
      y: number,
      z: number,
      p: THREE.Object3D = scene,
      rz = 0,
    ) => {
      const m = mesh(
        new THREE.PlaneGeometry(w, h),
        M({ map, side: THREE.DoubleSide, roughness: 0.9 }),
        x,
        y,
        z,
        p,
      );
      m.rotation.set(-Math.PI / 2, 0, rz);
      return m;
    };

    const items: THREE.Group[] = [];
    const itemsMap = new Map<DeskMenuItemId, THREE.Group>();
    const hitTargets: THREE.Object3D[] = [];

    const addItem = (id: DeskMenuItemId, x = 0, z = 0) => {
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      g.userData.id = id;
      scene.add(g);
      items.push(g);
      itemsMap.set(id, g);
      return g;
    };

    const addHitBox = (
      parent: THREE.Group,
      id: DeskMenuItemId,
      w: number,
      h: number,
      d: number,
      x = 0,
      y = 0,
      z = 0,
    ) => {
      const geo = new THREE.BoxGeometry(w, h, d);
      const mat = new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      geometriesToDispose.push(geo);
      materialsToDispose.push(mat);
      const hit = new THREE.Mesh(geo, mat);
      hit.position.set(x, y, z);
      hit.userData.id = id;
      parent.add(hit);
      hitTargets.push(hit);
      return hit;
    };

    // 石牆背景
    mesh(
      new THREE.PlaneGeometry(26, 14),
      M({
        map: tex(1024, 560, (g) => {
          g.fillStyle = '#15110d';
          g.fillRect(0, 0, 1024, 560);
          for (let r = 0; r < 10; r++) {
            for (let x = -(r % 2) * 60; x < 1024; x += 128) {
              const v = rnd(68, 44) | 0;
              g.save();
              g.translate(x + 3, r * 56 + 3);
              grain(g, `rgb(${v + 8},${v},${v - 9})`, 122, 50, 500);
              g.restore();
            }
          }
        }),
        roughness: 0.94,
      }),
      0,
      3,
      -2.75,
    );

    // 拼接古木書桌
    ['#4a2a14', '#553018', '#432510', '#502d16', '#47280f'].forEach((c, i) => {
      box(10.6, 0.3, 0.99, M({ map: wood(c), roughness: 0.55 }), 0, -0.15, i - 2);
    });
    box(10.8, 0.17, 0.16, dark, 0, -0.09, 2.55);
    box(10.2, 0.8, 0.1, oak, 0, -0.7, 2.4);
    box(3.2, 0.45, 0.08, dark, 0, -0.6, 2.47);
    ring(0.16, 0.035, brass, 0, -0.6, 2.55, scene, false);
    for (const x of [-5.3, 5.3]) {
      box(0.3, 0.2, 0.3, brass, x, -0.09, 2.5);
      for (const z of [-1, 0, 1]) {
        mesh(new THREE.SphereGeometry(0.035), brass, x * 0.98, 0.01, z + 1);
      }
    }

    // 一體式書櫃
    box(7.3, 2.15, 0.1, dark, -1, 1.07, -2.5);
    box(7.3, 0.2, 0.85, oak, -1, 0.1, -2.05);
    box(7.65, 0.16, 1, oak, -1, 2.22, -2.03);
    box(7.5, 0.08, 0.92, dark, -1, 2.1, -2.05);
    for (const x of [-4.65, 2.65]) {
      box(0.18, 2.15, 0.85, oak, x, 1.07, -2.05);
      cyl(0.07, 0.07, 1.8, dark, x, 1.05, -1.6);
      mesh(new THREE.SphereGeometry(0.11), brass, x, 2.4, -1.7);
    }

    const others = new THREE.Group();
    scene.add(others);

    const slip = (p: THREE.Object3D, x: number, y: number, z: number, tilt: number) => {
      const m = mesh(
        new THREE.PlaneGeometry(0.22, 0.55),
        M({ map: parch(64, 160), side: THREE.DoubleSide }),
        x,
        y,
        z,
        p,
      );
      m.rotation.z = tilt;
      return m;
    };

    const book = (
      p: THREE.Object3D,
      cx: number,
      w: number,
      h: number,
      color: string,
      z: number,
      spineMark?: string,
    ) => {
      const c = leather(color);
      const spine = M({
        roughness: 0.6,
        map: tex(128, 512, (g) => {
          grain(g, color, 128, 512, 3500);
          g.fillStyle = '#c49a4a';
          g.strokeStyle = '#c49a4a';
          for (const y of [24, 42, 440, 468]) g.fillRect(0, y, 128, 5);
          if (spineMark) {
            g.save();
            g.fillStyle = '#e8cf95';
            g.font = 'bold 40px "Noto Serif TC", Georgia, serif';
            g.textAlign = 'center';
            g.textBaseline = 'middle';
            spineMark.split('').forEach((ch, idx) => {
              g.fillText(ch, 64, 150 + idx * 54);
            });
            g.restore();
          } else {
            g.translate(64, rnd(290, 180));
            g.rotate(Math.PI / 4);
            g.lineWidth = 4;
            const r = rnd(32, 16);
            g.strokeRect(-r, -r, r * 2, r * 2);
            g.fillRect(-6, -6, 12, 12);
          }
        }),
      });
      box(w, h, 0.66, [c, c, pages, c, spine, c], cx, 0.2 + h / 2, z, p);
      for (const k of [0.18, 0.8]) {
        box(w + 0.015, 0.05, 0.03, c, cx, 0.2 + h * k, z + 0.34, p);
      }
    };

    const colors = ['#5c1c16', '#1f3a2a', '#24304a', '#5a3a1c', '#3d1f2e', '#6b4a22'];
    let bx = -4.5;
    let bn = 0;
    while (bx < 2.45) {
      const kind: DeskMenuItemId | null = bn === 4 ? 'phone' : bn === 11 ? 'case' : null;
      const w = Math.min(kind ? 0.54 : rnd(0.34, 0.22), 2.53 - bx);
      const h = kind ? 1.65 : rnd(1.65, 1.15);
      const z = kind ? -1.84 : rnd(-1.98, -2.08);
      const p = kind ? addItem(kind, 0, 0) : others;
      const cx = bx + w / 2;

      book(
        p,
        cx,
        w,
        h,
        kind === 'phone' ? '#7a241a' : kind === 'case' ? '#8a6a3c' : colors[bn % 6],
        z,
        kind === 'phone' ? '名冊' : kind === 'case' ? '舊檔' : undefined,
      );

      if (kind === 'phone') {
        ring(0.11, 0.025, gild, cx, 0.9, z + 0.35, p, false);
        box(0.07, 0.55, 0.015, M({ color: 0x9e2316 }), cx + 0.12, h - 0.05, z + 0.37, p);
        addHitBox(p as THREE.Group, 'phone', 0.8, 1.9, 0.95, cx, 1.05, z + 0.1);
      } else if (kind === 'case') {
        [-0.15, 0, 0.15].forEach((d, i) => {
          const tab = box(0.11, 0.44, 0.02, M({ color: 0xe8bd45 }), cx + d, h + 0.22, z + 0.2 - i * 0.09, p);
          tab.rotation.z = rnd(0.2, -0.2);
        });
        addHitBox(p as THREE.Group, 'case', 0.85, 2.05, 0.95, cx, 1.12, z + 0.1);
      } else if (bn % 3 === 1) {
        // 書與書之間夾著泛黃紙條
        slip(others, cx, h + 0.22, z + 0.1, rnd(0.26, -0.26));
      }
      bx += w + 0.025;
      bn++;
    }

    // 書架上方釘著的泛黃紙條
    for (const sx of [-3.4, -0.6, 1.7]) {
      slip(scene, sx, 1.93, -1.5, rnd(0.18, -0.18));
      mesh(new THREE.SphereGeometry(0.035), brass, sx, 2.18, -1.48);
    }

    // 桌面零碎平放的舊書與書頁間夾著的泛黃紙條（加強年代感）
    const looseStack = (x: number, z: number, ry: number) => {
      const sg = new THREE.Group();
      sg.position.set(x, 0, z);
      sg.rotation.y = ry;
      scene.add(sg);
      const b1 = leather('#43241c');
      const b2 = leather('#203128');
      box(1.3, 0.18, 0.96, [pages, b1, b1, b1, pages, b1], 0, 0.09, 0, sg);
      box(1.12, 0.16, 0.82, [pages, b2, b2, b2, pages, b2], 0.06, 0.26, -0.02, sg).rotation.y = 0.18;
      // 夾在兩本書之間的泛黃紙條
      const note = mesh(
        new THREE.PlaneGeometry(0.32, 0.56),
        M({ map: parch(96, 160), side: THREE.DoubleSide }),
        0.48,
        0.19,
        0.12,
        sg,
      );
      note.rotation.set(-Math.PI / 2, 0, -0.45);
      const note2 = mesh(
        new THREE.PlaneGeometry(0.28, 0.44),
        M({ map: parch(96, 160), side: THREE.DoubleSide }),
        -0.36,
        0.35,
        0.2,
        sg,
      );
      note2.rotation.set(-Math.PI / 2, 0, 0.35);
    };
    looseStack(-3.55, -0.78, 0.22);
    looseStack(0.85, -1.08, -0.35);

    // 耳塞（降燥除煩）：木碟、蜂蠟、麻繩
    const ears = addItem('ears', -3.9, 0.78);
    cyl(0.6, 0.5, 0.1, oak, 0, 0.05, 0, ears);
    ring(0.57, 0.05, dark, 0, 0.11, 0, ears);
    const wax = M({ color: 0xd9a441, roughness: 0.35 });
    for (const s of [-1, 1]) {
      const e = mesh(new THREE.CapsuleGeometry(0.12, 0.14, 8, 20), wax, s * 0.22, 0.23, 0.08, ears);
      e.rotation.set(0, s * 0.4, Math.PI / 2 - s * 0.15);
    }
    mesh(
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(
          [
            [-0.34, 0.23, 0.08],
            [-0.4, 0.14, -0.2],
            [0, 0.13, -0.36],
            [0.4, 0.14, -0.2],
            [0.34, 0.23, 0.08],
          ].map((a) => new THREE.Vector3(a[0], a[1], a[2])),
        ),
        48,
        0.018,
        8,
      ),
      M({ color: 0xa89670 }),
      0,
      0,
      0,
      ears,
    );
    addHitBox(ears, 'ears', 1.4, 0.55, 1.35, 0, 0.25, 0);

    // 信紙（初步還原 · 單人模擬）
    const paper = addItem('paper', -2.0, 0.65);
    const pgMesh = sheet(
      1.8,
      2.3,
      parch(540, 690, (g) => {
        g.strokeStyle = '#4a2c14';
        g.fillStyle = '#4a2c14';
        g.lineWidth = 4;
        for (const [cx, cy, r] of [
          [200, 230, 120],
          [330, 490, 95],
        ]) {
          g.beginPath();
          for (let a = 0; a < 6.2; a += 0.25) {
            const q = r * rnd(1.2, 0.8);
            g.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q);
          }
          g.closePath();
          g.stroke();
        }
        g.setLineDash([12, 12]);
        g.beginPath();
        g.moveTo(180, 220);
        g.bezierCurveTo(440, 260, 120, 400, 330, 480);
        g.stroke();
        g.setLineDash([]);
        g.fillRect(0, 345, 540, 2);
        g.save();
        g.translate(420, 120);
        for (let i = 0; i < 8; i++) {
          g.rotate(Math.PI / 4);
          g.beginPath();
          g.moveTo(0, i % 2 ? -70 : -40);
          g.lineTo(9, 0);
          g.lineTo(-9, 0);
          g.fill();
        }
        g.restore();
      }),
      0,
      0.025,
      0,
      paper,
      0.07,
    );
    const pp = pgMesh.geometry.attributes.position as THREE.BufferAttribute;
    pp.setZ(1, 0.16);
    pp.setZ(2, 0.04);
    pgMesh.geometry.computeVertexNormals();
    addHitBox(paper, 'paper', 2.0, 0.35, 2.45, 0, 0.14, 0);

    // 鵝毛筆與墨瓶（帳號與個人戰績）
    const pen = addItem('pen', -0.45, 0.55);
    cyl(0.22, 0.27, 0.34, M({ color: 0x10141c, roughness: 0.15, metalness: 0.45 }), 0, 0.17, -0.65, pen);
    cyl(0.12, 0.12, 0.12, brass, 0, 0.4, -0.65, pen);
    const quill = new THREE.Group();
    quill.position.set(0.05, 0.05, 0.8);
    quill.rotation.y = 0.35;
    pen.add(quill);
    const qs = new THREE.Shape();
    qs.moveTo(0, 0);
    qs.bezierCurveTo(0.34, 0.3, 0.3, 0.9, 0, 1.35);
    qs.bezierCurveTo(-0.22, 1, -0.2, 0.8, -0.06, 0.68);
    qs.lineTo(-0.22, 0.55);
    qs.bezierCurveTo(-0.2, 0.3, -0.08, 0.15, 0, 0);
    mesh(new THREE.ShapeGeometry(qs), M({ color: 0xd8d0bc, side: THREE.DoubleSide }), 0, 0.02, -0.2, quill).rotation.x =
      -Math.PI / 2;
    cyl(0.022, 0.006, 1.8, M({ color: 0x7a5a34 }), 0, 0.035, -0.45, quill).rotation.x = Math.PI / 2;
    addHitBox(pen, 'pen', 0.95, 0.62, 2.2, 0.05, 0.28, -0.05);

    // 厚重資料夾（線索拼湊 · 多人模擬）
    const folder = addItem('folder', 1.48, 0.58);
    folder.rotation.y = -0.08;
    const hide = leather('#3f2112');
    box(2.15, 0.1, 2.6, hide, 0, 0.05, 0, folder);
    box(2.15, 0.1, 2.6, hide, 0, 0.69, 0, folder);
    box(0.14, 0.74, 2.6, hide, -1.05, 0.37, 0, folder);
    box(
      2,
      0.54,
      2.46,
      M({
        map: tex(256, 128, (g) => {
          grain(g, '#c9ad74', 256, 128);
          g.fillStyle = '#6b4a2288';
          for (let y = 0; y < 128; y += rnd(7, 3)) g.fillRect(0, y, 256, 1);
        }),
      }),
      0,
      0.37,
      0,
      folder,
    );
    [0.2, 0.36, 0.52].forEach((y, i) => {
      box(0.4, 0.015, 0.6, pages, 1.02, y, i * 0.6 - 0.6, folder).rotation.y = rnd(0.2, -0.2);
    });
    for (const z of [-0.75, 0.75]) {
      box(2.2, 0.04, 0.13, dark, 0, 0.76, z, folder);
      box(0.04, 0.76, 0.13, dark, 1.09, 0.38, z, folder);
      box(0.2, 0.05, 0.2, brass, 0.65, 0.78, z, folder);
    }
    ring(0.3, 0.03, brass, -0.25, 0.755, -0.05, folder);
    box(0.24, 0.03, 0.24, brass, -0.25, 0.755, -0.05, folder).rotation.y = Math.PI / 4;
    cyl(0.19, 0.21, 0.07, M({ color: 0x8e1b12, roughness: 0.3 }), 0.5, 0.76, 0.42, folder);
    ring(0.11, 0.02, M({ color: 0x6a100a }), 0.5, 0.8, 0.42, folder);
    addHitBox(folder, 'folder', 2.45, 0.92, 2.75, 0.08, 0.45, 0);

    // 錫水杯（返回登入主畫面）
    const cup = addItem('cup', 3.72, 0.72);
    const cupMesh = mesh(
      new THREE.LatheGeometry(
        [
          [0, 0],
          [0.38, 0],
          [0.4, 0.08],
          [0.33, 0.15],
          [0.3, 0.85],
          [0.35, 0.94],
          [0.29, 0.94],
          [0.26, 0.22],
          [0, 0.2],
        ].map((a) => new THREE.Vector2(a[0], a[1])),
        40,
      ),
      pewter,
      0,
      0,
      0,
      cup,
    );
    (cupMesh.material as THREE.Material).side = THREE.DoubleSide;
    cyl(0.27, 0.27, 0.02, M({ color: 0x263845, roughness: 0.08, metalness: 0.2 }), 0, 0.74, 0, cup);
    ring(0.23, 0.05, pewter, 0.37, 0.5, 0, cup, false);
    ring(0.315, 0.025, pewter, 0, 0.68, 0, cup);
    addHitBox(cup, 'cup', 1.15, 1.15, 1.05, 0.12, 0.52, 0);

    // 提燈（右上角 · 點擊調整書桌亮度）
    const LX = 3.95;
    const LZ = -1.45;
    const lamp = addItem('lamp', LX, LZ);
    cyl(0.52, 0.62, 0.14, brass, 0, 0.07, 0, lamp);
    cyl(0.42, 0.5, 0.14, brass, 0, 0.2, 0, lamp);
    for (let i = 0; i < 4; i++) {
      const a = i * (Math.PI / 2) + 0.78;
      cyl(0.03, 0.03, 1.25, brass, Math.cos(a) * 0.42, 0.88, Math.sin(a) * 0.42, lamp);
    }
    const glassMesh = mesh(
      new THREE.CylinderGeometry(0.39, 0.39, 1.2, 32, 1, true),
      M({ color: 0xffd9a0, transparent: true, opacity: 0.16, roughness: 0.08, depthWrite: false }),
      0,
      0.88,
      0,
      lamp,
    );
    glassMesh.renderOrder = 2;
    ring(0.43, 0.045, brass, 0, 1.5, 0, lamp);
    mesh(new THREE.ConeGeometry(0.56, 0.45, 32), brass, 0, 1.75, 0, lamp);
    ring(0.22, 0.035, brass, 0, 2.15, 0, lamp, false);
    cyl(0.14, 0.15, 0.42, M({ color: 0xe8d8ae, emissive: 0x3a2408 }), 0, 0.48, 0, lamp);
    lamp.traverse((o) => {
      o.castShadow = false;
    });

    const flameGeo = new THREE.LatheGeometry(
      [
        [0, 0],
        [0.08, 0.05],
        [0.1, 0.13],
        [0.05, 0.27],
        [0, 0.42],
      ].map((a) => new THREE.Vector2(a[0], a[1])),
      20,
    );
    const flameMat = new THREE.MeshBasicMaterial({ color: 0xffd27a });
    geometriesToDispose.push(flameGeo);
    materialsToDispose.push(flameMat);
    const flame = new THREE.Mesh(flameGeo, flameMat);
    flame.position.set(0, 0.7, 0);
    lamp.add(flame);

    const glowMat = new THREE.SpriteMaterial({
      map: tex(128, 128, (g) => {
        const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
        r.addColorStop(0, '#ffd080cc');
        r.addColorStop(0.3, '#ff8a2055');
        r.addColorStop(1, '#0000');
        g.fillStyle = r;
        g.fillRect(0, 0, 128, 128);
      }),
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    materialsToDispose.push(glowMat);
    const glow = new THREE.Sprite(glowMat);
    glow.position.set(0, 0.9, 0);
    glow.raycast = () => {};
    lamp.add(glow);
    addHitBox(lamp, 'lamp', 1.3, 2.3, 1.3, 0, 1.1, 0);

    // 生活痕跡與桌面雜物
    const decal = (x: number, z: number, r: number, draw: (g: CanvasRenderingContext2D) => void) => {
      const mat = M({
        map: tex(128, 128, draw),
        transparent: true,
        depthWrite: false,
        roughness: 0.35,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      const m = mesh(new THREE.PlaneGeometry(r, r), mat, x, 0.008, z);
      m.rotation.x = -Math.PI / 2;
      m.castShadow = false;
    };
    const stain = (g: CanvasRenderingContext2D) => {
      g.strokeStyle = '#1a080288';
      g.lineWidth = 5;
      g.beginPath();
      g.arc(64, 64, 52, 0.4, 5.7);
      g.stroke();
    };
    const blot = (g: CanvasRenderingContext2D) => {
      g.fillStyle = '#07060cdd';
      for (let i = 0; i < 14; i++) {
        g.beginPath();
        g.arc(
          64 + rnd(45, -45) * (i > 2 ? 1 : 0),
          64 + rnd(45, -45) * (i > 2 ? 1 : 0),
          i < 3 ? rnd(22, 12) : rnd(6, 1),
          0,
          Math.PI * 2,
        );
        g.fill();
      }
    };
    decal(3, 1.5, 0.85, stain);
    decal(2.75, 1.68, 0.85, stain);
    decal(-0.9, -0.1, 0.6, blot);
    decal(0.1, 1.9, 0.3, blot);

    const drips = (x: number, y: number, z: number, r: number) => {
      for (let i = 0; i < 12; i++) {
        const s = mesh(new THREE.SphereGeometry(rnd(0.09, 0.03)), wx, x + rnd(r, -r), y, z + rnd(r, -r));
        s.scale.y = 0.3;
      }
    };
    drips(3.45, 0.02, -0.8, 0.25);

    for (let i = 0; i < 9; i++) {
      cyl(
        0.13,
        0.13,
        0.03,
        i % 3 ? brass : pewter,
        i < 4 ? 2.75 : rnd(3.5, 2.5),
        i < 4 ? 0.02 + i * 0.032 : 0.02,
        i < 4 ? 1.95 : rnd(2.3, 1.7),
      );
    }
    ring(0.14, 0.035, iron, -3.1, 0.04, 1.9);
    box(0.55, 0.05, 0.06, iron, -2.7, 0.04, 1.9);
    box(0.06, 0.05, 0.15, iron, -2.48, 0.04, 1.98);
    box(0.06, 0.05, 0.1, iron, -2.6, 0.04, 1.96);

    cyl(0.6, 0.52, 0.07, oak, 3.15, 0.04, -0.45);
    const loaf = mesh(
      new THREE.SphereGeometry(0.34, 24, 16),
      M({ map: tex(128, 128, (g) => grain(g, '#a86b2c', 128, 128, 1500)) }),
      3.05,
      0.24,
      -0.5,
    );
    loaf.scale.set(1.3, 0.65, 0.95);
    mesh(new THREE.SphereGeometry(0.21, 24, 16), M({ color: 0x8a2a18, roughness: 0.35 }), 3.55, 0.28, -0.2);
    cyl(0.012, 0.012, 0.14, dark, 3.55, 0.52, -0.2);
    for (let i = 0; i < 40; i++) {
      box(0.025, 0.02, 0.025, pages, rnd(3.8, 2.6), 0.09, rnd(0, -0.9)).rotation.y = rnd(3);
    }

    for (const [rx, rz] of [
      [-3.0, -0.85],
      [-0.05, -1.15],
    ]) {
      const g = new THREE.IcosahedronGeometry(0.23, 1);
      const a = g.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < a.count; i++) {
        const k = 1 + 0.18 * Math.sin(a.getX(i) * 71 + a.getY(i) * 53 + a.getZ(i) * 37);
        a.setXYZ(i, a.getX(i) * k, a.getY(i) * k, a.getZ(i) * k);
      }
      g.computeVertexNormals();
      mesh(g, M({ color: 0xc9b487, flatShading: true }), rx, 0.2, rz);
    }

    for (const [sx, sz, ry] of [
      [-4.45, -0.7, 0.5],
      [-4.2, -0.95, 0.2],
    ]) {
      const g = new THREE.Group();
      g.position.set(sx, 0.14, sz);
      g.rotation.y = ry;
      scene.add(g);
      cyl(0.13, 0.13, 1.2, pages, 0, 0, 0, g).rotation.z = Math.PI / 2;
      ring(0.135, 0.018, red, 0, 0, 0, g, false).rotation.y = Math.PI / 2;
    }

    for (const d of [-0.17, 0.17]) ring(0.15, 0.02, iron, -1.55 + d, 0.07, 1.45);
    box(0.08, 0.02, 0.03, iron, -1.55, 0.08, 1.4);
    cyl(0.06, 0.06, 0.7, red, 0.95, 0.06, 2.15).rotation.z = Math.PI / 2;
    box(0.6, 0.02, 0.09, pewter, -0.85, 0.03, 1.75).rotation.y = 0.6;
    box(0.45, 0.07, 0.11, dark, -1.27, 0.05, 2.04).rotation.y = 0.6;
    box(0.9, 0.03, 0.6, M({ map: parch(128, 96) }), -2.95, 0.02, -0.3).rotation.y = -0.3;
    cyl(0.11, 0.12, 0.05, red, -2.95, 0.05, -0.3);

    // 書架頂、花瓶、殘燭、牆掛乾燥花草與蛛網
    (
      [
        [0.95, '#3d1f2e'],
        [0.8, '#1f3a2a'],
        [0.65, '#5a3a1c'],
      ] as const
    ).forEach(([w, c], i) => {
      const l = leather(c);
      box(w, 0.17, 0.62, [pages, l, l, l, pages, l], -1.4, 2.39 + i * 0.17, -2.05).rotation.y = rnd(
        0.2,
        -0.2,
      );
    });
    const vase = mesh(
      new THREE.LatheGeometry(
        [
          [0, 0],
          [0.22, 0],
          [0.33, 0.25],
          [0.14, 0.55],
          [0.18, 0.7],
        ].map((a) => new THREE.Vector2(a[0], a[1])),
        32,
      ),
      M({ color: 0x7a4328, side: THREE.DoubleSide }),
      -3.6,
      2.3,
      -2.1,
    );
    vase.castShadow = !isSoftwareGl;
    cyl(0.11, 0.12, 0.34, wx, 1.4, 2.47, -2);
    cyl(0.24, 0.26, 0.04, pewter, 1.4, 2.32, -2);
    drips(1.4, 2.35, -2, 0.15);

    const herbMatA = M({ color: 0x6b6434 });
    const herbMatB = M({ color: 0x80566a });
    for (const hx of [-2.6, 0.3]) {
      mesh(new THREE.SphereGeometry(0.05), iron, hx, 3.4, -2.7);
      for (let i = 0; i < 24; i++) {
        const dx = rnd(0.3, -0.3);
        const t = cyl(0.008, 0.008, 0.65, herbMatA, hx + dx / 2, 3.08, -2.65 + rnd(0.08, -0.08));
        t.rotation.z = dx * 0.9;
        mesh(
          new THREE.SphereGeometry(rnd(0.06, 0.025), 6, 4),
          i % 3 ? herbMatA : herbMatB,
          hx + dx,
          2.77 + rnd(0.1, -0.1),
          t.position.z,
        );
      }
    }

    const webVerts: number[] = [];
    for (let i = 0; i < 7; i++) {
      const a = (i / 6) * 1.57;
      webVerts.push(
        -4.55,
        2.08,
        -1.6,
        -4.55 + Math.cos(a) * 0.7,
        2.08 - Math.sin(a) * 0.7,
        -1.6,
      );
      for (const r of [0.25, 0.45, 0.62]) {
        const b = ((i + 1) / 6) * 1.57;
        if (i < 6) {
          webVerts.push(
            -4.55 + Math.cos(a) * r,
            2.08 - Math.sin(a) * r,
            -1.6,
            -4.55 + Math.cos(b) * r,
            2.08 - Math.sin(b) * r,
            -1.6,
          );
        }
      }
    }
    const wg = new THREE.BufferGeometry();
    wg.setAttribute('position', new THREE.Float32BufferAttribute(webVerts, 3));
    const webMat = new THREE.LineBasicMaterial({ color: 0xbbb0a0, transparent: true, opacity: 0.25 });
    geometriesToDispose.push(wg);
    materialsToDispose.push(webMat);
    const webl = new THREE.LineSegments(wg, webMat);
    webl.raycast = () => {};
    scene.add(webl);

    // 浮塵粒子
    const dg = new THREE.BufferGeometry();
    dg.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(
        Array.from({ length: 600 }, (_, i) => [rnd(3, -3), rnd(3.2, 0.2), rnd(1, -1.5)][i % 3]),
        3,
      ),
    );
    const dustMat = new THREE.PointsMaterial({
      color: 0xffcf8a,
      size: 0.018,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });
    geometriesToDispose.push(dg);
    materialsToDispose.push(dustMat);
    const dust = new THREE.Points(dg, dustMat);
    dust.position.x = 2;
    dust.raycast = () => {};
    scene.add(dust);

    // 三點式暖冷燈光配置
    const hemi = new THREE.HemisphereLight(0x8a7a90, 0x241208, 0.6);
    scene.add(hemi);
    const key = new THREE.PointLight(0xffaa55, 16, 0, 1);
    key.position.set(3.3, 3.4, -0.3);
    key.castShadow = !isSoftwareGl;
    if (!isSoftwareGl) {
      key.shadow.mapSize.set(2048, 2048);
      key.shadow.bias = -0.001;
      key.shadow.radius = 4;
    }
    scene.add(key);
    const fire = new THREE.PointLight(0xff8a2a, 5.2, 0, 1.4);
    fire.position.set(LX, 1.0, LZ);
    scene.add(fire);

    // 克隆可互動物件材質以利獨立微光高亮
    items.forEach((g) => {
      g.traverse((o) => {
        if ((o as THREE.Mesh).isMesh && !hitTargets.includes(o)) {
          const m = (o as THREE.Mesh).material;
          if (Array.isArray(m)) {
            const clones = m.map((mat) => mat.clone());
            clones.forEach((cl) => materialsToDispose.push(cl));
            (o as THREE.Mesh).material = clones;
          } else if (m) {
            const clone = m.clone();
            materialsToDispose.push(clone);
            (o as THREE.Mesh).material = clone;
          }
        }
      });
    });

    itemsMapRef.current = itemsMap;

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // 互動拾取與懸停狀態
    const ray = new THREE.Raycaster();
    const mouse = new THREE.Vector2();
    let hover: THREE.Group | null = null;
    let keyboardIdx = -1;
    let lastPickAt = 0;

    const setHighlight = (g: THREE.Group | null, on: boolean) => {
      g?.traverse((o) => {
        if (hitTargets.includes(o)) return;
        const raw = (o as THREE.Mesh).material;
        const mats = Array.isArray(raw) ? raw : raw ? [raw] : [];
        mats.forEach((mat) => {
          const std = mat as THREE.MeshStandardMaterial;
          if (std.emissive) {
            std.emissive.setHex(on ? 0x4a2909 : 0x000000);
          }
        });
      });
    };

    const setHoverGroup = (g: THREE.Group | null) => {
      if (g !== hover) {
        setHighlight(hover, false);
        hover = g;
        setHighlight(hover, true);
        setHoveredId(hover ? (hover.userData.id as DeskMenuItemId) : null);
      }
    };

    const pickItem = (e: PointerEvent): THREE.Group | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      mouse.set(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        1 - ((e.clientY - rect.top) / rect.height) * 2,
      );
      ray.setFromCamera(mouse, camera);
      const hits = ray.intersectObjects(hitTargets, false);
      if (hits.length === 0) return null;
      const id = hits[0].object.userData.id as DeskMenuItemId | undefined;
      return id ? itemsMap.get(id) ?? null : null;
    };

    const triggerChoose = (g: THREE.Group | null) => {
      if (!g) return;
      const id = g.userData.id as DeskMenuItemId;
      if (id === 'lamp') {
        const cur = lampLevelRef.current;
        const next = cur < 0.85 ? 1.0 : cur < 1.2 ? 1.38 : 0.62;
        lampLevelRef.current = next;
        setLampLevelLabel(next < 0.85 ? '微暗' : next < 1.2 ? '適中' : '明亮');
      }
      onSelectRef.current(id);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (activeModalRef.current) {
        setHoverGroup(null);
        return;
      }
      const now = performance.now();
      if (now - lastPickAt < 28) {
        // Still update parallax mouse vector cheaply
        const rect = renderer.domElement.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          mouse.set(
            ((e.clientX - rect.left) / rect.width) * 2 - 1,
            1 - ((e.clientY - rect.top) / rect.height) * 2,
          );
        }
        return;
      }
      lastPickAt = now;
      setHoverGroup(pickItem(e));
    };

    const onPointerUp = (e: PointerEvent) => {
      if (activeModalRef.current) return;
      if (e.button !== 0) return;
      triggerChoose(pickItem(e));
    };

    const onContextMenu = (e: MouseEvent) => {
      if (activeModalRef.current) return;
      e.preventDefault();
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (activeModalRef.current) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest('input, textarea, select')) return;

      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        const dir = e.key === 'ArrowRight' ? 1 : -1;
        keyboardIdx =
          keyboardIdx < 0 ? 0 : (keyboardIdx + dir + ITEM_ORDER.length) % ITEM_ORDER.length;
        const g = itemsMap.get(ITEM_ORDER[keyboardIdx]) ?? null;
        setHoverGroup(g);
      } else if (e.key === 'Enter' && hover) {
        triggerChoose(hover);
      }
    };

    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('contextmenu', onContextMenu);
    window.addEventListener('keydown', onKeyDown);

    const resize = () => {
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    window.addEventListener('resize', resize);
    resize();

    // 動畫迴圈（支援軟體 WebGL afterDraw 節流）
    const clock = new THREE.Clock();
    const look = _baseLook.clone();
    let f = 1;
    let burst = 0;
    let nextBurst = 2.5;
    let frameId = 0;
    let disposed = false;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (disposed) return;
      const dt = Math.min(clock.getDelta(), 0.05);
      const t = clock.elapsedTime;

      if (t > nextBurst) {
        burst = (Math.random() < 0.5 ? -0.55 : 0.6) * calm;
        nextBurst = t + rnd(6, 2.5);
      }
      burst *= Math.exp(-dt * 3);
      const jitter = (Math.sin(t * 11) * 0.035 + Math.sin(t * 23) * 0.025 + rnd(0.03, -0.03)) * calm;
      const targetLevel = lampLevelRef.current;
      f += (targetLevel * (1 + jitter + burst) - f) * (1 - Math.exp(-dt * 15));

      flame.scale.set(0.6 + f * 0.45, Math.max(0.25, f * f * 0.68 + 0.28), 0.6 + f * 0.45);
      flame.rotation.z = Math.sin(t * 7) * 0.08 * calm;
      glow.scale.setScalar(0.65 + f * 1.45);
      key.intensity = 16 * f;
      fire.intensity = 5.2 * f * f;
      hemi.intensity = 0.28 + 0.36 * f;
      renderer.toneMappingExposure = 0.36 + 0.72 * f;

      if (vigRef.current) {
        vigRef.current.style.opacity = String(Math.max(0.32, Math.min(1, 1.42 - f * 0.68)));
      }

      const activeOpen = openGroupRef.current;
      for (const g of items) {
        const lift = g === hover || g === activeOpen ? 0.09 : 0;
        g.position.y = THREE.MathUtils.damp(g.position.y, lift, 10, dt);
      }

      _goal.copy(_baseLook);
      if (activeOpen) {
        _box.setFromObject(activeOpen);
        _box.getCenter(_boxCenter);
        _goal.lerp(_boxCenter, 0.25);
      }
      look.x = THREE.MathUtils.damp(look.x, _goal.x, 4.5, dt);
      look.y = THREE.MathUtils.damp(look.y, _goal.y, 4.5, dt);
      look.z = THREE.MathUtils.damp(look.z, _goal.z, 4.5, dt);

      const k = Math.max(1, 1.6 / camera.aspect) * (activeOpen ? 0.93 : 1);
      _camGoal.copy(_offset).multiplyScalar(k).add(look);
      _camGoal.x = look.x + mouse.x * 0.25 * calm;
      camera.position.x = THREE.MathUtils.damp(camera.position.x, _camGoal.x, 5.5, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, _camGoal.y, 5.5, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, _camGoal.z, 5.5, dt);
      camera.lookAt(look);

      dust.position.y = Math.sin(t * 0.3) * 0.08 * calm;

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    if (isSoftwareGl) {
      tick();
    } else {
      frameId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('contextmenu', onContextMenu);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', resize);

      itemsMapRef.current.clear();
      envTarget.dispose();
      texturesToDispose.forEach((t) => t.dispose());
      geometriesToDispose.forEach((g) => g.dispose());
      materialsToDispose.forEach((m) => m.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const hoveredMeta = hoveredId && !activeModalId ? DESK_ITEM_META[hoveredId] : null;
  const totalSocialBadge = unreadBadgeCount + pendingRequestCount;

  // Smart tooltip positioning so it never clips viewport edges
  const tooltipLeft = Math.min(Math.max(16, cursorPos.x + 26), (typeof window !== 'undefined' ? window.innerWidth : 1280) - 270);
  const tooltipTop = Math.min(Math.max(16, cursorPos.y - 14), (typeof window !== 'undefined' ? window.innerHeight : 720) - 96);

  return (
    <div
      data-testid="study-desk-menu"
      className={`fixed inset-0 z-20 overflow-hidden bg-[#0c0806] select-none ${
        cursorOverText ? 'cursor-text' : 'desk-lantern-cursor-host'
      }`}
    >
      {/* Isolated WebGL canvas mount */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* Warm candlelight vignette */}
      <div
        ref={vigRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background: 'radial-gradient(ellipse at 72% 45%, transparent 30%, rgba(0, 0, 0, 0.87) 100%)',
        }}
      />

      {webglLost && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#0c0806]/95 p-6 text-center">
          <div className="max-w-sm space-y-3 horror-chamber-panel p-6 rounded-[4px]">
            <h2 className="font-display text-lg font-bold text-[#f3e8d6]">畫面渲染暫時中斷</h2>
            <p className="text-xs text-[#b5a48f] leading-relaxed">
              請重新整理頁面以恢復 3D 書桌場景。
            </p>
          </div>
        </div>
      )}

      {/* Quiet minimal corner identity + desk lamp indicator */}
      <div className="pointer-events-none absolute top-4 left-5 z-20 flex items-center gap-3 text-xs text-[#d6c3a8]/85 hud-text-shadow">
        <span className="font-display text-sm font-bold tracking-[0.2em] text-[#f3e8d6]">
          尋跡異度
        </span>
        <span aria-hidden="true" className="text-[#8a7054]">·</span>
        <span>{playerName}</span>
        {totalSocialBadge > 0 && (
          <>
            <span aria-hidden="true" className="text-[#8a7054]">·</span>
            <span className="text-[#fbbf24] font-medium">
              聯繫人新通知 {totalSocialBadge}
            </span>
          </>
        )}
      </div>

      <div className="pointer-events-none absolute top-4 right-5 z-20 flex items-center gap-2 text-[11px] text-[#c2af96]/80 hud-text-shadow">
        <span>提燈亮度：{lampLevelLabel}</span>
      </div>

      {/* Subtle bottom accessible quick index bar for touch / keyboard discoverability */}
      {!activeModalId && (
        <div className="pointer-events-auto absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex flex-wrap items-center justify-center gap-1.5 sm:gap-3 px-4 py-1.5 max-w-[95vw] rounded-[4px] bg-[#0b0705]/78 border border-[#9a7248]/22 text-[11px] text-[#cbb89d]">
          {(['ears', 'paper', 'folder', 'case', 'phone', 'pen', 'cup'] as DeskMenuItemId[]).map((id) => {
            const meta = DESK_ITEM_META[id];
            const isActive = hoveredId === id;
            const showDot = id === 'phone' && totalSocialBadge > 0;
            return (
              <button
                key={id}
                type="button"
                data-testid={`desk-quick-${id}`}
                onMouseEnter={() => setHoveredId(id)}
                onMouseLeave={() => setHoveredId((prev) => (prev === id ? null : prev))}
                onClick={() => onSelectItem(id)}
                className={`px-2 py-1 rounded-[3px] whitespace-nowrap transition-colors cursor-pointer ${
                  isActive
                    ? 'text-[#fef3c7] bg-[#3f2610]/90'
                    : 'text-[#cbb89d] hover:text-[#f5ebd9] hover:bg-[#23150a]/80'
                }`}
              >
                {meta.title}
                {showDot ? ` (${totalSocialBadge})` : ''}
              </button>
            );
          })}
        </div>
      )}

      {/* Two-line floating hover tooltip */}
      {hoveredMeta && cursorPos.visible && (
        <div
          data-testid="desk-hover-tooltip"
          className="pointer-events-none fixed z-40 px-3.5 py-2.5 rounded-[4px] bg-[#140d09]/95 border border-[#b8894c]/55 shadow-[0_12px_32px_rgba(0,0,0,0.8)] max-w-[250px]"
          style={{
            left: `${tooltipLeft}px`,
            top: `${tooltipTop}px`,
          }}
        >
          <div className="font-display text-base font-bold tracking-[0.14em] text-[#fef3c7] leading-snug">
            {hoveredMeta.title}
          </div>
          <div className="mt-0.5 text-[11px] text-[#cbb89d] leading-relaxed">
            {hoveredMeta.desc}
          </div>
        </div>
      )}

      {/* Custom Handheld Lantern Cursor (dims & flickers on left or right click) */}
      <div
        ref={cursorRef}
        aria-hidden="true"
        data-testid="lantern-cursor"
        data-flicker={lampFlicker ? 'true' : 'false'}
        className={`pointer-events-none fixed top-0 left-0 z-[120] transition-opacity duration-100 ${
          cursorPos.visible && !cursorOverText ? 'opacity-100' : 'opacity-0'
        }`}
        style={{
          willChange: 'transform',
        }}
      >
        {/* Warm ambient radial light following the cursor */}
        <div
          ref={haloRef}
          className={lampFlicker ? 'cursor-lantern-halo-flicker' : 'cursor-lantern-halo'}
          style={{
            position: 'absolute',
            left: '18px',
            top: '20px',
            width: '120px',
            height: '120px',
            transform: 'translate(-50%, -50%)',
            borderRadius: '9999px',
            background:
              'radial-gradient(circle, rgba(255, 200, 108, 0.34) 0%, rgba(255, 136, 36, 0.14) 38%, rgba(255, 110, 20, 0) 72%)',
          }}
        />
        <svg
          width="36"
          height="46"
          viewBox="0 0 36 46"
          fill="none"
          className={lampFlicker ? 'cursor-lantern-flicker' : 'cursor-lantern-steady'}
          style={{
            filter: lampFlicker
              ? 'drop-shadow(0 2px 3px rgba(0,0,0,0.9))'
              : 'drop-shadow(0 0 10px rgba(255,176,72,0.75)) drop-shadow(0 2px 4px rgba(0,0,0,0.9))',
          }}
        >
          {/* Top carrying handle ring */}
          <path
            d="M12 10C12 5.2 24 5.2 24 10"
            stroke="#c99b4e"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
          <circle cx="18" cy="4.8" r="2.2" stroke="#e5b867" strokeWidth="1.6" />
          {/* Brass cap */}
          <path d="M9 13L18 7.5L27 13H9Z" fill="#7c5624" stroke="#d9aa5b" strokeWidth="1.1" />
          <rect x="8.5" y="13" width="19" height="2.6" rx="1" fill="#a87932" stroke="#f0c87a" strokeWidth="0.7" />
          {/* Glass chamber */}
          <rect
            x="10.5"
            y="15.6"
            width="15"
            height="19.4"
            rx="2"
            fill={lampFlicker ? 'rgba(58, 36, 18, 0.65)' : 'rgba(255, 204, 110, 0.34)'}
            stroke="#c49448"
            strokeWidth="1.1"
          />
          {/* Flame inside lantern */}
          <path
            ref={flameRef}
            d="M18 19.2C20.2 23.2 21.8 25.4 21.8 28.4C21.8 30.8 20.1 32.2 18 32.2C15.9 32.2 14.2 30.8 14.2 28.4C14.2 25.4 15.8 23.2 18 19.2Z"
            fill={lampFlicker ? '#7c3f14' : '#ffcf6b'}
          />
          <path
            d="M18 22.8C19.3 25.2 20.1 26.6 20.1 28.5C20.1 30 19.1 31 18 31C16.9 31 15.9 30 15.9 28.5C15.9 26.6 16.7 25.2 18 22.8Z"
            fill={lampFlicker ? '#3d1c08' : '#fff6d6'}
          />
          {/* Vertical brass cage ribs */}
          <path d="M14.5 15.6V35M21.5 15.6V35" stroke="#8a622a" strokeWidth="0.9" opacity="0.7" />
          {/* Brass base */}
          <rect x="8.5" y="35" width="19" height="3.2" rx="1" fill="#8b6227" stroke="#d9aa5b" strokeWidth="0.8" />
          <path d="M7.5 38.2H28.5L26.5 42H9.5L7.5 38.2Z" fill="#5e3f16" stroke="#b98a42" strokeWidth="0.9" />
        </svg>
      </div>
    </div>
  );
}
