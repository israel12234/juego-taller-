/**
 * Gestión modular de gestos táctiles (swipe) para dispositivos móviles y tablets.
 */
((root) => {
  const namespace = (root.Game2048 = root.Game2048 || {});

  const DEFAULT_SWIPE_THRESHOLD = 30;

  /**
   * Resuelve la dirección dominante de un desplazamiento si supera el umbral mínimo.
   * @param {number} dx
   * @param {number} dy
   * @param {number} [threshold]
   * @returns {"left"|"right"|"up"|"down"|null}
   */
  function resolveSwipeDirection(
    dx,
    dy,
    threshold = DEFAULT_SWIPE_THRESHOLD
  ) {
    const absDx = Math.abs(dx);
    const absDy = Math.abs(dy);

    if (Math.max(absDx, absDy) < threshold) {
      return null;
    }

    if (absDx > absDy) {
      return dx > 0 ? "right" : "left";
    }

    return dy > 0 ? "down" : "up";
  }

  /**
   * Registra listeners touchstart/touchend/touchcancel sobre el tablero.
   * @param {HTMLElement} targetElement
   * @param {(direction: "left"|"right"|"up"|"down") => void} onSwipe
   * @param {{ threshold?: number }} [options]
   * @returns {() => void} Función para limpiar los listeners.
   */
  function bindTouchSwipe(
    targetElement,
    onSwipe,
    { threshold = DEFAULT_SWIPE_THRESHOLD } = {}
  ) {
    let startX = null;
    let startY = null;

    const resetTouch = () => {
      startX = null;
      startY = null;
    };

    const handleTouchStart = (event) => {
      if (event.touches.length !== 1) {
        resetTouch();
        return;
      }

      startX = event.touches[0].clientX;
      startY = event.touches[0].clientY;
    };

    const handleTouchEnd = (event) => {
      if (
        startX === null ||
        startY === null ||
        event.changedTouches.length === 0
      ) {
        resetTouch();
        return;
      }

      const endX = event.changedTouches[0].clientX;
      const endY = event.changedTouches[0].clientY;
      const direction = resolveSwipeDirection(
        endX - startX,
        endY - startY,
        threshold
      );

      resetTouch();

      if (direction) {
        onSwipe(direction);
      }
    };

    targetElement.addEventListener("touchstart", handleTouchStart, {
      passive: true,
    });
    targetElement.addEventListener("touchend", handleTouchEnd, {
      passive: true,
    });
    targetElement.addEventListener("touchcancel", resetTouch, {
      passive: true,
    });

    return () => {
      targetElement.removeEventListener("touchstart", handleTouchStart);
      targetElement.removeEventListener("touchend", handleTouchEnd);
      targetElement.removeEventListener("touchcancel", resetTouch);
    };
  }

  const api = {
    resolveSwipeDirection,
    bindTouchSwipe,
  };

  namespace.inputTouch = api;

  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
})(globalThis);
