import * as THREE from '../vendor/three.module.min.js';
import { WORLD, SURVEY, STEP, damp } from './config.js';
import { createWorld } from './world.js';
import { createAircraft } from './aircraft.js';
import { createFlight, stepFlight } from './physics.js';
import { createInput } from './input.js';
import { createCockpit } from './cockpit.js';
import { createHUD } from './hud.js';
import { createMission, stepMission } from './missions.js';
import { createAudio } from './audio.js';
import { createDebrief } from './debrief.js';
import { stageShot } from './shots.js';

const errorPanel = document.getElementById('error');
function reportError(error) {
  errorPanel.hidden = false;
  errorPanel.textContent = `Flight systems unavailable. This game needs a desktop browser with WebGL 2 enabled. ${error.message || error}`;
  console.error(error);
}
try { boot(); } catch (error) { reportError(error); }

function boot() {
  const params = new URLSearchParams(location.search);
  const requestedSeed = Number(params.get('seed') ?? WORLD.seed);
  const seed = Number.isFinite(requestedSeed) ? requestedSeed >>> 0 : WORLD.seed;
  const shot = params.get('shot');
  const canvas = document.getElementById('game');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.03;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, .18, 45000); scene.add(camera);
  const world = createWorld(scene, seed), aircraft = createAircraft(scene), cockpit = createCockpit(camera);
  const hud = createHUD(document.getElementById('ui')), input = createInput(), audio = createAudio();
  const briefing = document.getElementById('briefing'), pause = document.getElementById('pause');
  const status = document.getElementById('status');
  let flight = createFlight(), mission = createMission(seed), mode = 'briefing', preview = false;
  let cockpitView = false, paused = false, accumulator = 0, time = 0, previous = performance.now(), cameraInitialized = false;
  const offset = new THREE.Vector3(), target = new THREE.Vector3(), look = new THREE.Vector3(), projected = new THREE.Vector3();
  const orientation = new THREE.Quaternion(), euler = new THREE.Euler(0,0,0,'YXZ');
  const debrief = createDebrief(document.body, start);
  function announce(text) { status.textContent = text; }
  function start() {
    flight = createFlight(); flight.throttle = .78;
    mission = createMission(seed); mode = 'playing'; preview = false; paused = false; pause.hidden = true;
    time = 0; accumulator = 0; previous = performance.now(); cameraInitialized = false; cockpitView = false;
    input.clear(); debrief.hide(); briefing.hidden = true; audio.start();
    announce('First Light Survey. Engines online. Hold S or up arrow above 62 meters per second to take off.');
  }
  document.getElementById('launch').addEventListener('click',start);
  document.getElementById('resume').addEventListener('click',()=>setPaused(false));
  hud.soundButton.addEventListener('click',()=>{audio.start();hud.setMute(audio.toggle());});
  function setPaused(value) {
    if (mode !== 'playing' || preview) return;
    paused = value; pause.hidden = !value; accumulator = 0; input.clear();
    if (value) audio.suspend(); else { audio.start(); previous = performance.now(); }
    announce(value ? 'Flight paused.' : 'Flight resumed.');
  }
  window.addEventListener('blur',()=>setPaused(true));
  document.addEventListener('visibilitychange',()=>{if(document.hidden) setPaused(true);});
  function resize() { renderer.setSize(innerWidth,innerHeight,false); camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix(); }
  window.addEventListener('resize',resize); resize();
  if (shot) {
    const staged = stageShot(shot,flight,mission); mode=staged.mode;preview=true;time=staged.time;
    briefing.hidden=mode!=='briefing';
    if(mode==='debrief') debrief.show(mission,flight,true);
  }
  function actions() {
    if(input.take('KeyM')) {audio.start();hud.setMute(audio.toggle());}
    if(input.take('KeyR')) {start();return;}
    if(input.take('Enter') && (mode==='briefing'||mode==='debrief')) {start();return;}
    if(input.take('Escape')) setPaused(!paused);
    if(input.take('KeyC')) {cockpitView=!cockpitView;cameraInitialized=false;}
    if(input.take('KeyG') && !flight.grounded) flight.gear=!flight.gear;
    if(input.take('KeyF')) flight.flaps=!flight.flaps;
  }
  function updateCamera(dt) {
    if(cockpitView && mode==='playing') {
      euler.set(flight.pitch,-flight.yaw,-flight.bank,'YXZ');orientation.setFromEuler(euler);
      offset.set(0,2.15,-4).applyQuaternion(orientation);
      camera.position.set(flight.x,flight.y,flight.z).add(offset);camera.quaternion.copy(orientation);
      camera.fov=damp(camera.fov,68,4,dt);camera.updateProjectionMatrix();
      return;
    }
    const hero=mode==='briefing';
    offset.set(hero?43:17,hero?18:20,hero?51:64).applyAxisAngle(THREE.Object3D.DEFAULT_UP,-flight.yaw);
    offset.add(new THREE.Vector3(flight.x,flight.y,flight.z));
    const groundCamera=world.terrainHeight(offset.x,offset.z)+8;offset.y=Math.max(offset.y,groundCamera);
    target.set(hero?-16:Math.sin(flight.yaw)*70,hero?-1:6,hero?-8:-Math.cos(flight.yaw)*70).add(new THREE.Vector3(flight.x,flight.y,flight.z));
    if(!cameraInitialized || preview) {camera.position.copy(offset);look.copy(target);cameraInitialized=true;}
    else {camera.position.lerp(offset,1-Math.exp(-dt*4));look.lerp(target,1-Math.exp(-dt*4));}
    camera.up.set(0,1,0);camera.lookAt(look);camera.fov=damp(camera.fov,58+(flight.boost?5:0),3,dt);camera.updateProjectionMatrix();
  }
  let readyFrames=0, lastPhase='';
  function frame(now) {
    const dt=Math.min(.1,Math.max(0,(now-previous)/1000)); previous=now;
    actions();
    if(!preview&&!paused&&mode==='playing') {
      accumulator+=dt;
      const controls=input.sample();
      while(accumulator>=STEP) {
        stepFlight(flight,controls,STEP,world.terrainHeight,mission.storm);
        stepMission(mission,flight,STEP);accumulator-=STEP;time+=STEP;
        if(flight.crashed||mission.finished) {
          mode='debrief';accumulator=0;debrief.show(mission,flight);
          announce(mission.finished?`Survey complete. Coverage ${mission.coverage} percent. Score ${mission.score}.`:flight.reason);
          break;
        }
      }
    } else accumulator=0;
    if(!preview&&!paused) world.update(dt,flight,mission);
    else if(preview&&readyFrames===0) world.update(1,flight,mission);
    aircraft.update(flight,time,cockpitView&&mode==='playing');
    updateCamera(preview?1:dt); camera.updateMatrixWorld();
    cockpit.update(flight,mission,time,cockpitView&&mode==='playing');
    projected.set(SURVEY.x,SURVEY.altitude,SURVEY.z).project(camera);
    const behind=projected.z>1;
    hud.update(flight,mission,mode,cockpitView,{x:behind?50:(projected.x*.5+.5)*100,y:behind?28:(-projected.y*.5+.5)*100,behind},preview);
    if(!paused&&!preview) audio.update(flight,mission,mode==='playing');
    if(mission.phase!==lastPhase && mode==='playing'&&!preview) {lastPhase=mission.phase;announce(mission.instruction);}
    renderer.render(scene,camera);
    if(preview&&++readyFrames>=3) window.__shotReady=true;
    requestAnimationFrame(safeFrame);
  }
  function safeFrame(now) {try{frame(now);}catch(error){reportError(error);}}
  // Read-only telemetry supports manual verification without adding a flight or scoring bypass.
  window.__voidFrontier = Object.freeze({getState:()=>({flight:{...flight},mission:{...mission},mode,paused,preview,camera:cockpitView?'cockpit':'chase',muted:audio.muted})});
  announce('VOID FRONTIER. First Light Survey. Press Enter to begin.');
  requestAnimationFrame(safeFrame);
}
