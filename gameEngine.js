/**
 * Motor lógico puro e inmutable para el juego 2048.
 * Soporta tableros N×N (por defecto 4×4 y 5×5) y las 4 direcciones.
 */
((root) => {
  const namespace = (root.Game2048 = root.Game2048 || {});

  const DEFAULT_TARGET_VALUE = 2048;

  /**
   * Crea una matriz cuadrada size × size inicializada en 0.
   * @param {number} size
   * @returns {number[][]}
   */
  function createEmptyBoard(size) {
    return Array.from({ length: size }, () => Array(size).fill(0));
  }

  /**
   * Clona un tablero bidimensional sin mutar el original.
   * @param {number[][]} board
   * @returns {number[][]}
   */
  function cloneBoard(board) {
    return board.map((row) => [...row]);
  }

  /**
   * Transpone filas y columnas de un tablero cuadrado.
   * @param {number[][]} board
   * @returns {number[][]}
   */
  function transposeBoard(board) {
    return board.map((_, colIndex) => board.map((row) => row[colIndex]));
  }

  /**
   * Invierte el orden de los elementos en cada fila.
   * @param {number[][]} board
   * @returns {number[][]}
   */
  function reverseBoardRows(board) {
    return board.map((row) => [...row].reverse());
  }

  /**
   * Compara si dos tableros tienen exactamente los mismos valores.
   * @param {number[][]} first
   * @param {number[][]} second
   * @returns {boolean}
   */
  function boardsEqual(first, second) {
    return first.every((row, rowIndex) =>
      row.every((value, colIndex) => value === second[rowIndex][colIndex])
    );
  }

  /**
   * Desplaza una fila hacia la izquierda y fusiona pares adyacentes iguales una sola vez.
   * @param {number[]} row
   * @returns {{ row: number[], gainedScore: number }}
   */
  function slideAndMergeRow(row) {
    const nonZero = row.filter((value) => value !== 0);
    const merged = [];
    let gainedScore = 0;

    for (let i = 0; i < nonZero.length; i += 1) {
      if (i + 1 < nonZero.length && nonZero[i] === nonZero[i + 1]) {
        const doubled = nonZero[i] * 2;
        merged.push(doubled);
        gainedScore += doubled;
        i += 1;
      } else {
        merged.push(nonZero[i]);
      }
    }

    while (merged.length < row.length) {
      merged.push(0);
    }

    return { row: merged, gainedScore };
  }

  /**
   * Tabla uniforme de transformaciones para reutilizar slideAndMergeRow en las 4 direcciones.
   */
  const DIRECTION_TRANSFORMS = {
    left: {
      toLeft: cloneBoard,
      fromLeft: (board) => board,
    },
    right: {
      toLeft: reverseBoardRows,
      fromLeft: reverseBoardRows,
    },
    up: {
      toLeft: transposeBoard,
      fromLeft: transposeBoard,
    },
    down: {
      toLeft: (board) => reverseBoardRows(transposeBoard(board)),
      fromLeft: (board) => transposeBoard(reverseBoardRows(board)),
    },
  };

  /**
   * Ejecuta un movimiento en la dirección indicada sobre el tablero.
   * @param {number[][]} board
   * @param {"left"|"right"|"up"|"down"} direction
   * @returns {{ board: number[][], moved: boolean, gainedScore: number }}
   */
  function moveBoard(board, direction) {
    const transform = DIRECTION_TRANSFORMS[direction];
    if (!transform) {
      throw new Error(`Dirección no soportada: ${String(direction)}`);
    }

    const normalized = transform.toLeft(board);
    let gainedScore = 0;

    const slid = normalized.map((row) => {
      const result = slideAndMergeRow(row);
      gainedScore += result.gainedScore;
      return result.row;
    });

    const nextBoard = transform.fromLeft(slid);
    const moved = !boardsEqual(board, nextBoard);

    return { board: nextBoard, moved, gainedScore };
  }

  /**
   * Obtiene todas las coordenadas vacías (valor 0) del tablero.
   * @param {number[][]} board
   * @returns {Array<{ row: number, col: number }>}
   */
  function getEmptyPositions(board) {
    const positions = [];

    for (let row = 0; row < board.length; row += 1) {
      for (let col = 0; col < board[row].length; col += 1) {
        if (board[row][col] === 0) {
          positions.push({ row, col });
        }
      }
    }

    return positions;
  }

  /**
   * Genera una ficha aleatoria (90% valor 2, 10% valor 4) en una celda libre.
   * @param {number[][]} board
   * @param {() => number} [randomFn]
   * @returns {{ board: number[][], spawnedPosition: { row: number, col: number, value: number } | null }}
   */
  function spawnRandomTile(board, randomFn = Math.random) {
    const emptyPositions = getEmptyPositions(board);
    if (emptyPositions.length === 0) {
      return { board: cloneBoard(board), spawnedPosition: null };
    }

    const chosenIndex = Math.floor(randomFn() * emptyPositions.length);
    const { row, col } = emptyPositions[chosenIndex];
    const value = randomFn() < 0.9 ? 2 : 4;

    const nextBoard = cloneBoard(board);
    nextBoard[row][col] = value;

    return {
      board: nextBoard,
      spawnedPosition: { row, col, value },
    };
  }

  /**
   * Comprueba si alguna ficha alcanzó o superó el valor objetivo.
   * @param {number[][]} board
   * @param {number} [targetValue]
   * @returns {boolean}
   */
  function hasTargetTile(board, targetValue = DEFAULT_TARGET_VALUE) {
    return board.some((row) => row.some((value) => value >= targetValue));
  }

  /**
   * Indica si existe al menos un movimiento válido (celda libre o par adyacente igual).
   * @param {number[][]} board
   * @returns {boolean}
   */
  function hasAvailableMoves(board) {
    const size = board.length;

    for (let row = 0; row < size; row += 1) {
      for (let col = 0; col < size; col += 1) {
        const current = board[row][col];
        if (current === 0) {
          return true;
        }
        if (col + 1 < size && current === board[row][col + 1]) {
          return true;
        }
        if (row + 1 < size && current === board[row + 1][col]) {
          return true;
        }
      }
    }

    return false;
  }

  /**
   * Crea el estado inicial de una partida con dos fichas aleatorias.
   * @param {number} [size]
   * @param {number} [targetValue]
   * @param {() => number} [randomFn]
   * @returns {{
   *   size: number,
   *   targetValue: number,
   *   board: number[][],
   *   score: number,
   *   won: boolean,
   *   status: "playing" | "won" | "lost"
   * }}
   */
  function createGameState(
    size = 4,
    targetValue = DEFAULT_TARGET_VALUE,
    randomFn = Math.random
  ) {
    let board = createEmptyBoard(size);
    board = spawnRandomTile(board, randomFn).board;
    board = spawnRandomTile(board, randomFn).board;

    return {
      size,
      targetValue,
      board,
      score: 0,
      won: false,
      status: "playing",
    };
  }

  /**
   * Avanza la partida aplicando una dirección y evaluando victoria o derrota.
   * @param {{
   *   size: number,
   *   targetValue: number,
   *   board: number[][],
   *   score: number,
   *   won: boolean,
   *   status: "playing" | "won" | "lost"
   * }} state
   * @param {"left"|"right"|"up"|"down"} direction
   * @param {{ continueAfterWin?: boolean, randomFn?: () => number }} [options]
   * @returns {{ state: typeof state, moved: boolean }}
   */
  function stepGame(
    state,
    direction,
    { continueAfterWin = false, randomFn = Math.random } = {}
  ) {
    if (
      state.status === "lost" ||
      (state.status === "won" && !continueAfterWin)
    ) {
      return { state, moved: false };
    }

    const { board: movedBoard, moved, gainedScore } = moveBoard(
      state.board,
      direction
    );

    if (!moved) {
      return { state, moved: false };
    }

    const { board: nextBoard } = spawnRandomTile(movedBoard, randomFn);
    const nextScore = state.score + gainedScore;
    const reachedTarget =
      state.won || hasTargetTile(nextBoard, state.targetValue);

    let nextStatus = "playing";
    if (!state.won && reachedTarget) {
      nextStatus = "won";
    } else if (!hasAvailableMoves(nextBoard)) {
      nextStatus = "lost";
    }

    return {
      moved: true,
      state: {
        ...state,
        board: nextBoard,
        score: nextScore,
        won: reachedTarget,
        status: nextStatus,
      },
    };
  }

  const api = {
    DEFAULT_TARGET_VALUE,
    createEmptyBoard,
    cloneBoard,
    transposeBoard,
    reverseBoardRows,
    boardsEqual,
    slideAndMergeRow,
    moveBoard,
    getEmptyPositions,
    spawnRandomTile,
    hasTargetTile,
    hasAvailableMoves,
    createGameState,
    stepGame,
  };

  namespace.gameEngine = api;

  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
})(globalThis);
