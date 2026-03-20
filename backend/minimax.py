"""
minimax.py
Connect 4 AI using MiniMax with optional Alpha-Beta pruning.
Board: 6 rows × 7 cols. 0=empty, 1=player, 2=AI.
"""

import copy
import math
import random

ROWS = 6
COLS = 7
EMPTY = 0
PLAYER = 1
AI = 2


# ─────────────────────────────────────────────
# Board helpers
# ─────────────────────────────────────────────

def create_board():
    return [[EMPTY] * COLS for _ in range(ROWS)]


def is_valid_col(board, col):
    return 0 <= col < COLS and board[0][col] == EMPTY


def get_next_row(board, col):
    for r in range(ROWS - 1, -1, -1):
        if board[r][col] == EMPTY:
            return r
    return -1


def drop_piece(board, col, piece):
    row = get_next_row(board, col)
    if row == -1:
        return board, -1
    new_board = copy.deepcopy(board)
    new_board[row][col] = piece
    return new_board, row


def get_valid_cols(board):
    return [c for c in range(COLS) if is_valid_col(board, c)]


# ─────────────────────────────────────────────
# Win detection
# ─────────────────────────────────────────────

def _windows(board):
    """Yield every 4-cell window with (piece_list, positions_list)."""
    # Horizontal
    for r in range(ROWS):
        for c in range(COLS - 3):
            yield [board[r][c + i] for i in range(4)], [(r, c + i) for i in range(4)]
    # Vertical
    for r in range(ROWS - 3):
        for c in range(COLS):
            yield [board[r + i][c] for i in range(4)], [(r + i, c) for i in range(4)]
    # Diagonal /
    for r in range(ROWS - 3):
        for c in range(COLS - 3):
            yield [board[r + i][c + i] for i in range(4)], [(r + i, c + i) for i in range(4)]
    # Diagonal \
    for r in range(3, ROWS):
        for c in range(COLS - 3):
            yield [board[r - i][c + i] for i in range(4)], [(r - i, c + i) for i in range(4)]


def winning_move(board, piece):
    for window, _ in _windows(board):
        if window.count(piece) == 4:
            return True
    return False


def get_winning_positions(board, piece):
    positions = set()
    for window, pos in _windows(board):
        if window.count(piece) == 4:
            positions.update(pos)
    return [list(p) for p in positions]


def is_terminal(board):
    return (
        winning_move(board, PLAYER)
        or winning_move(board, AI)
        or len(get_valid_cols(board)) == 0
    )


# ─────────────────────────────────────────────
# Evaluation / scoring
# ─────────────────────────────────────────────

def _score_window(window, piece):
    opp = PLAYER if piece == AI else AI
    score = 0
    cnt = window.count(piece)
    empty = window.count(EMPTY)
    opp_cnt = window.count(opp)

    if cnt == 4:
        score += 100
    elif cnt == 3 and empty == 1:
        score += 10
    elif cnt == 2 and empty == 2:
        score += 2

    if opp_cnt == 3 and empty == 1:
        score -= 8
    if opp_cnt == 4:
        score -= 200

    return score


def score_board(board, piece):
    score = 0
    # Center column preference
    center = [board[r][COLS // 2] for r in range(ROWS)]
    score += center.count(piece) * 4

    for window, _ in _windows(board):
        score += _score_window(window, piece)

    return score


# ─────────────────────────────────────────────
# MiniMax
# ─────────────────────────────────────────────

def minimax(board, depth, alpha, beta, maximizing, use_alpha_beta=True, nodes_ref=None):
    """
    Returns (best_col, score).
    nodes_ref: list of length 1 used to count nodes explored.
    """
    if nodes_ref is not None:
        nodes_ref[0] += 1

    valid = get_valid_cols(board)
    terminal = is_terminal(board)

    if depth == 0 or terminal:
        if terminal:
            if winning_move(board, AI):
                return None, 10_000_000
            elif winning_move(board, PLAYER):
                return None, -10_000_000
            else:
                return None, 0
        return None, score_board(board, AI)

    # Order moves: center-first heuristic for better pruning
    ordered = sorted(valid, key=lambda c: abs(c - COLS // 2))

    if maximizing:
        value = -math.inf
        best_col = ordered[0]
        for col in ordered:
            new_board, _ = drop_piece(board, col, AI)
            _, score = minimax(new_board, depth - 1, alpha, beta, False, use_alpha_beta, nodes_ref)
            if score > value:
                value, best_col = score, col
            if use_alpha_beta:
                alpha = max(alpha, value)
                if alpha >= beta:
                    break
        return best_col, value
    else:
        value = math.inf
        best_col = ordered[0]
        for col in ordered:
            new_board, _ = drop_piece(board, col, PLAYER)
            _, score = minimax(new_board, depth - 1, alpha, beta, True, use_alpha_beta, nodes_ref)
            if score < value:
                value, best_col = score, col
            if use_alpha_beta:
                beta = min(beta, value)
                if alpha >= beta:
                    break
        return best_col, value


# ─────────────────────────────────────────────
# Public AI interface
# ─────────────────────────────────────────────

_DIFFICULTY_CONFIG = {
    "easy":   {"depth": 1, "alpha_beta": False, "random_chance": 0.75},
    "medium": {"depth": 4, "alpha_beta": False, "random_chance": 0.0},
    "hard":   {"depth": 7, "alpha_beta": True,  "random_chance": 0.0},
}


def get_ai_move(board, difficulty="hard"):
    """
    Compute AI move.
    Returns dict with col, row, score, nodes_explored, status, board, winning_cells.
    """
    valid = get_valid_cols(board)
    if not valid:
        return {
            "col": -1, "row": -1, "score": 0,
            "nodes_explored": 0, "status": "draw",
            "board": board, "winning_cells": [],
        }

    cfg = _DIFFICULTY_CONFIG.get(difficulty, _DIFFICULTY_CONFIG["hard"])
    nodes_ref = [0]

    # Occasional random move for easy
    if cfg["random_chance"] and random.random() < cfg["random_chance"]:
        col = random.choice(valid)
        score = 0
    else:
        # Check for immediate AI win
        for c in valid:
            nb, _ = drop_piece(board, c, AI)
            if winning_move(nb, AI):
                col, score = c, 10_000_000
                break
        else:
            # Check for immediate block
            block_col = None
            for c in valid:
                nb, _ = drop_piece(board, c, PLAYER)
                if winning_move(nb, PLAYER):
                    block_col = c
                    break
            if block_col is not None and difficulty == "medium":
                col, score = block_col, 0
            else:
                col, score = minimax(
                    board, cfg["depth"],
                    -math.inf, math.inf,
                    True, cfg["alpha_beta"],
                    nodes_ref,
                )
                if col is None or col not in valid:
                    col = random.choice(valid)

    new_board, row = drop_piece(board, col, AI)

    status = "ongoing"
    winning_cells = []
    if winning_move(new_board, AI):
        status = "ai_win"
        winning_cells = get_winning_positions(new_board, AI)
    elif len(get_valid_cols(new_board)) == 0:
        status = "draw"

    return {
        "col": col,
        "row": row,
        "score": score,
        "nodes_explored": nodes_ref[0],
        "status": status,
        "board": new_board,
        "winning_cells": winning_cells,
    }


def check_game_status(board):
    """Return status string and winning cells."""
    for piece, label in [(PLAYER, "player_win"), (AI, "ai_win")]:
        if winning_move(board, piece):
            return label, get_winning_positions(board, piece)
    if len(get_valid_cols(board)) == 0:
        return "draw", []
    return "ongoing", []
