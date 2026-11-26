import * as THREE from '../vendor/three.module.min.js';
import { heading } from './config.js';

export function createCockpit(camera) {
  const group = new THREE.Group(); camera.add(group);
  const frame = new THREE.MeshStandardMaterial({color:0x14232c,metalness:.65,roughness:.4});
  const edge = new THREE.MeshStandardMaterial({color:0x587078,metalness:.7,roughness:.4});
  function beam(a,b,r,mat=frame) {
    const av=new THREE.Vector3(...a), bv=new THREE.Vector3(...b),delta=bv.clone().sub(av);
    const mesh=new THREE.Mesh(new THREE.CylinderGeometry(r,r,delta.length(),8),mat);
    mesh.position.copy(av.add(bv).multiplyScalar(.5)); mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize()); group.add(mesh);
  }
  for(const side of [-1,1]) {
    beam([side*1.4,-1,-2],[side*.94,.9,-1.6],.055);
    beam([side*.94,.9,-1.6],[side*.5,.6,-4],.035,edge);
    beam([side*1.4,-1,-2],[side*.8,-.42,-3.1],.07);
  }
  beam([-.94,.9,-1.6],[.94,.9,-1.6],.055);
  const panel=new THREE.Mesh(new THREE.BoxGeometry(3.2,.55,.7),frame); panel.position.set(0,-1.08,-1.9); panel.rotation.x=.13; group.add(panel);
  const canvas=document.createElement('canvas'); canvas.width=1024; canvas.height=256; const c=canvas.getContext('2d');
  const texture=new THREE.CanvasTexture(canvas); texture.colorSpace=THREE.SRGBColorSpace;
  const instruments=new THREE.Mesh(new THREE.PlaneGeometry(2.65,.65),new THREE.MeshBasicMaterial({map:texture})); instruments.position.set(0,-.87,-1.51); instruments.rotation.x=.12; group.add(instruments);
  beam([0,-1.5,-1.4],[0,-1.1,-1.1],.05);
  beam([-.19,-1.1,-1.1],[.19,-1.1,-1.1],.04);
  let last=-1;
  return {
    group,
    update(s,m,time,visible) {
      group.visible=visible;
      if(!visible||time-last<.1) return; last=time;
      c.fillStyle='#091c25';c.fillRect(0,0,1024,256);c.strokeStyle='#31525b';c.lineWidth=3;
      for(let i=0;i<3;i++) c.strokeRect(12+i*337,12,326,232);
      c.fillStyle='#74deca';c.font='20px monospace';c.fillText('AIR DATA',28,44);c.fillText('ATTITUDE / TRIM',367,44);c.fillText('SURVEY ARRAY',707,44);
      c.font='bold 48px monospace';c.fillText(`${Math.round(s.speed)}`,30,112);c.fillText(`${Math.round(s.y)}`,30,183);
      c.font='20px monospace';c.fillText('M/S',160,110);c.fillText('M MSL',160,180);c.fillText(`HDG ${Math.round(heading(s.yaw))}°`,30,221);
      c.save();c.translate(515,138);c.rotate(s.bank);c.fillStyle='#254d61';c.fillRect(-125,-58+s.pitch*140,250,58);c.fillStyle='#815b3e';c.fillRect(-125,s.pitch*140,250,58);c.strokeStyle='#d6e9db';c.beginPath();c.moveTo(-125,s.pitch*140);c.lineTo(125,s.pitch*140);c.stroke();c.restore();
      c.strokeStyle='#ffcf7d';c.beginPath();c.moveTo(461,136);c.lineTo(500,136);c.moveTo(530,136);c.lineTo(569,136);c.stroke();
      c.fillStyle='#74deca';c.font='bold 43px monospace';c.fillText(`${m.coverage.toFixed(1)}%`,713,113);
      c.font='20px monospace';c.fillText(m.scanning?'SCAN ACTIVE':'ARRAY STANDBY',711,157);c.fillText(`FUEL ${s.fuel.toFixed(0)}%`,711,198);
      c.fillStyle='#174a46';c.fillRect(712,217,280,9);c.fillStyle='#8bf1cb';c.fillRect(712,217,m.coverage*2.8,9);
      texture.needsUpdate=true;
    },
  };
}
