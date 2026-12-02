/**
 * Persistencia segura de puntuaciones máximas en localStorage por tamaño de tablero.
 */
((root) => {
  const namespace = (root.Game2048 = root.Game2048 || {});

  const BEST_SCORE_PREFIX = "game_2048_best_score_";

  /**
   * Construye la clave de almacenamiento asociada al tamaño del tablero.
   * @param {number} gridSize
   * @returns {string}
   */
  function getBestScoreKey(gridSize) {
    return `${BEST_SCORE_PREFIX}${gridSize}`;
  }

  /**
   * Recupera el récord guardado para el tamaño indicado.
   * Retorna 0 si no existe o si localStorage no está disponible.
   * @param {number} gridSize
   * @param {Storage} [storage]
   * @returns {number}
   */
  function loadBestScore(gridSize, storage = globalThis.localStorage) {
    try {
      const raw = storage?.getItem(getBestScoreKey(gridSize));
      if (!raw) {
        return 0;
      }
      const parsed = Number.parseInt(raw, 10);
      return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
    } catch {
      return 0;
    }
  }

  /**
   * Guarda un nuevo récord solo si supera el valor almacenado previamente.
   * @param {number} gridSize
   * @param {number} score
   * @param {Storage} [storage]
   * @returns {number} Récord actualizado vigente.
   */
  function saveBestScore(
    gridSize,
    score,
    storage = globalThis.localStorage
  ) {
    const currentBest = loadBestScore(gridSize, storage);
    const nextBest = Math.max(currentBest, Math.max(0, Math.floor(score)));

    if (nextBest > currentBest) {
      try {
        storage?.setItem(getBestScoreKey(gridSize), String(nextBest));
      } catch {
        // Ignora fallos de cuota o modo privado sin interrumpir la partida.
      }
    }

    return nextBest;
  }

  const api = {
    getBestScoreKey,
    loadBestScore,
    saveBestScore,
  };

  namespace.storage = api;

  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
})(globalThis);
