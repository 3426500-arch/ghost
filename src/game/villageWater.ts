import * as THREE from 'three';

// 河道中心線（平面圖像素座標，和地圖建模用的是同一組點）
const CREEK = [[8,224],[60,234],[100,262],[130,292],[180,305],[208,325],[220,370],[250,398],[300,415],[340,430],[375,455],[408,470],[450,497],[477,555],[502,597],[539,628],[593,638],[631,651],[670,672],[708,676],[728,713],[747,748],[785,763],[835,790],[860,800]];
const RAVINE = [[8,1066],[25,1060],[71,1039],[143,1024],[186,1003],[214,971],[268,960],[311,946],[350,971],[379,996],[421,1028],[440,1055],[469,1081],[491,1100],[520,1140]];

const vertexShader = /* glsl */ `
  varying vec2 vFlow;
  varying float vEdge;
  varying vec3 vWorld;
  uniform float halfWidth;
  #include <fog_pars_vertex>
  void main() {
    vFlow = uv;
    vEdge = uv.x / halfWidth;
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    vec4 mvPosition = viewMatrix * world;
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }`;

const fragmentShader = /* glsl */ `
  uniform float time, speed, bloodAmount, halfWidth;
  uniform vec3 moonDir;
  varying vec2 vFlow;
  varying float vEdge;
  varying vec3 vWorld;
  #include <fog_pars_fragment>

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x),
               mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  float height(vec2 p, float t) {
    float a = noise(vec2(p.x * 0.9, (p.y - t * 1.0) * 0.55));
    float b = noise(vec2(p.x * 2.1 + 7.0, (p.y - t * 1.35) * 1.3));
    float c = noise(vec2(p.x * 4.5, (p.y - t * 0.8) * 3.0));
    return a * 0.55 + b * 0.32 + c * 0.13;
  }
  void main() {
    float t = time * speed;
    vec2 p = vFlow;
    p.x += sin(p.y * 0.23) * 0.8;
    float e = 0.12;
    float h  = height(p, t);
    float hx = height(p + vec2(e, 0.0), t) - h;
    float hy = height(p + vec2(0.0, e), t) - h;
    vec3 n = normalize(vec3(-hx * 2.6, 1.0, -hy * 2.6));

    vec3 view = normalize(cameraPosition - vWorld);
    float fres = pow(1.0 - max(dot(view, n), 0.0), 4.0);
    vec3 col = mix(vec3(0.006, 0.011, 0.012), vec3(0.075, 0.11, 0.19), clamp(fres * 1.3, 0.0, 1.0));
    col += vec3(0.02, 0.03, 0.045) * smoothstep(0.45, 0.8, h);

    vec3 halfV = normalize(view + normalize(moonDir));
    col += vec3(0.45, 0.55, 0.8) * pow(max(dot(n, halfV), 0.0), 90.0) * 0.9;

    float cloud = noise(vec2(p.x * 0.45, (p.y - t * 0.7) * 0.11)) * 0.7
                + noise(vec2(p.x * 1.3, (p.y - t * 0.85) * 0.35)) * 0.3;
    col = mix(col, vec3(0.032, 0.001, 0.001), smoothstep(0.58, 0.86, cloud) * bloodAmount);

    float streak = noise(vec2(p.x * 4.5, (p.y - t * 1.2) * 0.6));
    col += vec3(0.03, 0.042, 0.065) * smoothstep(0.7, 0.95, streak) * (0.5 + h);
    float foam = smoothstep(0.78, 1.0, abs(vEdge)) * smoothstep(0.55, 0.85, noise(vec2(p.x * 8.0, (p.y - t * 0.5) * 3.5)));
    col += vec3(0.05, 0.058, 0.065) * foam;

    gl_FragColor = vec4(col, 0.93);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }`;

function ribbon(points: number[][], halfWidth: number, y: number) {
  const curve = new THREE.CatmullRomCurve3(
    points.map(([px, py]) => new THREE.Vector3((px - 432) / 2.31, y, (py - 618) / 2.31)), false, 'catmullrom', 0.5);
  const length = curve.getLength();
  const steps = Math.ceil(length / 1.5);
  const pos: number[] = [], uv: number[] = [], index: number[] = [];
  const clamp = THREE.MathUtils.clamp;
  for (let i = 0; i <= steps; i++) {
    const p = curve.getPointAt(i / steps), t = curve.getTangentAt(i / steps);
    const nx = -t.z, nz = t.x;
    for (const side of [-1, 1]) {
      pos.push(clamp(p.x + nx * side * halfWidth, -176.6, 176.6), y, clamp(p.z + nz * side * halfWidth, -221.6, 221.6));
      uv.push(side * halfWidth, (i / steps) * length);
    }
    if (i < steps) { const a = i * 2; index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeBoundingSphere();
  return g;
}

/**
 * 建立會流動的溪水，並隱藏 GLB 裡原本的靜態水面（井水保留）。
 * speed: 流速；blood: 血色濃度 0~1。回傳 { update(dt), dispose() }
 */
export function createFlowingWater(scene: THREE.Object3D, mapRoot: THREE.Object3D | null = null, { speed = 1.6, blood = 0.65 } = {}) {
  if (mapRoot) {
    mapRoot.updateMatrixWorld(true);
    const box = new THREE.Box3();
    mapRoot.traverse((obj) => {
      const o = obj as THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
      if (o.isMesh && o.material.name === 'M_MuddyWater' && box.setFromObject(o).max.y < -1) o.visible = false;
    });
  }
  const time = { value: 0 };
  const meshes = ([[CREEK, 4.6, -1.65, 1.0], [RAVINE, 5.0, -7.7, 1.8]] as const).map((row) => {
    const [pts, hw, y, rate] = row as [number[][], number, number, number];
    const material = new THREE.ShaderMaterial({
      uniforms: {
        ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
        speed: { value: speed * rate }, bloodAmount: { value: blood }, halfWidth: { value: hw },
        moonDir: { value: new THREE.Vector3(-40, 70, -30).normalize() },
      },
      vertexShader, fragmentShader, fog: true, transparent: true, side: THREE.DoubleSide,
    });
    material.uniforms.time = time;
    const mesh = new THREE.Mesh(ribbon(pts, hw, y), material);
    scene.add(mesh);
    return mesh;
  });
  return {
    meshes,
    update(dt: number) { time.value = (time.value + dt) % 3600; },
    dispose() { meshes.forEach((m) => { scene.remove(m); m.geometry.dispose(); m.material.dispose(); }); },
  };
}
