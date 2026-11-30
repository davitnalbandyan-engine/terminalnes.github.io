import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SHOWCASE_ASSEMBLIES,
  getAssemblyById,
  normalizeExplodeFactor,
  computeExplodedPosition,
  dampValue,
  createShowcaseState,
  reduceShowcaseState,
} from './showcase3d-state.js';

test('defines all three hardware assemblies with camera presets', () => {
  assert.equal(SHOWCASE_ASSEMBLIES.length, 3);
  assert.deepEqual(
    SHOWCASE_ASSEMBLIES.map((a) => a.id),
    ['mechatronics', 'embedded', 'prototyping']
  );
  assert.equal(getAssemblyById('unknown').id, 'mechatronics');
  assert.equal(getAssemblyById('embedded').title, 'Embedded Systems');
});

test('normalizes and applies exploded view offsets cleanly', () => {
  assert.equal(normalizeExplodeFactor(-20), 0);
  assert.equal(normalizeExplodeFactor(50), 0.5);
  assert.equal(normalizeExplodeFactor(140), 1);
  assert.equal(normalizeExplodeFactor('bad'), 0);

  const pos = computeExplodedPosition([1, 2, 3], [0, 2, -1], 0.5);
  assert.deepEqual(pos, [1, 3, 2.5]);
});

test('exponential damping moves monotonically toward target', () => {
  const step1 = dampValue(0, 1, 8, 0.016);
  const step2 = dampValue(step1, 1, 8, 0.016);
  assert.ok(step1 > 0 && step1 < 1);
  assert.ok(step2 > step1 && step2 < 1);
  assert.equal(dampValue(0.5, 1, 8, 0), 0.5);
});

test('state reducer handles assembly switch, explode, xray, zoom, dock, and reset', () => {
  let state = createShowcaseState({ activeId: 'mechatronics', defaultSpin: true });
  assert.equal(state.activeId, 'mechatronics');
  assert.equal(state.explodePercent, 0);

  state = reduceShowcaseState(state, { type: 'SELECT_ASSEMBLY', id: 'embedded' });
  assert.equal(state.activeId, 'embedded');

  state = reduceShowcaseState(state, { type: 'SET_EXPLODE', percent: 85 });
  assert.equal(state.explodePercent, 85);

  state = reduceShowcaseState(state, { type: 'TOGGLE_XRAY' });
  assert.equal(state.xray, true);

  state = reduceShowcaseState(state, { type: 'STEP_ZOOM', delta: 0.2 });
  assert.equal(state.zoomLevel, 1.2);

  state = reduceShowcaseState(state, { type: 'TOGGLE_DOCK' });
  assert.equal(state.dockCollapsed, true);

  state = reduceShowcaseState(state, { type: 'RESET_VIEW' });
  assert.equal(state.explodePercent, 0);
  assert.equal(state.xray, false);
  assert.equal(state.zoomLevel, 1);
  assert.equal(state.activeId, 'embedded');
});
