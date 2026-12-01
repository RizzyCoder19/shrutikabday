import { create } from "zustand";
import { canTransitionScene, EXPERIENCE_SCENES, type ExperienceScene } from "@/experience/scenes";

const GALAXY_SESSION_KEY = "gheli_galaxy_session_visits";
const COMPLETED_STORAGE_KEY = "gheli_experience_completed_v1";

function readCompletedFlag(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(COMPLETED_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

function writeCompletedFlag(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(COMPLETED_STORAGE_KEY, "1");
  } catch {}
}

function readSessionGalaxyVisits(): number {
  if (typeof window === "undefined") return 0;
  try {
    const raw = window.sessionStorage.getItem(GALAXY_SESSION_KEY);
    const parsed = raw ? Number(raw) : 0;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

function recordSessionGalaxyVisit(currentStoreCount: number): number {
  const baseline = Math.max(currentStoreCount, readSessionGalaxyVisits());
  const next = baseline + 1;
  if (typeof window !== "undefined") {
    try {
      window.sessionStorage.setItem(GALAXY_SESSION_KEY, String(next));
    } catch {}
  }
  return next;
}

interface ExperienceState {
  scene: ExperienceScene;
  soundEnabled: boolean;
  hasInteracted: boolean;
  galaxyVisitCount: number;
  hasCompletedExperience: boolean;
  naturalPathActive: boolean;
  reachedGalaxyNaturally: boolean;

  transitionTo: (target: ExperienceScene) => boolean;
  jumpToScene: (target: ExperienceScene) => boolean;
  hydrateCompletion: () => void;
  markExperienceCompleted: () => void;
  setSoundEnabled: (enabled: boolean) => void;
  toggleSound: () => void;
  recordInteraction: () => void;
  reset: () => void;
  developmentOverride: (scene: ExperienceScene) => boolean;
}

export const useExperienceStore = create<ExperienceState>((set, get) => ({
  scene: "BLACK_INTRO",
  soundEnabled: true,
  hasInteracted: false,
  galaxyVisitCount: 0,
  hasCompletedExperience: false,
  naturalPathActive: true,
  reachedGalaxyNaturally: false,

  hydrateCompletion: () => {
    const stored = readCompletedFlag();
    if (stored && !get().hasCompletedExperience) {
      set({ hasCompletedExperience: true });
    }
  },

  markExperienceCompleted: () => {
    const state = get();
    // Only unlock after a genuine sequential journey into the Galaxy finale
    if (!state.reachedGalaxyNaturally && !state.hasCompletedExperience) return;
    writeCompletedFlag();
    if (!state.hasCompletedExperience) {
      set({ hasCompletedExperience: true });
    }
  },

  transitionTo: (targetScene) => {
    const current = get().scene;
    if (!canTransitionScene(current, targetScene)) {
      console.warn(`[SceneGraph] Invalid transition from ${current} to ${targetScene}`);
      return false;
    }
    if (targetScene === "MEMORY_GALAXY") {
      const nextCount = recordSessionGalaxyVisit(get().galaxyVisitCount);
      const isNatural = get().naturalPathActive && current === "WRAP_UP";
      set({
        scene: targetScene,
        galaxyVisitCount: nextCount,
        reachedGalaxyNaturally: isNatural || get().reachedGalaxyNaturally,
      });
    } else if (targetScene === "BLACK_INTRO") {
      set({ scene: targetScene, naturalPathActive: true });
    } else {
      set({ scene: targetScene });
    }
    return true;
  },

  jumpToScene: (targetScene) => {
    if (!get().hasCompletedExperience) return false;
    if (!EXPERIENCE_SCENES.includes(targetScene)) return false;
    if (targetScene === "MEMORY_GALAXY") {
      const nextCount = recordSessionGalaxyVisit(get().galaxyVisitCount);
      set({ scene: targetScene, galaxyVisitCount: nextCount });
    } else {
      set({ scene: targetScene });
    }
    return true;
  },

  setSoundEnabled: (enabled) => set({ soundEnabled: enabled }),
  toggleSound: () => set((s) => ({ soundEnabled: !s.soundEnabled })),
  recordInteraction: () => set({ hasInteracted: true }),

  reset: () => set({ scene: "BLACK_INTRO", naturalPathActive: true, reachedGalaxyNaturally: false }),

  developmentOverride: (scene) => {
    if (!EXPERIENCE_SCENES.includes(scene)) return false;
    // Guard against React StrictMode double-invocations on initial mount
    if (get().scene === scene) return true;
    const isNaturalStart = scene === "BLACK_INTRO";
    if (scene === "MEMORY_GALAXY") {
      const nextCount = recordSessionGalaxyVisit(get().galaxyVisitCount);
      set({ scene, galaxyVisitCount: nextCount, naturalPathActive: false });
    } else {
      set({ scene, naturalPathActive: isNaturalStart });
    }
    return true;
  },
}));
