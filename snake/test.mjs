import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

globalThis.window = {};
globalThis.document = { getElementById: () => null };
const { DIRECTIONS: D, POINTS_PER_FOOD: P, GOLDEN_POINTS: G, GOLDEN_LIFETIME: L, createInitialSnake,
  spawnFood, appendDirection, getStepInterval, stepRound, loadHighScore } = createRequire(import.meta.url)('./game.js');
const round = (extra = {}) => ({ snake: [{ x: 5, y: 5 }, { x: 4, y: 5 }, { x: 3, y: 5 }],
  food: { x: 10, y: 10, kind: 'normal' }, direction: D.right, directionQueue: [], ...extra });
const seq = (...v) => () => v.shift() ?? 0;
const allCells = () => Array.from({ length: 400 }, (_, i) => ({ x: i % 20, y: Math.floor(i / 20) }));

test('initial snake and high score parsing', () => {
  assert.deepEqual(createInitialSnake(), [{ x: 10, y: 10 }, { x: 9, y: 10 }, { x: 8, y: 10 }, { x: 7, y: 10 }]);
  let stored = '120';
  globalThis.window.localStorage = { getItem: () => stored };
  assert.equal(loadHighScore(), 120);
  for (const raw of [null, 'abc', '-5', '0', '']) { stored = raw; assert.equal(loadHighScore(), 0); }
});
test('spawnFood avoids snake cells and rolls golden food', () => {
  const snake = createInitialSnake();
  assert.deepEqual(spawnFood(snake, seq(0, 0.9)), { x: 0, y: 0, kind: 'normal' });
  assert.deepEqual(spawnFood(snake, seq(0, 0.01)), { x: 0, y: 0, kind: 'golden', stepsLeft: L });
  assert.equal(spawnFood(allCells()), null);
});
test('appendDirection blocks reversals and buffers two turns', () => {
  assert.deepEqual(appendDirection([], D.right, D.left), []);
  assert.deepEqual(appendDirection([], D.right, D.right), []);
  let queue = appendDirection([], D.right, D.up);
  queue = appendDirection(queue, D.right, D.left);
  assert.deepEqual(queue, [D.up, D.left]);
  assert.deepEqual(appendDirection(queue, D.right, D.down), queue);
});
test('getStepInterval speeds up every five foods and caps at 75ms', () => {
  assert.deepEqual([0, P * 4, P * 5, 10000].map(getStepInterval), [150, 150, 146, 75]);
});
test('stepRound moves, turns, follows its tail and ends on collisions', () => {
  const moved = stepRound(round({ directionQueue: [D.up] }), seq(0, 0.9));
  assert.deepEqual([moved.status, moved.direction, moved.directionQueue, moved.ate], ['playing', D.up, [], false]);
  assert.deepEqual(moved.snake, [{ x: 5, y: 4 }, { x: 5, y: 5 }, { x: 4, y: 5 }]);
  const tail = round({ snake: [{ x: 5, y: 5 }, { x: 4, y: 5 }, { x: 4, y: 6 }, { x: 5, y: 6 }], direction: D.down });
  assert.equal(stepRound(tail).status, 'playing');
  assert.equal(stepRound(round({ snake: [{ x: 19, y: 5 }, { x: 18, y: 5 }] })).status, 'over');
  const self = round({ snake: [{ x: 5, y: 5 }, { x: 4, y: 5 }, { x: 4, y: 6 }, { x: 5, y: 6 }, { x: 6, y: 6 }], direction: D.down });
  assert.equal(stepRound(self).status, 'over');
});
test('stepRound eats normal and golden food and golden food expires', () => {
  const normal = stepRound(round({ food: { x: 6, y: 5, kind: 'normal' } }), seq(0, 0.9));
  assert.deepEqual([normal.ate, normal.gained, normal.snake.length, normal.food], [true, P, 4, { x: 0, y: 0, kind: 'normal' }]);
  const golden = stepRound(round({ food: { x: 6, y: 5, kind: 'golden', stepsLeft: 3 } }), seq(0, 0.9));
  assert.deepEqual([golden.gained, golden.snake.length], [G, 4]);
  const first = stepRound(round({ food: { x: 10, y: 10, kind: 'golden', stepsLeft: 2 } }));
  assert.deepEqual(first.food, { x: 10, y: 10, kind: 'golden', stepsLeft: 1 });
  assert.deepEqual(stepRound(first).food, { x: 10, y: 10, kind: 'normal' });
});
test('stepRound wins when the snake fills the board', () => {
  const body = [{ x: 1, y: 0 }, ...allCells().filter((p) => !(p.y === 0 && p.x < 2))];
  const won = stepRound({ snake: body, food: { x: 0, y: 0, kind: 'normal' }, direction: D.left, directionQueue: [] });
  assert.deepEqual([won.status, won.ate, won.food, won.snake.length], ['won', true, null, 400]);
});
