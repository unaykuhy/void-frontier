import { SURVEY, clamp } from './config.js';
import { createRandom } from './random.js';

export function createMission(seed) {
  const random = createRandom(seed ^ 0x51f15e);
  return { phase: 'takeoff', coverage: 0, scanSeconds: 0, accuracyTotal: 0, accuracy: 0,
    score: 0, elapsed: 0, inside: false, speedOK: false, altitudeOK: false,
    scanning: false, storm: 0, weatherPhase: random() * 6.28, finished: false,
    instruction: 'Advance thrust · rotate with S / ↑ above 62 m/s', distance: Math.hypot(SURVEY.x, SURVEY.z - 200), bearing: 90 };
}

export function stepMission(m, s, dt) {
  if (m.finished || s.crashed || !Number.isFinite(dt) || dt <= 0 || dt > .1) { m.scanning = false; return; }
  m.elapsed += dt;
  const dx = SURVEY.x - s.x, dz = SURVEY.z - s.z;
  m.distance = Math.hypot(dx, dz);
  m.bearing = ((Math.atan2(dx, -dz) * 180 / Math.PI + 90) % 360 + 360) % 360;
  m.inside = Math.abs(dx) <= SURVEY.halfWidth && Math.abs(dz) <= SURVEY.halfLength;
  m.altitudeOK = Math.abs(s.y - SURVEY.altitude) <= SURVEY.altitudeTolerance;
  m.speedOK = Math.abs(s.speed - SURVEY.speed) <= SURVEY.speedTolerance;
  if (s.airborne && m.phase === 'takeoff') m.phase = 'transit';
  if (m.inside && s.airborne) m.phase = 'survey';
  // Both spatial bounds, MSL altitude, speed, and actual airborne flight gate EVERY sample.
  m.scanning = m.inside && m.altitudeOK && m.speedOK && s.airborne && !s.grounded;
  const weatherTarget = m.phase === 'survey' ? .7 + .18 * Math.sin(m.elapsed * .14 + m.weatherPhase) : .08;
  m.storm += (weatherTarget - m.storm) * Math.min(1, dt * .2);
  if (m.scanning) {
    const valid = Math.min(dt, SURVEY.seconds - m.scanSeconds);
    const quality = clamp(1 - .45 * Math.abs(s.y - SURVEY.altitude) / SURVEY.altitudeTolerance
      - .35 * Math.abs(s.speed - SURVEY.speed) / SURVEY.speedTolerance, .2, 1);
    m.scanSeconds += valid;
    m.accuracyTotal += quality * valid;
    m.coverage = clamp(m.scanSeconds / SURVEY.seconds * 100, 0, 100);
    m.accuracy = m.accuracyTotal / m.scanSeconds * 100;
    if (m.scanSeconds >= SURVEY.seconds - 1e-8) {
      m.coverage = 100; m.finished = true; m.phase = 'complete'; m.scanning = false;
      m.score = Math.round(6000 + m.accuracy * 30 + s.fuel * 10);
    }
  }
  if (m.finished) m.instruction = 'Survey complete · flight record secured';
  else if (m.phase === 'takeoff') m.instruction = s.speed < 62 ? 'Build speed · hold Shift for boost' : 'ROTATE · hold S / ↑ to climb';
  else if (!m.inside) m.instruction = 'Fly to survey grid · target ALT 400 m';
  else if (!m.altitudeOK) m.instruction = s.y < 300 ? 'Climb · scan requires ALT 300–500 m' : 'Descend · scan requires ALT 300–500 m';
  else if (!m.speedOK) m.instruction = s.speed > 135 ? 'Airbrake · scan requires SPD 80–135 m/s' : 'Increase thrust · scan requires SPD 80–135 m/s';
  else m.instruction = 'SCANNING · maintain altitude and airspeed';
}
