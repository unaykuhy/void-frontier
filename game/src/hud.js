import { SURVEY, heading, clamp } from './config.js';

export function createHUD(root) {
  root.innerHTML = `<header class="topbar"><div class="brand"><span class="brand-mark">◈</span> VOID FRONTIER <span class="brand-sub">FLIGHT OPERATIONS</span></div>
    <div class="top-right"><span class="live-dot"></span><span id="flight-label">TALOS-V · LOCAL 05:41</span><button id="sound" aria-label="Toggle sound">SOUND ON</button></div></header>
    <div id="telemetry"><div class="compass"><span id="heading-scale">060　075　090　105　120</span><b>▾ <span id="hdg">090</span>°</b></div>
    <div class="flight-crosshair"><span></span><i></i><span></span></div>
    <div id="waypoint"><div>◇</div><b>MERIDIAN TRENCH</b><span id="waypoint-range">4.9 KM</span></div>
    <aside class="mission-card"><div class="eyebrow">01 / FIRST LIGHT SURVEY</div><h2 id="phase">DEPARTURE</h2><p id="objective">Advance thrust and rotate.</p>
      <div class="scan-label"><span>SURVEY COVERAGE</span><b id="coverage">0.0%</b></div><div class="progress"><i id="coverage-bar"></i></div>
      <div class="conditions"><span id="zone-condition">○ IN GRID</span><span id="alt-condition">○ ALTITUDE</span><span id="speed-condition">○ AIRSPEED</span></div>
      <div class="scan-envelope">ALT 300–500 m <span>SPD 80–135 m/s</span></div></aside>
    <div class="weather"><span id="weather-state">VISIBILITY / CLEAR</span><b id="warning"></b></div>
    <div class="nav-panel"><div class="eyebrow">TALOS-V / SECTOR 07</div><canvas id="nav" width="210" height="180"></canvas><div class="nav-meta"><span>MERIDIAN TRENCH</span><b id="bearing">090°</b></div></div>
    <div class="flight-data"><div><span>SPD <small>m/s</small></span><b id="spd">000</b><em id="speed-trend">GROUND SPEED</em></div>
    <div><span>ALT <small>m MSL</small></span><b id="alt">0027</b><em id="agl">AGL 3 m</em></div>
    <div><span>V/S <small>m/s</small></span><b id="vs">+00</b><em>VERTICAL SPEED</em></div></div>
    <div class="systems"><div><span>THRUST</span><b id="thrust">0%</b></div><div class="progress"><i id="thrust-bar"></i></div><div><span>FUEL</span><b id="fuel">100%</b></div><div class="progress"><i id="fuel-bar"></i></div>
    <div class="switches"><span id="gear">GEAR ↓</span><span id="flaps">FLAPS ↓</span><span id="camera-mode">CHASE</span></div></div></div>
    <footer><div><span class="footer-dot"></span> AX-9 HALCYON <span class="footer-separator">/</span> <span id="location">PORT HALCYON · RWY 09/27</span></div>
      <div class="key-hints"><kbd>S ↑</kbd> CLIMB <kbd>W ↓</kbd> DESCEND <kbd>A D</kbd> BANK <kbd>Q E</kbd> THRUST <kbd>SHIFT</kbd> BOOST <kbd>SPACE</kbd> BRAKE <kbd>C</kbd> CAMERA <kbd>G/F</kbd> GEAR/FLAPS <kbd>R</kbd> RESTART <kbd>M</kbd> MUTE</div></footer>
    <div id="preview-banner" hidden>SCREENSHOT PREVIEW · R TO START LIVE FLIGHT</div>`;
  const ids={}; for(const el of root.querySelectorAll('[id]')) ids[el.id]=el;
  const nav=ids.nav.getContext('2d');
  const put=(id,value)=>{if(ids[id].textContent!==value) ids[id].textContent=value;};
  return {
    soundButton:ids.sound,
    setMute(muted){put('sound',muted?'SOUND OFF':'SOUND ON');},
    update(s,m,mode,cockpit,projected,preview=false){
      root.classList.toggle('briefing-mode',mode==='briefing'); root.classList.toggle('debrief-mode',mode==='debrief');
      ids.telemetry.hidden=mode==='debrief'; ids['preview-banner'].hidden=!preview;
      const hdg=Math.round(heading(s.yaw));put('hdg',String(hdg).padStart(3,'0'));
      put('heading-scale',[-30,-15,0,15,30].map(d=>String((hdg+d+360)%360).padStart(3,'0')).join('　'));
      put('spd',String(Math.round(s.speed)).padStart(3,'0'));put('alt',String(Math.round(s.y)).padStart(4,'0'));
      put('vs',`${s.vy>=0?'+':'−'}${String(Math.round(Math.abs(s.vy))).padStart(2,'0')}`);put('agl',`AGL ${Math.round(s.agl)} m`);
      put('fuel',`${s.fuel.toFixed(0)}%`);put('thrust',s.boost?'BOOST':`${Math.round(s.throttle*100)}%`);
      ids['fuel-bar'].style.width=`${s.fuel}%`;ids['thrust-bar'].style.width=`${s.boost?100:s.throttle*100}%`;
      put('gear',s.gear?'GEAR ↓':'GEAR ↑');put('flaps',s.flaps?'FLAPS ↓':'FLAPS ↑');put('camera-mode',cockpit?'COCKPIT':'CHASE');
      ids.gear.classList.toggle('engaged',s.gear);ids.flaps.classList.toggle('engaged',s.flaps);
      put('coverage',`${m.coverage.toFixed(1)}%`);ids['coverage-bar'].style.width=`${m.coverage}%`;
      put('phase',m.finished?'SURVEY COMPLETE':m.scanning?'RECORDING TELEMETRY':m.phase==='takeoff'?'CLEARED FOR TAKEOFF':m.inside?'ACQUIRE SCAN LOCK':'PROCEED TO GRID');
      put('objective',m.instruction);
      for(const [id,ok,label] of [['zone-condition',m.inside,'IN GRID'],['alt-condition',m.altitudeOK,'ALTITUDE'],['speed-condition',m.speedOK,'AIRSPEED']]){
        put(id,`${ok?'●':'○'} ${label}`);ids[id].classList.toggle('valid',ok);
      }
      put('weather-state',m.storm>.3?'DUST FRONT / VISIBILITY REDUCED':'VISIBILITY / CLEAR');
      const warning=s.crashed?s.reason:s.fuel===0?'ENGINE FLAMEOUT · GLIDE':s.fuel<15?'LOW FUEL':!s.grounded&&s.speed<68?'STALL · INCREASE THRUST':s.airborne&&s.agl<55?'TERRAIN · PULL UP':!preview&&m.inside&&!m.scanning?'SCAN PAUSED · CHECK FLIGHT ENVELOPE':'';
      put('warning',warning);put('speed-trend',s.grounded?'ROTATE AT 62 M/S':m.speedOK?'SCAN SPEED OK':'TARGET 80–135');
      put('location',s.grounded?'PORT HALCYON · RWY 09/27':m.inside?'MERIDIAN TRENCH · SURVEY GRID':'TALOS-V · TRANSIT CORRIDOR');
      put('bearing',`${String(Math.round(m.bearing)).padStart(3,'0')}°`);put('waypoint-range',`${(m.distance/1000).toFixed(1)} KM · ALT 400`);
      ids.waypoint.style.left=`${clamp(projected.x,25,75)}%`;ids.waypoint.style.top=`${clamp(projected.y,21,65)}%`;
      ids.waypoint.classList.toggle('behind',projected.behind);
      put('flight-label',mode==='briefing'?'TALOS-V · LOCAL 05:41':`FIRST LIGHT · T+${Math.floor(m.elapsed/60).toString().padStart(2,'0')}:${Math.floor(m.elapsed%60).toString().padStart(2,'0')}`);
      // North-up local chart: same coordinates as the flight model and survey gate.
      nav.clearRect(0,0,210,180);nav.fillStyle='#10262b';nav.fillRect(0,0,210,180);
      const nx=x=>105+x*.025, nz=z=>164+(z-500)*.019;
      nav.strokeStyle='#244047';nav.lineWidth=1;
      for(let x=5;x<210;x+=25){nav.beginPath();nav.moveTo(x,0);nav.lineTo(x,180);nav.stroke();}
      for(let z=14;z<180;z+=25){nav.beginPath();nav.moveTo(0,z);nav.lineTo(210,z);nav.stroke();}
      nav.strokeStyle='#956b4d';nav.lineWidth=10;nav.beginPath();
      for(let z=-1900;z>-7800;z-=160){const x=nx(Math.sin((-z-2300)*.00085)*230);if(z===-1900)nav.moveTo(x,nz(z));else nav.lineTo(x,nz(z));}nav.stroke();
      nav.fillStyle=m.scanning?'#71dfbd33':'#71dfbd13';nav.strokeStyle='#71dfbd88';
      nav.fillRect(nx(-1050),nz(-6700),52.5,76);nav.strokeRect(nx(-1050),nz(-6700),52.5,76);
      nav.strokeStyle='#d9dbc6';nav.lineWidth=3;nav.beginPath();nav.moveTo(nx(0),nz(360));nav.lineTo(nx(0),nz(-1540));nav.stroke();
      nav.fillStyle='#a7bfb4';nav.font='9px monospace';nav.fillText('09/27',116,154);nav.fillText('SURVEY',139,65);nav.fillText('090 →',163,173);
      const px=clamp(nx(s.x),7,203),py=clamp(nz(s.z),7,173);
      nav.save();nav.translate(px,py);nav.rotate(s.yaw);nav.fillStyle='#f4c484';nav.beginPath();nav.moveTo(0,-6);nav.lineTo(-4,5);nav.lineTo(0,3);nav.lineTo(4,5);nav.closePath();nav.fill();nav.restore();
    },
  };
}
