export const WORLD = Object.freeze({ name: 'Talos-V', gravity: 6.2, radius: 10500, ceiling: 2400, seed: 90727 });
export const RUNWAY = Object.freeze({ x: 0, height: 24, width: 68, start: 360, end: -1540, heading: 90 });
export const AIRCRAFT = Object.freeze({ name: 'AX-9 Halcyon', stall: 68, rotation: 62, maxSpeed: 215, fuelSeconds: 720, clearance: 3.55 });
export const SURVEY = Object.freeze({
  name: 'First Light Survey', x: 0, z: -4700, halfWidth: 1050, halfLength: 2000,
  altitude: 400, altitudeTolerance: 100, speed: 107.5, speedTolerance: 27.5, seconds: 26,
});
export const STEP = 1 / 120;
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const damp = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));
export const heading = yaw => ((yaw * 180 / Math.PI + 90) % 360 + 360) % 360;
