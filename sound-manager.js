/**
 * SoundManager — High-Fidelity Web Audio Sound Engine for Jhandi Burja
 * Synthesizes realistic, zero-latency physical impacts, wooden cup rattles,
 * felt thuds, cup slides, and celebratory win fanfares.
 */

class SoundManager {
    constructor() {
        this.ctx = null;
        this.masterGain = null;
        this.enabled = true;
        this.unlocked = false;

        // Rate-limiting / voice management
        this.lastSoundTime = 0;
        this.minSoundInterval = 0.022; // ~45 sounds/sec max
        this.activeVoices = 0;
        this.maxVoices = 10;
        this.lastCollisionByType = {
            dieDie: 0,
            dieCup: 0,
            dieTable: 0,
            cupSlam: 0
        };

        this._unlockHandler = this.unlock.bind(this);
        this._attachUnlockListeners();
    }

    _attachUnlockListeners() {
        if (typeof window === 'undefined') return;
        const events = ['pointerdown', 'touchstart', 'mousedown', 'keydown'];
        events.forEach(evt => {
            window.addEventListener(evt, this._unlockHandler, { once: false, passive: true });
        });
    }

    _initContext() {
        if (this.ctx) return;
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (!AudioContextClass) return;

        try {
            this.ctx = new AudioContextClass();
            this.masterGain = this.ctx.createGain();
            this.masterGain.gain.setValueAtTime(0.7, this.ctx.currentTime);
            this.masterGain.connect(this.ctx.destination);
        } catch (e) {
            console.warn('Web Audio initialization error:', e);
        }
    }

    unlock() {
        if (!this.ctx) this._initContext();
        if (!this.ctx) return;

        if (this.ctx.state === 'suspended') {
            this.ctx.resume().then(() => {
                this.unlocked = true;
            }).catch(() => {});
        } else {
            this.unlocked = true;
        }
    }

    setEnabled(enabled) {
        this.enabled = !!enabled;
        if (this.masterGain && this.ctx) {
            this.masterGain.gain.setValueAtTime(this.enabled ? 0.7 : 0.0, this.ctx.currentTime);
        }
    }

    _canPlay(type, minInterval) {
        if (!this.enabled || !this.ctx) return false;
        if (this.activeVoices >= this.maxVoices) return false;

        const now = this.ctx.currentTime;
        if (now - this.lastSoundTime < this.minSoundInterval) return false;

        if (type && this.lastCollisionByType[type] !== undefined) {
            if (now - this.lastCollisionByType[type] < minInterval) return false;
            this.lastCollisionByType[type] = now;
        }

        this.lastSoundTime = now;
        return true;
    }

    /**
     * Sharp ceramic/plastic dice clack (die hitting die)
     */
    playDieDieImpact(intensity = 0.5) {
        if (!this._canPlay('dieDie', 0.03)) return;
        this.unlock();

        const ctx = this.ctx;
        const now = ctx.currentTime;
        const gain = Math.min(0.85, Math.max(0.1, intensity * 0.8));
        this.activeVoices++;

        // Randomize pitch slightly (±8%)
        const detune = (Math.random() - 0.5) * 160;
        const baseFreq = 2100 + detune;

        // Bandpass filtered noise burst for transient snap
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(baseFreq, now);
        osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.45, now + 0.035);

        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(baseFreq, now);
        filter.Q.setValueAtTime(7.0, now);

        const amp = ctx.createGain();
        amp.gain.setValueAtTime(gain * 0.6, now);
        amp.gain.exponentialRampToValueAtTime(0.001, now + 0.035);

        osc.connect(filter);
        filter.connect(amp);
        amp.connect(this.masterGain);

        osc.start(now);
        osc.stop(now + 0.04);
        osc.onended = () => {
            this.activeVoices = Math.max(0, this.activeVoices - 1);
        };
    }

    /**
     * Hollow wooden knock (die hitting inner wooden cup wall)
     */
    playDieCupImpact(intensity = 0.5) {
        if (!this._canPlay('dieCup', 0.035)) return;
        this.unlock();

        const ctx = this.ctx;
        const now = ctx.currentTime;
        const gain = Math.min(0.9, Math.max(0.12, intensity * 0.85));
        this.activeVoices++;

        const baseFreq = 420 + (Math.random() - 0.5) * 60;

        // Body resonance
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(baseFreq * 1.5, now);
        osc.frequency.exponentialRampToValueAtTime(baseFreq, now + 0.06);

        // Click transient
        const clickOsc = ctx.createOscillator();
        clickOsc.type = 'triangle';
        clickOsc.frequency.setValueAtTime(1400, now);
        clickOsc.frequency.exponentialRampToValueAtTime(200, now + 0.015);

        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(baseFreq, now);
        filter.Q.setValueAtTime(4.0, now);

        const amp = ctx.createGain();
        amp.gain.setValueAtTime(gain * 0.75, now);
        amp.gain.exponentialRampToValueAtTime(0.001, now + 0.065);

        const clickAmp = ctx.createGain();
        clickAmp.gain.setValueAtTime(gain * 0.45, now);
        clickAmp.gain.exponentialRampToValueAtTime(0.001, now + 0.018);

        osc.connect(filter);
        filter.connect(amp);
        amp.connect(this.masterGain);

        clickOsc.connect(clickAmp);
        clickAmp.connect(this.masterGain);

        osc.start(now);
        osc.stop(now + 0.07);
        clickOsc.start(now);
        clickOsc.stop(now + 0.02);

        osc.onended = () => {
            this.activeVoices = Math.max(0, this.activeVoices - 1);
        };
    }

    /**
     * Soft felt/wood thud (die landing on board)
     */
    playDieTableImpact(intensity = 0.5) {
        if (!this._canPlay('dieTable', 0.035)) return;
        this.unlock();

        const ctx = this.ctx;
        const now = ctx.currentTime;
        const gain = Math.min(0.7, Math.max(0.08, intensity * 0.65));
        this.activeVoices++;

        const baseFreq = 160 + (Math.random() - 0.5) * 25;

        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(baseFreq * 1.8, now);
        osc.frequency.exponentialRampToValueAtTime(baseFreq, now + 0.045);

        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(260, now);

        const amp = ctx.createGain();
        amp.gain.setValueAtTime(gain * 0.6, now);
        amp.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

        osc.connect(filter);
        filter.connect(amp);
        amp.connect(this.masterGain);

        osc.start(now);
        osc.stop(now + 0.055);
        osc.onended = () => {
            this.activeVoices = Math.max(0, this.activeVoices - 1);
        };
    }

    /**
     * Deep solid wooden cup rim slam/seat on felt table
     */
    playCupSlam(intensity = 0.7) {
        if (!this._canPlay('cupSlam', 0.1)) return;
        this.unlock();

        const ctx = this.ctx;
        const now = ctx.currentTime;
        const gain = Math.min(1.0, Math.max(0.2, intensity));
        this.activeVoices++;

        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(140, now);
        osc.frequency.exponentialRampToValueAtTime(75, now + 0.09);

        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(240, now);

        const amp = ctx.createGain();
        amp.gain.setValueAtTime(gain * 0.8, now);
        amp.gain.exponentialRampToValueAtTime(0.001, now + 0.1);

        osc.connect(filter);
        filter.connect(amp);
        amp.connect(this.masterGain);

        osc.start(now);
        osc.stop(now + 0.11);
        osc.onended = () => {
            this.activeVoices = Math.max(0, this.activeVoices - 1);
        };
    }

    /**
     * Smooth airy wooden lift/reveal sound
     */
    playCupLift() {
        if (!this.enabled || !this.ctx) return;
        this.unlock();

        const ctx = this.ctx;
        const now = ctx.currentTime;

        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(220, now);
        osc.frequency.exponentialRampToValueAtTime(540, now + 0.22);

        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(340, now);
        filter.frequency.linearRampToValueAtTime(680, now + 0.22);
        filter.Q.setValueAtTime(2.5, now);

        const amp = ctx.createGain();
        amp.gain.setValueAtTime(0.001, now);
        amp.gain.linearRampToValueAtTime(0.25, now + 0.06);
        amp.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

        osc.connect(filter);
        filter.connect(amp);
        amp.connect(this.masterGain);

        osc.start(now);
        osc.stop(now + 0.3);
    }

    /**
     * Win celebratory chime
     */
    playWin(isJackpot = false) {
        if (!this.enabled || !this.ctx) return;
        this.unlock();

        const ctx = this.ctx;
        const now = ctx.currentTime;
        const chords = isJackpot 
            ? [523.25, 659.25, 783.99, 1046.50, 1318.51] // C5, E5, G5, C6, E6
            : [523.25, 659.25, 783.99];                 // C5, E5, G5

        chords.forEach((freq, idx) => {
            const delay = idx * (isJackpot ? 0.09 : 0.07);
            const startTime = now + delay;
            const duration = isJackpot ? 0.45 : 0.35;

            const osc = ctx.createOscillator();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, startTime);

            const amp = ctx.createGain();
            amp.gain.setValueAtTime(0.001, startTime);
            amp.gain.linearRampToValueAtTime(0.35, startTime + 0.02);
            amp.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

            osc.connect(amp);
            amp.connect(this.masterGain);

            osc.start(startTime);
            osc.stop(startTime + duration + 0.02);
        });
    }
}

// Global instance
window.soundManager = new SoundManager();

