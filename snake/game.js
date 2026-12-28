/* Classic Snake — vanilla JavaScript, no dependencies, no build step. */

(() => {
  'use strict';

  const GRID = 20;
  const POINTS_PER_FOOD = 10;
  const START_INTERVAL = 150;
  const MIN_INTERVAL = 75;
  const SPEEDUP_PER_LEVEL = 4;
  const FOODS_PER_LEVEL = 5;
  const GOLDEN_CHANCE = 0.18;
  const GOLDEN_POINTS = 30;
  const GOLDEN_LIFETIME = 30;
  const STORAGE_KEY = 'snake.highScore';
  const TAU = Math.PI * 2;

  const DIRECTIONS = Object.freeze({
    up: Object.freeze({ x: 0, y: -1 }),
    down: Object.freeze({ x: 0, y: 1 }),
    left: Object.freeze({ x: -1, y: 0 }),
    right: Object.freeze({ x: 1, y: 0 }),
  });

  const KEY_DIRECTIONS = {
    ArrowUp: DIRECTIONS.up,
    ArrowDown: DIRECTIONS.down,
    ArrowLeft: DIRECTIONS.left,
    ArrowRight: DIRECTIONS.right,
    w: DIRECTIONS.up,
    s: DIRECTIONS.down,
    a: DIRECTIONS.left,
    d: DIRECTIONS.right,
  };

  const PRIMARY_LABELS = {
    ready: '开始游戏',
    playing: '暂停',
    paused: '继续游戏',
    over: '再来一局',
    won: '再来一局',
  };

  const elements = {
    canvas: document.getElementById('board'),
    boardViewport: document.getElementById('boardViewport'),
    overlay: document.getElementById('overlay'),
    overlayEyebrow: document.getElementById('overlayEyebrow'),
    overlayTitle: document.getElementById('overlayTitle'),
    overlayText: document.getElementById('overlayText'),
    overlayBest: document.getElementById('overlayBest'),
    overlayBtn: document.getElementById('overlayBtn'),
    overlayBtnLabel: document.getElementById('overlayBtnLabel'),
    score: document.getElementById('score'),
    best: document.getElementById('best'),
    primaryBtn: document.getElementById('primaryBtn'),
    primaryLabel: document.getElementById('primaryLabel'),
    restartBtn: document.getElementById('restartBtn'),
    dpad: document.getElementById('dpad'),
    storageNote: document.getElementById('storageNote'),
    live: document.getElementById('live'),
  };

  const ctx = elements.canvas ? elements.canvas.getContext('2d') : null;
  const reduceMotion =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let state = 'ready';
  let snake = [];
  let food = null;
  let direction = DIRECTIONS.right;
  let directionQueue = [];
  let score = 0;
  let highScore = 0;
  let isNewBest = false;
  let boardSize = 0;
  let cellSize = 0;
  let accumulator = 0;
  let lastFrameTime = 0;
  let liveTimer = 0;
  let swipeStart = null;

  /* ---------- Round & state management ---------- */

  function createInitialSnake() {
    const y = Math.floor(GRID / 2);
    const x = Math.floor(GRID / 2);
    return [
      { x, y },
      { x: x - 1, y },
      { x: x - 2, y },
      { x: x - 3, y },
    ];
  }

  function spawnFood(snake, random = Math.random) {
    const occupied = new Set(snake.map((segment) => segment.y * GRID + segment.x));
    const freeCells = [];
    for (let index = 0; index < GRID * GRID; index += 1) {
      if (!occupied.has(index)) freeCells.push(index);
    }
    if (freeCells.length === 0) return null;
    const nextIndex = freeCells[Math.floor(random() * freeCells.length)];
    const cell = { x: nextIndex % GRID, y: Math.floor(nextIndex / GRID) };
    return random() < GOLDEN_CHANCE
      ? { ...cell, kind: 'golden', stepsLeft: GOLDEN_LIFETIME }
      : { ...cell, kind: 'normal' };
  }

  function resetRound() {
    score = 0;
    isNewBest = false;
    direction = DIRECTIONS.right;
    directionQueue = [];
    snake = createInitialSnake();
    food = spawnFood(snake);
    accumulator = 0;
    lastFrameTime = 0;
    elements.overlayBest.hidden = true;
    updateScores();
  }

  function startGame() {
    resetRound();
    state = 'playing';
    hideOverlay();
    updateControls();
    announce('游戏开始');
  }

  function pauseGame() {
    if (state !== 'playing') return;
    state = 'paused';
    accumulator = 0;
    lastFrameTime = 0;
    showOverlay('paused');
    updateControls();
    announce('游戏已暂停');
  }

  function resumeGame() {
    if (state !== 'paused') return;
    state = 'playing';
    accumulator = 0;
    lastFrameTime = 0;
    hideOverlay();
    updateControls();
    announce('继续游戏');
  }

  function endGame(won) {
    state = won ? 'won' : 'over';
    accumulator = 0;
    lastFrameTime = 0;
    updateControls();
    showOverlay(state);
    announce(won ? `恭喜通关，得分 ${score}` : `游戏结束，得分 ${score}`);
  }

  function handlePrimaryAction() {
    if (state === 'playing') {
      pauseGame();
    } else if (state === 'paused') {
      resumeGame();
    } else {
      startGame();
    }
  }

  function appendDirection(queue, currentDirection, nextDirection) {
    const baseDirection = queue.length ? queue[queue.length - 1] : currentDirection;
    if (baseDirection.x === nextDirection.x && baseDirection.y === nextDirection.y) return queue;
    if (baseDirection.x === -nextDirection.x && baseDirection.y === -nextDirection.y) return queue;
    return queue.length < 2 ? [...queue, nextDirection] : queue;
  }

  function queueDirection(nextDirection) {
    if (state === 'ready') startGame();
    if (state !== 'playing') return;
    directionQueue = appendDirection(directionQueue, direction, nextDirection);
  }

  function getStepInterval(score) {
    const foodsEaten = Math.floor(score / POINTS_PER_FOOD);
    const level = Math.floor(foodsEaten / FOODS_PER_LEVEL);
    return Math.max(MIN_INTERVAL, START_INTERVAL - level * SPEEDUP_PER_LEVEL);
  }

  function stepRound(round, random = Math.random) {
    const queue = round.directionQueue;
    const direction = queue.length > 0 ? queue[0] : round.direction;
    const directionQueue = queue.length > 0 ? queue.slice(1) : queue;
    const snake = round.snake;
    const head = snake[0];
    const nextHead = { x: head.x + direction.x, y: head.y + direction.y };
    const result = { direction, directionQueue, snake, food: round.food, status: 'playing', ate: false, gained: 0 };
    if (nextHead.x < 0 || nextHead.x >= GRID || nextHead.y < 0 || nextHead.y >= GRID) {
      result.status = 'over';
      return result;
    }
    const food = round.food;
    const willEat = food !== null && nextHead.x === food.x && nextHead.y === food.y;
    const bodyToCheck = willEat ? snake : snake.slice(0, -1);
    if (bodyToCheck.some((segment) => segment.x === nextHead.x && segment.y === nextHead.y)) {
      result.status = 'over';
      return result;
    }
    result.snake = [nextHead, ...snake];
    if (!willEat) {
      result.snake.pop();
      if (food && food.kind === 'golden') {
        const stepsLeft = food.stepsLeft - 1;
        result.food = stepsLeft > 0 ? { ...food, stepsLeft } : { x: food.x, y: food.y, kind: 'normal' };
      }
      return result;
    }
    result.ate = true;
    result.gained = food.kind === 'golden' ? GOLDEN_POINTS : POINTS_PER_FOOD;
    if (result.snake.length === GRID * GRID) {
      result.status = 'won';
      result.food = null;
    } else {
      result.food = spawnFood(result.snake, random);
    }
    return result;
  }

  function stepGame() {
    const result = stepRound({ snake, food, direction, directionQueue });
    ({ direction, directionQueue, snake, food } = result);
    if (result.status === 'over') return endGame(false);
    if (result.ate) addScore(result.gained);
    if (result.status === 'won') endGame(true);
  }

  /* ---------- Score & storage ---------- */

  function loadHighScore() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      const parsed = Number.parseInt(raw ?? '0', 10);
      return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
    } catch (error) {
      showStorageNote();
      return 0;
    }
  }

  function saveHighScore(value) {
    try {
      window.localStorage.setItem(STORAGE_KEY, String(value));
    } catch (error) {
      showStorageNote();
    }
  }

  function showStorageNote() {
    elements.storageNote.hidden = false;
  }

  function addScore(points) {
    score += points;
    if (score > highScore) {
      highScore = score;
      isNewBest = true;
      saveHighScore(highScore);
      bumpBest();
    }
    updateScores();
  }

  function bumpBest() {
    elements.best.classList.remove('bump');
    // Force a reflow so the bump animation replays on every new record.
    void elements.best.offsetWidth;
    elements.best.classList.add('bump');
  }

  function updateScores() {
    elements.score.textContent = String(score);
    elements.best.textContent = String(highScore);
    elements.canvas.setAttribute(
      'aria-label',
      `贪吃蛇棋盘，当前得分 ${score}，最高分 ${highScore}`,
    );
  }

  function updateControls() {
    elements.primaryBtn.dataset.mode = state;
    elements.primaryLabel.textContent = PRIMARY_LABELS[state];
  }

  function announce(message) {
    window.clearTimeout(liveTimer);
    elements.live.textContent = '';
    liveTimer = window.setTimeout(() => {
      elements.live.textContent = message;
    }, 30);
  }

  /* ---------- Overlay ---------- */

  function showOverlay(kind) {
    const copy = {
      ready: {
        eyebrow: 'READY',
        title: '准备开吃',
        text: '方向键或 WASD 移动，空格开始。别撞墙，也别咬到自己。',
        button: '开始游戏',
      },
      paused: {
        eyebrow: 'PAUSED',
        title: '已暂停',
        text: '按空格、P 键或点击下方按钮继续。',
        button: '继续游戏',
      },
      over: {
        eyebrow: 'GAME OVER',
        title: '游戏结束',
        text: `本局得分 ${score} · 最高分 ${highScore}`,
        button: '再来一局',
      },
      won: {
        eyebrow: 'YOU WIN',
        title: '填满棋盘！',
        text: `不可思议，你拿下了 ${score} 分。`,
        button: '再来一局',
      },
    }[kind];

    if (!copy) return;

    elements.overlay.dataset.state = kind;
    elements.overlayEyebrow.textContent = copy.eyebrow;
    elements.overlayTitle.textContent = copy.title;
    elements.overlayText.textContent = copy.text;
    elements.overlayBtnLabel.textContent = copy.button;
    elements.overlayBest.hidden = !((kind === 'over' || kind === 'won') && isNewBest);
    elements.overlay.hidden = false;
  }

  function hideOverlay() {
    elements.overlay.hidden = true;
  }

  /* ---------- Input ---------- */

  function isInteractive(target) {
    return (
      target instanceof Element &&
      Boolean(target.closest('button, a, input, textarea, select, summary, [contenteditable="true"]'))
    );
  }

  function handleKeyDown(event) {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;

    const key = event.key;
    const normalizedKey = key.length === 1 ? key.toLowerCase() : key;
    const nextDirection = KEY_DIRECTIONS[normalizedKey];

    if (nextDirection) {
      if (state === 'playing' || state === 'ready') {
        event.preventDefault();
        queueDirection(nextDirection);
      }
      return;
    }

    if (normalizedKey === ' ' || key === 'Spacebar') {
      if (isInteractive(event.target) || event.repeat) return;
      event.preventDefault();
      handlePrimaryAction();
      return;
    }

    if (normalizedKey === 'Enter') {
      if (state === 'playing' || isInteractive(event.target) || event.repeat) return;
      event.preventDefault();
      handlePrimaryAction();
      return;
    }

    if (normalizedKey === 'p' || key === 'Escape') {
      if (state === 'playing') {
        event.preventDefault();
        pauseGame();
      } else if (state === 'paused') {
        event.preventDefault();
        resumeGame();
      }
      return;
    }

    if (normalizedKey === 'r') {
      if (event.repeat) return;
      event.preventDefault();
      startGame();
    }
  }

  function bindEvents() {
    elements.primaryBtn.addEventListener('click', (event) => {
      if (event.detail > 0) elements.primaryBtn.blur();
      handlePrimaryAction();
    });

    elements.restartBtn.addEventListener('click', (event) => {
      if (event.detail > 0) elements.restartBtn.blur();
      startGame();
    });

    elements.overlayBtn.addEventListener('click', (event) => {
      if (event.detail > 0) elements.overlayBtn.blur();
      handlePrimaryAction();
    });

    elements.dpad.addEventListener('click', (event) => {
      if (!(event.target instanceof Element)) return;
      const button = event.target.closest('button[data-dir]');
      if (!button) return;
      if (event.detail > 0) button.blur();
      const nextDirection = DIRECTIONS[button.dataset.dir];
      if (nextDirection) queueDirection(nextDirection);
    });

    elements.boardViewport.addEventListener('pointerdown', (event) => {
      if (event.target instanceof Element && event.target.closest('button')) return;
      if (state !== 'playing' && state !== 'ready') return;
      swipeStart = { id: event.pointerId, x: event.clientX, y: event.clientY };
    });

    elements.boardViewport.addEventListener('pointerup', (event) => {
      if (!swipeStart || swipeStart.id !== event.pointerId) return;
      const dx = event.clientX - swipeStart.x;
      const dy = event.clientY - swipeStart.y;
      swipeStart = null;

      if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;

      if (Math.abs(dx) >= Math.abs(dy)) {
        queueDirection(dx > 0 ? DIRECTIONS.right : DIRECTIONS.left);
      } else {
        queueDirection(dy > 0 ? DIRECTIONS.down : DIRECTIONS.up);
      }
    });

    elements.boardViewport.addEventListener('pointercancel', () => {
      swipeStart = null;
    });

    document.addEventListener('keydown', handleKeyDown);

    document.addEventListener('visibilitychange', () => {
      if (document.hidden && state === 'playing') pauseGame();
    });
  }

  /* ---------- Canvas rendering ---------- */

  function roundedRect(context, x, y, width, height, radius) {
    const r = Math.min(radius, width / 2, height / 2);
    context.beginPath();
    context.moveTo(x + r, y);
    context.arcTo(x + width, y, x + width, y + height, r);
    context.arcTo(x + width, y + height, x, y + height, r);
    context.arcTo(x, y + height, x, y, r);
    context.arcTo(x, y, x + width, y, r);
    context.closePath();
  }

  function mixColor(start, end, amount) {
    const channel = (index) =>
      Math.round(start[index] + (end[index] - start[index]) * amount);
    return `rgb(${channel(0)}, ${channel(1)}, ${channel(2)})`;
  }

  function drawSnake(context, cell) {
    const length = snake.length;
    const baseGap = cell * 0.06;

    context.save();
    for (let index = length - 1; index >= 1; index -= 1) {
      const segment = snake[index];
      const tailAmount = length > 2 ? (index - 1) / (length - 2) : 1;
      const inset = baseGap + cell * 0.045 * tailAmount;
      const size = cell - inset * 2;
      roundedRect(
        context,
        segment.x * cell + inset,
        segment.y * cell + inset,
        size,
        size,
        cell * 0.26,
      );
      context.fillStyle = mixColor([125, 224, 100], [43, 139, 102], tailAmount);
      context.fill();
    }
    context.restore();

    const head = snake[0];
    const headInset = cell * 0.025;
    context.save();
    context.shadowColor = 'rgba(198, 255, 105, 0.5)';
    context.shadowBlur = cell * 0.55;
    roundedRect(
      context,
      head.x * cell + headInset,
      head.y * cell + headInset,
      cell - headInset * 2,
      cell - headInset * 2,
      cell * 0.3,
    );
    context.fillStyle = '#d6ff7a';
    context.fill();
    context.restore();

    const centerX = (head.x + 0.5) * cell;
    const centerY = (head.y + 0.5) * cell;
    const forwardX = direction.x;
    const forwardY = direction.y;
    const sideX = -forwardY;
    const sideY = forwardX;
    const forwardOffset = cell * 0.15;
    const sideOffset = cell * 0.19;
    const eyeRadius = cell * 0.105;
    const pupilRadius = cell * 0.052;

    for (const side of [-1, 1]) {
      const eyeX = centerX + forwardX * forwardOffset + sideX * sideOffset * side;
      const eyeY = centerY + forwardY * forwardOffset + sideY * sideOffset * side;

      context.beginPath();
      context.arc(eyeX, eyeY, eyeRadius, 0, TAU);
      context.fillStyle = '#f8ffeb';
      context.fill();

      context.beginPath();
      context.arc(
        eyeX + forwardX * cell * 0.04,
        eyeY + forwardY * cell * 0.04,
        pupilRadius,
        0,
        TAU,
      );
      context.fillStyle = '#0a1711';
      context.fill();
    }
  }

  function drawFood(context, cell, time) {
    const centerX = (food.x + 0.5) * cell;
    const centerY = (food.y + 0.5) * cell;
    const golden = food.kind === 'golden';
    const pulse = reduceMotion ? 1 : 1 + Math.sin(time / 280) * 0.035;
    const radius = cell * 0.27 * pulse;

    context.save();
    context.shadowColor = golden ? 'rgba(255, 205, 70, 0.65)' : 'rgba(255, 119, 78, 0.55)';
    context.shadowBlur = cell * (golden ? 1.15 : 0.9);
    const gradient = context.createRadialGradient(
      centerX - radius * 0.35,
      centerY - radius * 0.4,
      radius * 0.08,
      centerX,
      centerY,
      radius * 1.1,
    );
    gradient.addColorStop(0, golden ? '#fff6c2' : '#ffe0b0');
    gradient.addColorStop(0.28, golden ? '#ffd34d' : '#ff8d5e');
    gradient.addColorStop(1, golden ? '#e09a12' : '#e7473c');
    context.beginPath();
    context.arc(centerX, centerY, radius, 0, TAU);
    context.fillStyle = gradient;
    context.fill();
    context.restore();

    context.save();
    context.translate(centerX + radius * 0.15, centerY - radius * 0.9);
    context.rotate(-0.55);
    context.beginPath();
    context.ellipse(0, 0, radius * 0.48, radius * 0.2, 0, 0, TAU);
    context.fillStyle = '#b9ee72';
    context.fill();
    context.restore();

    context.beginPath();
    context.arc(
      centerX - radius * 0.32,
      centerY - radius * 0.3,
      radius * 0.2,
      0,
      TAU,
    );
    context.fillStyle = 'rgba(255, 255, 255, 0.5)';
    context.fill();

    if (golden) {
      const ratio = Math.max(0, Math.min(1, (food.stepsLeft ?? 0) / GOLDEN_LIFETIME));
      const ringRadius = cell * 0.43;
      context.save();
      context.lineWidth = Math.max(2, cell * 0.07);
      context.lineCap = 'round';
      context.strokeStyle = '#ffe27a';
      context.beginPath();
      context.arc(centerX, centerY, ringRadius, -Math.PI / 2, -Math.PI / 2 + TAU * ratio);
      context.stroke();
      context.restore();
    }
  }

  function draw(time) {
    if (!ctx || !boardSize) return;

    const size = boardSize;
    const cell = cellSize;

    ctx.clearRect(0, 0, size, size);

    ctx.fillStyle = '#0a1813';
    ctx.fillRect(0, 0, size, size);

    const glow = ctx.createRadialGradient(
      size * 0.5,
      size * 0.38,
      size * 0.02,
      size * 0.5,
      size * 0.5,
      size * 0.72,
    );
    glow.addColorStop(0, 'rgba(83, 154, 108, 0.2)');
    glow.addColorStop(0.6, 'rgba(46, 104, 77, 0.06)');
    glow.addColorStop(1, 'rgba(10, 24, 19, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = 'rgba(214, 248, 205, 0.035)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let index = 1; index < GRID; index += 1) {
      const position = Math.round(index * cell) + 0.5;
      ctx.moveTo(position, 0);
      ctx.lineTo(position, size);
      ctx.moveTo(0, position);
      ctx.lineTo(size, position);
    }
    ctx.stroke();

    if (food) drawFood(ctx, cell, time);
    drawSnake(ctx, cell);
  }

  function resizeCanvas() {
    if (!elements.canvas || !ctx) return;
    const rect = elements.canvas.getBoundingClientRect();
    const size = Math.min(rect.width, rect.height);
    if (size <= 0) return;

    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    const targetSize = Math.max(1, Math.round(size * pixelRatio));

    boardSize = size;
    cellSize = size / GRID;

    if (elements.canvas.width !== targetSize || elements.canvas.height !== targetSize) {
      elements.canvas.width = targetSize;
      elements.canvas.height = targetSize;
    }

    ctx.setTransform(targetSize / size, 0, 0, targetSize / size, 0, 0);
    draw(performance.now());
  }

  function frame(time) {
    if (state === 'playing') {
      if (lastFrameTime === 0) lastFrameTime = time;
      const delta = Math.min(time - lastFrameTime, 250);
      lastFrameTime = time;
      accumulator += delta;

      let interval = getStepInterval(score);
      while (accumulator >= interval && state === 'playing') {
        accumulator -= interval;
        stepGame();
        interval = getStepInterval(score);
      }
    } else {
      lastFrameTime = 0;
      accumulator = 0;
    }

    draw(time);
    window.requestAnimationFrame(frame);
  }

  /* ---------- Boot ---------- */

  function init() {
    if (!ctx) {
      if (elements.overlay) {
        elements.overlay.hidden = false;
        elements.overlayTitle.textContent = '无法启动游戏';
        elements.overlayText.textContent = '当前浏览器不支持 Canvas，请更换现代浏览器后再试。';
        elements.overlayBtn.hidden = true;
      }
      return;
    }

    highScore = loadHighScore();
    bindEvents();
    resetRound();
    state = 'ready';
    updateControls();
    showOverlay('ready');

    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(resizeCanvas);
      observer.observe(elements.canvas);
    } else {
      window.addEventListener('resize', resizeCanvas, { passive: true });
    }

    resizeCanvas();
    window.requestAnimationFrame(frame);
  }

  init();

  if (typeof module === 'object' && module.exports) {
    module.exports = { DIRECTIONS, POINTS_PER_FOOD, GOLDEN_POINTS, GOLDEN_LIFETIME, createInitialSnake,
      spawnFood, appendDirection, getStepInterval, stepRound, loadHighScore };
  }
})();
