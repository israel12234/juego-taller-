/**
 * Punto de entrada modular del juego 2048.
 * Compatible tanto con servidores HTTP como con apertura directa (file://).
 */
((root) => {
  const { gameEngine, inputTouch, storage } = root.Game2048 || {};
  if (!gameEngine || !inputTouch || !storage) {
    return;
  }

  const { createGameState, stepGame } = gameEngine;
  const { bindTouchSwipe } = inputTouch;
  const { loadBestScore, saveBestScore } = storage;

  const DEFAULT_GRID_SIZE = 4;
  const SUPPORTED_GRID_SIZES = [4, 5];

  const KEY_TO_DIRECTION = {
    ArrowLeft: "left",
    KeyA: "left",
    ArrowRight: "right",
    KeyD: "right",
    ArrowUp: "up",
    KeyW: "up",
    ArrowDown: "down",
    KeyS: "down",
  };

  /**
   * Normaliza el tamaño del tablero a los valores soportados.
   * @param {number|string} rawSize
   * @returns {number}
   */
  function parseGridSize(rawSize) {
    const parsed = Number.parseInt(String(rawSize), 10);
    return SUPPORTED_GRID_SIZES.includes(parsed) ? parsed : DEFAULT_GRID_SIZE;
  }

  /**
   * Construye el mensaje de estado accesible para la barra de controles.
   * @param {"playing"|"won"|"lost"} status
   * @param {number} size
   * @returns {string}
   */
  function getStatusMessage(status, size) {
    if (status === "won") {
      return "¡Alcanzaste 2048! Puedes seguir jugando o empezar una nueva partida.";
    }
    if (status === "lost") {
      return "Sin movimientos disponibles. Pulsa Nueva partida o R para reintentar.";
    }
    return `Partida activa (${size} × ${size}). Usa flechas, WASD, botones o desliza.`;
  }

  /**
   * Sincroniza el overlay de fin de partida y sus botones de acción.
   * @param {{
   *   overlayElement: HTMLElement,
   *   overlayTitleElement: HTMLElement,
   *   overlayMessageElement: HTMLElement,
   *   continueButton: HTMLButtonElement
   * }} elements
   * @param {"playing"|"won"|"lost"} status
   * @param {number} score
   */
  function renderOverlay(
    {
      overlayElement,
      overlayTitleElement,
      overlayMessageElement,
      continueButton,
    },
    status,
    score
  ) {
    overlayElement.classList.remove("board-overlay--won", "board-overlay--lost");

    if (status === "playing") {
      overlayElement.hidden = true;
      continueButton.hidden = true;
      overlayTitleElement.textContent = "";
      overlayMessageElement.textContent = "";
      return;
    }

    overlayElement.hidden = false;

    if (status === "won") {
      overlayElement.classList.add("board-overlay--won");
      overlayTitleElement.textContent = "¡2048 alcanzado!";
      overlayMessageElement.textContent = `Victoria con ${score} puntos.`;
      continueButton.hidden = false;
      return;
    }

    overlayElement.classList.add("board-overlay--lost");
    overlayTitleElement.textContent = "Fin de la partida";
    overlayMessageElement.textContent = `Puntuación final: ${score} puntos.`;
    continueButton.hidden = true;
  }

  /**
   * Renderiza el tablero, puntuaciones, récord y overlay en el DOM.
   * @param {{
   *   boardElement: HTMLElement,
   *   scoreElement: HTMLElement,
   *   bestScoreElement: HTMLElement,
   *   statusElement: HTMLElement,
   *   overlayElement: HTMLElement,
   *   overlayTitleElement: HTMLElement,
   *   overlayMessageElement: HTMLElement,
   *   continueButton: HTMLButtonElement
   * }} elements
   * @param {ReturnType<typeof createGameState>} gameState
   * @param {number} bestScore
   */
  function renderGame(elements, gameState, bestScore) {
    const { boardElement, scoreElement, bestScoreElement, statusElement } =
      elements;
    const fragment = document.createDocumentFragment();

    boardElement.style.setProperty("--grid-size", String(gameState.size));
    boardElement.dataset.size = String(gameState.size);
    boardElement.setAttribute("aria-rowcount", String(gameState.size));
    boardElement.setAttribute("aria-colcount", String(gameState.size));

    gameState.board.forEach((row, rowIndex) => {
      row.forEach((value, colIndex) => {
        const cell = document.createElement("div");
        cell.className = "board-cell";
        cell.setAttribute("role", "gridcell");
        cell.dataset.row = String(rowIndex);
        cell.dataset.col = String(colIndex);
        cell.dataset.value = String(value);

        if (value > 2048) {
          cell.dataset.tier = "super";
        }

        cell.textContent = value > 0 ? String(value) : "";
        cell.setAttribute(
          "aria-label",
          value > 0 ? `Ficha ${value}` : "Celda vacía"
        );
        fragment.appendChild(cell);
      });
    });

    boardElement.replaceChildren(fragment);
    scoreElement.textContent = String(gameState.score);
    bestScoreElement.textContent = String(bestScore);
    statusElement.textContent = getStatusMessage(
      gameState.status,
      gameState.size
    );
    renderOverlay(elements, gameState.status, gameState.score);
  }

  /**
   * Resalta visualmente el botón direccional asociado a una dirección.
   * @param {HTMLElement} dpadElement
   * @param {"left"|"right"|"up"|"down"} direction
   * @param {boolean} active
   */
  function setDirectionButtonActive(dpadElement, direction, active) {
    const button = dpadElement.querySelector(`[data-direction="${direction}"]`);
    if (button) {
      button.classList.toggle("is-active", active);
    }
  }

  /**
   * Conecta controles de computadora (teclado y cruceta), gestos táctiles,
   * cambio de tamaño, reinicio y botones del overlay.
   * @param {{
   *   boardElement: HTMLElement,
   *   boardFrameElement: HTMLElement,
   *   dpadElement: HTMLElement,
   *   scoreElement: HTMLElement,
   *   bestScoreElement: HTMLElement,
   *   sizeSelect: HTMLSelectElement,
   *   newGameButton: HTMLButtonElement,
   *   continueButton: HTMLButtonElement,
   *   retryButton: HTMLButtonElement,
   *   statusElement: HTMLElement,
   *   overlayElement: HTMLElement,
   *   overlayTitleElement: HTMLElement,
   *   overlayMessageElement: HTMLElement
   * }} elements
   */
  function bindGameControls(elements) {
    const initialSize = parseGridSize(elements.sizeSelect.value);
    let gameState = createGameState(initialSize);
    let bestScore = loadBestScore(initialSize);
    let continueAfterWin = false;

    renderGame(elements, gameState, bestScore);

    const applyMove = (direction) => {
      const { state, moved } = stepGame(gameState, direction, {
        continueAfterWin,
      });
      if (!moved) {
        return;
      }

      gameState = state;
      bestScore = saveBestScore(gameState.size, gameState.score);
      renderGame(elements, gameState, bestScore);
    };

    const startNewGame = () => {
      const nextSize = parseGridSize(elements.sizeSelect.value);
      gameState = createGameState(nextSize);
      bestScore = loadBestScore(nextSize);
      continueAfterWin = false;
      renderGame(elements, gameState, bestScore);
    };

    const handleContinueAfterWin = () => {
      continueAfterWin = true;
      gameState = { ...gameState, status: "playing" };
      renderGame(elements, gameState, bestScore);
    };

    elements.sizeSelect.addEventListener("change", () => {
      startNewGame();
      elements.sizeSelect.blur();
    });
    elements.newGameButton.addEventListener("click", startNewGame);
    elements.retryButton.addEventListener("click", startNewGame);
    elements.continueButton.addEventListener("click", handleContinueAfterWin);

    elements.dpadElement.addEventListener("click", (event) => {
      const button = event.target.closest("[data-direction]");
      if (!button) {
        return;
      }

      const { direction } = button.dataset;
      if (direction) {
        applyMove(direction);
      }
    });

    window.addEventListener("keydown", (event) => {
      if (event.ctrlKey || event.metaKey || event.altKey) {
        return;
      }

      if (event.code === "KeyR" && event.target?.tagName !== "SELECT") {
        event.preventDefault();
        startNewGame();
        return;
      }

      const direction = KEY_TO_DIRECTION[event.code];
      if (!direction) {
        return;
      }

      event.preventDefault();
      setDirectionButtonActive(elements.dpadElement, direction, true);
      applyMove(direction);
    });

    window.addEventListener("keyup", (event) => {
      const direction = KEY_TO_DIRECTION[event.code];
      if (direction) {
        setDirectionButtonActive(elements.dpadElement, direction, false);
      }
    });

    window.addEventListener("blur", () => {
      Object.values(KEY_TO_DIRECTION).forEach((direction) => {
        setDirectionButtonActive(elements.dpadElement, direction, false);
      });
    });

    bindTouchSwipe(elements.boardFrameElement, applyMove);
  }

  /**
   * Inicializa la aplicación validando todos los nodos requeridos del DOM.
   */
  function initApp() {
    const boardElement = document.getElementById("game-board");
    const boardFrameElement = boardElement?.closest(".board-frame");
    const dpadElement = document.getElementById("directional-pad");
    const scoreElement = document.getElementById("score-value");
    const bestScoreElement = document.getElementById("best-score-value");
    const sizeSelect = document.getElementById("grid-size-select");
    const newGameButton = document.getElementById("new-game-btn");
    const continueButton = document.getElementById("continue-btn");
    const retryButton = document.getElementById("retry-btn");
    const statusElement = document.getElementById("game-status");
    const overlayElement = document.getElementById("game-overlay");
    const overlayTitleElement = document.getElementById("overlay-title");
    const overlayMessageElement = document.getElementById("overlay-message");

    if (
      !boardElement ||
      !boardFrameElement ||
      !dpadElement ||
      !scoreElement ||
      !bestScoreElement ||
      !sizeSelect ||
      !newGameButton ||
      !continueButton ||
      !retryButton ||
      !statusElement ||
      !overlayElement ||
      !overlayTitleElement ||
      !overlayMessageElement
    ) {
      return;
    }

    bindGameControls({
      boardElement,
      boardFrameElement,
      dpadElement,
      scoreElement,
      bestScoreElement,
      sizeSelect,
      newGameButton,
      continueButton,
      retryButton,
      statusElement,
      overlayElement,
      overlayTitleElement,
      overlayMessageElement,
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initApp);
  } else {
    initApp();
  }
})(globalThis);
