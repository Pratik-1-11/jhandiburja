/**
 * ShakeController — gesture energy detector for Jhandi Burja.
 * Tap or shake the SHAKE button / drag the table to build energy;
 * crossing the threshold invokes options.onShake() (wired to rollDice()).
 * Uses Pointer Events (mouse/touch/pen) with pointer capture; falls back
 * to a DeviceMotion listener when available and enabled.
 */
class ShakeController {
  constructor(options) {
    options = options || {};
    this.btn = options.btn || null;
    this.dragTarget = options.dragTarget || null;
    this.onShake = options.onShake || function () {};
    this.onEnergy = options.onEnergy || function () {};
    this.threshold = options.threshold || 2.4;
    this.decay = options.decay || 0.9;
    this.cooldownMs = options.cooldownMs || 700;

    this.enabled = false;
    this.energy = 0;
    this.pointerDown = false;
    this.pointerId = null;
    this.lastX = 0;
    this.lastY = 0;
    this.lastMove = 0;
    this.tapStart = 0;
    this.tapMoved = false;
    this.cooldownUntil = 0;
    this._raf = null;
    this._motionOn = false;
    this._motionAccel = 0;

    this._down = this._down.bind(this);
    this._move = this._move.bind(this);
    this._up = this._up.bind(this);
    this._loop = this._loop.bind(this);
  }

  start() {
    if (this._raf) return;
    this.enabled = true;
    this.energy = 0;
    if (this.btn) {
      this.btn.addEventListener('pointerdown', this._down);
      this.btn.addEventListener('pointermove', this._move);
      this.btn.addEventListener('pointerup', this._up);
      this.btn.addEventListener('pointercancel', this._up);
      this.btn.style.touchAction = 'none';
    }
    if (this.dragTarget) {
      this.dragTarget.addEventListener('pointerdown', this._down);
      this.dragTarget.addEventListener('pointermove', this._move);
      this.dragTarget.addEventListener('pointerup', this._up);
      this.dragTarget.addEventListener('pointercancel', this._up);
      this.dragTarget.style.touchAction = 'none';
    }
    this._raf = requestAnimationFrame(this._loop);
  }

  stop() {
    this.enabled = false;
    this.energy = 0;
    if (this.btn) {
      this.btn.removeEventListener('pointerdown', this._down);
      this.btn.removeEventListener('pointermove', this._move);
      this.btn.removeEventListener('pointerup', this._up);
      this.btn.removeEventListener('pointercancel', this._up);
    }
    if (this.dragTarget) {
      this.dragTarget.removeEventListener('pointerdown', this._down);
      this.dragTarget.removeEventListener('pointermove', this._move);
      this.dragTarget.removeEventListener('pointerup', this._up);
      this.dragTarget.removeEventListener('pointercancel', this._up);
    }
    if (this._raf) {
      cancelAnimationFrame(this._raf);
      this._raf = null;
    }
    this._motionOff();
  }

  setEnabled(value) {
    this.enabled = !!value;
    if (!this.enabled) this.energy = 0;
  }

  setDisabled(value) {
    this.setEnabled(!value);
  }

  addEnergy(amount, now) {
    if (!this.enabled) return;
    now = now || performance.now();
    if (now < this.cooldownUntil) return;
    this.energy += amount;
    if (this.energy >= this.threshold) {
      this._fire(now);
    }
  }

  _down(e) {
    if (!this.enabled) return;
    if (this.pointerDown) return;
    this.pointerDown = true;
    this.pointerId = e.pointerId;
    this.lastX = e.clientX;
    this.lastY = e.clientY;
    this.lastMove = performance.now();
    this.tapStart = this.lastMove;
    this.tapMoved = false;
    const el = e.currentTarget;
    try {
      el.setPointerCapture(e.pointerId);
    } catch (err) {}
    if (e.preventDefault) e.preventDefault();
  }

  _move(e) {
    if (!this.enabled || !this.pointerDown || e.pointerId !== this.pointerId) return;
    const now = performance.now();
    const dx = e.clientX - this.lastX;
    const dy = e.clientY - this.lastY;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const dt = Math.max(1, now - this.lastMove);
    const speed = dist / dt;
    this.lastX = e.clientX;
    this.lastY = e.clientY;
    this.lastMove = now;
    if (dist > 4) this.tapMoved = true;
    if (dist < 1) return;
    this.addEnergy(0.55 + speed * 0.02, now);
  }

  _up(e) {
    if (e.pointerId !== this.pointerId) return;
    const now = performance.now();
    this.pointerDown = false;
    this.pointerId = null;
    if (this.enabled && now >= this.cooldownUntil) {
      const held = now - this.tapStart;
      if (!this.tapMoved && held < 400) {
        this._fire(now);
      } else if (this.energy >= this.threshold) {
        this._fire(now);
      }
    }
    this.energy = 0;
    this.tapMoved = false;
    const el = e.currentTarget;
    try {
      el.releasePointerCapture(e.pointerId);
    } catch (err) {}
  }

  _fire(now) {
    this.cooldownUntil = now + this.cooldownMs;
    this.energy = 0;
    this.onShake();
  }

  _loop(now) {
    if (this.energy > 0.001) {
      this.energy *= this.decay;
      if (this.energy < 0.01) this.energy = 0;
    }
    if (this._motionOn) {
      this.addEnergy(Math.abs(this._motionAccel) * 0.06, now);
    }
    this.onEnergy(Math.min(1, this.energy / this.threshold));
    this._raf = requestAnimationFrame(this._loop);
  }

  enableDeviceMotion() {
    if (this._motionOn) return;
    if (typeof DeviceMotionEvent === 'undefined') return;
    this._motionOn = true;
    const handler = (e) => {
      const a = e.accelerationIncludingGravity;
      if (!a) return;
      this._motionAccel = Math.sqrt(a.x * a.x + a.y * a.y + a.z * a.z) - 9.8;
    };
    window.addEventListener('devicemotion', handler);
    this._motionHandler = handler;
  }

  _motionOff() {
    if (!this._motionOn) return;
    window.removeEventListener('devicemotion', this._motionHandler);
    this._motionOn = false;
    this._motionHandler = null;
    this._motionAccel = 0;
  }
}
