import { create } from "zustand";
import { canTransitionScene, EXPERIENCE_SCENES, type ExperienceScene } from "@/experience/scenes";

const GALAXY_SESSION_KEY = "gheli_galaxy_session_visits";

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

  transitionTo: (target: ExperienceScene) => boolean;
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

  transitionTo: (targetScene) => {
    const current = get().scene;
    if (!canTransitionScene(current, targetScene)) {
      console.warn(`[SceneGraph] Invalid transition from ${current} to ${targetScene}`);
      return false;
    }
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

  reset: () => set({ scene: "BLACK_INTRO" }),

  developmentOverride: (scene) => {
    if (!EXPERIENCE_SCENES.includes(scene)) return false;
    // Guard against React StrictMode double-invocations on initial mount
    if (get().scene === scene) return true;
    if (scene === "MEMORY_GALAXY") {
      const nextCount = recordSessionGalaxyVisit(get().galaxyVisitCount);
      set({ scene, galaxyVisitCount: nextCount });
    } else {
      set({ scene });
    }
    return true;
  },
}));
