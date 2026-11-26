import { WORLD, RUNWAY, AIRCRAFT, clamp, damp } from './config.js';

export function createFlight() {
  return { x: 0, y: RUNWAY.height + AIRCRAFT.clearance, z: 200, yaw: 0, pitch: 0, bank: 0,
    speed: 0, vy: 0, throttle: 0, fuel: 100, gear: true, flaps: true, grounded: true,
    airborne: false, crashed: false, reason: '', elapsed: 0, boost: false, lift: 0, agl: AIRCRAFT.clearance };
}

export function stepFlight(s, controls, dt, terrainHeight, storm = 0) {
  if (s.crashed) return;
  s.elapsed += dt;
  s.throttle = clamp(s.throttle + controls.throttle * dt * .35, 0, 1);
  s.boost = controls.boost && s.fuel > 0;
  const power = s.fuel > 0 ? (s.boost ? 1.55 : s.throttle) : 0;
  s.fuel = clamp(s.fuel - power * dt * 100 / AIRCRAFT.fuelSeconds, 0, 100);
  const drag = .00072 * s.speed * s.speed + (s.gear ? 1.8 : .7) + (s.flaps ? 1.4 : 0)
    + Math.abs(s.bank) * .9 + (controls.brake ? 20 + s.speed * .07 : 0);
  s.speed = clamp(s.speed + (power * 14.8 - drag - Math.sin(s.pitch) * WORLD.gravity) * dt, 0, AIRCRAFT.maxSpeed);
  const authority = clamp(s.speed / AIRCRAFT.rotation, 0, 1);
  s.bank = damp(s.bank, controls.roll * .86 * (s.grounded ? .08 : 1), 2.6, dt);
  // Releasing the stick returns to level trim. Stabilization never sets position or route.
  s.pitch = damp(s.pitch, controls.pitch * .36 * authority, 1.65, dt);
  const turn = Math.tan(s.bank) * WORLD.gravity / Math.max(s.speed, 38);
  s.yaw += (turn + (s.grounded ? controls.roll * .14 * authority : 0)) * dt;
  const stallSpeed = AIRCRAFT.stall * (s.flaps ? .85 : 1);
  s.lift = Math.min(1, (s.speed / stallSpeed) ** 2) * Math.cos(s.bank) * WORLD.gravity;
  const gust = s.grounded ? 0 : Math.sin(s.elapsed * 1.8 + s.z * .006) * storm * .8;
  const desiredClimb = Math.sin(s.pitch) * s.speed + gust;
  s.vy += ((desiredClimb - s.vy) * 1.65 + s.lift - WORLD.gravity) * dt;
  if (s.grounded) {
    s.vy = s.speed >= stallSpeed && controls.pitch > .1 ? Math.max(0, s.vy) : 0;
    if (s.vy > .7) { s.grounded = false; s.airborne = true; }
  }
  s.x += Math.sin(s.yaw) * s.speed * Math.cos(s.pitch) * dt;
  s.z -= Math.cos(s.yaw) * s.speed * Math.cos(s.pitch) * dt;
  s.y += s.vy * dt;
  const ground = terrainHeight(s.x, s.z);
  const floor = ground + AIRCRAFT.clearance;
  const onRunway = Math.abs(s.x) < RUNWAY.width / 2 && s.z < RUNWAY.start && s.z > RUNWAY.end;
  if (s.y <= floor) {
    if (s.airborne && (!onRunway || !s.gear || s.vy < -7 || Math.abs(s.bank) > .22)) {
      s.crashed = true; s.reason = onRunway ? 'HARD LANDING — AIRFRAME LOST' : 'TERRAIN IMPACT — AIRFRAME LOST';
    } else if (!onRunway && s.speed > 38) {
      s.crashed = true; s.reason = 'RUNWAY EXCURSION — ROTATE ABOVE 62 M/S';
    }
    s.y = floor; s.vy = 0; s.grounded = true;
  }
  s.agl = Math.max(0, s.y - ground);
  if (Math.abs(s.x) > WORLD.radius || s.z < -16000 || s.z > 4800 || s.y > WORLD.ceiling) {
    s.crashed = true; s.reason = 'OUTSIDE TALOS FLIGHT CLEARANCE';
  }
}
