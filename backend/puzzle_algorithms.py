"""
puzzle_algorithms.py
Implements all search algorithms for the 8-puzzle problem.
State: tuple of 9 integers (0 = empty tile), goal = (1,2,3,4,5,6,7,8,0)
"""

import heapq
import time
import random
import math
from collections import deque

GOAL_STATE = (1, 2, 3, 4, 5, 6, 7, 8, 0)

# ─────────────────────────────────────────────
# Utility helpers
# ─────────────────────────────────────────────

def get_neighbors(state):
    """Return list of (next_state, direction) tuples."""
    state = list(state)
    zero_idx = state.index(0)
    row, col = zero_idx // 3, zero_idx % 3
    moves = [(-1, 0, "Up"), (1, 0, "Down"), (0, -1, "Left"), (0, 1, "Right")]
    neighbors = []
    for dr, dc, direction in moves:
        nr, nc = row + dr, col + dc
        if 0 <= nr < 3 and 0 <= nc < 3:
            new_idx = nr * 3 + nc
            new_state = state[:]
            new_state[zero_idx], new_state[new_idx] = new_state[new_idx], new_state[zero_idx]
            neighbors.append((tuple(new_state), direction))
    return neighbors


def manhattan_distance(state, goal=GOAL_STATE):
    """Sum of Manhattan distances of each tile from its goal position."""
    dist = 0
    goal_pos = {val: idx for idx, val in enumerate(goal)}
    for i, tile in enumerate(state):
        if tile != 0:
            gi = goal_pos[tile]
            dist += abs(i // 3 - gi // 3) + abs(i % 3 - gi % 3)
    return dist


def misplaced_tiles(state, goal=GOAL_STATE):
    """Count of tiles not in their goal position (excluding blank)."""
    return sum(1 for i, t in enumerate(state) if t != 0 and t != goal[i])


def is_solvable(state):
    """
    An 8-puzzle is solvable iff the number of inversions is even.
    (Only valid for odd-width grids like 3×3.)
    """
    flat = [x for x in state if x != 0]
    inversions = sum(
        1 for i in range(len(flat)) for j in range(i + 1, len(flat))
        if flat[i] > flat[j]
    )
    return inversions % 2 == 0


def _build_result(path, nodes_explored, start_time, optimal):
    return {
        "steps": [list(s) for s in path],
        "metrics": {
            "moves": len(path) - 1,
            "nodes_explored": nodes_explored,
            "time": round(time.time() - start_time, 4),
            "optimal": optimal,
        },
    }


def _error_result(msg, nodes_explored, start_time):
    return {
        "error": msg,
        "steps": [],
        "metrics": {
            "moves": -1,
            "nodes_explored": nodes_explored,
            "time": round(time.time() - start_time, 4),
            "optimal": False,
        },
    }


# ─────────────────────────────────────────────
# Uninformed Search
# ─────────────────────────────────────────────

def bfs(initial_state, goal_state=GOAL_STATE, max_nodes=200_000):
    """Breadth-First Search – guaranteed optimal (shortest path)."""
    start_time = time.time()
    initial = tuple(initial_state)
    goal = tuple(goal_state)

    if initial == goal:
        return _build_result([initial], 0, start_time, True)

    queue = deque([(initial, [initial])])
    visited = {initial}
    nodes = 0

    while queue:
        if nodes > max_nodes:
            return _error_result("Exceeded node limit", nodes, start_time)
        state, path = queue.popleft()
        nodes += 1
        for nxt, _ in get_neighbors(state):
            if nxt == goal:
                return _build_result(path + [nxt], nodes, start_time, True)
            if nxt not in visited:
                visited.add(nxt)
                queue.append((nxt, path + [nxt]))

    return _error_result("No solution found", nodes, start_time)


def dfs(initial_state, goal_state=GOAL_STATE, max_depth=35, max_nodes=200_000):
    """
    Depth-First Search – NOT guaranteed optimal.
    Uses a global visited set (no revisits) for tractability.
    """
    start_time = time.time()
    initial = tuple(initial_state)
    goal = tuple(goal_state)

    # Stack stores (state, path_to_state)
    stack   = [(initial, [initial])]
    visited = {initial}
    nodes   = 0

    while stack:
        if nodes > max_nodes:
            return _error_result("Exceeded node limit (DFS can be slow on hard puzzles – try A* instead)", nodes, start_time)
        state, path = stack.pop()
        nodes += 1

        if state == goal:
            return _build_result(path, nodes, start_time, False)

        if len(path) - 1 < max_depth:
            for nxt, _ in get_neighbors(state):          # natural order
                if nxt not in visited:
                    visited.add(nxt)
                    stack.append((nxt, path + [nxt]))

    return _error_result("No solution found (DFS depth/node limit reached – try A* or BFS)", nodes, start_time)


def iddfs(initial_state, goal_state=GOAL_STATE, max_nodes=500_000):
    """Iterative Deepening DFS – optimal like BFS, memory-efficient like DFS."""
    start_time = time.time()
    initial = tuple(initial_state)
    goal = tuple(goal_state)
    nodes = 0

    def dls(state, path, visited, limit):
        nonlocal nodes
        nodes += 1
        if nodes > max_nodes:
            return None, "limit"
        if state == goal:
            return path, "found"
        if len(path) - 1 >= limit:
            return None, "cutoff"
        any_cutoff = False
        for nxt, _ in get_neighbors(state):
            if nxt not in visited:
                result, status = dls(nxt, path + [nxt], visited | {nxt}, limit)
                if status == "found":
                    return result, "found"
                if status == "cutoff":
                    any_cutoff = True
                if status == "limit":
                    return None, "limit"
        return None, "cutoff" if any_cutoff else "exhausted"

    for depth in range(60):
        result, status = dls(initial, [initial], {initial}, depth)
        if status == "found":
            return _build_result(result, nodes, start_time, True)
        if status in ("limit", "exhausted"):
            break

    return _error_result("No solution found", nodes, start_time)


# ─────────────────────────────────────────────
# Informed Search
# ─────────────────────────────────────────────

def astar(initial_state, goal_state=GOAL_STATE, heuristic="manhattan"):
    """A* Search – optimal with admissible heuristic."""
    start_time = time.time()
    initial = tuple(initial_state)
    goal = tuple(goal_state)
    h_fn = manhattan_distance if heuristic == "manhattan" else misplaced_tiles

    counter = 0
    open_heap = [(h_fn(initial, goal), counter, initial, [initial])]
    g_cost = {initial: 0}
    nodes = 0

    while open_heap:
        f, _, state, path = heapq.heappop(open_heap)
        nodes += 1

        if state == goal:
            return _build_result(path, nodes, start_time, True)

        g = g_cost.get(state, float("inf"))

        for nxt, _ in get_neighbors(state):
            ng = g + 1
            if ng < g_cost.get(nxt, float("inf")):
                g_cost[nxt] = ng
                h = h_fn(nxt, goal)
                counter += 1
                heapq.heappush(open_heap, (ng + h, counter, nxt, path + [nxt]))

    return _error_result("No solution found", nodes, start_time)


def greedy_bfs(initial_state, goal_state=GOAL_STATE, heuristic="manhattan"):
    """Greedy Best-First Search – fast but NOT optimal."""
    start_time = time.time()
    initial = tuple(initial_state)
    goal = tuple(goal_state)
    h_fn = manhattan_distance if heuristic == "manhattan" else misplaced_tiles

    counter = 0
    open_heap = [(h_fn(initial, goal), counter, initial, [initial])]
    visited = {initial}
    nodes = 0

    while open_heap:
        _, _, state, path = heapq.heappop(open_heap)
        nodes += 1

        if state == goal:
            return _build_result(path, nodes, start_time, False)

        for nxt, _ in get_neighbors(state):
            if nxt not in visited:
                visited.add(nxt)
                counter += 1
                heapq.heappush(open_heap, (h_fn(nxt, goal), counter, nxt, path + [nxt]))

    return _error_result("No solution found", nodes, start_time)


# ─────────────────────────────────────────────
# Optimization / Local Search
# ─────────────────────────────────────────────

def hill_climbing(initial_state, goal_state=GOAL_STATE, max_restarts=10, max_steps=500):
    """
    Steepest-ascent Hill Climbing with random restarts.
    Uses Manhattan distance as cost (lower = better).
    May get stuck in local minima.
    """
    start_time = time.time()
    goal = tuple(goal_state)
    nodes = 0
    best_path = None

    def _climb(start):
        nonlocal nodes
        current = tuple(start)
        path = [current]
        for _ in range(max_steps):
            if current == goal:
                return path
            neighbors = get_neighbors(current)
            nodes += len(neighbors)
            best = min(neighbors, key=lambda x: manhattan_distance(x[0], goal))
            if manhattan_distance(best[0], goal) >= manhattan_distance(current, goal):
                return path  # local min
            current = best[0]
            path.append(current)
        return path

    for _ in range(max_restarts):
        start = tuple(initial_state)
        path = _climb(start)
        if path and tuple(path[-1]) == goal:
            return _build_result(path, nodes, start_time, False)
        if best_path is None or manhattan_distance(tuple(path[-1]), goal) < manhattan_distance(tuple(best_path[-1]), goal):
            best_path = path

    return {
        "error": "Stuck in local minimum (Hill Climbing limitation)",
        "steps": [list(s) for s in (best_path or [])],
        "metrics": {
            "moves": len(best_path) - 1 if best_path else -1,
            "nodes_explored": nodes,
            "time": round(time.time() - start_time, 4),
            "optimal": False,
        },
    }


def simulated_annealing(initial_state, goal_state=GOAL_STATE,
                         initial_temp=5.0, cooling=0.9995, max_iter=30_000):
    """
    Simulated Annealing – escapes local minima via probabilistic acceptance.
    Returns solution if found, otherwise best-effort path.
    """
    start_time = time.time()
    initial = tuple(initial_state)
    goal = tuple(goal_state)

    current = initial
    path = [current]
    temperature = initial_temp
    nodes = 0
    best_state = current
    best_h = manhattan_distance(current, goal)

    for _ in range(max_iter):
        if current == goal:
            return _build_result(path, nodes, start_time, False)

        neighbors = get_neighbors(current)
        nodes += 1
        nxt, _ = random.choice(neighbors)
        delta = manhattan_distance(nxt, goal) - manhattan_distance(current, goal)

        if delta < 0 or random.random() < math.exp(-delta / max(temperature, 1e-10)):
            current = nxt
            path.append(current)
            if manhattan_distance(current, goal) < best_h:
                best_h = manhattan_distance(current, goal)
                best_state = current

        temperature *= cooling

    if current == goal or tuple(path[-1]) == goal:
        return _build_result(path, nodes, start_time, False)

    return {
        "error": "Did not fully converge (increase iterations or temperature)",
        "steps": [list(s) for s in path],
        "metrics": {
            "moves": len(path) - 1,
            "nodes_explored": nodes,
            "time": round(time.time() - start_time, 4),
            "optimal": False,
        },
    }
