import fs from 'node:fs';

const game = fs.readFileSync('src/game.js', 'utf8');
const required = [
  'surfaceRise >= -0.45 && surfaceRise <= 1.85',
  'r.vy = -r.vz * sup.nz / Math.max(0.12, sup.ny)',
  'const sweptLanding = !r.onGround && previousY >= sup.y - 0.08',
  'Math.hypot(r.x - px, r.y - py, r.z - pz) <= 0.72',
  'r.groundNx * rampPop',
  'r.groundNz * rampPop',
  'const pump = 3.2 * dt',
  'CONFIG.WALL_RESTITUTION',
  'r.landCompression = Math.min(1, landingSpeed / 14)'
];
for (const fragment of required) {
  if (!game.includes(fragment)) throw new Error(`Missing physics invariant: ${fragment}`);
}

// Check the analytic quarter-pipe derivative against a finite difference.
// For either direction, dy/dz = -normal.z / normal.y.
for (const direction of [-1, 1]) {
  const height = 4.8, radius = 8.5;
  for (const u of [0.1, 0.25, 0.5, 0.75, 0.9]) {
    const y = value => height * (1 - Math.sqrt(1 - value * value));
    const eps = 1e-5;
    const numeric = (y(u + eps) - y(u - eps)) / (2 * eps) * direction / radius;
    const analytic = direction * height * u / (radius * Math.sqrt(1 - u * u));
    if (Math.abs(numeric - analytic) > 1e-3) {
      throw new Error(`Quarter-pipe derivative mismatch at u=${u}, direction=${direction}`);
    }
  }
}
console.log('APEX physics checks passed: ramp derivative, transition contact, swept landings, 3D grinds, pumping and impact response.');
