/**
 * game.js — Connect 4 AI Frontend
 * Handles board rendering, player interaction, API communication.
 */

const API = 'http://localhost:5000';
const ROWS = 6, COLS = 7;
const EMPTY = 0, PLAYER = 1, AI = 2;

// ── Game State ─────────────────────────────────────────
let board       = createEmptyBoard();
let gameActive  = false;
let playerTurn  = true;
let moveHistory = [];
let scores      = { player: 0, ai: 0 };

// ── Difficulty descriptions ────────────────────────────
const DIFF_INFO = {
  easy:   'Random move selection. No look-ahead. Great for beginners.',
  medium: 'MiniMax at depth 4 without Alpha-Beta pruning. Will block obvious threats.',
  hard:   'Alpha-Beta pruning MiniMax at depth 7. Near-perfect play with efficient tree search.',
};
const DIFF_ALGO = { easy: 'Random',  medium: 'MiniMax',         hard: 'MiniMax + α-β' };
const DIFF_DEPTH= { easy: '—',       medium: '4',               hard: '7' };

// ── Init ───────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  buildBoardDOM();
  buildColumnArrows();
  updateDifficultyInfo();
});

function createEmptyBoard() {
  return Array.from({ length: ROWS }, () => Array(COLS).fill(EMPTY));
}

// ── Build DOM ──────────────────────────────────────────
function buildBoardDOM() {
  const boardEl = document.getElementById('c4-board');
  boardEl.innerHTML = '';
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const cell = document.createElement('div');
      cell.className = 'c4-cell';
      cell.dataset.row = r;
      cell.dataset.col = c;

      const piece = document.createElement('div');
      piece.className = 'piece';
      cell.appendChild(piece);

      cell.addEventListener('click', () => handleCellClick(c));
      cell.addEventListener('mouseenter', () => hoverCol(c, true));
      cell.addEventListener('mouseleave', () => hoverCol(c, false));

      boardEl.appendChild(cell);
    }
  }
}

function buildColumnArrows() {
  const wrap = document.getElementById('col-arrows');
  wrap.innerHTML = '';
  for (let c = 0; c < COLS; c++) {
    const arrow = document.createElement('div');
    arrow.className = 'col-arrow';
    arrow.textContent = '▼';
    arrow.dataset.col = c;
    arrow.addEventListener('click', () => handleCellClick(c));
    arrow.addEventListener('mouseenter', () => hoverCol(c, true));
    arrow.addEventListener('mouseleave', () => hoverCol(c, false));
    wrap.appendChild(arrow);
  }
}

// ── Board Rendering ────────────────────────────────────
function renderBoard(boardState, winningCells = []) {
  const winSet = new Set(winningCells.map(([r, c]) => `${r},${c}`));

  document.querySelectorAll('.c4-cell').forEach(cell => {
    const r = +cell.dataset.row, c = +cell.dataset.col;
    const piece = cell.querySelector('.piece');
    const val = boardState[r][c];

    piece.className = 'piece';
    if (val === PLAYER) piece.classList.add('player');
    else if (val === AI) piece.classList.add('ai');

    if (winSet.has(`${r},${c}`)) piece.classList.add('winner');
  });
}

function animateDrop(row, col, pieceClass) {
  const cell  = document.querySelector(`.c4-cell[data-row="${row}"][data-col="${col}"]`);
  const piece = cell?.querySelector('.piece');
  if (!piece) return;
  piece.className = `piece ${pieceClass} drop-anim`;
}

function hoverCol(col, on) {
  if (!gameActive || !playerTurn) return;
  document.querySelectorAll('.c4-cell').forEach(c => c.classList.remove('hover-col'));
  document.querySelectorAll('.col-arrow').forEach(a => a.classList.remove('active'));

  if (on) {
    document.querySelectorAll(`.c4-cell[data-col="${col}"]`).forEach(c => c.classList.add('hover-col'));
    const arrow = document.querySelector(`.col-arrow[data-col="${col}"]`);
    if (arrow) arrow.classList.add('active');
  }
}

// ── New Game ───────────────────────────────────────────
async function newGame() {
  board      = createEmptyBoard();
  gameActive = true;
  moveHistory= [];
  renderBoard(board);
  renderHistory();
  hideGameOver();
  resetAIInfo();
  document.getElementById('restart-btn').style.display = 'none';

  const firstMove = document.getElementById('first-move').value;
  if (firstMove === 'ai') {
    playerTurn = false;
    setTurn('ai', 'AI is thinking…');
    await doAIMove();
  } else {
    playerTurn = true;
    setTurn('player', 'Your turn — click a column');
  }
}

// ── Player Click ───────────────────────────────────────
async function handleCellClick(col) {
  if (!gameActive || !playerTurn) return;
  if (!isValidCol(board, col)) { setTurn('player', 'Column full — pick another'); return; }

  const row = getNextRow(board, col);
  board[row][col] = PLAYER;
  animateDrop(row, col, 'player');
  renderBoard(board);
  moveHistory.push({ who: 'You', col: col + 1, row });
  renderHistory();

  // Check player win locally
  const { status, winCells } = checkStatus(board);
  if (status !== 'ongoing') {
    handleGameEnd(status, winCells);
    return;
  }

  playerTurn = false;
  setTurn('ai', '<span class="spinner"></span> AI thinking…');
  await new Promise(r => setTimeout(r, 400)); // small visual delay
  await doAIMove();
}

// ── AI Move ────────────────────────────────────────────
async function doAIMove() {
  const difficulty = document.getElementById('difficulty').value;
  try {
    const res = await fetch(`${API}/play-move`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ board, difficulty }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();

    board = data.board;
    animateDrop(data.row, data.col, 'ai');
    renderBoard(board, data.winning_cells || []);
    moveHistory.push({ who: 'AI', col: data.col + 1, row: data.row });
    renderHistory();
    updateAIInfo(data, difficulty);

    if (data.status !== 'ongoing') {
      handleGameEnd(data.status, data.winning_cells || []);
    } else {
      playerTurn = true;
      setTurn('player', 'Your turn — click a column');
    }
  } catch (err) {
    setTurn('idle', `⚠ Backend error: ${err.message}. Is Flask running?`);
    playerTurn = true;
    gameActive = false;
  }
}

// ── Game helpers ───────────────────────────────────────
function isValidCol(b, col) { return col >= 0 && col < COLS && b[0][col] === EMPTY; }

function getNextRow(b, col) {
  for (let r = ROWS - 1; r >= 0; r--) if (b[r][col] === EMPTY) return r;
  return -1;
}

function checkStatus(b) {
  for (const [piece, label] of [[PLAYER, 'player_win'], [AI, 'ai_win']]) {
    const wins = getWinningCells(b, piece);
    if (wins.length) return { status: label, winCells: wins };
  }
  const full = b[0].every(v => v !== EMPTY);
  return { status: full ? 'draw' : 'ongoing', winCells: [] };
}

function getWinningCells(b, piece) {
  const check = (cells) => cells.every(([r, c]) => b[r][c] === piece);
  const sets  = [];
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS - 3; c++)
      sets.push([[r,c],[r,c+1],[r,c+2],[r,c+3]]);
  for (let r = 0; r < ROWS - 3; r++)
    for (let c = 0; c < COLS; c++)
      sets.push([[r,c],[r+1,c],[r+2,c],[r+3,c]]);
  for (let r = 0; r < ROWS - 3; r++)
    for (let c = 0; c < COLS - 3; c++)
      sets.push([[r,c],[r+1,c+1],[r+2,c+2],[r+3,c+3]]);
  for (let r = 3; r < ROWS; r++)
    for (let c = 0; c < COLS - 3; c++)
      sets.push([[r,c],[r-1,c+1],[r-2,c+2],[r-3,c+3]]);

  for (const s of sets) if (check(s)) return s;
  return [];
}

// ── Game End ───────────────────────────────────────────
function handleGameEnd(status, winCells) {
  gameActive = false;
  renderBoard(board, winCells);

  const msgs = {
    player_win: '🎉 You Win!',
    ai_win:     '🤖 AI Wins!',
    draw:       '🤝 It\'s a Draw!',
  };

  if (status === 'player_win') scores.player++;
  if (status === 'ai_win')     scores.ai++;
  document.getElementById('score-player').textContent = scores.player;
  document.getElementById('score-ai').textContent     = scores.ai;

  showGameOver(msgs[status] || 'Game Over', status);
  setTurn('idle', msgs[status]);
  document.getElementById('restart-btn').style.display = 'inline-flex';
}

function showGameOver(msg, cls) {
  const el = document.getElementById('game-over');
  el.textContent = msg;
  el.className = `game-over-banner visible ${cls}`;
}
function hideGameOver() {
  document.getElementById('game-over').className = 'game-over-banner';
}

// ── Turn indicator ─────────────────────────────────────
function setTurn(type, html) {
  const ind  = document.getElementById('turn-indicator');
  const disc = document.getElementById('turn-disc');
  const text = document.getElementById('turn-text');

  ind.className  = `turn-indicator ${type}`;
  disc.className = `turn-disc ${type}`;
  text.innerHTML = html;
}

// ── AI Info panel ──────────────────────────────────────
function updateAIInfo(data, difficulty) {
  document.getElementById('ai-algo').textContent  = DIFF_ALGO[difficulty]  || '—';
  document.getElementById('ai-depth').textContent = DIFF_DEPTH[difficulty] || '—';
  document.getElementById('ai-nodes').textContent = (data.nodes_explored ?? '—').toLocaleString?.() ?? '—';
  document.getElementById('ai-score').textContent = data.score != null ? data.score : '—';
  document.getElementById('ai-col').textContent   = data.col != null ? `Column ${data.col + 1}` : '—';
}

function resetAIInfo() {
  ['ai-algo','ai-depth','ai-nodes','ai-score','ai-col'].forEach(id => {
    document.getElementById(id).textContent = '—';
  });
}

// ── Move history ───────────────────────────────────────
function renderHistory() {
  const el = document.getElementById('history-list');
  if (!moveHistory.length) {
    el.innerHTML = '<div style="color:var(--text-dim); font-family:var(--mono); font-size:0.72rem; padding:8px;">No moves yet</div>';
    return;
  }
  el.innerHTML = [...moveHistory].reverse().slice(0, 20).map((m, i) => `
    <div class="history-item ${m.who === 'You' ? 'player' : 'ai'}">
      <span class="badge">${m.who}</span>
      <span style="color:var(--text-dim);">Col ${m.col}</span>
      <span style="color:var(--text-dim); font-size:0.65rem;">Move ${moveHistory.length - i}</span>
    </div>
  `).join('');
}

// ── Difficulty info ────────────────────────────────────
function updateDifficultyInfo() {
  const d = document.getElementById('difficulty').value;
  document.getElementById('difficulty-desc').textContent = DIFF_INFO[d] || '';
}
