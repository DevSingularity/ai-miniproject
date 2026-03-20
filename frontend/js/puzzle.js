/**
 * puzzle.js — 8-Puzzle Solver Frontend Logic
 * Handles rendering, manual play, API calls, and step animation.
 */

const API = 'http://localhost:5000';

// ── State ──────────────────────────────────────────────
let currentState = [1, 2, 3, 4, 5, 6, 7, 8, 0];
const goalState  = [1, 2, 3, 4, 5, 6, 7, 8, 0];
let solutionSteps = [];
let animTimer     = null;
let stepIdx       = 0;
let animating     = false;

// ── Algorithm descriptions ──────────────────────────────
const ALGO_INFO = {
  bfs:                  'Breadth-First Search explores all nodes at depth d before depth d+1. Guaranteed to find the shortest path. High memory usage — stores all visited nodes.',
  dfs:                  'Depth-First Search goes as deep as possible before backtracking. Low memory but NOT optimal — may find very long solutions or get lost.',
  iddfs:                'Iterative Deepening DFS repeatedly runs depth-limited DFS with increasing limits. Combines optimal (like BFS) with low memory (like DFS). Slightly more nodes explored.',
  astar:                'A* Search uses f(n) = g(n) + h(n) where g = path cost and h = heuristic estimate. Optimal with admissible heuristics. Most efficient informed search.',
  greedy:               'Greedy Best-First Search expands the node with the lowest h(n) only. Fast but NOT optimal — ignores path cost, can be led astray.',
  hill_climbing:        'Hill Climbing always moves to the best neighbour. Simple but can get stuck in local minima. Uses random restarts to escape. Not guaranteed to solve.',
  simulated_annealing:  'Simulated Annealing accepts worse states with decreasing probability (temperature). Escapes local minima. Probabilistic — may not always converge perfectly.',
};

// ── Init ───────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  renderGrid(currentState, 'main-grid');
  renderGrid(goalState,    'goal-grid', false);
  checkSolvability();
  updateAlgoInfo();
});

// ── Grid Rendering ─────────────────────────────────────
function renderGrid(state, id, interactive = true) {
  const grid = document.getElementById(id);
  grid.innerHTML = '';
  state.forEach((num, idx) => {
    const tile = document.createElement('div');
    tile.className = `tile ${num === 0 ? 'empty' : ''}`;
    tile.textContent = num === 0 ? '' : num;
    tile.dataset.index = idx;
    if (interactive && num !== 0) {
      tile.addEventListener('click', () => manualMove(idx));
    }
    grid.appendChild(tile);
  });
}

function updateGridInPlace(state, id, highlightChanged = false) {
  const grid  = document.getElementById(id);
  const tiles = grid.querySelectorAll('.tile');
  tiles.forEach((tile, idx) => {
    const num = state[idx];
    const wasEmpty = tile.classList.contains('empty');
    const isNowEmpty = (num === 0);

    tile.classList.remove('empty', 'moving', 'highlight');

    if (isNowEmpty) {
      tile.classList.add('empty');
      tile.textContent = '';
    } else {
      tile.textContent = num;
      if (highlightChanged && wasEmpty !== isNowEmpty) {
        tile.classList.add('moving');
        setTimeout(() => tile.classList.remove('moving'), 300);
      }
    }
  });
}

// ── Manual tile movement ───────────────────────────────
function manualMove(idx) {
  if (animating) return;
  const zeroIdx = currentState.indexOf(0);
  const r0 = Math.floor(zeroIdx / 3), c0 = zeroIdx % 3;
  const ri = Math.floor(idx / 3),     ci = idx % 3;
  if (Math.abs(r0 - ri) + Math.abs(c0 - ci) !== 1) return;

  [currentState[zeroIdx], currentState[idx]] = [currentState[idx], currentState[zeroIdx]];
  renderGrid(currentState, 'main-grid');
  checkSolvability();

  if (currentState.join(',') === goalState.join(',')) {
    setStatus('✓ Puzzle already solved!', 'success');
  }
}

// ── Solvability check ──────────────────────────────────
function checkSolvability() {
  const el = document.getElementById('solvability-info');
  const inv = countInversions(currentState);
  if (inv % 2 === 0) {
    el.textContent = '✓ Solvable — ' + inv + ' inversions';
    el.className = 'status-msg success';
  } else {
    el.textContent = '✗ UNSOLVABLE — ' + inv + ' inversions (odd)';
    el.className = 'status-msg error';
  }
}

function countInversions(state) {
  const flat = state.filter(x => x !== 0);
  let inv = 0;
  for (let i = 0; i < flat.length; i++)
    for (let j = i + 1; j < flat.length; j++)
      if (flat[i] > flat[j]) inv++;
  return inv;
}

// ── Shuffle ────────────────────────────────────────────
function shuffle() {
  if (animating) return;
  stopAnimation();
  hideMetrics();

  let state = [1, 2, 3, 4, 5, 6, 7, 8, 0];
  // Perform 80 random valid swaps to ensure solvability
  for (let i = 0; i < 80; i++) {
    const z = state.indexOf(0);
    const r = Math.floor(z / 3), c = z % 3;
    const nbrs = [];
    if (r > 0) nbrs.push(z - 3);
    if (r < 2) nbrs.push(z + 3);
    if (c > 0) nbrs.push(z - 1);
    if (c < 2) nbrs.push(z + 1);
    const pick = nbrs[Math.floor(Math.random() * nbrs.length)];
    [state[z], state[pick]] = [state[pick], state[z]];
  }
  currentState = [...state];
  renderGrid(currentState, 'main-grid');
  checkSolvability();
  setStatus('', 'empty');
  solutionSteps = [];
}

// ── Reset ──────────────────────────────────────────────
function reset() {
  stopAnimation();
  currentState = [1, 2, 3, 4, 5, 6, 7, 8, 0];
  renderGrid(currentState, 'main-grid');
  checkSolvability();
  setStatus('', 'empty');
  hideMetrics();
  solutionSteps = [];
  document.getElementById('steps-container').innerHTML = '';
  document.getElementById('path-card').style.display = 'none';
  updateStepUI(null, null);
}

// ── Custom State ───────────────────────────────────────
function applyCustomState() {
  const raw = document.getElementById('custom-state').value.trim();
  try {
    const arr = raw.split(/[\s,]+/).map(Number);
    if (arr.length !== 9 || new Set(arr).size !== 9 || arr.some(n => n < 0 || n > 8)) {
      throw new Error();
    }
    currentState = arr;
    renderGrid(currentState, 'main-grid');
    checkSolvability();
    setStatus('Custom state applied', 'info');
    hideMetrics();
  } catch {
    setStatus('Invalid input! Enter digits 0–8 comma-separated, e.g. 1,2,3,4,0,5,7,8,6', 'error');
  }
}

// ── Solve ──────────────────────────────────────────────
async function solvePuzzle() {
  if (animating) return;
  stopAnimation();

  const algorithm = document.getElementById('algorithm').value;
  const heuristic = document.getElementById('heuristic').value;

  setStatus('<span class="spinner"></span> Solving…', 'loading');
  document.getElementById('solve-btn').disabled = true;
  document.getElementById('solve-spinner').style.display = 'inline-block';

  try {
    const res = await fetch(`${API}/solve-puzzle`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ initial_state: currentState, goal_state: goalState, algorithm, heuristic }),
    });

    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();

    if (data.error && !data.solvable) {
      setStatus('✗ ' + data.error, 'error');
      return;
    }
    if (data.error) {
      setStatus('⚠ ' + data.error + (data.steps?.length ? ' (partial path shown)' : ''), 'error');
      if (data.steps?.length > 1) {
        solutionSteps = data.steps;
        displayMetrics(data.metrics, algorithm);
        buildPathThumbnails(data.steps);
        startAnimation();
      }
      return;
    }

    solutionSteps = data.steps;
    displayMetrics(data.metrics, algorithm);
    buildPathThumbnails(data.steps);
    setStatus(`✓ Solution found — ${data.metrics.moves} moves. Animating…`, 'success');
    startAnimation();

  } catch (err) {
    setStatus(`✗ Cannot reach backend (${err.message}). Make sure Flask is running on port 5000.`, 'error');
  } finally {
    document.getElementById('solve-btn').disabled = false;
    document.getElementById('solve-spinner').style.display = 'none';
  }
}

// ── Animation ──────────────────────────────────────────
function startAnimation() {
  if (!solutionSteps.length) return;
  animating = true;
  stepIdx   = 0;

  document.getElementById('stop-btn').style.display = 'inline-flex';
  document.getElementById('path-card').style.display = 'block';
  document.getElementById('anim-status').textContent = 'Animating solution…';

  const speed = parseInt(document.getElementById('speed').value);
  const delay = Math.round(1200 / speed);

  animTimer = setInterval(() => {
    if (stepIdx >= solutionSteps.length) {
      finishAnimation();
      return;
    }
    const state = solutionSteps[stepIdx];
    updateGridInPlace(state, 'main-grid', true);
    updateStepUI(stepIdx + 1, solutionSteps.length);
    highlightPathStep(stepIdx);
    stepIdx++;
  }, delay);
}

function finishAnimation() {
  clearInterval(animTimer);
  animating = false;
  document.getElementById('stop-btn').style.display = 'none';
  setStatus('✓ Animation complete!', 'success');
  document.getElementById('anim-status').textContent = 'Solution complete ✓';
}

function stopAnimation() {
  if (animTimer) clearInterval(animTimer);
  animating = false;
  animTimer = null;
  document.getElementById('stop-btn').style.display = 'none';
}

function updateStepUI(current, total) {
  document.getElementById('step-current').textContent = current ?? '—';
  document.getElementById('step-total').textContent   = total ? `/ ${total}` : '/ —';
  const pct = (current && total) ? (current / total) * 100 : 0;
  document.getElementById('progress-bar').style.width = pct + '%';
}

// ── Solution path thumbnails ───────────────────────────
function buildPathThumbnails(steps) {
  const container = document.getElementById('steps-container');
  container.innerHTML = '';
  // Show max 50 thumbnails for performance
  const stride = Math.max(1, Math.floor(steps.length / 50));
  const shown  = steps.filter((_, i) => i % stride === 0 || i === steps.length - 1);

  shown.forEach((state, i) => {
    const wrap = document.createElement('div');
    wrap.className = 'step-mini';
    wrap.dataset.stepIndex = i * stride;
    wrap.title = `Step ${i * stride + 1}`;

    const miniGrid = document.createElement('div');
    miniGrid.className = 'step-mini-grid';
    state.forEach(num => {
      const cell = document.createElement('div');
      cell.className = `step-cell ${num === 0 ? 'empty' : ''}`;
      cell.textContent = num || '';
      miniGrid.appendChild(cell);
    });

    const label = document.createElement('div');
    label.className = 'step-num';
    label.textContent = i * stride;

    wrap.appendChild(miniGrid);
    wrap.appendChild(label);

    // Click to jump to step
    wrap.addEventListener('click', () => {
      stopAnimation();
      const s = steps[i * stride];
      updateGridInPlace(s, 'main-grid', false);
      updateStepUI(i * stride + 1, steps.length);
    });

    container.appendChild(wrap);
  });
}

function highlightPathStep(stepIdx) {
  document.querySelectorAll('.step-mini').forEach(el => el.classList.remove('current'));
  const stride  = Math.max(1, Math.floor(solutionSteps.length / 50));
  const thumbIdx = Math.floor(stepIdx / stride);
  const thumbs  = document.querySelectorAll('.step-mini');
  if (thumbs[thumbIdx]) {
    thumbs[thumbIdx].classList.add('current');
    thumbs[thumbIdx].scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
}

// ── Metrics display ────────────────────────────────────
function displayMetrics(m, algorithm) {
  document.getElementById('mv-moves').textContent   = m.moves;
  document.getElementById('mv-nodes').textContent   = m.nodes_explored.toLocaleString();
  document.getElementById('mv-time').textContent    = m.time + 's';
  document.getElementById('mv-optimal').textContent = m.optimal ? '✓ Yes' : '✗ No';
  document.getElementById('mv-algo').textContent    = algorithm.toUpperCase();

  const mt = document.getElementById('mt-optimal');
  mt.classList.remove('optimal', 'suboptimal');
  mt.classList.add(m.optimal ? 'optimal' : 'suboptimal');

  document.getElementById('metrics-card').style.display = 'block';
}

function hideMetrics() {
  document.getElementById('metrics-card').style.display = 'none';
}

// ── Status ─────────────────────────────────────────────
function setStatus(html, type) {
  const el = document.getElementById('status-msg');
  el.innerHTML = html;
  el.className = `status-msg ${type}`;
}

// ── Algorithm info text ────────────────────────────────
function updateAlgoInfo() {
  const algo = document.getElementById('algorithm').value;
  document.getElementById('algo-info').textContent = ALGO_INFO[algo] || '';

  const hGroup = document.getElementById('heuristic-group');
  hGroup.style.display = ['astar', 'greedy'].includes(algo) ? 'block' : 'none';
}
