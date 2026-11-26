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
function strut(parent, from, to, radius, material) {
  const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to), direction = b.clone().sub(a);
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, direction.length(), 8), material);
  mesh.position.copy(a).add(b).multiplyScalar(.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0), direction.normalize()); parent.add(mesh);
  return mesh;
}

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
  // Frames follow the actual six-sided glass shell, including the two upper longerons.
  const canopySections = [[-7,.2,.12,.85],[-5,1.15,.95,1.25],[-1,1.45,1.3,1.6],[2,1.2,.75,1.6],[3,.3,.1,1.2]];
  const canopyPoint = ([z,w,h,c], j) => [Math.cos(j*Math.PI/3)*w*1.015, Math.sin(j*Math.PI/3)*h*1.015+c, z];
  for (let i = 1; i < canopySections.length - 1; i++) {
    for (let j = 0; j < 6; j++) strut(group, canopyPoint(canopySections[i],j), canopyPoint(canopySections[i],j+1), .065, metal);
  }
  for (const j of [0,1,2,3]) for (let i = 0; i < canopySections.length-1; i++) {
    strut(group, canopyPoint(canopySections[i],j), canopyPoint(canopySections[i+1],j), .055, dark);
  }
  const collar = hull([[1.7,1.47,.85,1.52],[2,1.5,.86,1.52]],metal,6); group.add(collar);
  // Recess-colored seams sit just above the ceramic, rather than floating over it.
  for (const [z,w,h] of [[-8,1.5,.9],[-3,2.35,1.3],[3,2.65,1.35],[8,1.9,1]]) {
    for (let j = 0; j < 8; j++) {
      const a=j*Math.PI/4, b=(j+1)*Math.PI/4;
      strut(group,[Math.cos(a)*w*1.006,Math.sin(a)*h*1.006,z],[Math.cos(b)*w*1.006,Math.sin(b)*h*1.006,z],.018,dark);
    }
  }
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
    const liner = new THREE.Mesh(new THREE.CylinderGeometry(.88,.71,.32,24,1,true),new THREE.MeshStandardMaterial({color:0x142b35,metalness:.85,roughness:.3,side:THREE.DoubleSide}));
    liner.rotation.x=Math.PI/2; liner.position.set(side*4.2,.05,9.99); group.add(liner);
    const core = new THREE.Mesh(new THREE.CircleGeometry(.7,24),emissive); core.position.set(side*4.2,.05,9.84); group.add(core); glows.push(core);
    const hotRing = new THREE.Mesh(new THREE.TorusGeometry(.76,.045,6,24),emissive); hotRing.position.set(side*4.2,.05,9.94); group.add(hotRing);
    for (let j=0;j<12;j++) {
      const a=j*Math.PI/6;
      strut(group,[side*4.2+Math.cos(a)*.84,.05+Math.sin(a)*.84,10.04],[side*4.2+Math.cos(a)*1.03,.05+Math.sin(a)*1.03,10.12],.045,dark);
    }
    const flame = new THREE.Mesh(new THREE.ConeGeometry(.83,5.4,12,1,true),new THREE.MeshBasicMaterial({color:0x4cdfff,transparent:true,opacity:.55,side:THREE.DoubleSide,depthWrite:false,blending:THREE.AdditiveBlending}));
    flame.rotation.x = Math.PI / 2; flame.position.set(side*4.2,.05,12.6); group.add(flame); flames.push(flame);
    // Canted twin tail fins, formed from swept airfoil polygons.
    const fin = foil([[0,-3],[0,4],[4.5,5],[2.8,2]],0,.32,dark);
    fin.rotation.z = side > 0 ? .98 : Math.PI - .98; fin.position.set(side * 5, .4, 4); group.add(fin);
    const finTip = foil([[1.6,.7],[2.8,2],[4.5,5],[3.6,4.8]],0,.36,orange);
    finTip.rotation.z = fin.rotation.z; finTip.position.copy(fin.position); group.add(finTip);
    const nav = new THREE.Mesh(new THREE.SphereGeometry(.24,8,6),new THREE.MeshBasicMaterial({color:side<0?0xff5c48:0x6affbd}));
    nav.position.set(side*14.2,0,8.8); group.add(nav);
    const navLens = new THREE.Mesh(new THREE.SphereGeometry(.34,12,8),new THREE.MeshBasicMaterial({color:side<0?0xff5c48:0x6affbd,transparent:true,opacity:.18,depthWrite:false,blending:THREE.AdditiveBlending}));
    navLens.position.set(side*14.08,0,8.8); group.add(navLens);
    // Wing access panels and engine service hatches have real seams and fasteners.
    for (const z of [3.7,5.1]) strut(group,[side*6,.14,z],[side*(z===3.7?9.2:10.6),.14,z+2.7],.027,dark);
    const hatch = new THREE.Group(); hatch.position.set(side*1.5,.907,4.6); hatch.rotation.set(.056,-side*.012,-side*.209);
    hatch.add(box(.62,.025,1.1,metal,0,0,0));
    for (const x of [-.23,.23]) for (const z of [-.43,.43]) hatch.add(box(.055,.014,.055,dark,x,.02,z));
    group.add(hatch);
    gear.add(box(.28,2.6,.35,metal,side*2.2,-1.7,4.6));
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(.65,.65,.5,12),dark); wheel.rotation.z = Math.PI/2; wheel.position.set(side*2.2,-2.7,4.6); gear.add(wheel);
    strut(gear,[side*1.5,-.85,3.35],[side*2.2,-2.4,4.6],.09,metal);
    gear.add(box(.38,.7,.42,dark,side*2.2,-1.25,4.6));
    for (const face of [-1,1]) {
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(.3,.3,.035,12),metal); hub.rotation.z=Math.PI/2;
      hub.position.set(side*2.2+face*.26,-2.7,4.6); gear.add(hub);
      const tire = new THREE.Mesh(new THREE.TorusGeometry(.5,.055,6,16),metal); tire.rotation.y=Math.PI/2; tire.position.copy(hub.position); gear.add(tire);
    }
    group.add(box(.1,.06,6,orange,side*1.9,1.18,4));
  }
  gear.add(box(.23,2,.27,metal,0,-1.8,-6));
  const frontWheel = new THREE.Mesh(new THREE.CylinderGeometry(.48,.48,.4,12),dark); frontWheel.rotation.z = Math.PI/2; frontWheel.position.set(0,-2.7,-6); gear.add(frontWheel);
  strut(gear,[0,-.9,-4.65],[0,-2.4,-6],.075,metal);
  for (const side of [-1,1]) {
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(.23,.23,.03,12),metal); hub.rotation.z=Math.PI/2; hub.position.set(side*.21,-2.7,-6); gear.add(hub);
  }
  const strobe = new THREE.Mesh(new THREE.SphereGeometry(.18,10,8),new THREE.MeshBasicMaterial({color:0xe5faff})); strobe.position.set(0,.58,9.2); group.add(strobe);
  // Painted identifier is generated locally; no external textures or assets.
  const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 256;
  const c = canvas.getContext('2d'); c.clearRect(0,0,512,256); c.fillStyle='#192e38'; c.textAlign='center'; c.font='bold 118px monospace'; c.fillText('AX-9',256,124);
  c.fillRect(55,145,402,7); c.font='bold 48px monospace'; c.fillText('HALCYON',256,214);
  const tex = new THREE.CanvasTexture(canvas); tex.colorSpace=THREE.SRGBColorSpace;
  // Wrap the paint over both crown facets and the longitudinal hull taper.
  const paintPositions=[], paintUVs=[];
  for (const z of [4.1,6.6]) for (const x of [-1.5,0,1.5]) {
    const t=(z-3)/5, w=2.65+(1.9-2.65)*t, h=1.35+(1-1.35)*t;
    paintPositions.push(x,h-(Math.SQRT2-1)*h*Math.abs(x)/w+.012,z);
    paintUVs.push((x+1.5)/3,(6.6-z)/2.5);
  }
  const paintGeometry=new THREE.BufferGeometry();
  paintGeometry.setAttribute('position',new THREE.Float32BufferAttribute(paintPositions,3));
  paintGeometry.setAttribute('uv',new THREE.Float32BufferAttribute(paintUVs,2));
  paintGeometry.setIndex([0,3,1,1,3,4,1,4,2,2,4,5]); paintGeometry.computeVertexNormals();
  const id = new THREE.Mesh(paintGeometry,new THREE.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})); group.add(id);
  group.traverse(obj=>{if(obj.isMesh){obj.castShadow=!obj.material.transparent&&!obj.material.isMeshBasicMaterial;obj.receiveShadow=!obj.material.isMeshBasicMaterial;}});
  return {
    group,
    update(s, time, cockpit) {
      group.position.set(s.x,s.y,s.z);
      group.rotation.set(s.pitch,-s.yaw,-s.bank,'YXZ'); group.visible=!cockpit;
      gear.visible=s.gear;
      strobe.visible=time%1.6<.09 || (time%1.6>.18&&time%1.6<.25);
      const thrust = s.fuel > 0 ? (s.boost?1.5:s.throttle) : 0;
      flames.forEach(f=>{f.visible=thrust>.01; f.scale.y=.45+thrust*.7+Math.sin(time*35)*.035; f.material.opacity=.3+thrust*.2;});
      glows.forEach(g=>{g.material.color.setRGB(.15+thrust*.45,.4+thrust*.35,.5+thrust*.45);});
    },
  };
}
