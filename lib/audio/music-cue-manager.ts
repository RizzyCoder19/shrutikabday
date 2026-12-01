import type { ExperienceScene } from "@/experience/scenes";
import { SCENE_AUDIO_CUES, SECOND_TRACK, ENDING_TRACK } from "@/content/audio-cues";

/**
 * Soundtrack Director / Music Cue Manager
 * Mirrors `bhadwikabday-main`'s SoundtrackDirector with sequential two-song main flow + ending handoff:
 * - Primary track (`/audio/lut-gaye.mp3`) plays unbroken across Chapters 01–10.
 * - When `Lut Gaye` finishes, it smoothly fades out and fades in `Zara Sa` (`/audio/zara sa.m4a`).
 * - Chapter 11 (`WRAP_UP`): Immediately fades whichever main track is active to absolute 0 within ~1.5s,
 *   pauses it, and ensures complete silence during Chapter 11 reading.
 * - On "LET'S WRAP THIS UP" button click: Handoff to ending track (`/audio/ha tu hai.m4a`),
 *   starting from `currentTime = 0` at full volume (1.0), and carrying through Chapter 12.
 * - Explicit Replay: Fully resets all tracks, returning to fresh Chapter 01 state.
 */
class MusicCueManager {
  private primaryAudio: HTMLAudioElement | null = null;
  private secondaryAudio: HTMLAudioElement | null = null;
  private endingAudio: HTMLAudioElement | null = null;
  private unlocked = false;
  private muted = false;
  private currentScene: ExperienceScene = "BLACK_INTRO";
  private primaryPhase: "lut_gaye" | "fading_to_zara" | "zara_sa" = "lut_gaye";
  private primaryVolumeFadeTimer: number | null = null;
  private secondaryVolumeFadeTimer: number | null = null;
  private endingVolumeFadeTimer: number | null = null;
  private pendingStartTimer: number | null = null;
  private isEndingPhase = false; // Set true when WRAP_UP or MEMORY_GALAXY is active
  private secondaryPreloaded = false;
  private lutGayeEndedHandler: (() => void) | null = null;
  private lutGayeTimeUpdateHandler: (() => void) | null = null;

  private ensurePrimaryAudio(src: string): HTMLAudioElement | null {
    if (typeof window === "undefined") return null;

    if (!this.primaryAudio) {
      this.primaryAudio = new Audio(src);
      this.primaryAudio.loop = false;
      this.primaryAudio.preload = "auto";
      this.primaryAudio.volume = 0;

      const el = this.primaryAudio;
      this.lutGayeTimeUpdateHandler = () => {
        if (this.primaryAudio !== el || this.isEndingPhase) return;
        // Quietly buffer Zara Sa once Lut Gaye is underway
        if (!this.secondaryPreloaded && el.currentTime > 12) {
          this.secondaryPreloaded = true;
          const sec = this.ensureSecondaryAudio(SECOND_TRACK);
          try {
            if (sec && sec.readyState < 3) sec.load();
          } catch {}
        }
        // Begin smooth fade-out ~1.15s before Lut Gaye ends
        if (
          this.primaryPhase === "lut_gaye" &&
          Number.isFinite(el.duration) &&
          el.duration > 5 &&
          el.duration - el.currentTime <= 1.15
        ) {
          this.transitionLutGayeToZaraSa();
        }
      };

      this.lutGayeEndedHandler = () => {
        if (this.primaryAudio !== el || this.isEndingPhase) return;
        if (this.primaryPhase === "lut_gaye") {
          this.transitionLutGayeToZaraSa();
        }
      };

      el.addEventListener("timeupdate", this.lutGayeTimeUpdateHandler);
      el.addEventListener("ended", this.lutGayeEndedHandler);
    }

    return this.primaryAudio;
  }

  private ensureSecondaryAudio(src: string): HTMLAudioElement | null {
    if (typeof window === "undefined") return null;

    if (!this.secondaryAudio) {
      this.secondaryAudio = new Audio(src);
      this.secondaryAudio.loop = true;
      this.secondaryAudio.preload = "auto";
      this.secondaryAudio.volume = 0;
    }

    return this.secondaryAudio;
  }

  private ensureEndingAudio(src: string): HTMLAudioElement | null {
    if (typeof window === "undefined") return null;

    if (!this.endingAudio) {
      this.endingAudio = new Audio(src);
      this.endingAudio.loop = true;
      this.endingAudio.preload = "auto";
      this.endingAudio.volume = 0;
    }

    return this.endingAudio;
  }

  private clearPendingStart(): void {
    if (this.pendingStartTimer !== null && typeof window !== "undefined") {
      window.clearTimeout(this.pendingStartTimer);
      this.pendingStartTimer = null;
    }
  }

  public unlock(): void {
    this.unlocked = true;
    if (this.pendingStartTimer !== null) return;

    if (this.isEndingPhase) {
      if (this.endingAudio && !this.muted && this.endingAudio.paused && this.currentScene === "MEMORY_GALAXY") {
        this.endingAudio.play().catch(() => {});
      }
      return;
    }

    const cue = SCENE_AUDIO_CUES[this.currentScene];
    if (this.primaryPhase === "zara_sa") {
      if (cue?.trackSrc && this.secondaryAudio && !this.muted && this.secondaryAudio.paused) {
        this.secondaryAudio.play().catch(() => {});
      }
      return;
    }
    if (cue?.trackSrc && this.primaryAudio && !this.muted && this.primaryAudio.paused) {
      this.primaryAudio.play().catch(() => {});
    }
  }

  private transitionLutGayeToZaraSa(): void {
    if (this.primaryPhase !== "lut_gaye" || this.isEndingPhase) return;
    this.primaryPhase = "fading_to_zara";

    const startZaraSa = () => {
      if (this.isEndingPhase || this.primaryPhase !== "fading_to_zara") return;
      this.primaryPhase = "zara_sa";

      const sec = this.ensureSecondaryAudio(SECOND_TRACK);
      if (!sec) return;

      this.clearSecondaryVolumeFade();
      try {
        sec.currentTime = 0;
      } catch {}
      sec.muted = this.muted;
      sec.volume = 0;

      if (this.muted) return;

      const cueVol = SCENE_AUDIO_CUES[this.currentScene]?.volume;
      const targetVol = cueVol !== undefined && cueVol > 0 ? cueVol : 0.74;

      const p = sec.play();
      if (p !== undefined) {
        p.then(() => {
          if (!this.muted && !this.isEndingPhase && this.primaryPhase === "zara_sa") {
            this.fadeSecondaryVolume(targetVol, 1100, false);
          }
        }).catch(() => {});
      }
    };

    if (this.primaryAudio && !this.primaryAudio.paused && this.primaryAudio.volume > 0.01) {
      this.fadePrimaryVolume(0, 900, true, startZaraSa);
    } else {
      if (this.primaryAudio) {
        this.primaryAudio.volume = 0;
        this.primaryAudio.pause();
      }
      startZaraSa();
    }
  }

  /**
   * Called directly from user gesture when beginning from Intro (0:00 start after 0.8s delay).
   * Unlocks audio immediately inside the click gesture at volume 0,
   * then at exactly 800ms (0.8s), restarts from 0:00 and immediately brings volume up.
   */
  public startMainTrack(soundEnabled: boolean, delayMs = 800): void {
    this.unlocked = true;
    this.muted = !soundEnabled;
    this.isEndingPhase = false;
    this.primaryPhase = "lut_gaye";

    // Stop and reset any leftover secondary/ending audio
    this.stopSecondaryTrack();
    this.stopEndingTrack();

    const src = SCENE_AUDIO_CUES.SPIDERMAN.trackSrc;
    if (!src) return;

    const el = this.ensurePrimaryAudio(src);
    if (!el) return;

    this.clearPendingStart();
    this.clearPrimaryVolumeFade();
    try {
      el.currentTime = 0;
    } catch {}

    el.muted = !soundEnabled;
    el.volume = 0;

    // CRITICAL FOR BROWSER AUTOPLAY & MOBILE COMPLIANCE:
    // Invoke play() synchronously right here inside the user click gesture event handler
    // so the browser unlocks media playback without policy rejection.
    // It runs silently at volume 0 during the 0.8s transition pause.
    if (soundEnabled) {
      const p = el.play();
      if (p !== undefined) {
        p.catch(() => {});
      }
    }

    const beginPlay = () => {
      this.pendingStartTimer = null;
      if (this.primaryAudio !== el || this.isEndingPhase) return;
      el.muted = this.muted;

      // Rewind to 0:00 so the opening piano notes of Lut Gaye begin exactly at 0.8s!
      try {
        el.currentTime = 0;
      } catch {}

      if (el.paused && !this.muted) {
        el.play().catch(() => {});
      }

      if (!this.muted && !this.isEndingPhase) {
        const cueVol = SCENE_AUDIO_CUES[this.currentScene]?.volume;
        const targetVol =
          cueVol !== undefined && cueVol > 0
            ? cueVol
            : SCENE_AUDIO_CUES.SPIDERMAN.volume || 0.74;

        // Immediate audio start at 0.8s with a smooth 150ms anti-pop ramp
        this.fadePrimaryVolume(targetVol, 150, false);
      }
    };

    if (delayMs > 0 && typeof window !== "undefined") {
      this.pendingStartTimer = window.setTimeout(beginPlay, delayMs);
    } else {
      beginPlay();
    }
  }

  /**
   * Synchronize chapter duck/unduck and mute state.
   * If scene is WRAP_UP: Immediately begins smooth 1.5s fade to silence of primary track.
   * If scene is MEMORY_GALAXY: Ensures ending track is active and primary is silenced.
   */
  public sync(scene: ExperienceScene, soundEnabled: boolean): void {
    this.currentScene = scene;
    this.muted = !soundEnabled;

    if (scene === "BLACK_INTRO") {
      this.reset();
      return;
    }

    // CHAPTER 11 — Instant fade out of the primary track
    if (scene === "WRAP_UP") {
      this.isEndingPhase = true;
      this.clearPendingStart();
      this.fadePrimaryToSilence(1500);
      return;
    }

    // CHAPTER 12 — Galaxy finale
    if (scene === "MEMORY_GALAXY") {
      this.isEndingPhase = true;
      this.clearPendingStart();
      this.silenceAndPausePrimaryImmediate();

      const endingEl = this.ensureEndingAudio(ENDING_TRACK);
      if (!endingEl) return;

      if (!soundEnabled) {
        this.fadeEndingVolume(0, 250, false);
        endingEl.muted = true;
        return;
      }

      endingEl.muted = false;
      if (this.unlocked && endingEl.paused) {
        endingEl.play().catch(() => {});
      }
      this.fadeEndingVolume(1.0, 250, false);
      return;
    }

    // Chapters 1–10: normal main soundtrack lifecycle (Lut Gaye -> Zara Sa)
    this.isEndingPhase = false;
    const cue = SCENE_AUDIO_CUES[scene];
    if (!cue?.trackSrc) return;

    if (this.primaryPhase === "zara_sa") {
      const sec = this.ensureSecondaryAudio(SECOND_TRACK);
      if (!sec) return;
      if (!soundEnabled) {
        this.fadeSecondaryVolume(0, 420, false);
        sec.muted = true;
        return;
      }
      sec.muted = false;
      if (this.unlocked && sec.paused) {
        sec.play().catch(() => {});
      }
      this.fadeSecondaryVolume(cue.volume, cue.fadeMs, false);
      return;
    }

    const el = this.ensurePrimaryAudio(cue.trackSrc);
    if (!el) return;

    if (!soundEnabled) {
      this.fadePrimaryVolume(0, 420, false);
      el.muted = true;
      return;
    }

    el.muted = false;
    if (this.pendingStartTimer !== null) {
      return;
    }

    if (this.unlocked && el.paused && this.primaryPhase === "lut_gaye") {
      el.play().catch(() => {});
    }

    if (this.primaryPhase === "lut_gaye") {
      this.fadePrimaryVolume(cue.volume, cue.fadeMs, false);
    }
  }

  /**
   * Immediately begins fading the active main track (Lut Gaye or Zara Sa) to zero (approx 1.5s) and pauses it.
   */
  public fadePrimaryToSilence(durationMs = 1500): void {
    this.clearPendingStart();
    if (this.primaryAudio) {
      this.fadePrimaryVolume(0, durationMs, true);
    }
    if (this.secondaryAudio) {
      this.fadeSecondaryVolume(0, durationMs, true);
    }
  }

  private silenceAndPausePrimaryImmediate(): void {
    this.clearPendingStart();
    this.clearPrimaryVolumeFade();
    this.clearSecondaryVolumeFade();
    if (this.primaryAudio) {
      this.primaryAudio.volume = 0;
      this.primaryAudio.pause();
    }
    if (this.secondaryAudio) {
      this.secondaryAudio.volume = 0;
      this.secondaryAudio.pause();
    }
  }

  /**
   * Preload and buffer the ending track before the user clicks the Chapter 11 launch button
   * so playback starts instantaneously on click with zero network/decoding lag.
   */
  public preloadEndingTrack(): void {
    const el = this.ensureEndingAudio(ENDING_TRACK);
    if (!el) return;
    try {
      if (el.readyState < 3) {
        el.load();
      }
    } catch {}
  }

  /**
   * Called directly inside the click handler of the Chapter 11 "LET'S WRAP THIS UP" button.
   * Confirms primary track is stopped/silenced, resets second song to 0:00, and begins playing at full volume (1.0).
   */
  public startEndingTrack(soundEnabled: boolean): void {
    this.isEndingPhase = true;
    this.unlocked = true;
    this.muted = !soundEnabled;

    // Confirm first song is zero volume and paused
    this.silenceAndPausePrimaryImmediate();

    const el = this.ensureEndingAudio(ENDING_TRACK);
    if (!el) return;

    this.clearEndingVolumeFade();
    try {
      el.currentTime = 0;
    } catch {}

    el.muted = !soundEnabled;
    el.volume = soundEnabled ? 0.25 : 0;

    if (!soundEnabled) {
      return;
    }

    const playPromise = el.play();
    if (playPromise !== undefined) {
      playPromise
        .then(() => {
          if (!this.muted) {
            // Fast 120ms ramp to full 1.0 volume for immediate, pop-free audio onset
            this.fadeEndingVolume(1.0, 120, false);
          }
        })
        .catch(() => {
          // Handled gracefully (e.g. policy block or user gesture interrupted)
        });
    }
  }

  public stopSecondaryTrack(): void {
    this.clearSecondaryVolumeFade();
    if (!this.secondaryAudio) return;
    try {
      this.secondaryAudio.pause();
      this.secondaryAudio.currentTime = 0;
      this.secondaryAudio.volume = 0;
    } catch {}
  }

  public stopEndingTrack(): void {
    this.clearEndingVolumeFade();
    if (!this.endingAudio) return;
    try {
      this.endingAudio.pause();
      this.endingAudio.currentTime = 0;
      this.endingAudio.volume = 0;
    } catch {}
  }

  /**
   * Smoothly unduck / swell volume on climax interaction (arrow bloom, cake blowout).
   * Guards against affecting the ending phase.
   */
  public swellVolume(targetVolume = 0.88, fadeMs = 850): void {
    if (this.muted) return;
    if (this.isEndingPhase) {
      if (this.endingAudio && !this.endingAudio.paused) {
        this.fadeEndingVolume(1.0, fadeMs, false);
      }
      return;
    }
    if (this.primaryPhase === "zara_sa" && this.secondaryAudio) {
      if (this.secondaryAudio.paused && this.unlocked) {
        this.secondaryAudio.play().catch(() => {});
      }
      this.fadeSecondaryVolume(targetVolume, fadeMs, false);
      return;
    }
    if (!this.primaryAudio || this.primaryPhase !== "lut_gaye") return;
    if (this.primaryAudio.paused && this.unlocked) {
      this.primaryAudio.play().catch(() => {});
    }
    this.fadePrimaryVolume(targetVolume, fadeMs, false);
  }

  public getCurrentTime(): number {
    if (this.isEndingPhase && this.endingAudio) {
      return this.endingAudio.currentTime;
    }
    if (this.primaryPhase === "zara_sa" && this.secondaryAudio) {
      return this.secondaryAudio.currentTime;
    }
    return this.primaryAudio ? this.primaryAudio.currentTime : 0;
  }

  public isEndingPlaying(): boolean {
    return Boolean(this.endingAudio && !this.endingAudio.paused && !this.endingAudio.ended);
  }

  public getEndingAudio(): HTMLAudioElement | null {
    return this.endingAudio;
  }

  /**
   * Full reset when replaying the journey from Chapter 01
   */
  public reset(): void {
    this.clearPendingStart();
    this.clearPrimaryVolumeFade();
    this.clearSecondaryVolumeFade();
    this.clearEndingVolumeFade();
    this.isEndingPhase = false;
    this.primaryPhase = "lut_gaye";

    // Stop and reset secondary & ending audio
    this.stopSecondaryTrack();
    this.stopEndingTrack();

    // Reset primary audio
    if (!this.primaryAudio) return;
    const el = this.primaryAudio;
    this.fadePrimaryVolume(0, 380, true, () => {
      try {
        el.currentTime = 0;
      } catch {}
    });
  }

  private clearPrimaryVolumeFade(): void {
    if (this.primaryVolumeFadeTimer !== null && typeof window !== "undefined") {
      window.clearInterval(this.primaryVolumeFadeTimer);
      this.primaryVolumeFadeTimer = null;
    }
  }

  private clearSecondaryVolumeFade(): void {
    if (this.secondaryVolumeFadeTimer !== null && typeof window !== "undefined") {
      window.clearInterval(this.secondaryVolumeFadeTimer);
      this.secondaryVolumeFadeTimer = null;
    }
  }

  private clearEndingVolumeFade(): void {
    if (this.endingVolumeFadeTimer !== null && typeof window !== "undefined") {
      window.clearInterval(this.endingVolumeFadeTimer);
      this.endingVolumeFadeTimer = null;
    }
  }

  private fadePrimaryVolume(
    targetVol: number,
    durationMs: number,
    pauseOnZero: boolean,
    onDone?: () => void
  ): void {
    if (typeof window === "undefined" || !this.primaryAudio) return;
    this.clearPrimaryVolumeFade();

    const el = this.primaryAudio;
    const clampedTarget = Math.max(0, Math.min(1, targetVol));
    const steps = Math.max(6, Math.round(durationMs / 40));
    const startVol = el.volume;
    let step = 0;

    this.primaryVolumeFadeTimer = window.setInterval(() => {
      step++;
      const t = Math.min(1, step / steps);
      el.volume = Math.max(0, Math.min(1, startVol + (clampedTarget - startVol) * t));
      if (t >= 1) {
        this.clearPrimaryVolumeFade();
        if (pauseOnZero && clampedTarget === 0) {
          el.pause();
        }
        onDone?.();
      }
    }, Math.max(25, Math.round(durationMs / steps)));
  }

  private fadeSecondaryVolume(
    targetVol: number,
    durationMs: number,
    pauseOnZero: boolean,
    onDone?: () => void
  ): void {
    if (typeof window === "undefined" || !this.secondaryAudio) return;
    this.clearSecondaryVolumeFade();

    const el = this.secondaryAudio;
    const clampedTarget = Math.max(0, Math.min(1, targetVol));
    const steps = Math.max(6, Math.round(durationMs / 40));
    const startVol = el.volume;
    let step = 0;

    this.secondaryVolumeFadeTimer = window.setInterval(() => {
      step++;
      const t = Math.min(1, step / steps);
      el.volume = Math.max(0, Math.min(1, startVol + (clampedTarget - startVol) * t));
      if (t >= 1) {
        this.clearSecondaryVolumeFade();
        if (pauseOnZero && clampedTarget === 0) {
          el.pause();
        }
        onDone?.();
      }
    }, Math.max(25, Math.round(durationMs / steps)));
  }

  private fadeEndingVolume(
    targetVol: number,
    durationMs: number,
    pauseOnZero: boolean,
    onDone?: () => void
  ): void {
    if (typeof window === "undefined" || !this.endingAudio) return;
    this.clearEndingVolumeFade();

    const el = this.endingAudio;
    const clampedTarget = Math.max(0, Math.min(1, targetVol));
    const steps = Math.max(6, Math.round(durationMs / 30));
    const startVol = el.volume;
    let step = 0;

    this.endingVolumeFadeTimer = window.setInterval(() => {
      step++;
      const t = Math.min(1, step / steps);
      el.volume = Math.max(0, Math.min(1, startVol + (clampedTarget - startVol) * t));
      if (t >= 1) {
        this.clearEndingVolumeFade();
        if (pauseOnZero && clampedTarget === 0) {
          el.pause();
        }
        onDone?.();
      }
    }, Math.max(20, Math.round(durationMs / steps)));
  }
}

export const musicCueManager = new MusicCueManager();
