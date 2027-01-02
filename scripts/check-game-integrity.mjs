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
const ids = [...html.matchAll(/\\bid="([^"]+)"/g)].map(match => match[1]);
const duplicates = ids.filter((id, index) => ids.indexOf(id) !== index);
if (duplicates.length) throw new Error(`Duplicate HTML IDs: ${[...new Set(duplicates)].join(', ')}`);

// Lightweight structural HTML validation: catch unclosed, mismatched and
// incorrectly nested elements without requiring a third-party parser.
const voidTags = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr']);
const stack = [];
const tokens = html.match(/<!--[\\s\\S]*?-->|<\\/?[a-zA-Z][^>]*>/g) || [];
for (const token of tokens) {
  if (token.startsWith('<!--') || /^<!/.test(token)) continue;
  const closing = /^<\\//.test(token);
  const match = token.match(/^<\\/?([a-zA-Z][\\w:-]*)/);
  if (!match) continue;
  const tag = match[1].toLowerCase();
  if (closing) {
    const open = stack.pop();
    if (open !== tag) throw new Error(`Invalid HTML nesting: closing </${tag}> while <${open || 'nothing'}> is open`);
  } else if (!voidTags.has(tag) && !/\\/>$/.test(token)) {
    stack.push(tag);
  }
}
if (stack.length) throw new Error(`Unclosed HTML elements: ${stack.slice(-8).join(', ')}`);
console.log('APEX integrity checks passed: modes, career UI, gameplay systems, unique IDs and HTML nesting.');
