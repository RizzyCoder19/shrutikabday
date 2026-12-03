"use client";

import React, { useState } from "react";
import confetti from "canvas-confetti";
import { audioSynth } from "@/lib/audio/audio-synthesizer";
import { useExperienceStore } from "@/state/experience-store";

interface Balloon {
  id: number;
  color: string;
  left: string;
  sizePx: number;
  floatDur: string;
  delay: string;
  popped: boolean;
}

export function CakeCelebration({ visible = true }: { visible?: boolean }) {
  const soundEnabled = useExperienceStore((s) => s.soundEnabled);
  const [balloons, setBalloons] = useState<Balloon[]>([
    { id: 1, color: "#D9A6B7", left: "9%", sizePx: 54, floatDur: "13s", delay: "-2.2s", popped: false },
    { id: 2, color: "#7770A8", left: "19%", sizePx: 46, floatDur: "15s", delay: "-6.4s", popped: false },
    { id: 3, color: "#E9C77D", left: "31%", sizePx: 50, floatDur: "14s", delay: "-9.8s", popped: false },
    { id: 4, color: "#F3D9C9", left: "14%", sizePx: 44, floatDur: "16s", delay: "-12.1s", popped: false },
    { id: 5, color: "#D9A6B7", left: "84%", sizePx: 56, floatDur: "13.5s", delay: "-3.8s", popped: false },
    { id: 6, color: "#E9C77D", left: "73%", sizePx: 48, floatDur: "15.5s", delay: "-7.6s", popped: false },
    { id: 7, color: "#7770A8", left: "89%", sizePx: 44, floatDur: "14.5s", delay: "-10.5s", popped: false },
    { id: 8, color: "#F3D9C9", left: "68%", sizePx: 52, floatDur: "14s", delay: "-1.1s", popped: false },
  ]);

  const handlePop = (id: number, e: React.MouseEvent | React.TouchEvent) => {
    e.stopPropagation();

    // Trigger pop sound
    if (soundEnabled) {
      audioSynth.playBalloonPop();
    }

    // Trigger heart confetti from balloon coordinate
    const target = e.currentTarget as HTMLElement;
    const rect = target.getBoundingClientRect();
    const x = (rect.left + rect.width / 2) / window.innerWidth;
    const y = (rect.top + rect.height / 2) / window.innerHeight;

    try {
      const heartShape = confetti.shapeFromPath({
        path: "M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z",
      });

      confetti({
        particleCount: 45,
        spread: 75,
        startVelocity: 32,
        scalar: 1.5,
        shapes: [heartShape],
        origin: { x, y },
        colors: ["#FF4D6D", "#FF758F", "#FF8FA3", "#FFB3C1", "#E9C77D", "#FFF2E4"],
      });
    } catch {
      confetti({
        particleCount: 45,
        spread: 75,
        startVelocity: 32,
        origin: { x, y },
        colors: ["#FF4D6D", "#FF758F", "#FF8FA3", "#FFB3C1", "#E9C77D", "#FFF2E4"],
      });
    }

    setBalloons((prev) =>
      prev.map((b) => (b.id === id ? { ...b, popped: true } : b))
    );

    // Respawn balloon after 8s so floating balloons remain delightful throughout
    setTimeout(() => {
      setBalloons((prev) =>
        prev.map((b) => (b.id === id ? { ...b, popped: false } : b))
      );
    }, 8000);
  };

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        pointerEvents: "none",
        zIndex: 25,
        opacity: visible ? 1 : 0,
        transition: "opacity 1.1s ease",
      }}
      aria-label="Floating party balloons"
    >
      {balloons.map((b) => {
        if (b.popped) return null;
        const hPx = Math.round(b.sizePx * 1.28);
        return (
          <div
            key={b.id}
            onClick={(e) => handlePop(b.id, e)}
            onTouchStart={(e) => handlePop(b.id, e)}
            style={{
              position: "absolute",
              bottom: "-120px",
              left: b.left,
              width: `${b.sizePx}px`,
              height: `${hPx}px`,
              borderRadius: "50% 50% 50% 50% / 40% 40% 60% 60%",
              backgroundColor: b.color,
              boxShadow: `inset -6px -6px 12px rgba(0, 0, 0, 0.3), 0 8px 24px rgba(0, 0, 0, 0.4), 0 0 18px ${b.color}66`,
              animation: `floatUpward ${b.floatDur} linear infinite`,
              animationDelay: b.delay,
              pointerEvents: visible ? "auto" : "none",
              cursor: "pointer",
              transition: "transform 0.2s ease",
            }}
            title="Tap to pop balloon!"
          >
            {/* Balloon knot and string */}
            <div
              style={{
                position: "absolute",
                bottom: "-6px",
                left: "50%",
                transform: "translateX(-50%)",
                width: "8px",
                height: "6px",
                backgroundColor: b.color,
                borderRadius: "2px",
              }}
            />
            <div
              style={{
                position: "absolute",
                bottom: "-36px",
                left: "50%",
                width: "1px",
                height: "30px",
                backgroundColor: "rgba(255, 255, 255, 0.4)",
              }}
            />
          </div>
        );
      })}

      <style jsx>{`
        @keyframes floatUpward {
          0% {
            transform: translateY(0) rotate(-3deg);
            opacity: 0.9;
          }
          50% {
            transform: translateY(-55vh) rotate(5deg);
            opacity: 0.95;
          }
          100% {
            transform: translateY(-120vh) rotate(-4deg);
            opacity: 0.85;
          }
        }
      `}</style>
    </div>
  );
}
