"use client";

import React, { useEffect, useState } from "react";
import { EXPERIENCE_SCENES, SCENE_METADATA, type ExperienceScene } from "@/experience/scenes";
import { useExperienceStore } from "@/state/experience-store";
import { audioSynth } from "@/lib/audio/audio-synthesizer";
import { Compass, SkipForward, X } from "lucide-react";

interface ChapterNavigatorProps {
  showSkipArchive?: boolean;
  onSkipArchive?: () => void;
}

/**
 * Discreet, cinematic chapter navigator unlocked ONLY after Shruti completes
 * the full 12-chapter experience once. Never shown during the first playthrough.
 */
export function ChapterNavigator({
  showSkipArchive = false,
  onSkipArchive,
}: ChapterNavigatorProps) {
  const scene = useExperienceStore((s) => s.scene);
  const hasCompletedExperience = useExperienceStore((s) => s.hasCompletedExperience);
  const jumpToScene = useExperienceStore((s) => s.jumpToScene);
  const soundEnabled = useExperienceStore((s) => s.soundEnabled);

  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (!hasCompletedExperience) return null;

  const handleSelectChapter = (target: ExperienceScene) => {
    setOpen(false);
    if (target === scene) return;
    if (soundEnabled) {
      audioSynth.playGentleChime(659.25);
    }
    jumpToScene(target);
  };

  return (
    <>
      {/* Discreet floating glass control */}
      <div
        style={{
          position: "fixed",
          bottom: "max(1.2rem, var(--safe-bottom))",
          left: "max(1.2rem, var(--safe-left))",
          display: "flex",
          alignItems: "center",
          gap: "0.45rem",
          zIndex: 48,
        }}
      >
        {showSkipArchive && onSkipArchive && (
          <button
            type="button"
            onClick={onSkipArchive}
            className="hud-btn"
            style={{
              background: "rgba(18, 12, 28, 0.68)",
              backdropFilter: "blur(14px)",
              WebkitBackdropFilter: "blur(14px)",
              borderColor: "rgba(233, 199, 125, 0.34)",
              color: "#F3D9C9",
            }}
            aria-label="Skip Instagram Archive to Flower Garden"
          >
            <span>Skip Archive</span>
            <SkipForward size={13} />
          </button>
        )}

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="hud-btn"
          style={{
            minHeight: "40px",
            padding: "0.52rem 0.95rem",
            background: "rgba(22, 16, 36, 0.82)",
            backdropFilter: "blur(14px)",
            WebkitBackdropFilter: "blur(14px)",
            borderColor: open
              ? "rgba(233, 199, 125, 0.78)"
              : "rgba(233, 199, 125, 0.45)",
            boxShadow: "0 6px 22px rgba(0, 0, 0, 0.45)",
            color: "#FFE9B8",
            fontSize: "0.82rem",
          }}
          aria-expanded={open}
          aria-label="Open chapter navigator"
        >
          <Compass size={14} />
          <span>Chapters ({SCENE_METADATA[scene].number}/12)</span>
        </button>
      </div>

      {/* Translucent cinematic chapter drawer (only mounted when opened) */}
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Chapter Navigator"
          onClick={() => setOpen(false)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 70,
            background: "rgba(6, 5, 14, 0.72)",
            backdropFilter: "blur(10px)",
            WebkitBackdropFilter: "blur(10px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "1.25rem",
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: "34rem",
              maxHeight: "82dvh",
              overflowY: "auto",
              borderRadius: "20px",
              border: "1px solid rgba(233, 199, 125, 0.24)",
              background:
                "linear-gradient(165deg, rgba(22, 18, 38, 0.94) 0%, rgba(11, 9, 22, 0.96) 100%)",
              boxShadow: "0 24px 64px rgba(0, 0, 0, 0.65)",
              padding: "1.35rem 1.4rem",
              color: "#FFF2E4",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                marginBottom: "1rem",
              }}
            >
              <div>
                <p
                  style={{
                    fontFamily: "var(--font-mono)",
                    fontSize: "0.68rem",
                    letterSpacing: "0.22em",
                    textTransform: "uppercase",
                    color: "rgba(233, 199, 125, 0.78)",
                    margin: 0,
                  }}
                >
                  Revisit Any Chapter
                </p>
                <h3
                  style={{
                    fontFamily: "var(--font-serif)",
                    fontStyle: "italic",
                    fontWeight: 400,
                    fontSize: "1.35rem",
                    color: "#FFF2E4",
                    margin: "0.15rem 0 0",
                  }}
                >
                  Where do you want to go?
                </h3>
              </div>

              <button
                type="button"
                onClick={() => setOpen(false)}
                className="hud-btn"
                aria-label="Close chapter navigator"
                style={{ padding: "0.45rem" }}
              >
                <X size={15} />
              </button>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fill, minmax(158px, 1fr))",
                gap: "0.6rem",
              }}
            >
              {EXPERIENCE_SCENES.map((ch) => {
                const meta = SCENE_METADATA[ch];
                const isActive = ch === scene;
                return (
                  <button
                    key={ch}
                    type="button"
                    onClick={() => handleSelectChapter(ch)}
                    style={{
                      textAlign: "left",
                      minHeight: "56px",
                      padding: "0.75rem 0.85rem",
                      borderRadius: "12px",
                      border: isActive
                        ? "1px solid rgba(233, 199, 125, 0.78)"
                        : "1px solid rgba(255, 242, 228, 0.14)",
                      background: isActive
                        ? "rgba(233, 199, 125, 0.16)"
                        : "rgba(255, 255, 255, 0.04)",
                      color: isActive ? "#FFF4D9" : "rgba(255, 242, 228, 0.88)",
                      cursor: "pointer",
                      transition: "border-color 0.2s ease, background 0.2s ease",
                    }}
                  >
                    <span
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        fontFamily: "var(--font-mono)",
                        fontSize: "0.66rem",
                        letterSpacing: "0.16em",
                        color: isActive
                          ? "#E9C77D"
                          : "rgba(217, 166, 183, 0.78)",
                        marginBottom: "0.24rem",
                      }}
                    >
                      <span>{meta.number}</span>
                      {isActive && <span>NOW</span>}
                    </span>
                    <span
                      style={{
                        display: "block",
                        fontFamily: "var(--font-serif)",
                        fontSize: "0.96rem",
                        lineHeight: 1.25,
                      }}
                    >
                      {meta.title}
                    </span>
                  </button>
                );
              })}
            </div>

            <div
              style={{
                display: "flex",
                justifyContent: "flex-end",
                marginTop: "1rem",
              }}
            >
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="hud-btn"
                style={{ color: "rgba(243, 217, 201, 0.85)" }}
              >
                <span>Continue current chapter</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
