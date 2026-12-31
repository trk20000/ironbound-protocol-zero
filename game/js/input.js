/**
 * IRONBOUND: PROTOCOL ZERO (v2.0 Top-5 Global Tier Expansion)
 * Tactical Input Manager (PC Keyboard/Mouse + Full Twin-Stick Steam Deck Gamepad Polling,
 * 0.18s Flick-Release Radial Wheel Vector Solver, Contraband Swap [G], Omega Wager [B] & Sub-Gadget Cycle [C]/[Alt+E])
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

    // v2.0 Twin-Stick Gamepad & Flick-Release Radial Wheel state
    this.gamepad = {
      connected: false,
      aimX: 0,
      aimY: 0,
      aimAngle: null,
      aimActive: false,
      rtDown: false,
      ltDown: false
    };

    this._radialAnchor = { active: false, startX: 0, startY: 0, lastSector: -1, justReleasedSector: -1 };
    this._mockGamepad = null;
    this.lookDeltaX = 0;
    this.lookDeltaY = 0;
    this.pitch = 0.04;
    this.pointerLocked = false;
    this._lastClientX = null;
    this._lastClientY = null;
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

      if (code === 'Tab' || code === 'AltLeft' || code === 'AltRight' || code === 'Space') {
        if (typeof e.preventDefault === 'function') e.preventDefault();
      }

      const wasWheelHeld = this.stratagemWheelHeld;
      if (!this.keys[code] && !e.repeat) {
        if ((code === 'KeyE') && (e.altKey || this.isDown('Alt'))) {
          this._justPressed.add('Alt+KeyE');
        } else {
          this._justPressed.add(code);
        }
      }
      this.keys[code] = true;

      if (!wasWheelHeld && this.stratagemWheelHeld) {
        this._beginRadialHold();
      }
    };

    const onKeyUp = (e) => {
      const code = e.code || e.key;
      if (!code) return;
      const wasWheelHeld = this.stratagemWheelHeld;
      delete this.keys[code];
      if (wasWheelHeld && !this.stratagemWheelHeld) {
        this._endRadialHold();
      }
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
      this.gamepad.aimActive = false;
      this._recomputeWorldMouse();
    };

    const onMouseMove = (e) => {
      updatePointerPosition(e);
      const isLocked = Boolean(
        this._window?.document?.pointerLockElement &&
        this._window.document.pointerLockElement === this._canvas
      );
      this.pointerLocked = isLocked;
      if (isLocked) {
        this.lookDeltaX += Number(e.movementX) || 0;
        this.lookDeltaY += Number(e.movementY) || 0;
      } else if (typeof e.clientX === 'number') {
        if (this._lastClientX !== null) {
          const dx = e.clientX - this._lastClientX;
          const dy = e.clientY - this._lastClientY;
          if (Math.abs(dx) < 120) this.lookDeltaX += dx * 0.72;
          if (Math.abs(dy) < 120) this.lookDeltaY += dy * 0.55;
        }
        this._lastClientX = e.clientX;
        this._lastClientY = e.clientY;
      }
    };

    const onMouseDown = (e) => {
      if (isTextInputFocused(e)) return;
      updatePointerPosition(e);
      if (e.button === 0) {
        if (
          this._canvas &&
          typeof this._canvas.requestPointerLock === 'function' &&
          this._window?.document?.pointerLockElement !== this._canvas
        ) {
          try {
            const p = this._canvas.requestPointerLock();
            if (p && typeof p.catch === 'function') p.catch(() => {});
          } catch (_err) {}
        }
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
    this.gamepad.rtDown = false;
    this.gamepad.ltDown = false;
    this._radialAnchor.active = false;
    this.lookDeltaX = 0;
    this.lookDeltaY = 0;
    this._lastClientX = null;
    this._lastClientY = null;
  }

  consumeLookDelta() {
    const dx = this.lookDeltaX;
    const dy = this.lookDeltaY;
    this.lookDeltaX = 0;
    this.lookDeltaY = 0;
    this.pitch = Math.max(-0.34, Math.min(0.28, this.pitch - dy * 0.002));
    return { dx, dy, pitch: this.pitch };
  }

  isDown(code) {
    const aliases = normalizeCodeAliases(code);
    for (let i = 0; i < aliases.length; i++) {
      if (this.keys[aliases[i]]) return true;
    }
    return false;
  }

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

  updateWorldMouse(cameraX = 0, cameraY = 0, zoom = 1) {
    this._camera.x = Number(cameraX) || 0;
    this._camera.y = Number(cameraY) || 0;
    this._camera.zoom = Number(zoom) > 0 ? Number(zoom) : 1;
    this._syncGamepadRightStickAndTriggers();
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
   * Polls Right-Stick Twin-Stick Aiming (`axes[2..3]`) + `RT` Trigger Firing (`buttons[7]`).
   * Projects aim cursor around `originScreenX, originScreenY` (defaults to canvas center)
   * and syncs `gamepad.rtDown` / `isFiringHeld()`.
   */
  pollGamepadAimAndFire(originScreenX = null, originScreenY = null, aimRadiusPx = 210) {
    const gp = this._pollGamepad();
    if (!gp) {
      this.gamepad.connected = false;
      this.gamepad.rtDown = false;
      this.gamepad.ltDown = false;
      return this.gamepad;
    }

    this.gamepad.connected = true;
    const rx = Number(gp.axes?.[2]) || 0;
    const ry = Number(gp.axes?.[3]) || 0;
    const rMag = Math.hypot(rx, ry);

    if (rMag > 0.18) {
      this.gamepad.aimX = rx;
      this.gamepad.aimY = ry;
      this.gamepad.aimAngle = Math.atan2(ry, rx);
      this.gamepad.aimActive = true;

      const cx =
        originScreenX !== null
          ? originScreenX
          : (this._canvas?.width || 1280) * 0.5;
      const cy =
        originScreenY !== null
          ? originScreenY
          : (this._canvas?.height || 720) * 0.5;
      const clampedMag = Math.min(1, rMag);
      this.mouse.x = cx + (rx / rMag) * aimRadiusPx * clampedMag;
      this.mouse.y = cy + (ry / rMag) * aimRadiusPx * clampedMag;
      this._recomputeWorldMouse();
    } else {
      this.gamepad.aimX = 0;
      this.gamepad.aimY = 0;
    }

    const rtBtn = gp.buttons?.[7];
    const ltBtn = gp.buttons?.[6];
    const rtPressed = Boolean(rtBtn?.pressed || (Number(rtBtn?.value) || 0) > 0.35);
    const ltPressed = Boolean(ltBtn?.pressed || (Number(ltBtn?.value) || 0) > 0.35);

    this.gamepad.rtDown = rtPressed;
    this.gamepad.ltDown = ltPressed;
    return this.gamepad;
  }

  _syncGamepadRightStickAndTriggers() {
    this.pollGamepadAimAndFire();
  }

  /**
   * True when either Left Mouse Button or Gamepad `RT` (`buttons[7]`) is held.
   */
  get firingHeld() {
    this._syncGamepadRightStickAndTriggers();
    return Boolean(this.mouse.down || this.gamepad.rtDown);
  }

  isFiringHeld() {
    return this.firingHeld;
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

    const gp = this._pollGamepad();
    if (gp) {
      this._syncGamepadRightStickAndTriggers();
      if (moveX === 0 && moveY === 0) {
        const lx = Number(gp.axes?.[0]) || 0;
        const ly = Number(gp.axes?.[1]) || 0;
        if (Math.hypot(lx, ly) > 0.18) {
          moveX = lx;
          moveY = ly;
        }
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

  _beginRadialHold() {
    this._radialAnchor.active = true;
    this._radialAnchor.startX = this.mouse.x;
    this._radialAnchor.startY = this.mouse.y;
    this._radialAnchor.lastSector = -1;
  }

  _endRadialHold(sectorCount = 4) {
    const flick = this.getRadialFlickSector(sectorCount);
    this._radialAnchor.justReleasedSector = flick.sectorIndex;
    this._radialAnchor.active = false;
  }

  /**
   * Computes the 0.18s Flick-Release Radial Wheel vector angle & sector index (`0 .. sectorCount-1`, or `-1` in deadzone).
   * Sector 0 = Right/East (`0 rad`), proceeding clockwise (or 4-quadrant Up/Right/Down/Left if `quadrantOffset` used).
   */
  getRadialFlickSector(sectorCount = 4, centerX = null, centerY = null, deadzonePx = 22) {
    const count = Math.max(2, Number(sectorCount) || 4);

    // Prefer right-stick deflection if gamepad right-stick is active
    this._syncGamepadRightStickAndTriggers();
    let dx = 0;
    let dy = 0;
    if (Math.hypot(this.gamepad.aimX, this.gamepad.aimY) > 0.28) {
      dx = this.gamepad.aimX * 100;
      dy = this.gamepad.aimY * 100;
    } else {
      const ox =
        centerX !== null
          ? Number(centerX)
          : this._radialAnchor.active
            ? this._radialAnchor.startX
            : (this._canvas?.width || 1280) * 0.5;
      const oy =
        centerY !== null
          ? Number(centerY)
          : this._radialAnchor.active
            ? this._radialAnchor.startY
            : (this._canvas?.height || 720) * 0.5;
      dx = this.mouse.x - ox;
      dy = this.mouse.y - oy;
    }

    const distancePx = Math.hypot(dx, dy);
    if (distancePx < deadzonePx) {
      return {
        active: this.stratagemWheelHeld,
        sectorIndex: -1,
        angleRad: 0,
        angleDeg: 0,
        distancePx
      };
    }

    // Angle normalized so Sector 0 is Top (-PI/2), proceeding clockwise (0=Top, 1=Right, 2=Bottom, 3=Left for 4 sectors)
    const angleRad = Math.atan2(dy, dx);
    const sliceRad = (Math.PI * 2) / count;
    const shifted = (angleRad + Math.PI * 0.5 + sliceRad * 0.5 + Math.PI * 4) % (Math.PI * 2);
    const sectorIndex = Math.floor(shifted / sliceRad) % count;
    const angleDeg = Number(((angleRad * 180) / Math.PI).toFixed(1));

    this._radialAnchor.lastSector = sectorIndex;
    return {
      active: this.stratagemWheelHeld,
      sectorIndex,
      angleRad,
      angleDeg,
      distancePx
    };
  }

  /**
   * Consumes the flicked radial sector index (`0..sectorCount-1`) on the exact tick `[Tab]`/`[Alt]` was released (`-1` if none).
   */
  consumeRadialFlickRelease() {
    const s = this._radialAnchor.justReleasedSector;
    this._radialAnchor.justReleasedSector = -1;
    return s;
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

  /** `[G]` Equip / Swap / Pick-Up Lootable Temporary Contraband Prototype Weapon */
  isContrabandActionPressed() {
    return this.justPressed('KeyG');
  }

  /** `[B]` Trigger Phase 3 Double-or-Nothing Protocol Omega Extraction Wager */
  isOmegaWagerPressed() {
    return this.justPressed('KeyB');
  }

  /** `[C]` or `[Alt+E]` Cycle Engineer / Commander Sub-Gadget */
  isCycleSubGadgetPressed() {
    return this.justPressed('KeyC') || this.justPressed('Alt+KeyE');
  }

  /** Role Abilities: Tactical (`KeyQ`), Signature (`KeyE`), Ultimate (`KeyF` or `KeyX`) */
  pollAbilitySlot() {
    if (this.justPressed('KeyQ')) return 'q';
    if (!this.isDown('Alt') && this.justPressed('KeyE')) return 'e';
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

  endFrame() {
    this._manualFrameLifecycle = true;
    this._justPressed.clear();
    this.mouse.justClicked = false;
    this.mouse.justRightClicked = false;
    this.mouse.wheelDelta = 0;
    this._radialAnchor.justReleasedSector = -1;
  }

  clearFrame() {
    this.endFrame();
  }

  /**
   * Programmatic input helpers for automated Node.js / headless verification tests.
   */
  simulateKeyDown(code) {
    const wasWheel = this.stratagemWheelHeld;
    if (!this.keys[code]) {
      if (code === 'KeyE' && this.isDown('Alt')) {
        this._justPressed.add('Alt+KeyE');
      } else {
        this._justPressed.add(code);
      }
    }
    this.keys[code] = true;
    if (!wasWheel && this.stratagemWheelHeld) {
      this._beginRadialHold();
    }
  }

  simulateKeyUp(code) {
    const wasWheel = this.stratagemWheelHeld;
    delete this.keys[code];
    if (wasWheel && !this.stratagemWheelHeld) {
      this._endRadialHold();
    }
  }

  setMouseState(partial = {}) {
    Object.assign(this.mouse, partial);
    if ('x' in partial || 'y' in partial) {
      this._recomputeWorldMouse();
    }
  }

  setMockGamepad(gamepadState = null) {
    this._mockGamepad = gamepadState;
    this._syncGamepadRightStickAndTriggers();
  }

  _pollGamepad() {
    if (this._mockGamepad && this._mockGamepad.connected !== false) {
      return this._mockGamepad;
    }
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
