/**
 * IRONBOUND: PROTOCOL ZERO
 * Tactical Input Manager (PC Keyboard/Mouse + Steam Deck Gamepad Polling)
 * Safe headless no-op when `typeof window === 'undefined'` (Node.js >= 20 ESM tests)
 */

const SQUAD_ORDER_BY_DIGIT = Object.freeze({
  Digit1: Object.freeze({ slot: 1, mode: 'FOLLOW', label: 'SQUAD FOLLOW' }),
  Digit2: Object.freeze({ slot: 2, mode: 'HOLD', label: 'HOLD SECTOR' }),
  Digit3: Object.freeze({ slot: 3, mode: 'ASSAULT', label: 'ASSAULT BREACH' }),
  Digit4: Object.freeze({ slot: 4, mode: 'FOCUS_TARGET', label: 'PAINT & FOCUS' })
});

function createHybridKeyMap() {
  const store = {};
  Object.defineProperties(store, {
    has: {
      value(code) {
        return Boolean(store[code]);
      },
      enumerable: false
    },
    get: {
      value(code) {
        return Boolean(store[code]);
      },
      enumerable: false
    },
    add: {
      value(code) {
        store[code] = true;
        return store;
      },
      enumerable: false
    },
    set: {
      value(code, active) {
        if (active) store[code] = true;
        else delete store[code];
        return store;
      },
      enumerable: false
    },
    delete: {
      value(code) {
        const existed = Boolean(store[code]);
        delete store[code];
        return existed;
      },
      enumerable: false
    },
    clear: {
      value() {
        for (const k of Object.keys(store)) {
          delete store[k];
        }
      },
      enumerable: false
    }
  });
  return store;
}

function normalizeCodeAliases(code) {
  if (!code) return [];
  if (code === 'Alt') return ['Alt', 'AltLeft', 'AltRight'];
  if (code === 'Shift') return ['Shift', 'ShiftLeft', 'ShiftRight'];
  if (code === 'Control') return ['Control', 'ControlLeft', 'ControlRight'];
  if (code.length === 1 && /[a-zA-Z]/.test(code)) {
    return [code, `Key${code.toUpperCase()}`];
  }
  if (code.length === 1 && /[1-9]/.test(code)) {
    return [code, `Digit${code}`];
  }
  return [code];
}

export class InputManager {
  constructor(canvas = null, targetWindow = typeof window !== 'undefined' ? window : null) {
    this.keys = createHybridKeyMap();
    this.mouse = {
      x: 0,
      y: 0,
      worldX: 0,
      worldY: 0,
      down: false,
      leftDown: false,
      rightDown: false,
      wheelDelta: 0,
      justClicked: false,
      justRightClicked: false
    };

    this._justPressed = new Set();
    this._manualFrameLifecycle = false;
    this._camera = { x: 0, y: 0, zoom: 1 };
    this._canvas = null;
    this._window = null;
    this._attached = false;
    this._listeners = null;

    if (canvas || targetWindow) {
      this.attach(canvas, targetWindow);
    }
  }

  /**
   * Attaches DOM keyboard & pointer listeners.
   * Safe no-op in Node.js headless test environments where `window` is undefined.
   */
  attach(canvas = null, targetWindow = typeof window !== 'undefined' ? window : null) {
    if (!targetWindow || typeof targetWindow.addEventListener !== 'function') {
      this._canvas = canvas || null;
      return this;
    }

    if (this._attached) {
      this.detach();
    }

    this._window = targetWindow;
    this._canvas = canvas || targetWindow.document?.querySelector?.('canvas') || null;

    const isTextInputFocused = (event) => {
      const el = event?.target;
      if (!el || !el.tagName) return false;
      const tag = String(el.tagName).toUpperCase();
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || Boolean(el.isContentEditable);
    };

    const onKeyDown = (e) => {
      if (isTextInputFocused(e)) {
        if (e.code === 'Escape' && typeof e.target.blur === 'function') {
          e.target.blur();
        }
        return;
      }

      const code = e.code || e.key;
      if (!code) return;

      // Prevent Tab / Alt from stealing browser focus during radial stratagem wheel hold
      if (code === 'Tab' || code === 'AltLeft' || code === 'AltRight' || code === 'Space') {
        if (typeof e.preventDefault === 'function') e.preventDefault();
      }

      if (!this.keys[code] && !e.repeat) {
        this._justPressed.add(code);
      }
      this.keys[code] = true;
    };

    const onKeyUp = (e) => {
      const code = e.code || e.key;
      if (!code) return;
      delete this.keys[code];
    };

    const updatePointerPosition = (e) => {
      if (this._canvas && typeof this._canvas.getBoundingClientRect === 'function') {
        const rect = this._canvas.getBoundingClientRect();
        const scaleX = rect.width > 0 ? (this._canvas.width || rect.width) / rect.width : 1;
        const scaleY = rect.height > 0 ? (this._canvas.height || rect.height) / rect.height : 1;
        this.mouse.x = (e.clientX - rect.left) * scaleX;
        this.mouse.y = (e.clientY - rect.top) * scaleY;
      } else {
        this.mouse.x = Number(e.clientX) || 0;
        this.mouse.y = Number(e.clientY) || 0;
      }
      this._recomputeWorldMouse();
    };

    const onMouseMove = (e) => {
      updatePointerPosition(e);
    };

    const onMouseDown = (e) => {
      if (isTextInputFocused(e)) return;
      updatePointerPosition(e);
      if (e.button === 0) {
        if (!this.mouse.down) this.mouse.justClicked = true;
        this.mouse.down = true;
        this.mouse.leftDown = true;
      } else if (e.button === 2) {
        if (!this.mouse.rightDown) this.mouse.justRightClicked = true;
        this.mouse.rightDown = true;
      }
    };

    const onMouseUp = (e) => {
      if (e.button === 0) {
        this.mouse.down = false;
        this.mouse.leftDown = false;
      } else if (e.button === 2) {
        this.mouse.rightDown = false;
      }
    };

    const onWheel = (e) => {
      this.mouse.wheelDelta += Number(e.deltaY) || 0;
    };

    const onContextMenu = (e) => {
      if (typeof e.preventDefault === 'function') e.preventDefault();
    };

    const onBlur = () => {
      this.resetState();
    };

    const mouseTarget = this._canvas || targetWindow;
    targetWindow.addEventListener('keydown', onKeyDown);
    targetWindow.addEventListener('keyup', onKeyUp);
    targetWindow.addEventListener('mouseup', onMouseUp);
    targetWindow.addEventListener('blur', onBlur);
    mouseTarget.addEventListener('mousemove', onMouseMove);
    mouseTarget.addEventListener('mousedown', onMouseDown);
    mouseTarget.addEventListener('wheel', onWheel, { passive: true });
    if (this._canvas) {
      this._canvas.addEventListener('contextmenu', onContextMenu);
    }

    this._listeners = {
      mouseTarget,
      onKeyDown,
      onKeyUp,
      onMouseMove,
      onMouseDown,
      onMouseUp,
      onWheel,
      onContextMenu,
      onBlur
    };
    this._attached = true;
    return this;
  }

  detach() {
    if (!this._attached || !this._window || !this._listeners) return;
    const L = this._listeners;
    this._window.removeEventListener('keydown', L.onKeyDown);
    this._window.removeEventListener('keyup', L.onKeyUp);
    this._window.removeEventListener('mouseup', L.onMouseUp);
    this._window.removeEventListener('blur', L.onBlur);
    L.mouseTarget.removeEventListener('mousemove', L.onMouseMove);
    L.mouseTarget.removeEventListener('mousedown', L.onMouseDown);
    L.mouseTarget.removeEventListener('wheel', L.onWheel);
    if (this._canvas) {
      this._canvas.removeEventListener('contextmenu', L.onContextMenu);
    }
    this._listeners = null;
    this._attached = false;
  }

  resetState() {
    this.keys.clear();
    this._justPressed.clear();
    this.mouse.down = false;
    this.mouse.leftDown = false;
    this.mouse.rightDown = false;
    this.mouse.justClicked = false;
    this.mouse.justRightClicked = false;
    this.mouse.wheelDelta = 0;
  }

  /**
   * Checks whether `code` is currently held down.
   */
  isDown(code) {
    const aliases = normalizeCodeAliases(code);
    for (let i = 0; i < aliases.length; i++) {
      if (this.keys[aliases[i]]) return true;
    }
    return false;
  }

  /**
   * Returns true on the single tick a key was freshly pressed.
   * Works both when `endFrame()`/`clearFrame()` is called per tick and when queried standalone.
   */
  justPressed(code) {
    const aliases = normalizeCodeAliases(code);
    for (let i = 0; i < aliases.length; i++) {
      const k = aliases[i];
      if (this._justPressed.has(k)) {
        if (!this._manualFrameLifecycle) {
          this._justPressed.delete(k);
        }
        return true;
      }
    }
    return false;
  }

  /**
   * Updates camera transform to project screen `mouse.x, mouse.y` into `mouse.worldX, mouse.worldY`.
   */
  updateWorldMouse(cameraX = 0, cameraY = 0, zoom = 1) {
    this._camera.x = Number(cameraX) || 0;
    this._camera.y = Number(cameraY) || 0;
    this._camera.zoom = Number(zoom) > 0 ? Number(zoom) : 1;
    this._recomputeWorldMouse();
    return this.mouse;
  }

  setCamera(cameraX = 0, cameraY = 0, zoom = 1) {
    return this.updateWorldMouse(cameraX, cameraY, zoom);
  }

  _recomputeWorldMouse() {
    const z = this._camera.zoom || 1;
    this.mouse.worldX = this._camera.x + this.mouse.x / z;
    this.mouse.worldY = this._camera.y + this.mouse.y / z;
  }

  /**
   * Normalized movement vector from WASD / Arrow keys (+ Steam Deck Gamepad left stick)
   * plus sprint hold status.
   */
  getMovementVector() {
    let moveX = 0;
    let moveY = 0;

    if (this.isDown('KeyW') || this.isDown('ArrowUp')) moveY -= 1;
    if (this.isDown('KeyS') || this.isDown('ArrowDown')) moveY += 1;
    if (this.isDown('KeyA') || this.isDown('ArrowLeft')) moveX -= 1;
    if (this.isDown('KeyD') || this.isDown('ArrowRight')) moveX += 1;

    let sprinting = this.isDown('ShiftLeft') || this.isDown('ShiftRight') || this.isDown('Shift');

    // Steam Deck / XInput Gamepad left-stick & L3 sprint support
    const gp = this._pollGamepad();
    if (gp && moveX === 0 && moveY === 0) {
      const lx = gp.axes?.[0] || 0;
      const ly = gp.axes?.[1] || 0;
      if (Math.hypot(lx, ly) > 0.18) {
        moveX = lx;
        moveY = ly;
      }
      if (gp.buttons?.[10]?.pressed) {
        sprinting = true;
      }
    }

    const mag = Math.hypot(moveX, moveY);
    if (mag > 1) {
      moveX /= mag;
      moveY /= mag;
    }

    return { x: moveX, y: moveY, sprinting };
  }

  /** Radial Overwatch Stratagem Wheel hold (`Tab` or `Alt`) */
  get stratagemWheelHeld() {
    return this.isDown('Tab') || this.isDown('Alt');
  }

  isStratagemWheelHeld() {
    return this.stratagemWheelHeld;
  }

  /** Push-to-Talk (`KeyT`) */
  get pushToTalkHeld() {
    return this.isDown('KeyT');
  }

  isPushToTalkHeld() {
    return this.pushToTalkHeld;
  }

  /** Mech Embark / Disembark / Orbital Call-In (`KeyV`) */
  isMechActionPressed() {
    return this.justPressed('KeyV');
  }

  /** Exo-Rig 90-99% Redline Active Coolant Purge / Reload (`KeyR`) */
  isCoolantPurgePressed() {
    return this.justPressed('KeyR');
  }

  /** Role Abilities: Tactical (`KeyQ`), Signature (`KeyE`), Ultimate (`KeyF` or `KeyX`) */
  pollAbilitySlot() {
    if (this.justPressed('KeyQ')) return 'q';
    if (this.justPressed('KeyE')) return 'e';
    if (this.justPressed('KeyF') || this.justPressed('KeyX')) return 'ultimate';
    return null;
  }

  /** Squad Tactical Orders (`Digit1`..`Digit4`) */
  pollSquadOrder() {
    for (const code of ['Digit1', 'Digit2', 'Digit3', 'Digit4']) {
      if (this.justPressed(code)) {
        return SQUAD_ORDER_BY_DIGIT[code];
      }
    }
    return null;
  }

  /**
   * Clears per-frame edge-triggered states when called at the end of a game loop tick.
   */
  endFrame() {
    this._manualFrameLifecycle = true;
    this._justPressed.clear();
    this.mouse.justClicked = false;
    this.mouse.justRightClicked = false;
    this.mouse.wheelDelta = 0;
  }

  clearFrame() {
    this.endFrame();
  }

  /**
   * Programmatic input helpers for automated Node.js / headless verification tests.
   */
  simulateKeyDown(code) {
    if (!this.keys[code]) {
      this._justPressed.add(code);
    }
    this.keys[code] = true;
  }

  simulateKeyUp(code) {
    delete this.keys[code];
  }

  setMouseState(partial = {}) {
    Object.assign(this.mouse, partial);
    if ('x' in partial || 'y' in partial) {
      this._recomputeWorldMouse();
    }
  }

  _pollGamepad() {
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
      return null;
    }
    try {
      const pads = navigator.getGamepads();
      if (!pads) return null;
      for (let i = 0; i < pads.length; i++) {
        if (pads[i] && pads[i].connected) return pads[i];
      }
    } catch {
      return null;
    }
    return null;
  }
}
