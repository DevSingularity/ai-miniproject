"""
app.py – Flask API for AI Puzzle Solver & Game Agent System
Run: python app.py
Endpoints:
  POST /solve-puzzle
  POST /play-move
  POST /check-status
  GET  /health
"""

from flask import Flask, request, jsonify
from flask_cors import CORS

from puzzle_algorithms import (
    bfs, dfs, iddfs, astar, greedy_bfs,
    hill_climbing, simulated_annealing,
    is_solvable, GOAL_STATE
)
from minimax import get_ai_move, check_game_status

app = Flask(__name__)
CORS(app, resources={r"/*": {"origins": "*"}})

# ─────────────────────────────────────────────
# Health
# ─────────────────────────────────────────────

@app.route("/", methods=["GET"])
def index():
    return jsonify({
        "status": "online",
        "message": "AI Puzzle & Game Agent System - Flask API",
        "endpoints": {
            "/":                 "GET - API Information (This page)",
            "/health":           "GET - API Status / Health Check",
            "/solve-puzzle":     "POST - Solve 8-puzzle (args: initial_state, algorithm, heuristic)",
            "/play-move":        "POST - Connect 4 AI move (args: board, difficulty)",
            "/check-status":     "POST - Check Connect 4 game win/draw status (args: board)"
        },
        "version": "2.0"
    })


@app.route("/health", methods=["GET"])
def health():
    return jsonify({"status": "ok", "message": "AI Puzzle & Game API is running"})


# ─────────────────────────────────────────────
# Puzzle Solver
# ─────────────────────────────────────────────

ALGORITHM_MAP = {
    "bfs":                 bfs,
    "dfs":                 dfs,
    "iddfs":               iddfs,
    "astar":               astar,
    "greedy":              greedy_bfs,
    "hill_climbing":       hill_climbing,
    "simulated_annealing": simulated_annealing,
}

# Algorithms that accept a heuristic argument
HEURISTIC_ALGORITHMS = {"astar", "greedy"}


@app.route("/solve-puzzle", methods=["POST"])
def solve_puzzle():
    data = request.get_json(force=True)
    initial_state = data.get("initial_state")
    algorithm     = data.get("algorithm", "astar")
    heuristic     = data.get("heuristic", "manhattan")
    goal_state    = data.get("goal_state", list(GOAL_STATE))

    # --- Validation ---
    if not initial_state or len(initial_state) != 9:
        return jsonify({"error": "initial_state must be a list of 9 integers"}), 400

    if set(initial_state) != set(range(9)):
        return jsonify({"error": "initial_state must contain digits 0–8 exactly once"}), 400

    if not is_solvable(initial_state):
        return jsonify({
            "error": "This puzzle configuration is UNSOLVABLE.",
            "solvable": False,
            "steps": [],
            "metrics": {"moves": -1, "nodes_explored": 0, "time": 0, "optimal": False},
        })

    fn = ALGORITHM_MAP.get(algorithm)
    if fn is None:
        return jsonify({"error": f"Unknown algorithm '{algorithm}'"}), 400

    # --- Solve ---
    try:
        if algorithm in HEURISTIC_ALGORITHMS:
            result = fn(initial_state, goal_state, heuristic)
        else:
            result = fn(initial_state, goal_state)
    except Exception as exc:
        return jsonify({"error": f"Solver error: {str(exc)}"}), 500

    result["solvable"] = True
    result["algorithm"] = algorithm
    result["heuristic"] = heuristic if algorithm in HEURISTIC_ALGORITHMS else "N/A"
    return jsonify(result)


# ─────────────────────────────────────────────
# Connect 4 Game AI
# ─────────────────────────────────────────────

@app.route("/play-move", methods=["POST"])
def play_move():
    data = request.get_json(force=True)
    board      = data.get("board")
    difficulty = data.get("difficulty", "hard")

    if board is None or len(board) != 6 or any(len(r) != 7 for r in board):
        return jsonify({"error": "board must be a 6×7 2-D array"}), 400

    if difficulty not in ("easy", "medium", "hard"):
        return jsonify({"error": "difficulty must be easy / medium / hard"}), 400

    try:
        result = get_ai_move(board, difficulty)
    except Exception as exc:
        return jsonify({"error": f"AI error: {str(exc)}"}), 500

    return jsonify(result)


@app.route("/check-status", methods=["POST"])
def check_status():
    data = request.get_json(force=True)
    board = data.get("board")

    if board is None:
        return jsonify({"error": "board required"}), 400

    status, winning_cells = check_game_status(board)
    return jsonify({"status": status, "winning_cells": winning_cells})


# ─────────────────────────────────────────────
# Entry point
# ─────────────────────────────────────────────

if __name__ == "__main__":
    print("=" * 55)
    print("  AI Puzzle Solver & Game Agent – Flask API")
    print("  Running on http://localhost:5000")
    print("=" * 55)
    app.run(debug=True, port=5000, host="0.0.0.0")
