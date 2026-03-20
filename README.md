# AI Puzzle Solver & Game Agent System

A full-stack web application demonstrating Artificial Intelligence concepts through:
1. **8-Puzzle State Space Search** — 7 algorithms with animated step-by-step visualization
2. **Connect 4 Adversarial Game AI** — MiniMax with Alpha-Beta pruning at 3 difficulty levels

---

## 📁 Project Structure

```
ai-puzzle-game/
├── backend/
│   ├── app.py                  # Flask REST API
│   ├── puzzle_algorithms.py    # All 7 search algorithms
│   └── minimax.py              # Connect 4 MiniMax AI
├── frontend/
│   ├── index.html              # Landing / home page
│   ├── puzzle.html             # Puzzle Solver page
│   ├── game.html               # Connect 4 Game page
│   ├── css/
│   │   └── style.css           # Global dark cyber UI
│   └── js/
│       ├── puzzle.js           # Puzzle frontend logic
│       └── game.js             # Game frontend logic
├── requirements.txt
└── README.md
```

---

## 🚀 Setup & Run

### Prerequisites
- Python 3.9+
- A modern web browser

### Step 1 — Install backend dependencies

```bash
cd backend
pip install -r ../requirements.txt
```

Or install directly:
```bash
pip install flask flask-cors
```

### Step 2 — Start the Flask backend

```bash
cd backend
python app.py
```

You should see:
```
=======================================================
  AI Puzzle Solver & Game Agent – Flask API
  Running on http://localhost:5000
=======================================================
```

### Step 3 — Open the frontend

Open `frontend/index.html` in your browser. You can:
- Double-click the file, **or**
- Serve with a local server for best results:

```bash
# Python built-in server (from project root)
cd frontend
python -m http.server 8080
# Then visit: http://localhost:8080
```

> ⚠️ **Important:** The Flask backend must be running on port 5000 before using the frontend.

---

## 🧩 Module 1 — Puzzle Solver

### Algorithms Implemented

| Algorithm | Type | Optimal? | Notes |
|-----------|------|----------|-------|
| BFS | Uninformed | ✅ Yes | Shortest path guaranteed |
| DFS | Uninformed | ❌ No | Fast, may find long paths |
| IDDFS | Uninformed | ✅ Yes | Optimal + memory efficient |
| A* | Informed | ✅ Yes | Best overall performance |
| Greedy BFS | Informed | ❌ No | Fastest, not optimal |
| Hill Climbing | Local | ❌ No | May get stuck in local minima |
| Simulated Annealing | Local | ❌ No | Probabilistic, escapes local minima |

### Heuristics
- **Manhattan Distance** — Sum of horizontal + vertical distances for each tile
- **Misplaced Tiles** — Count of tiles not in their goal position

### Features
- Click tiles to move them manually
- Shuffle button generates random solvable states
- Solvability detection (inversion count)
- Step-by-step animation with speed control (1–10x)
- Solution path thumbnail gallery (click any step to jump)
- Full metrics: moves, nodes explored, time, optimality

### API Endpoint
```
POST /solve-puzzle
Body: {
  "initial_state": [1,2,3,4,0,5,7,8,6],
  "goal_state":    [1,2,3,4,5,6,7,8,0],
  "algorithm":     "astar",
  "heuristic":     "manhattan"
}
Response: {
  "steps":   [[...], [...], ...],
  "metrics": { "moves": 12, "nodes_explored": 45, "time": 0.002, "optimal": true },
  "solvable": true
}
```

---

## 🎮 Module 2 — Connect 4 Game AI

### Difficulty Levels

| Level | Algorithm | Depth | Description |
|-------|-----------|-------|-------------|
| Easy | Random | — | Completely random valid moves |
| Medium | MiniMax | 4 | No Alpha-Beta, limited depth |
| Hard | MiniMax + α-β | 7 | Full Alpha-Beta pruning, near-perfect |

### Features
- Full 6×7 Connect 4 board
- Animated piece drops with hover column highlights
- Win detection with flashing winning pieces
- Score tracking across games
- AI decision info panel (nodes evaluated, depth, score, column)
- Move history log

### API Endpoints
```
POST /play-move
Body: { "board": [[...], ...], "difficulty": "hard" }
Response: { "col": 3, "row": 5, "score": 150, "nodes_explored": 2400,
            "status": "ongoing", "board": [[...], ...], "winning_cells": [] }

POST /check-status
Body: { "board": [[...], ...] }
Response: { "status": "player_win", "winning_cells": [[5,3],[5,4],[5,5],[5,6]] }

GET /health
Response: { "status": "ok" }
```

---

## 🛠️ Technical Details

### State Representation
- **Puzzle**: Python tuple of 9 integers (0 = empty tile)
- **Connect 4**: 2D list, 6 rows × 7 columns (0=empty, 1=player, 2=AI)

### Node Data Structure (Puzzle)
Each search node tracks:
- `state`: current board configuration
- `path`: sequence of states from initial
- `g`: cost from start
- `h`: heuristic value
- `depth`: depth in search tree

### Alpha-Beta Pruning
The Hard AI uses alpha-beta pruning which typically reduces the number of nodes evaluated by 50–70% compared to plain MiniMax, enabling a much deeper search in the same time.

---

## 🎯 Sample Puzzle States

**Easy (5 moves):**
```
1 2 3
4 5 6
7 0 8
→ Input: 1,2,3,4,5,6,7,0,8
```

**Medium (~15 moves):**
```
1 2 3
5 0 6
4 7 8
→ Input: 1,2,3,5,0,6,4,7,8
```

**Hard (~25 moves):**
```
8 1 2
0 4 3
7 6 5
→ Input: 8,1,2,0,4,3,7,6,5
```

---

## 🌟 Bonus Features Implemented
- ✅ Unsolvable puzzle detection (inversion count method)
- ✅ Manual puzzle play (click tiles to move)
- ✅ Solution path thumbnail gallery
- ✅ AI decision transparency (nodes, score, depth)
- ✅ Score tracking
- ✅ Dark cyberpunk UI theme

---

## 📝 Notes

- DFS and Hill Climbing may occasionally fail on very complex puzzles (large depths)
- Simulated Annealing is probabilistic — results may vary between runs  
- The Hard AI may take 1–3 seconds on the first move as it builds the search tree
- All puzzle solutions are guaranteed correct; local search algorithms show partial paths if stuck
