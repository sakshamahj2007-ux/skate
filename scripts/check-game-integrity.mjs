import fs from 'node:fs';

const html = fs.readFileSync('index.html', 'utf8');
const game = fs.readFileSync('src/game.js', 'utf8');
const requiredModes = ['race', 'plaza', 'bowl', 'rooftop', 'split'];
const requiredIds = ['career-stats', 'career-next', 'hud-mission', 'hud-mission-title', 'hud-mission-detail', 'hud-mission-status'];

for (const mode of requiredModes) {
  if (!html.includes(`data-mode="${mode}"`)) throw new Error(`Missing mode button: ${mode}`);
  if (!game.includes(`mode === '${mode}'`) && mode !== 'race' && mode !== 'split') {
    throw new Error(`Missing world/game mode handling: ${mode}`);
  }
}
for (const id of requiredIds) {
  if (!html.includes(`id="${id}"`)) throw new Error(`Missing required UI element: ${id}`);
}
for (const feature of ['CAREER_MISSIONS', 'completeMission', 'updateMissionProgress', 'Lane-aware bot steering', 'Hardflip', 'Neon Rooftop']) {
  if (!game.includes(feature)) throw new Error(`Missing gameplay feature: ${feature}`);
}
const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
const duplicates = ids.filter((id, index) => ids.indexOf(id) !== index);
if (duplicates.length) throw new Error(`Duplicate HTML IDs: ${[...new Set(duplicates)].join(', ')}`);
console.log('APEX integrity checks passed: modes, career UI, gameplay systems and unique HTML IDs.');
