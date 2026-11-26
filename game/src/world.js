import * as THREE from '../vendor/three.module.min.js';
import { WORLD, RUNWAY, SURVEY, clamp, damp } from './config.js';
import { createRandom, terrainField } from './random.js';

const smooth = v => { const t = clamp(v, 0, 1); return t * t * (3 - 2 * t); };
export function createTerrainHeight(seed = WORLD.seed) {
  const field = terrainField(seed);
  return (x, z) => {
    const rough = 175 + field(x, z) + Math.abs(Math.sin(x * .0011 + z * .0003)) * 90;
    const ridges = Math.exp(-(((Math.abs(x) - 3400) / 1250) ** 2)) * (380 + 230 * Math.sin(z * .00075) ** 2);
    const trenchCenter = Math.sin((-z - 2300) * .00085) * 230;
    const trench = 760 * Math.exp(-((Math.abs(x - trenchCenter) / 650) ** 6)) * smooth((-z - 1600) / 1400);
    const baseBlend = smooth(Math.max((Math.abs(x) - 180) / 550, (-z - 1600) / 650, (z - 500) / 600));
    return RUNWAY.height + (rough + ridges - trench - RUNWAY.height) * baseBlend;
  };
}

function material(color, extra = {}) { return new THREE.MeshStandardMaterial({ color, roughness: .82, ...extra }); }
function block(group, w, h, d, x, y, z, mat) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); mesh.position.set(x, y, z);
  mesh.castShadow = true; mesh.receiveShadow = true; group.add(mesh); return mesh;
}
function label(text, width, height, color = '#d8e8dd', background = '#192c31') {
  const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 256;
  const c = canvas.getContext('2d'); c.fillStyle = background; c.fillRect(0, 0, 512, 256);
  c.strokeStyle = color; c.lineWidth = 5; c.strokeRect(14, 14, 484, 228);
  c.fillStyle = color; c.font = 'bold 96px monospace'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, 256, 132);
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide }));
}

export function createWorld(scene, seed) {
  const random = createRandom(seed), terrainHeight = createTerrainHeight(seed);
  scene.fog = new THREE.FogExp2(0x9c8270, .000055);
  const sky = new THREE.Mesh(new THREE.SphereGeometry(27000, 40, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 vWorld; void main(){vWorld=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 vWorld; void main(){vec3 d=normalize(vWorld); float h=max(d.y,0.);
      vec3 col=mix(vec3(.73,.51,.34),vec3(.045,.12,.20),pow(h,.42));
      float sun=dot(d,normalize(vec3(-.65,.25,-.72)));
      col+=vec3(1.,.55,.21)*pow(max(sun,0.),65.)*.32;
      col+=vec3(1.,.85,.53)*smoothstep(.99955,.99985,sun)*1.5;
      gl_FragColor=vec4(col,1.);}`,
  })); scene.add(sky);
  const hemi = new THREE.HemisphereLight(0xb2cddd, 0x614333, 1.85); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffdfb7, 3.05); sun.position.set(-1800, 2200, -1400);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -420, right: 420, top: 420, bottom: -420, near: 10, far: 6500 });
  sun.shadow.bias = -.00018; sun.shadow.normalBias = .38; sun.shadow.radius = 2; scene.add(sun, sun.target);
  const geometry = new THREE.PlaneGeometry(22000, 23000, 256, 280); geometry.rotateX(-Math.PI / 2); geometry.translate(0, 0, -5500);
  const pos = geometry.attributes.position, colors = new Float32Array(pos.count * 3), color = new THREE.Color();
  const dark = new THREE.Color(0x513e39), warm = new THREE.Color(0xac7450), sand = new THREE.Color(0xd2a575);
  const shale = new THREE.Color(0x49464b), oxide = new THREE.Color(0xb65e3e), sediment = new THREE.Color(0xba9976);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), y = terrainHeight(x, z); pos.setY(i, y);
    const strata = Math.sin(y * .062) * .06 + Math.sin(y * .017) * .12;
    color.copy(dark).lerp(warm, clamp((y + 550) / 850 + strata, 0, 1));
    if (y > 350) color.lerp(sand, clamp((y - 350) / 900, 0, .65));
    const trenchBlend = smooth((-z-1700)/1000) * (1-smooth((Math.abs(x)-1250)/1200));
    const slope = Math.hypot(terrainHeight(x+35,z)-terrainHeight(x-35,z),terrainHeight(x,z+35)-terrainHeight(x,z-35))/70;
    const bed = Math.sin(y*.039 + Math.sin(z*.0012)*.8);
    color.lerp(shale, trenchBlend*clamp(slope*.27,0,.42)*(bed>-.25?1:.35));
    color.lerp(oxide, trenchBlend*smooth((bed-.35)*2)*.24);
    color.lerp(sediment, trenchBlend*(1-clamp(slope,0,1))*smooth((-y-170)/350)*.38);
    color.multiplyScalar(.93 + random() * .14); color.toArray(colors, i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3)); geometry.computeVertexNormals();
  const terrain = new THREE.Mesh(geometry, material(0xffffff, { vertexColors: true, flatShading: true }));
  terrain.receiveShadow = true; scene.add(terrain);

  const stone = new THREE.DodecahedronGeometry(1, 0), rockMat = material(0x876047, { flatShading: true });
  const rocks = new THREE.InstancedMesh(stone, rockMat, 1100), dummy = new THREE.Object3D();
  for (let i = 0; i < 1100; i++) {
    let x = (random() - .5) * 16000, z = 2000 - random() * 16000;
    if (Math.abs(x) < 260 && z > -1800 && z < 650) x += 500;
    const size = 4 + random() ** 3 * 65;
    dummy.position.set(x, terrainHeight(x, z) + size * .27, z);
    dummy.scale.set(size * (1 + random()), size * .7, size); dummy.rotation.set(random(), random() * 6, random());
    dummy.updateMatrix(); rocks.setMatrixAt(i, dummy.matrix);
  }
  rocks.receiveShadow = true; rocks.castShadow = true; scene.add(rocks);
  // Talus collects along both lips; these are visual instances, never collision surfaces.
  const talusRandom = createRandom(seed ^ 0x74616c), talus = new THREE.InstancedMesh(stone, rockMat, 240);
  for (let i=0;i<240;i++) {
    const z=-2450-talusRandom()*4600, center=Math.sin((-z-2300)*.00085)*230;
    const side=i%2?1:-1, x=center+side*(610+talusRandom()*330), size=9+talusRandom()**2*44;
    dummy.position.set(x,terrainHeight(x,z)+size*.22,z);
    dummy.scale.set(size*(.8+talusRandom()),size*(.45+talusRandom()*.5),size);
    dummy.rotation.set(talusRandom()*.6,talusRandom()*Math.PI*2,talusRandom()*.5); dummy.updateMatrix(); talus.setMatrixAt(i,dummy.matrix);
    talus.setColorAt(i,new THREE.Color().copy(rockMat.color).lerp(shale,talusRandom()*.45));
  }
  talus.castShadow=true; talus.receiveShadow=true; scene.add(talus);
  const base = new THREE.Group(); scene.add(base);
  const asphalt = material(0x252e32), concrete = material(0x807c6e), white = material(0xd5d3b8);
  const orange = material(0xd27e39), metal = material(0x586367, { metalness: .6, roughness: .5 });
  const cyan = material(0x62dfdf, { emissive: 0x40c8dd, emissiveIntensity: 2 });
  const amber = material(0xffb650, { emissive: 0xff8c28, emissiveIntensity: 2.5 });
  const doorPanel = material(0x36474c, { metalness: .65, roughness: .5 }), rubber = material(0x172b30);
  const y = RUNWAY.height;
  block(base, 102, .5, 1930, 0, y - .4, -590, concrete);
  block(base, 68, .3, 1900, 0, y + .05, -590, asphalt);
  for (const side of [-1, 1]) {
    block(base, 1, .04, 1840, side * 30, y + .23, -590, white);
    for (let z = 320; z > -1540; z -= 55) {
      block(base, 1.2, .8, 1.2, side * 36, y + .6, z, cyan);
      block(base, .9, .04, 14, side * 23, y + .24, z, concrete);
    }
    for (let x = 8; x < 26; x += 5) {
      block(base, 2.7, .05, 45, side * x, y + .25, 290, white);
      block(base, 2.7, .05, 45, side * x, y + .25, -1460, white);
    }
  }
  for (let z = 200; z > -1430; z -= 90) block(base, 1.5, .04, 35, 0, y + .25, z, white);
  for (const [text, z, angle] of [['09', 228, -Math.PI / 2], ['27', -1380, Math.PI / 2]]) {
    const number = label(text, 28, 21, '#d6d7c2', '#252e32'); number.rotation.x = angle;
    number.position.set(0, y + .27, z); base.add(number);
  }
  // Distinct hangars: ribbed barrel roofs, inset doors, warning bands and apron lights.
  block(base, 300, .25, 1200, -245, y - .05, -350, concrete);
  for (let i = 0; i < 4; i++) {
    const x = -235, z = 160 - i * 260;
    block(base, 110, 24, 124, x, y + 12, z, metal);
    const roof = new THREE.Mesh(new THREE.CylinderGeometry(55, 55, 124, 16, 1, false, 0, Math.PI), metal);
    roof.rotation.set(0, Math.PI / 2, Math.PI / 2, 'YXZ'); roof.position.set(x, y + 24, z);
    roof.castShadow = true; base.add(roof);
    block(base, 2, 23, 92, x + 56, y + 12, z, asphalt);
    for (let k = -4; k <= 4; k++) block(base, 2.5, 21, .8, x + 57.2, y + 12, z + k * 10, concrete);
    block(base, 3, 2.5, 97, x + 57.5, y + 25, z, orange);
    const sign = label(`H-${i + 1}`, 22, 10); sign.rotation.y = Math.PI / 2; sign.position.set(x + 58, y + 37, z); base.add(sign);
    block(base, 2, 1, 100, x + 59, y + 28, z, cyan);
    for (let k=-4;k<=4;k++) {
      block(base,.5,18,8.5,x+57.6,y+12,z+k*10,doorPanel);
      for (const h of [6,12,18]) block(base,.12,.22,7.8,x+57.9,y+h,z+k*10,metal);
      block(base,.2,.7,1.7,x+58,y+5,z+k*10,white);
    }
    // Door tracks, exposed coolant risers, and louvres on the runway-facing facade.
    for (const side of [-1,1]) {
      block(base,1.4,24,1.4,x+58,y+12,z+side*48,rubber);
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(.75,.75,22,8),metal);
      pipe.position.set(x+58.3,y+13,z+side*52); pipe.castShadow=true; base.add(pipe);
      for (const h of [5,15,23]) block(base,2.2,.8,2.2,x+58.3,y+h,z+side*52,orange);
      block(base,2,9,12,x+55.6,y+14,z+side*58,asphalt);
      for (let h=11;h<=17;h+=1.5) block(base,2.5,.55,10,x+56.5,y+h,z+side*58,metal);
      block(base,3,1.1,5,x+61,y+26,z+side*38,amber);
      block(base,25,.06,1.2,x+76,y+.16,z+side*56,orange);
      for (let k=0;k<6;k++) {
        const stripe=block(base,5,.065,1.4,x+62+k*5,y+.17,z+side*48,white); stripe.rotation.y=-side*.55;
      }
      block(base,1.5,4,1.5,x+85,y+2,z+side*55,metal);
      block(base,2.5,.7,2.5,x+85,y+4.1,z+side*55,cyan);
    }
    block(base,38,.06,1.2,x+79,y+.16,z,orange);
    const bayMark=label(`BAY 0${i+1}`,25,7,'#dfb679','#807c6e'); bayMark.rotation.x=-Math.PI/2; bayMark.rotation.z=Math.PI/2;
    bayMark.position.set(x+90,y+.18,z+24); base.add(bayMark);
    const apronLight=new THREE.PointLight(0xffcf8e,55,90,2); apronLight.position.set(x+66,y+22,z); base.add(apronLight);
  }
  // Control tower and communication dishes.
  block(base, 28, 82, 30, 158, y + 41, -440, concrete);
  block(base, 55, 15, 49, 158, y + 86, -440, asphalt);
  block(base, 57, 7, 51, 158, y + 92, -440, cyan);
  block(base, 62, 5, 56, 158, y + 98, -440, metal);
  block(base, 2, 35, 2, 158, y + 117, -440, metal);
  block(base, 3, 2, 3, 158, y + 136, -440, amber);
  for (let i = 0; i < 5; i++) {
    const x = 230 + (i % 2) * 100, z = 60 - i * 190;
    block(base, 4, 16, 4, x, y + 8, z, metal);
    const panel = block(base, 75, 1.5, 46, x, y + 18, z, material(0x23414d, { metalness: .7, roughness: .3 })); panel.rotation.z = -.28;
    for (let t = -2; t <= 2; t++) block(base, .7, .7, 42, x + t * 13, y + 20 - t * 3.6, z, metal);
  }
  const portSign = label('HALCYON', 94, 30); portSign.position.set(-150, y + 24, 355); base.add(portSign);

  // Halo Gate is a real distant orbital structure, with a luminous inner ring and radial docks.
  const station = new THREE.Group(); station.position.set(2900, 2300, -9200); station.rotation.set(.2, -.48, .28);
  const outer = new THREE.Mesh(new THREE.TorusGeometry(650, 31, 8, 80), metal); station.add(outer);
  station.add(new THREE.Mesh(new THREE.TorusGeometry(612, 5, 6, 80), cyan));
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2;
    const dock = block(station, 72, 155, 100, Math.cos(a) * 665, Math.sin(a) * 665, 0, metal); dock.rotation.z = a - Math.PI / 2;
    block(station, 15, 15, 112, Math.cos(a) * 650, Math.sin(a) * 650, 0, amber);
  }
  scene.add(station);
  const moon = new THREE.Mesh(new THREE.SphereGeometry(1300, 48, 32), material(0x91a3ac, { roughness: 1 }));
  moon.position.set(-9500, 6800, -14500); scene.add(moon);
  const moonRing = new THREE.Mesh(new THREE.RingGeometry(1600, 2070, 96), new THREE.MeshBasicMaterial({ color: 0x9aa6ac, side: THREE.DoubleSide, transparent: true, opacity: .22, depthWrite: false, fog: false }));
  moonRing.position.copy(moon.position); moonRing.rotation.set(.95, -.2, .2); scene.add(moonRing);

  const grid = new THREE.Group(); scene.add(grid);
  const gridMaterial = material(0x8cf4d2, { emissive: 0x8cf4d2, emissiveIntensity: 1.6, transparent: true, opacity: .36, depthWrite: false, metalness: .25, roughness: .4 });
  const points = [];
  for (const h of [300, 500]) {
    for (const x of [-SURVEY.halfWidth, SURVEY.halfWidth]) points.push(x,h,-2700, x,h,-6700);
    for (const z of [-2700,-6700]) points.push(-1050,h,z,1050,h,z);
  }
  for (const x of [-1050,1050]) for (const z of [-2700,-6700]) points.push(x,300,z,x,500,z);
  for (let z = -2700; z >= -6700; z -= 800) {
    points.push(-1050,300,z,1050,300,z);
    for (const side of [-1,1]) {
      const pylon = new THREE.Mesh(new THREE.CylinderGeometry(2, 4, 95, 6), cyan);
      pylon.position.set(side * 1050, terrainHeight(side * 1050, z) + 45, z); grid.add(pylon);
    }
  }
  // Each original endpoint pair becomes a physical 2.6 m beam, centered on that segment.
  const beamGeometry=new THREE.BoxGeometry(1,1,1), beamUp=new THREE.Vector3(0,1,0);
  for (let i=0;i<points.length;i+=6) {
    const start=new THREE.Vector3().fromArray(points,i), end=new THREE.Vector3().fromArray(points,i+3), delta=end.clone().sub(start);
    const beam=new THREE.Mesh(beamGeometry,gridMaterial);
    beam.position.copy(start).add(end).multiplyScalar(.5); beam.scale.set(2.6,delta.length(),2.6);
    beam.quaternion.setFromUnitVectors(beamUp,delta.normalize()); grid.add(beam);
  }
  const nodeGeometry=new THREE.OctahedronGeometry(7,0);
  for (const x of [-1050,1050]) for (const h of [300,500]) for (const z of [-2700,-6700]) {
    const node=new THREE.Mesh(nodeGeometry,gridMaterial); node.position.set(x,h,z); grid.add(node);
  }
  // Small gates mark the safe survey centerline without enclosing the whole view.
  for (let z = -2700; z >= -6700; z -= 800) {
    const gate = new THREE.Mesh(new THREE.TorusGeometry(56, 2, 6, 40), new THREE.MeshBasicMaterial({ color: 0x8cf4d2, transparent: true, opacity: .58 }));
    gate.position.set(0, 400, z); grid.add(gate);
  }

  const dustCount = 1800, dustPos = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) { dustPos[i*3] = (random()-.5)*1800; dustPos[i*3+1] = (random()-.5)*800; dustPos[i*3+2] = (random()-.5)*1800; }
  const dustGeo = new THREE.BufferGeometry(); dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos,3));
  const dustCanvas=document.createElement('canvas'); dustCanvas.width=dustCanvas.height=64;
  const dc=dustCanvas.getContext('2d'), falloff=dc.createRadialGradient(32,32,0,32,32,32);
  falloff.addColorStop(0,'rgba(255,255,255,.8)'); falloff.addColorStop(.3,'rgba(255,255,255,.35)'); falloff.addColorStop(1,'rgba(255,255,255,0)');
  dc.fillStyle=falloff; dc.fillRect(0,0,64,64);
  const dustTexture=new THREE.CanvasTexture(dustCanvas);
  const dustMat = new THREE.PointsMaterial({ color: 0xe4bc94, map: dustTexture, size: 4.5, transparent: true, opacity: .12, depthWrite: false, sizeAttenuation: true });
  const dust = new THREE.Points(dustGeo,dustMat); dust.frustumCulled = false; scene.add(dust);
  let weather = 0;
  return {
    terrainHeight,
    update(dt, s, m) {
      weather = damp(weather, m.storm, 2, dt);
      scene.fog.density = .000065 + weather * .00034;
      dustMat.opacity = .1 + weather * .48; dust.position.set(s.x, s.y, s.z);
      for (let i = 0; i < dustCount; i++) {
        dustPos[i*3] = ((dustPos[i*3] + dt * (45 + weather * 75) + 900) % 1800) - 900;
        dustPos[i*3+2] = ((dustPos[i*3+2] + dt * (27 + s.speed) + 900) % 1800) - 900;
      }
      dustGeo.attributes.position.needsUpdate = true;
      sun.position.set(s.x - 1800,s.y + 2200,s.z - 1400); sun.target.position.set(s.x, s.y - 100, s.z - 120);
      gridMaterial.opacity = m.finished ? .12 : .36;
    },
  };
}
