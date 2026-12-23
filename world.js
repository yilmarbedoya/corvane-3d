import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.js';

/* All lengths are metres. +x is east, +z is south, towards the sea. */
export const FLOOR_H = 3.4;
export const SEA_Y = -7;
export const LEVELS = [];
for (let n = 1; n <= 12; n++) {
  // The tower steps back twice: at level 8 and at level 11.
  LEVELS.push(n <= 7 ? { n, nx: 6, nz: 4, cx: 0, cz: 0 } : n <= 10 ? { n, nx: 5, nz: 4, cx: 2, cz: 0 } : { n, nx: 4, nz: 3, cx: 4, cz: -2 });
}
const BAY = 4, OPEN = 9;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (x) => x * x * x * (x * (x * 6 - 15) + 10);
const span = (x, a, b) => clamp((x - a) / (b - a));
const lerp = (a, b, u) => a + (b - a) * u;

const C = { clay: 0xc4705c, slab: 0xd49680, sun: 0xffeedd, skyTop: 0x4fa3bd, skyLow: 0xf6e1c8, sea: 0x0d5c69 };

/* ---------- small geometry helpers ---------- */
function archPanel() {
  const w = BAY / 2 + 0.004, r = 1.36, s = new THREE.Shape();
  s.moveTo(-w, 0); s.lineTo(w, 0); s.lineTo(w, FLOOR_H); s.lineTo(-w, FLOOR_H); s.closePath();
  const h = new THREE.Path();
  h.moveTo(-r, 0.3); h.lineTo(-r, 1.62); h.absarc(0, 1.62, r, Math.PI, 0, true); h.lineTo(r, 0.3); h.closePath();
  s.holes.push(h);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.5, bevelEnabled: false, curveSegments: 20 });
  g.translate(0, 0, -0.5);
  return g;
}
function softBox(w, h, d, r = 0.08) {
  r = Math.min(r, w / 2.1, d / 2.1, h / 2.1);
  const s = new THREE.Shape(), x = w / 2 - r, z = d / 2 - r;
  s.absarc(x, z, r, 0, Math.PI / 2); s.absarc(-x, z, r, Math.PI / 2, Math.PI);
  s.absarc(-x, -z, r, Math.PI, Math.PI * 1.5); s.absarc(x, -z, r, Math.PI * 1.5, Math.PI * 2);
  const b = Math.min(r * 0.6, 0.05);
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.01, h - 2 * b), bevelEnabled: true, bevelSize: 0, bevelThickness: b, bevelSegments: 2, curveSegments: 5 });
  g.rotateX(-Math.PI / 2); g.translate(0, b, 0);
  return g;
}

/* ---------- facade glass: curtains, frames, a few lamps ---------- */
function glassTexture(seed) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 128;
  const x = c.getContext('2d');
  const rnd = (i) => { const v = Math.sin(seed * 91.7 + i * 47.3) * 43758.5; return v - Math.floor(v); };
  for (let i = 0; i < 8; i++) {
    const g = x.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0, '#16323a'); g.addColorStop(1, '#3f6a70');
    x.fillStyle = g; x.fillRect(i * 128, 0, 128, 128);
    const cur = rnd(i) * 60;
    x.fillStyle = '#ead9c6'; x.fillRect(i * 128, 0, cur, 128);
    x.fillStyle = 'rgba(110,70,50,.25)';
    for (let k = 0; k < cur; k += 7) x.fillRect(i * 128 + k, 0, 2, 128);
    if (rnd(i + 20) > 0.62) { x.fillStyle = '#ffcf87'; x.beginPath(); x.arc(i * 128 + 84, 42, 9, 0, 7); x.fill(); }
    x.fillStyle = '#4a2a20'; x.fillRect(i * 128, 0, 4, 128); x.fillRect(i * 128 + 63, 0, 3, 128);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8;
  return t;
}

/* ---------- coast ---------- */
const coast = (x) => 27 + 7 * Math.sin(x * 0.035 + 1.2) + 4 * Math.sin(x * 0.09) - Math.max(0, Math.abs(x) - 60) * 0.35;
const noise = (x, z) => Math.sin(x * 0.11 + z * 0.07) * 0.5 + Math.sin(x * 0.23 - z * 0.19 + 2) * 0.3 + Math.sin(x * 0.51 + z * 0.43) * 0.2;
function ground(x, z) {
  const d = coast(x) - z;                                  // distance inland from the waterline
  const flat = 1 - span(Math.hypot(x * 0.8, z) , 24, 60);
  let h = lerp(SEA_Y - 4, -0.05, ease(span(d, -5, 9)));
  h += noise(x, z) * 1.6 * (1 - flat) * span(d, -4, 6);
  const hill = span(-z, 75, 260);
  h += ease(hill) * (34 + 20 * Math.sin(x * 0.013 + 0.6) + 9 * Math.sin(x * 0.031 + 2));
  return h;
}

export function buildWorld(host, tagHost) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.02;
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xc9d9d4, 110, 620);
  const camera = new THREE.PerspectiveCamera(32, 1, 0.3, 5000);

  /* light */
  const sunDir = new THREE.Vector3(-0.62, 0.62, 0.5).normalize();
  const sun = new THREE.DirectionalLight(C.sun, 3.0);
  sun.position.copy(sunDir).multiplyScalar(120); sun.target.position.set(0, 16, 0);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -48, right: 48, top: 44, bottom: -44, near: 10, far: 240 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.05;
  scene.add(sun, sun.target, new THREE.HemisphereLight(0xe6eef0, 0xe8b79f, 1.75));

  /* sky */
  const skyCode = `
    vec3 skyColor(vec3 d){
      float h=max(d.y,0.);
      vec3 c=mix(vec3(.93,.77,.60),vec3(.52,.76,.80),smoothstep(0.,.16,h));
      c=mix(c,vec3(.10,.36,.50),smoothstep(.08,.85,h));
      float s=max(dot(d,normalize(vec3(-.62,.62,.5))),0.);
      return c+vec3(1.,.8,.5)*(pow(s,900.)*1.5+pow(s,14.)*.10);
    }
    float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
    float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+7.;a*=.5;}return s;}`;
  const time = { value: 0 };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(3000, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { time },
    vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 d;uniform float time;${skyCode}
      void main(){vec3 n=normalize(d);vec3 c=skyColor(n);
        vec2 p=n.xz/(n.y+.14);float w=smoothstep(.52,.86,fbm(p*vec2(.9,2.2)+time*.004));
        c=mix(c,vec3(1.,.95,.88),w*.55*smoothstep(.02,.16,n.y));
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  scene.add(sky);
  {
    const s = new THREE.Scene(); s.add(sky.clone());
    const pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(s, 0, 1, 5000).texture; scene.environmentIntensity = 0.35;
    pm.dispose();
  }

  /* sea */
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: { time },
    vertexShader: 'varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',
    fragmentShader: `varying vec3 w;uniform float time;${skyCode}
      float coast(float x){return 27.+7.*sin(x*.035+1.2)+4.*sin(x*.09)-max(0.,abs(x)-60.)*.35;}
      void main(){
        vec3 v=cameraPosition-w;float dist=length(v);v/=dist;
        float far=1./(1.+dist*.006);
        vec2 p=w.xz;float e=.18;
        #define H(q) (fbm((q)*.22+time*vec2(.10,-.16))+.45*fbm((q)*.75+time*vec2(-.22,.13)))
        float h0=H(p),hx=H(p+vec2(e,0)),hz=H(p+vec2(0,e));
        vec3 n=normalize(vec3((h0-hx)/e*.55*far,1.,(h0-hz)/e*.55*far));
        float f=pow(1.-max(dot(n,v),0.),4.);
        float off=w.z-coast(w.x);
        vec3 deep=mix(vec3(.10,.52,.52),vec3(.012,.16,.21),smoothstep(0.,46.,off));
        deep*=.86+.3*h0;
        vec3 r=reflect(-v,n);r.y=abs(r.y);
        vec3 c=mix(deep,skyColor(r)*.92,clamp(.05+f*.8,0.,.82));
        vec3 l=normalize(vec3(-.62,.62,.5));
        c+=vec3(1.,.85,.6)*pow(max(dot(reflect(-v,n),l),0.),140.)*1.3;
        float swell=sin(off*1.1-time*.7+fbm(p*.2)*7.);
        float foam=smoothstep(9.,0.,off)*smoothstep(.35,.95,swell*.5+.5+fbm(p*1.4)*.35-.15);
        c=mix(c,vec3(.96,.95,.9),clamp(foam,0.,.9));
        c=mix(c,vec3(.86,.78,.66),smoothstep(300.,2600.,dist)*.8);
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  sea.position.y = SEA_Y;
  scene.add(sea);

  /* land */
  {
    const g = new THREE.PlaneGeometry(900, 460, 300, 200).rotateX(-Math.PI / 2).translate(0, 0, -165);
    const p = g.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color();
    const rock = new THREE.Color(0xb07f6a), sand = new THREE.Color(0xe2c3a6), scrub = new THREE.Color(0x98a07a), far = new THREE.Color(0x8ba190);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), y = ground(x, z);
      p.setY(i, y);
      const d = coast(x) - z;
      c.copy(rock).lerp(sand, clamp(span(y, -4, -0.5) * 0.8 + noise(x * 3, z * 3) * 0.2));
      c.lerp(scrub, clamp(span(d, 14, 34) * (0.55 + noise(x * 1.7, z * 1.7) * 0.7)));
      c.lerp(far, span(-z, 70, 200) * 0.8);
      col.set([c.r, c.g, c.b], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
    const land = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
    land.receiveShadow = true; scene.add(land);

    // low scrub, denser away from the garden
    const N = 1300, bush = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 9, 6), new THREE.MeshStandardMaterial({ roughness: 1 }), N), o = new THREE.Object3D();
    let a = 11, k = 0; const rnd = () => (a = (a * 16807) % 2147483647) / 2147483647;
    while (k < N) {
      const x = (rnd() - 0.5) * 420, z = 24 - rnd() * rnd() * 230;
      if (coast(x) - z < 9 || (Math.abs(x) < 25 && Math.abs(z) < 22) || noise(x * 0.6, z * 0.6) < rnd() * 0.9 - 0.65) continue;
      const q = (0.3 + rnd() * rnd() * 1.3) * (1 - span(z, -60, -200) * -0.9);
      o.position.set(x, ground(x, z) + q * 0.15, z); o.scale.set(q * 1.25, q * 0.75, q); o.rotation.y = rnd() * 6; o.updateMatrix();
      bush.setMatrixAt(k, o.matrix); bush.setColorAt(k++, c.setHSL(0.2 + rnd() * 0.09, 0.16 + rnd() * 0.1, 0.2 + rnd() * 0.13));
    }
    bush.castShadow = bush.receiveShadow = true; scene.add(bush);

    const isle = new THREE.MeshBasicMaterial({ color: 0x8fb0ac, fog: false });
    const isle2 = new THREE.MeshBasicMaterial({ color: 0xb9c3b4, fog: false });
    for (const [x, z, w, h, m] of [[-420, 1050, 300, 62, isle], [-150, 1180, 210, 34, isle], [560, 1500, 420, 78, isle2], [-900, 1500, 420, 105, isle2], [1300, 900, 420, 80, isle2]]) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 12, 0, Math.PI * 2, 0, Math.PI / 2), m);
      s.scale.set(w, h, 60); s.position.set(x, SEA_Y, z); scene.add(s);
      const s2 = s.clone(); s2.scale.set(w * 0.45, h * 1.45, 50); s2.position.x += w * 0.28; scene.add(s2);
    }
  }

  /* materials */
  const clay = new THREE.MeshStandardMaterial({ color: C.clay, roughness: 0.92 });
  {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 256, 256);
    let a = 7; const rnd = () => (a = (a * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(${rnd() > 0.5 ? '120,60,50' : '255,255,255'},${0.05 * rnd()})`; x.beginPath(); x.ellipse(rnd() * 256, rnd() * 256, 4 + rnd() * 26, 2 + rnd() * 9, rnd() * 3, 0, 7); x.fill(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(0.25, 0.25); t.anisotropy = 8;
    clay.map = t;
  }
  const slabM = new THREE.MeshStandardMaterial({ color: C.slab, roughness: 0.95 });
  const ceil = new THREE.MeshStandardMaterial({ color: 0xf3d9c4, roughness: 1 });
  const wood = new THREE.MeshStandardMaterial({ color: 0xd3a77f, roughness: 0.75 });
  const white = new THREE.MeshStandardMaterial({ color: 0xfff4e8, roughness: 0.95 });
  const teal = new THREE.MeshStandardMaterial({ color: 0x1c6b74, roughness: 0.9 });
  const butter = new THREE.MeshStandardMaterial({ color: 0xf2bd62, roughness: 0.9 });
  const rail = new THREE.MeshStandardMaterial({ color: 0x5a2417, roughness: 0.6 });
  const leaf = new THREE.MeshStandardMaterial({ color: 0x55694c, roughness: 1 });
  const leaf2 = new THREE.MeshStandardMaterial({ color: 0x788a5c, roughness: 1 });
  const water = new THREE.MeshStandardMaterial({ color: 0x49c0c4, roughness: 0.12 });
  const add = (parent, geo, mat, x, y, z, ry = 0) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry;
    m.castShadow = m.receiveShadow = true; parent.add(m); return m;
  };

  /* tower, one group per level */
  const arch = archPanel(), railGeo = new THREE.BoxGeometry(2.72, 0.05, 0.05), postGeo = new THREE.BoxGeometry(0.025, 0.95, 0.025);
  const tower = new THREE.Group(); scene.add(tower);
  const floors = LEVELS.map((L, i) => {
    const g = new THREE.Group(), W = L.nx * BAY, D = L.nz * BAY, below = LEVELS[i - 1] || L;
    g.userData = { ...L, W, D };
    const spots = [];
    for (let k = 0; k < L.nx; k++) { const o = (k - (L.nx - 1) / 2) * BAY; spots.push([L.cx + o, L.cz + D / 2, 0], [L.cx + o, L.cz - D / 2, Math.PI]); }
    for (let k = 0; k < L.nz; k++) { const o = (k - (L.nz - 1) / 2) * BAY; spots.push([L.cx + W / 2, L.cz + o, Math.PI / 2], [L.cx - W / 2, L.cz + o, -Math.PI / 2]); }
    const inst = (geo, mat, list) => {
      const m = new THREE.InstancedMesh(geo, mat, list.length), q = new THREE.Object3D();
      list.forEach(([x, z, r, y = 0, along = 0, back = 0], j) => {
        q.position.set(x + Math.cos(r) * along - Math.sin(r) * back, y, z - Math.sin(r) * along - Math.cos(r) * back);
        q.rotation.y = r; q.updateMatrix(); m.setMatrixAt(j, q.matrix);
      });
      m.castShadow = m.receiveShadow = true; m.frustumCulled = false; g.add(m); return m;
    };
    inst(arch, clay, spots);
    if (L.n > 1) {
      inst(railGeo, rail, spots.map(([x, z, r]) => [x, z, r, 1.3, 0, 0.25]));
      const posts = []; for (const [x, z, r] of spots) for (let k = -6; k <= 6; k++) posts.push([x, z, r, 0.82, k * 0.215, 0.25]);
      inst(postGeo, rail, posts).castShadow = false;
    }
    // slab as wide as the level below, so each step back becomes a terrace
    const sw = below.nx * BAY, sd = below.nz * BAY;
    const slab = add(g, new THREE.BoxGeometry(sw - 0.02, 0.28, sd - 0.02), [slabM, slabM, slabM, ceil, slabM, slabM], below.cx, 0.15, below.cz);
    slab.receiveShadow = true;
    if (L.n > 1) {
      const beams = []; for (let k = -Math.floor(sw / 2); k <= sw / 2; k++) if (Math.abs(k) < sw / 2 - 0.6) beams.push([below.cx + k, below.cz, 0, -0.1]);
      const b = inst(new THREE.BoxGeometry(0.14, 0.2, sd - 1), wood, beams); b.castShadow = b.receiveShadow = false;
    }
    if (below.nx !== L.nx) {                                  // terrace parapet and planting
      const x0 = below.cx - sw / 2, z1 = below.cz + sd / 2;
      add(g, new THREE.BoxGeometry(0.3, 0.8, sd), clay, x0 + 0.15, 0.4, below.cz);
      add(g, new THREE.BoxGeometry(sw - W + (below.nz !== L.nz ? W : 0), 0.8, 0.3), clay, below.nz !== L.nz ? below.cx : x0 + (sw - W) / 2, 0.4, z1 - 0.15);
      add(g, new THREE.BoxGeometry(sw - W, 0.8, 0.3), clay, x0 + (sw - W) / 2, 0.4, below.cz - sd / 2 + 0.15);
      if (below.nz !== L.nz) add(g, new THREE.BoxGeometry(0.3, 0.8, 4), clay, below.cx + sw / 2 - 0.15, 0.4, z1 - 2);
      for (let k = 0; k < 7; k++) {
        const b = add(g, new THREE.SphereGeometry(0.75, 14, 10), k % 2 ? leaf : leaf2, x0 + 1.1, 1.05, below.cz - sd / 2 + 1.6 + k * 2.1);
        b.scale.set(0.8, 0.9 + (k % 3) * 0.25, 1);
      }
      if (below.nz !== L.nz) add(g, softBox(8, 0.5, 2.2, 0.3), water, below.cx + 3, 0.3, z1 - 1.9);
    }
    // closed interior: glass line two metres behind the arches
    const iw = W - 4, id = D - 4;
    const mk = (w, off) => { const t = glassTexture(i * 3 + off); t.repeat.x = w / 32; t.offset.x = off * 0.125; return new THREE.MeshStandardMaterial({ map: t, roughness: 0.18, metalness: 0.1, envMapIntensity: 1.6 }); };
    const a = mk(iw * 2, 1), b = mk(id * 2, 3), c = mk(iw * 2, 5), d = mk(id * 2, 2);
    const box = add(g, new THREE.BoxGeometry(iw, FLOOR_H - 0.3, id), [b, d, clay, clay, a, c], L.cx, 0.3 + (FLOOR_H - 0.3) / 2, L.cz);
    g.userData.box = box;
    tower.add(g);
    return g;
  });
  {                                                           // roof
    const top = LEVELS[11], g = new THREE.Group(); g.userData = { roof: true };
    add(g, new THREE.BoxGeometry(top.nx * BAY, 0.3, top.nz * BAY), [slabM, slabM, slabM, ceil, slabM, slabM], top.cx, 0.15, top.cz);
    for (const s of [-1, 1]) {
      add(g, new THREE.BoxGeometry(top.nx * BAY, 0.9, 0.3), clay, top.cx, 0.45, top.cz + s * (top.nz * BAY / 2 - 0.15));
      add(g, new THREE.BoxGeometry(0.3, 0.9, top.nz * BAY), clay, top.cx + s * (top.nx * BAY / 2 - 0.15), 0.45, top.cz);
    }
    tower.add(g); floors.push(g);
  }

  /* furnished home on the open level; local origin = centre of the plan */
  {
    const h = new THREE.Group(), L = LEVELS[OPEN - 1];
    h.position.set(L.cx, 0.3, L.cz); floors[OPEN - 1].add(h);
    const wall = (x1, z1, x2, z2) => { const w = Math.abs(x2 - x1) + 0.14, d = Math.abs(z2 - z1) + 0.14; add(h, new THREE.BoxGeometry(w, 2.5, d), white, (x1 + x2) / 2, 1.25, (z1 + z2) / 2); };
    add(h, new THREE.BoxGeometry(16, 0.03, 12), wood, 0, 0.015, 0);
    // lift and stairs
    wall(-2.5, -6, 2.5, -6); wall(-2.5, -3, 0.6, -3); wall(1.8, -3, 2.5, -3); wall(-2.5, -6, -2.5, -3); wall(2.5, -6, 2.5, -3); wall(0, -6, 0, -3);
    // west side: second bedroom, bath, main bedroom
    wall(-8, -2.9, -3.9, -2.9); wall(-8, 0, -4.2, 0); wall(-4, -2.9, -4, -1.4); wall(-3, 1.3, -3, 6);
    // east side: third bedroom
    wall(2.5, -2.6, 6.6, -2.6);
    const tile = new THREE.MeshStandardMaterial({ color: 0x9fcfcd, roughness: 0.5 });
    add(h, new THREE.BoxGeometry(3.8, 0.04, 2.7), tile, -6, 0.03, -1.45);
    add(h, softBox(1.9, 0.6, 0.85, 0.35), white, -6.8, 0.03, -0.6);
    add(h, softBox(1.5, 0.85, 0.5, 0.05), butter, -5, 0.03, -2.5);
    const bed = (x, z, r, m) => {
      const b = new THREE.Group(); b.position.set(x, 0.03, z); b.rotation.y = r; h.add(b);
      add(b, softBox(1.95, 0.32, 2.15), wood, 0, 0, 0); add(b, softBox(1.8, 0.24, 2.05, 0.15), white, 0, 0.32, 0);
      add(b, softBox(1.84, 0.12, 1.3, 0.12), m, 0, 0.5, 0.4); add(b, softBox(2.3, 1.0, 0.12), wood, 0, 0, -1.12);
      for (const s of [-0.45, 0.45]) add(b, softBox(0.7, 0.16, 0.42, 0.15), white, s, 0.55, -0.75);
    };
    bed(-6, 1.6, 0, teal); bed(-5.4, -4.55, Math.PI / 2, butter); bed(5.6, -4.5, -Math.PI / 2, teal);
    add(h, softBox(3.6, 0.02, 2.6, 0.1), white, -6, 0.03, 2.3);
    // kitchen and dining
    add(h, softBox(4.2, 0.9, 0.65, 0.04), teal, 4.6, 0.03, -2.15); add(h, softBox(2.8, 0.92, 0.95, 0.05), white, 4.4, 0.03, -0.35);
    for (const x of [3.6, 4.4, 5.2]) add(h, new THREE.CylinderGeometry(0.19, 0.16, 0.66, 18), butter, x, 0.36, 0.5);
    add(h, new THREE.CylinderGeometry(0.85, 0.85, 0.06, 40), wood, 6.2, 0.75, 2.9); add(h, new THREE.CylinderGeometry(0.1, 0.32, 0.72, 20), wood, 6.2, 0.38, 2.9);
    for (let k = 0; k < 5; k++) { const q = (k / 5) * 6.283; add(h, softBox(0.46, 0.46, 0.46, 0.16), clay, 6.2 + Math.cos(q) * 1.25, 0.03, 2.9 + Math.sin(q) * 1.25, -q); }
    // living room, facing the sea
    add(h, softBox(4.4, 0.02, 3.2, 0.1), new THREE.MeshStandardMaterial({ color: 0xf0c9a8, roughness: 1 }), 0.6, 0.03, 3.2);
    const sofa = (x, z, r, w) => {
      const s = new THREE.Group(); s.position.set(x, 0.05, z); s.rotation.y = r; h.add(s);
      add(s, softBox(w, 0.42, 0.95, 0.16), teal, 0, 0, 0); add(s, softBox(w, 0.74, 0.26, 0.12), teal, 0, 0, -0.42);
      for (const q of [-1, 1]) add(s, softBox(0.24, 0.58, 0.95, 0.11), teal, q * (w / 2 - 0.12), 0, 0);
    };
    sofa(0.6, 1.75, 0, 2.8); sofa(-1.75, 3.5, Math.PI / 2, 1.1); sofa(2.9, 3.5, -Math.PI / 2, 1.1);
    add(h, new THREE.CylinderGeometry(0.62, 0.62, 0.3, 40), butter, 0.6, 0.2, 3.4);
    // plants on the loggia
    for (const [x, z] of [[-9.2, 7.2], [9.2, 7.2], [-9.2, -7.2], [9.2, -7.2], [-3.9, 7.1], [4, 7.1]]) {
      add(h, new THREE.CylinderGeometry(0.3, 0.22, 0.5, 20), white, x, 0.25, z);
      for (let k = 0; k < 4; k++) { const b = add(h, new THREE.SphereGeometry(0.36, 12, 9), k % 2 ? leaf : leaf2, x + Math.cos(k * 1.9) * 0.17, 0.75 + k * 0.2, z + Math.sin(k * 1.9) * 0.17); b.scale.y = 1.2; }
    }
  }

  /* chairs that move to whichever level the visitor looks out from */
  const seat = new THREE.Group(); seat.scale.setScalar(0.9); tower.add(seat);
  for (const s of [-1, 1]) {
    const q = new THREE.Group(); q.position.set(s * 1.15, 0, 0); q.rotation.y = Math.PI - s * 0.35 + Math.PI; seat.add(q);
    add(q, softBox(0.8, 0.36, 0.8, 0.14), butter, 0, 0.08, 0); add(q, softBox(0.8, 0.8, 0.2, 0.09), butter, 0, 0.08, -0.36);
  }
  add(seat, new THREE.CylinderGeometry(0.3, 0.3, 0.42, 30), white, 0, 0.21, 0.1);

  /* garden: pool, steps, pines and cypress */
  add(scene, softBox(15, 0.12, 6.2, 0.6), white, -3, 0.0, 15.2); add(scene, softBox(13.6, 0.05, 4.8, 0.4), water, -3, 0.1, 15.2);
  add(scene, softBox(46, 0.1, 40, 3), new THREE.MeshStandardMaterial({ color: 0xe9b795, roughness: 1 }), 0, -0.06, 0);
  for (let k = 0; k < 5; k++) add(scene, softBox(0.8, 0.28, 1.9, 0.1), k % 2 ? butter : white, 6.8 + k * 1.7, 0.05, 15.2);
  const tree = (x, z, s, cyp) => {
    const y = ground(x, z), g = new THREE.Group(); g.position.set(x, Math.max(y, -0.2), z); g.scale.setScalar(s); g.rotation.y = x * 3; scene.add(g);
    if (cyp) {
      const pts = []; for (let k = 0; k <= 14; k++) { const u = k / 14; pts.push(new THREE.Vector2(0.95 * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.62)), 0.8) + 0.02, u * 8.5 + 0.4)); }
      add(g, new THREE.LatheGeometry(pts, 16), leaf, 0, 0, 0);
    } else {
      const t = add(g, new THREE.CylinderGeometry(0.14, 0.26, 5, 10), rail, 0.2, 2.4, 0); t.rotation.z = -0.09;
      for (const [a, b, c, r] of [[0.4, 5.3, 0, 2.5], [-1.2, 5, 0.7, 1.7], [1.7, 5.1, -0.8, 1.8], [0.3, 5.9, -0.3, 1.7]]) { const q = add(g, new THREE.SphereGeometry(r, 20, 12), b > 5.2 ? leaf2 : leaf, a, b, c); q.scale.y = 0.36; }
    }
  };
  for (const [x, z, s, c] of [[-19, 8, 1.25, 1], [-21.5, 4.5, 1.5, 1], [-18.5, 1, 1.1, 1], [18, 11, 1.25, 0], [23, 3, 1.5, 0], [-26, 12, 1.2, 0], [19, -8, 1.3, 1], [22, -11, 1.5, 1], [-24, -10, 1.6, 0], [-34, -4, 1.4, 0], [34, -8, 1.7, 0], [-42, -22, 1.8, 0], [44, -24, 1.7, 0], [30, 12, 1.1, 1], [-14, -21, 1.5, 0], [12, -24, 1.6, 0], [-52, -40, 2, 0], [56, -44, 2, 0]]) tree(x, z, s, c);
  // white houses along the bay
  for (let k = 0; k < 26; k++) {
    const x = (k % 2 ? 1 : -1) * (74 + ((k * 37) % 150)), z = -34 - ((k * 53) % 70), w = 6 + (k % 4) * 2;
    add(scene, new THREE.BoxGeometry(w, 5 + (k % 3) * 2, 7), k % 5 ? white : clay, x, ground(x, z) + 1.6, z, k);
  }
  // sails
  for (const [x, z, s] of [[-60, 210, 1], [40, 330, 1.2], [95, 260, 0.9], [-170, 420, 1.3], [-14, 150, 0.8]]) {
    const g = new THREE.Group(); g.position.set(x, SEA_Y + 0.2, z); g.scale.setScalar(s * 1.5); g.rotation.y = x; scene.add(g);
    add(g, softBox(5.5, 0.7, 1.4, 0.6), white, 0, 0, 0);
    const t = new THREE.Shape(); t.moveTo(0, 0); t.lineTo(2.7, 0); t.quadraticCurveTo(1.6, 3.4, 0, 7.5); t.closePath();
    const f = new THREE.MeshStandardMaterial({ color: 0xfff6ea, side: THREE.DoubleSide, roughness: 1 });
    add(g, new THREE.ShapeGeometry(t, 12), f, -0.1, 1.1, 0); add(g, new THREE.ShapeGeometry(t, 12), f, -0.3, 1.1, 0).scale.set(-0.7, 0.8, 1);
  }

  /* room names pinned to the open plan */
  const PL = LEVELS[OPEN - 1], planY = (OPEN - 1) * FLOOR_H;
  const tags = [['Living room', 0.6, 3.6], ['Kitchen', 4.6, -1.2], ['Primary bedroom', -6, 2.6], ['Bedroom', -5.6, -4.4], ['Bedroom', 5.4, -4.4], ['Bath', -6, -1.4], ['Elevator hall', -0.6, -1.6], ['Loggia', 9, 1.6]].map(([name, x, z]) => {
    const el = document.createElement('span'); el.textContent = name; tagHost.appendChild(el);
    return { el, p: new THREE.Vector3(PL.cx + x, planY + 1.4, PL.cz + z) };
  });

  /* ---------- camera ---------- */
  const size = { w: 1, h: 1 };
  const fit = () => {
    size.w = host.clientWidth; size.h = host.clientHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio, size.w < 820 ? 1.6 : 1.75));
    renderer.setSize(size.w, size.h, false);
    renderer.shadowMap.needsUpdate = true;
  };
  fit(); new ResizeObserver(fit).observe(host);

  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const lookQ = (pos, at) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(pos, at, V(0, 1, 0)));
  const orbit = (th, ph, r, at) => V(at.x + r * Math.sin(th) * Math.cos(ph), at.y + r * Math.sin(ph), at.z + r * Math.cos(th) * Math.cos(ph));
  // off: how far the subject sits from the centre of the screen, as a share of its width and height
  const shots = () => {
    const tall = size.w / size.h < 0.8, mid = size.w / size.h < 1.45;
    const k = tall ? 1.55 : mid ? 1.3 : 1;
    return {
      home: { th: -0.55, ph: 0.075, r: tall ? 190 : 156 * k, at: V(1, 17, 0), fov: 32, ox: tall ? 0 : 0.13, oy: tall ? 0.1 : 0.135 },
      plan: { th: Math.PI + 0.42, ph: 0.82, r: tall ? 80 : 42 * k, at: V(PL.cx, planY + 1, PL.cz + 1), fov: 32, ox: tall ? 0 : mid ? 0.23 : 0.17, oy: tall ? 0.23 : 0 },
      pick: { th: 0.62, ph: 0.1, r: tall ? 192 : 98 * k, at: V(1, 19.5, 0), fov: 32, ox: tall ? 0 : 0.17, oy: tall ? 0.26 : 0 },
    };
  };
  const inFloor = (level, side) => {                          // A homes look out from the west half, B homes from the east
    const L = LEVELS[level - 1], x = L.cx + (side === 'A' ? -6 : side === 'B' ? 6 : L.nx % 2 ? 0 : 2), y = (level - 1) * FLOOR_H + 1.95;
    const z = L.cz + L.nz * BAY / 2;
    const tall = size.w / size.h < 0.8;
    const pos = V(x, y, z - 5.7);
    return { x, z, pos, q: lookQ(pos, V(x + 0.6, y - 0.9, z + 10)), fov: tall ? 74 : 52, level };
  };
  const pose = { pos: V(0, 0, 0), q: new THREE.Quaternion(), fov: 32, ox: 0, oy: 0 };
  const set = (pos, q, fov, ox, oy) => { pose.pos.copy(pos); pose.q.copy(q); pose.fov = fov; pose.ox = ox; pose.oy = oy; };
  const outside = (s) => { const p = orbit(s.th, s.ph, s.r, s.at); set(p, lookQ(p, s.at), s.fov, s.ox, s.oy); return pose; };
  const mixOrbit = (a, b, u) => outside({ th: lerp(a.th, b.th, u), ph: lerp(a.ph, b.ph, u), r: lerp(a.r, b.r, u), at: a.at.clone().lerp(b.at, u), fov: lerp(a.fov, b.fov, u), ox: lerp(a.ox, b.ox, u), oy: lerp(a.oy, b.oy, u) });
  // inside to outside: forward through the middle of the arch, then turn round over the water
  const flyOut = (f, s, u) => {
    const end = orbit(s.th, s.ph, s.r, s.at), qEnd = lookQ(end, s.at);
    const path = new THREE.CatmullRomCurve3([f.pos, V(f.x, f.pos.y, f.z + 1), V(f.x + 3, f.pos.y, f.z + 18), end.clone().lerp(V(f.x, f.pos.y, f.z + 40), 0.3), end], false, 'centripetal');
    const e = ease(u), turn = ease(span(u, 0.3, 0.95));
    const yaw = new THREE.Quaternion().copy(f.q).slerp(qEnd, turn);
    set(path.getPoint(e), yaw, lerp(f.fov, s.fov, turn), s.ox * turn, s.oy * turn);
  };

  let shadowKey = '';
  const v = V(0, 0, 0);
  function render({ t, intro, inside, home, time: now }) {
    time.value = now;
    const S = shots(), room = inFloor(OPEN);
    let live = 0;                                             // level whose room is in use
    if (t <= 1) mixOrbit(S.home, S.plan, ease(t));
    else if (t <= 2) {
      const u = t - 1, a = orbit(S.plan.th, S.plan.ph, S.plan.r, S.plan.at), qa = lookQ(a, S.plan.at);
      const e = ease(span(u, 0, 0.72)), pos = a.clone().lerp(room.pos, e);
      pos.y += Math.sin(Math.PI * e) * 5;                     // come in from above, clear of the back wall
      set(pos, qa.clone().slerp(room.q, ease(span(u, 0.1, 0.75))), lerp(S.plan.fov, room.fov, e), lerp(S.plan.ox, 0, e), lerp(S.plan.oy, 0, e));
      live = OPEN;
    } else if (inside > 0 && t > 2.7) {
      const f = inFloor(home.level, home.side); flyOut(f, S.pick, 1 - inside); live = home.level;
    } else { flyOut(room, S.pick, t - 2); live = t < 2.98 ? OPEN : 0; }

    // opening: everything above level 9 rises, then closes over the visitor
    const lift = t <= 1 ? ease(span(t, 0.3, 0.95)) : 1 - ease(span(t - 1, 0.62, 0.98));
    const picking = ease(span(t, 2.6, 3)) * (1 - ease(span(inside, 0, 0.5)));
    floors.forEach((g, i) => {
      const n = i + 1, drop = 1 - ease(clamp((intro * 1.55 - i * 0.045) / 0.95));
      let y = i * FLOOR_H + drop * (26 + i * 5);
      if (n > OPEN) y += lift * (46 + (n - OPEN) * 7);
      const mine = home.level === n || (home.level === 11 && n === 12);
      const want = mine ? picking * 2.4 : 0;
      g.userData.out = still(g.userData.out ?? 0, want);
      g.position.set(0, y, g.userData.out);
      g.visible = !(n > OPEN && lift > 0.98);
      const box = g.userData.box;
      if (box) box.visible = n !== OPEN && n !== live;
    });
    seat.visible = live > 0 && live !== OPEN;
    if (live) { const f = inFloor(live, live === home.level ? home.side : ''); seat.position.set(f.x, (live - 1) * FLOOR_H + 0.3, f.z - 1.9); }

    const key = [lift, intro, live, ...floors.map((g) => g.position.z)].map((q) => q.toFixed(3)).join();
    if (key !== shadowKey) { renderer.shadowMap.needsUpdate = true; shadowKey = key; }

    camera.position.copy(pose.pos); camera.quaternion.copy(pose.q);
    camera.fov = pose.fov; camera.aspect = size.w / size.h;
    camera.setViewOffset(size.w, size.h, -pose.ox * size.w, pose.oy * size.h, size.w, size.h);
    camera.updateMatrixWorld();
    renderer.render(scene, camera);

    const show = t > 0.93 && t < 1.08;
    for (const { el, p } of tags) {
      el.classList.toggle('on', show);
      if (!show) continue;
      v.copy(p).project(camera);
      el.style.transform = `translate(${((v.x + 1) / 2) * size.w}px,${((1 - v.y) / 2) * size.h}px) translate(-50%,-50%)`;
    }
  }
  // moves a value a little closer to its goal every frame
  function still(a, b) { return Math.abs(b - a) < 0.004 ? b : a + (b - a) * 0.12; }
  // lowers the resolution one notch when the device cannot keep up
  function easeOff() {
    const now = renderer.getPixelRatio();
    if (now <= 1) return;
    renderer.setPixelRatio(Math.max(1, now - 0.25)); renderer.setSize(size.w, size.h, false);
  }
  return { render, easeOff };
}
