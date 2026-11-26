import * as THREE from '../vendor/three.module.min.js';

// Ring-built hulls and polygon airfoils give the AX-9 a purposeful, swept silhouette.
function hull(sections, material, sides = 8) {
  const vertices = [], indices = [];
  for (const [z, width, height, center] of sections) {
    for (let j = 0; j < sides; j++) {
      const a = j / sides * Math.PI * 2;
      vertices.push(Math.cos(a) * width, Math.sin(a) * height + center, z);
    }
  }
  for (let i = 0; i < sections.length - 1; i++) for (let j = 0; j < sides; j++) {
    const a = i * sides + j, b = i * sides + (j + 1) % sides, c = b + sides, d = a + sides;
    indices.push(a,b,c,a,c,d);
  }
  for (let j = 1; j < sides - 1; j++) {
    indices.push(0,j+1,j);
    const n = (sections.length - 1) * sides; indices.push(n,n+j,n+j+1);
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices,3)); geo.setIndex(indices); geo.computeVertexNormals();
  return new THREE.Mesh(geo, material);
}
function foil(outline, y, thickness, material) {
  const shape = new THREE.Shape(); outline.forEach(([x,z],i) => i ? shape.lineTo(x,z) : shape.moveTo(x,z)); shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: true, bevelThickness: .13, bevelSize: .18, bevelSegments: 1, steps: 1 });
  geometry.rotateX(Math.PI/2); geometry.translate(0,y,0);
  return new THREE.Mesh(geometry,material);
}
function box(w,h,d,material,x,y,z) { const mesh = new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material); mesh.position.set(x,y,z); return mesh; }

export function createAircraft(scene) {
  const group = new THREE.Group(); scene.add(group);
  const ceramic = new THREE.MeshStandardMaterial({ color: 0xd9dcd1, metalness: .36, roughness: .38 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x182c35, metalness: .7, roughness: .32 });
  const orange = new THREE.MeshStandardMaterial({ color: 0xf18d42, metalness: .38, roughness: .4 });
  const metal = new THREE.MeshStandardMaterial({ color: 0x788a8d, metalness: .82, roughness: .28 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x26566e, metalness: .55, roughness: .12, clearcoat: 1, transparent: true, opacity: .86 });
  const emissive = new THREE.MeshBasicMaterial({ color: 0x8df5ff });
  const hullMesh = hull([[-12,.18,.18,-.1],[-8,1.5,.9,0],[-3,2.35,1.3,0],[3,2.65,1.35,0],[8,1.9,1,0],[9.5,.9,.5,0]],ceramic);
  group.add(hullMesh);
  const belly = hull([[-10,.3,.3,-.55],[-3,1.7,.55,-.9],[5,1.95,.7,-.7],[9,1.1,.3,-.4]],dark); group.add(belly);
  const canopy = hull([[-7,.2,.12,.85],[-5,1.15,.95,1.25],[-1,1.45,1.3,1.6],[2,1.2,.75,1.6],[3,.3,.1,1.2]],glass,6); group.add(canopy);
  // Canopy center spine and collar.
  group.add(box(.15,.16,8,dark,0,2.43,-1.4));
  const collar = hull([[1.7,1.47,.85,1.52],[2,1.5,.86,1.52]],metal,6); group.add(collar);
  const gear = new THREE.Group(); group.add(gear);
  const glows = [], flames = [];
  for (const side of [-1,1]) {
    const wing = foil([[side*1.6,-3],[side*5,-1],[side*14.2,7.6],[side*14,9.3],[side*6.2,6.3],[side*2,7.1]],-.1,.55,ceramic); group.add(wing);
    const inlay = foil([[side*4.4,1.5],[side*12.9,8],[side*11,7.8],[side*4.3,3.5]],.07,.04,dark); group.add(inlay);
    group.add(foil([[side*9,5.8],[side*13.8,8.5],[side*13.7,9],[side*8.8,6.9]],.12,.04,orange));
    const canard = foil([[side*1.3,-7],[side*5,-3.2],[side*4.7,-2],[side*1.4,-3.5]],.35,.24,dark); group.add(canard);
    const engine = hull([[-2,.8,.75,0],[0,1.35,1.25,0],[6.5,1.5,1.35,0],[8.8,1.1,1.05,0]],dark,10);
    engine.position.set(side*4.2,.05,1); group.add(engine);
    const nacelle = hull([[-1,1.38,.9,.6],[4.7,1.52,1,.6],[6.8,1.3,.8,.5]],ceramic,8);
    nacelle.position.set(side*4.2,.05,1); group.add(nacelle);
    for (let j = 0; j < 4; j++) group.add(box(.16,.12,1.8,metal,side*4.2+(j-1.5)*.46,1.7,4.1));
    const nozzle = new THREE.Mesh(new THREE.TorusGeometry(1.13,.24,8,24),metal); nozzle.position.set(side*4.2,.05,10); group.add(nozzle);
    const core = new THREE.Mesh(new THREE.CircleGeometry(.94,24),emissive); core.position.set(side*4.2,.05,10.08); group.add(core); glows.push(core);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(.83,5.4,12,1,true),new THREE.MeshBasicMaterial({color:0x4cdfff,transparent:true,opacity:.55,side:THREE.DoubleSide,depthWrite:false,blending:THREE.AdditiveBlending}));
    flame.rotation.x = Math.PI / 2; flame.position.set(side*4.2,.05,12.6); group.add(flame); flames.push(flame);
    // Canted twin tail fins, formed from swept airfoil polygons.
    const fin = foil([[0,-3],[0,4],[4.5,5],[2.8,2]],0,.32,dark);
    fin.rotation.z = side > 0 ? .98 : Math.PI - .98; fin.position.set(side * 5, .4, 4); group.add(fin);
    const finTip = foil([[1.6,.7],[2.8,2],[4.5,5],[3.6,4.8]],0,.36,orange);
    finTip.rotation.z = fin.rotation.z; finTip.position.copy(fin.position); group.add(finTip);
    const nav = new THREE.Mesh(new THREE.SphereGeometry(.24,8,6),new THREE.MeshBasicMaterial({color:side<0?0xff5c48:0x6affbd}));
    nav.position.set(side*14.2,0,8.8); group.add(nav);
    gear.add(box(.28,2.6,.35,metal,side*2.2,-1.7,4.6));
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(.65,.65,.5,12),dark); wheel.rotation.z = Math.PI/2; wheel.position.set(side*2.2,-2.7,4.6); gear.add(wheel);
    group.add(box(.1,.06,6,orange,side*1.9,1.18,4));
  }
  gear.add(box(.23,2,.27,metal,0,-1.8,-6));
  const frontWheel = new THREE.Mesh(new THREE.CylinderGeometry(.48,.48,.4,12),dark); frontWheel.rotation.z = Math.PI/2; frontWheel.position.set(0,-2.7,-6); gear.add(frontWheel);
  // Painted identifier is generated locally; no external textures or assets.
  const canvas = document.createElement('canvas'); canvas.width = 256; canvas.height = 128;
  const c = canvas.getContext('2d'); c.clearRect(0,0,256,128); c.fillStyle='#192e38'; c.font='bold 68px monospace'; c.fillText('AX–9',10,76);
  const tex = new THREE.CanvasTexture(canvas); tex.colorSpace=THREE.SRGBColorSpace;
  const id = new THREE.Mesh(new THREE.PlaneGeometry(3.5,1.75),new THREE.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false}));
  id.rotation.x=-Math.PI/2; id.position.set(0,1.43,5); group.add(id);
  group.traverse(obj=>{if(obj.isMesh){obj.castShadow=true;obj.receiveShadow=true;}});
  return {
    group,
    update(s, time, cockpit) {
      group.position.set(s.x,s.y,s.z);
      group.rotation.set(s.pitch,-s.yaw,-s.bank,'YXZ'); group.visible=!cockpit;
      gear.visible=s.gear;
      const thrust = s.fuel > 0 ? (s.boost?1.5:s.throttle) : 0;
      flames.forEach(f=>{f.visible=thrust>.01; f.scale.y=.45+thrust*.7+Math.sin(time*35)*.035; f.material.opacity=.3+thrust*.2;});
      glows.forEach(g=>{g.material.color.setRGB(.15+thrust*.45,.4+thrust*.35,.5+thrust*.45);});
    },
  };
}
