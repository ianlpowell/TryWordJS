/**
 * SoundManager: Handles playing success and failure sounds.
 * Matches Android's fanfair.mp3 and downfair.mp3, with Web Audio API fallback.
 */
(function(window) {
    'use strict';

    class SoundManager {
        constructor() {
            this.fanfairAudio = new Audio('audio/fanfair.mp3');
            this.downfairAudio = new Audio('audio/downfair.mp3');
            this.audioCtx = null;
        }

        initContext() {
            if (!this.audioCtx) {
                const AudioContextClass = window.AudioContext || window.webkitAudioContext;
                if (AudioContextClass) {
                    this.audioCtx = new AudioContextClass();
                }
            }
            if (this.audioCtx && this.audioCtx.state === 'suspended') {
                this.audioCtx.resume();
            }
        }

        playSuccess() {
            this.initContext();
            this.fanfairAudio.currentTime = 0;
            this.fanfairAudio.play().catch(() => {
                this.synthesizeFanfare();
            });
        }

        playFailure() {
            this.initContext();
            this.downfairAudio.currentTime = 0;
            this.downfairAudio.play().catch(() => {
                this.synthesizeDownfare();
            });
        }

        // Web Audio fallback in case audio file format or autoplay constraints block standard playback
        synthesizeFanfare() {
            if (!this.audioCtx) return;
            const now = this.audioCtx.currentTime;
            const notes = [
                { f: 523.25, t: 0.00, d: 0.15 }, // C5
                { f: 659.25, t: 0.15, d: 0.15 }, // E5
                { f: 783.99, t: 0.30, d: 0.15 }, // G5
                { f: 1046.50, t: 0.45, d: 0.40 } // C6
            ];
            notes.forEach(note => {
                const osc = this.audioCtx.createOscillator();
                const gain = this.audioCtx.createGain();
                osc.type = 'triangle';
                osc.frequency.setValueAtTime(note.f, now + note.t);
                gain.gain.setValueAtTime(0.3, now + note.t);
                gain.gain.exponentialRampToValueAtTime(0.001, now + note.t + note.d);
                osc.connect(gain);
                gain.connect(this.audioCtx.destination);
                osc.start(now + note.t);
                osc.stop(now + note.t + note.d);
            });
        }

        synthesizeDownfare() {
            if (!this.audioCtx) return;
            const now = this.audioCtx.currentTime;
            const notes = [
                { f: 587.33, t: 0.00, d: 0.20 }, // D5
                { f: 523.25, t: 0.20, d: 0.20 }, // C5
                { f: 466.16, t: 0.40, d: 0.20 }, // Bb4
                { f: 392.00, t: 0.60, d: 0.50 }  // G4
            ];
            notes.forEach(note => {
                const osc = this.audioCtx.createOscillator();
                const gain = this.audioCtx.createGain();
                osc.type = 'sawtooth';
                osc.frequency.setValueAtTime(note.f, now + note.t);
                gain.gain.setValueAtTime(0.2, now + note.t);
                gain.gain.exponentialRampToValueAtTime(0.001, now + note.t + note.d);
                osc.connect(gain);
                gain.connect(this.audioCtx.destination);
                osc.start(now + note.t);
                osc.stop(now + note.t + note.d);
            });
        }
    }

    window.soundManager = new SoundManager();
})(window);
