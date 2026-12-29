class AudioManager {
    constructor() {
        this.sounds = {};
        
        // Load initial mute state from local storage settings if available
        try {
            const raw = JSON.parse(localStorage.getItem("battle_tanks_settings") ?? "{}");
            this.muted = !!raw.mute_audio;
        } catch {
            this.muted = false;
        }
        
        const soundList = [
            "fire", "hit-brick", "enemy-explosion", "tank-idle",
            "hit-steel", "player-explosion", "score-bonus",
            "tank-move", "victory", "game-over", "level-intro",
            "powerup-appear", "powerup-pickup",
        ];
        
        soundList.forEach(name => {
            const audio = new Audio(`assets/audio/${name}.mp3`);
            audio.preload = "auto";
            this.sounds[name] = audio;
        });

        // Looping sounds
        if (this.sounds["tank-idle"]) this.sounds["tank-idle"].loop = true;
        if (this.sounds["tank-move"]) this.sounds["tank-move"].loop = true;
        
        // Auto-unlock audio context on first interaction
        const unlock = () => {
            Object.values(this.sounds).forEach(audio => {
                try {
                    audio.play().then(() => audio.pause()).catch(() => {});
                } catch(e) {}
            });
            window.removeEventListener('keydown', unlock);
            window.removeEventListener('click', unlock);
        };
        window.addEventListener('keydown', unlock, {once:true});
        window.addEventListener('click', unlock, {once:true});
    }

    _playNukeBoom() {
        try {
            if (!this._actx) {
                const AC = window.AudioContext || window.webkitAudioContext;
                if (!AC) return;
                this._actx = new AC();
            }
            const ac = this._actx;
            if (ac.state === "suspended") ac.resume().catch(() => {});
            const now = ac.currentTime;
            const dur = 3;

            // Filtered white noise: low-pass sweeping 800 Hz -> 60 Hz
            const len = Math.floor(ac.sampleRate * dur);
            const buf = ac.createBuffer(1, len, ac.sampleRate);
            const data = buf.getChannelData(0);
            for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
            const noise = ac.createBufferSource();
            noise.buffer = buf;
            const lp = ac.createBiquadFilter();
            lp.type = "lowpass";
            lp.frequency.setValueAtTime(800, now);
            lp.frequency.exponentialRampToValueAtTime(60, now + dur);
            const ng = ac.createGain();
            ng.gain.setValueAtTime(0.0001, now);
            ng.gain.linearRampToValueAtTime(0.35, now + 0.02);
            ng.gain.exponentialRampToValueAtTime(0.001, now + dur);
            noise.connect(lp); lp.connect(ng); ng.connect(ac.destination);
            this._nukeNoise = noise;
            noise.start(now);
            noise.stop(now + dur);

            // Sine sub-bass thump: 90 Hz -> 30 Hz
            const osc = ac.createOscillator();
            osc.type = "sine";
            osc.frequency.setValueAtTime(90, now);
            osc.frequency.exponentialRampToValueAtTime(30, now + 1.5);
            const og = ac.createGain();
            og.gain.setValueAtTime(0.0001, now);
            og.gain.linearRampToValueAtTime(0.35, now + 0.02);
            og.gain.exponentialRampToValueAtTime(0.001, now + 2);
            osc.connect(og); og.connect(ac.destination);
            this._nukeOsc = osc;
            osc.start(now);
            osc.stop(now + 2);
        } catch (e) {
            // Silent failure: sound must never break the game loop
        }
    }

    play(name) {
        if (this.muted) return;
        if (name === "nuke-explosion") {
            this._playNukeBoom();
            return;
        }
        const sound = this.sounds[name];
        if (sound) {
            try {
                // Clone the node so multiple instances of same sound can play
                if (!["tank-idle", "tank-move"].includes(name)) {
                    const clone = sound.cloneNode(true);
                    clone.volume = 0.5; // Don't make it deafening
                    clone.play().catch(e => console.warn("Audio play blocked", e));
                } else {
                    sound.volume = 0.5;
                    sound.play().catch(e => console.warn("Audio play blocked", e));
                }
            } catch (e) {
                console.warn("Audio failed", e);
            }
        }
    }

    stop(name) {
        const sound = this.sounds[name];
        if (sound) {
            sound.pause();
            sound.currentTime = 0;
        }
    }

    stopAll() {
        for (const k of ["_nukeNoise", "_nukeOsc"]) {
            try { if (this[k]) this[k].stop(); } catch (e) {}
            this[k] = null;
        }
        Object.values(this.sounds).forEach(sound => {
            sound.pause();
            sound.currentTime = 0;
        });
    }

    setMuted(muted) {
        this.muted = muted;
        if (muted) {
            this.stopAll();
        }
    }

    toggleMuted() {
        this.setMuted(!this.muted);
        return this.muted;
    }
}

export const audioManager = new AudioManager();