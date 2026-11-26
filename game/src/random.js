// Integer xorshift stream; geometry and survey weather have independent seeded streams.
export function createRandom(seed = 1) {
  let state = (Number(seed) >>> 0) || 0x9e3779b9;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 4294967296;
  };
}

export function terrainField(seed) {
  const random = createRandom(seed);
  const phases = Array.from({ length: 6 }, () => random() * Math.PI * 2);
  return (x, z) => Math.sin(x * .00067 + phases[0]) * Math.cos(z * .00053 + phases[1]) * 160
    + Math.sin(x * .0021 + z * .0014 + phases[2]) * 47
    + Math.cos(z * .0042 - x * .0032 + phases[3]) * 22
    + Math.sin(x * .011 + phases[4]) * Math.cos(z * .008 + phases[5]) * 7;
}
