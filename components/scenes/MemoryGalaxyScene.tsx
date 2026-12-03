"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import gsap from "gsap";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { SHRUTI_PHOTOS } from "@/content/gallery";
import { FIRST_CHAT_SCREENSHOTS, MOMENTS_CHAT_SCREENSHOTS } from "@/content/chats";
import { useExperienceStore } from "@/state/experience-store";
import { audioSynth } from "@/lib/audio/audio-synthesizer";
import { musicCueManager } from "@/lib/audio/music-cue-manager";
import { RotateCcw, Compass, X } from "lucide-react";

interface MemoryMedia {
  id: string;
  src: string;
  aspect: number;
  fx?: number;
  fy?: number;
}

// Portrait-aware subject focus anchors so planets frame Shruti's face clearly without awkward edge crops
const PHOTO_FOCUS_MAP: Record<string, { fx: number; fy: number }> = {
  "p-1": { fx: 0.46, fy: 0.42 },
  "p-2": { fx: 0.52, fy: 0.44 },
  "p-3": { fx: 0.5, fy: 0.46 },
  "p-4": { fx: 0.52, fy: 0.42 },
  "p-5": { fx: 0.62, fy: 0.68 },
  "p-6": { fx: 0.54, fy: 0.38 },
  "p-7": { fx: 0.5, fy: 0.5 },
  "p-8": { fx: 0.6, fy: 0.36 },
  "p-9": { fx: 0.48, fy: 0.4 },
  "p-10": { fx: 0.44, fy: 0.32 },
  "p-11": { fx: 0.42, fy: 0.32 },
  "p-12": { fx: 0.5, fy: 0.42 },
};

const ALL_MEMORY_MEDIA: MemoryMedia[] = [
  ...SHRUTI_PHOTOS.map((p) => ({
    id: p.id,
    src: p.src,
    aspect: p.width / p.height,
    ...(PHOTO_FOCUS_MAP[p.id] ?? { fx: 0.5, fy: 0.42 }),
  })),
  ...FIRST_CHAT_SCREENSHOTS.map((c) => ({
    id: c.id,
    src: c.src,
    aspect: c.width / c.height,
    fx: 0.5,
    fy: 0.45,
  })),
  ...MOMENTS_CHAT_SCREENSHOTS.map((m) => ({
    id: m.id,
    src: m.src,
    aspect: m.width / m.height,
    fx: 0.5,
    fy: 0.45,
  })),
];

interface CameraFocusAnim {
  active: boolean;
  elapsed: number;
  duration: number;
  startPos: THREE.Vector3;
  endPos: THREE.Vector3;
  startTarget: THREE.Vector3;
  endTarget: THREE.Vector3;
  onDone?: () => void;
}

function createStarGlowTexture(): THREE.CanvasTexture {
  const size = 64;
  const cv = document.createElement("canvas");
  cv.width = size;
  cv.height = size;
  const c = cv.getContext("2d")!;
  const grad = c.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  // Crisp bright astronomical core with luminous Milky Way corona
  grad.addColorStop(0, "rgba(255, 255, 255, 1)");
  grad.addColorStop(0.12, "rgba(255, 252, 245, 0.96)");
  grad.addColorStop(0.28, "rgba(255, 226, 175, 0.55)");
  grad.addColorStop(0.58, "rgba(195, 175, 245, 0.16)");
  grad.addColorStop(1, "rgba(0, 0, 0, 0)");
  c.fillStyle = grad;
  c.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(cv);
  tex.needsUpdate = true;
  return tex;
}

function createNebulaGlowTexture(): THREE.CanvasTexture {
  const size = 128;
  const cv = document.createElement("canvas");
  cv.width = size;
  cv.height = size;
  const c = cv.getContext("2d")!;
  const grad = c.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, "rgba(255, 248, 242, 0.52)");
  grad.addColorStop(0.3, "rgba(228, 185, 250, 0.24)");
  grad.addColorStop(0.65, "rgba(110, 150, 255, 0.08)");
  grad.addColorStop(1, "rgba(0, 0, 0, 0)");
  c.fillStyle = grad;
  c.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(cv);
  tex.needsUpdate = true;
  return tex;
}

function SelfWritingLine({
  text,
  charStepMs = 48,
  reducedMotion = false,
}: {
  text: string;
  charStepMs?: number;
  reducedMotion?: boolean;
}) {
  if (reducedMotion) {
    return <span>{text}</span>;
  }

  const words = text.split(" ");
  let runningIdx = 0;

  return (
    <>
      {words.map((word, wIdx) => {
        const chars = word.split("");
        const wordNode = (
          <span key={`${word}-${wIdx}`} style={{ display: "inline-block", whiteSpace: "nowrap" }}>
            {chars.map((ch, cIdx) => {
              const delayMs = runningIdx * charStepMs;
              runningIdx++;
              return (
                <span
                  key={`${wIdx}-${cIdx}`}
                  style={{
                    display: "inline-block",
                    opacity: 0,
                    animation: "galaxyCharWrite 0.55s cubic-bezier(0.22, 1, 0.36, 1) forwards",
                    animationDelay: `${delayMs}ms`,
                  }}
                >
                  {ch}
                </span>
              );
            })}
          </span>
        );
        runningIdx++;
        return (
          <React.Fragment key={`frag-${wIdx}`}>
            {wordNode}
            {wIdx < words.length - 1 ? " " : null}
          </React.Fragment>
        );
      })}
    </>
  );
}

const GALAXY_VISIT_STORAGE_KEY = "gheli_galaxy_visit_count";
let galaxyLoadCountedInWindow = false;

function LiterallySigningSignature({
  reducedMotion = false,
}: {
  name?: string;
  reducedMotion?: boolean;
}) {
  const dashRef = useRef<SVGPathElement>(null);
  const nameRef = useRef<SVGPathElement>(null);
  const underRef = useRef<SVGPathElement>(null);

  useEffect(() => {
    const dash = dashRef.current;
    const sig = nameRef.current;
    const under = underRef.current;

    const initStroke = (el: SVGGeometryElement | null) => {
      if (!el) return 0;
      const len = el.getTotalLength();
      gsap.set(el, { strokeDasharray: len, strokeDashoffset: reducedMotion ? 0 : len });
      return len;
    };

    initStroke(dash);
    initStroke(sig);
    initStroke(under);

    if (reducedMotion) return;

    const tl = gsap.timeline();
    if (dash) tl.to(dash, { strokeDashoffset: 0, duration: 0.34, ease: "power2.out" }, 0.15);
    if (sig) tl.to(sig, { strokeDashoffset: 0, duration: 1.65, ease: "power1.inOut" }, 0.42);
    if (under) tl.to(under, { strokeDashoffset: 0, duration: 0.58, ease: "power2.out" }, 1.85);

    return () => {
      tl.kill();
    };
  }, [reducedMotion]);

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: "0.2rem",
        marginTop: "0.85rem",
      }}
      aria-label="— Umar"
    >
      <div
        style={{
          fontSize: "0.95rem",
          color: "#E9C77D",
          letterSpacing: "0.38em",
          opacity: reducedMotion ? 1 : 0,
          animation: reducedMotion ? undefined : "signSparkleFade 0.75s ease forwards",
        }}
        aria-hidden="true"
      >
        ✦
      </div>
      <svg
        viewBox="0 0 218 56"
        fill="none"
        aria-hidden="true"
        style={{
          width: "clamp(145px, 24vw, 224px)",
          height: "auto",
          overflow: "visible",
          filter: "drop-shadow(0 2px 10px rgba(0, 0, 0, 0.96))",
        }}
      >
        <path
          ref={dashRef}
          d="M 6 33 L 26 33"
          stroke="#FFF2D8"
          strokeWidth="2.3"
          strokeLinecap="round"
        />
        <path
          ref={nameRef}
          d="M 40 12 C 37 32, 42 44, 54 44 C 65 44, 70 29, 73 10 C 70 26, 69 36, 74 40 C 78 31, 83 25, 88 25 C 92 25, 93 31, 92 40 C 96 29, 101 25, 106 25 C 110 25, 111 32, 110 40 C 113 29, 118 25, 123 25 C 127 25, 128 34, 129 40 C 131 41, 134 38, 138 32 C 141 26, 148 25, 150 29 C 147 25, 137 27, 135 36 C 134 41, 141 43, 147 36 C 150 32, 152 29, 152 27 C 151 34, 152 40, 156 40 C 159 38, 162 30, 165 26 C 167 29, 172 27, 175 26 C 172 32, 171 38, 176 40 C 181 41, 187 37, 192 34"
          stroke="#FFF2D8"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          ref={underRef}
          d="M 42 49 C 86 46, 138 44, 188 47"
          stroke="#E9C77D"
          strokeWidth="1.45"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}

export function MemoryGalaxyScene() {
  const reset = useExperienceStore((s) => s.reset);
  const soundEnabled = useExperienceStore((s) => s.soundEnabled);
  const markExperienceCompleted = useExperienceStore((s) => s.markExperienceCompleted);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const resetCameraFnRef = useRef<(() => void) | null>(null);
  const pullBackFromFocusRef = useRef<(() => void) | null>(null);
  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;

  const [webglError, setWebglError] = useState(false);
  const [selectedSrc, setSelectedSrc] = useState<string | null>(null);
  const [modalImgReady, setModalImgReady] = useState(false);
  const [reducedMotionUI, setReducedMotionUI] = useState(false);
  const [finalePhase, setFinalePhase] = useState<number>(0);
  const [isSecondAppearance, setIsSecondAppearance] = useState(false);
  const [secondMsgPhase, setSecondMsgPhase] = useState<"hidden" | "visible" | "done">("hidden");
  const [cornersEmerged, setCornersEmerged] = useState(false);
  const selectedSrcRef = useRef<string | null>(null);
  selectedSrcRef.current = selectedSrc;

  // Track intentional galaxy entries cleanly (StrictMode-safe; survives reload or replay return)
  useEffect(() => {
    const mountedAt = performance.now();
    if (!galaxyLoadCountedInWindow) {
      galaxyLoadCountedInWindow = true;
      try {
        const prev = Number(window.localStorage.getItem(GALAXY_VISIT_STORAGE_KEY) || "0");
        const next = Number.isFinite(prev) ? prev + 1 : 1;
        window.localStorage.setItem(GALAXY_VISIT_STORAGE_KEY, String(next));
        if (next >= 2) {
          setIsSecondAppearance(true);
        }
      } catch { }
    }

    return () => {
      // Only allow next entry to increment if this wasn't an immediate React StrictMode remount
      if (performance.now() - mountedAt > 800) {
        galaxyLoadCountedInWindow = false;
      }
    };
  }, []);

  // Post-finale: unblurred "Enjoy your personal galaxy, Shruti." + atmospheric corner portraits
  // Triggered ONLY after the main text has faded in and completely faded out (finalePhase >= 8)
  useEffect(() => {
    if (finalePhase < 8) return;

    // Genuine completion of the full 12-chapter journey unlocks chapter freedom on return visits
    markExperienceCompleted();

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      setCornersEmerged(true);
      setSecondMsgPhase("visible");
      const tDone = window.setTimeout(() => setSecondMsgPhase("done"), 7500);
      return () => clearTimeout(tDone);
    }

    const tCorners = window.setTimeout(() => setCornersEmerged(true), 650);
    const tMsgIn = window.setTimeout(() => setSecondMsgPhase("visible"), 1200);
    const tMsgOut = window.setTimeout(() => setSecondMsgPhase("done"), 9200);
    return () => {
      clearTimeout(tCorners);
      clearTimeout(tMsgIn);
      clearTimeout(tMsgOut);
    };
  }, [finalePhase, markExperienceCompleted]);

  // Continuous optical blur + dim driver synced directly to the single monotonic clock
  const finaleVisualRef = useRef<{ blurMix: number }>({ blurMix: 0 });

  // Milky Way Cinema Finale:
  // - 0s -> 24.1s: Pure unobstructed bright Milky Way starfield exploration (fades in 0.9s earlier)
  // - 24.1s: Backdrop dim & blur ramp in gently over 1.2s
  // - 25.3s -> 41.3s: Beats 1..4 write themselves sequentially in clean, classy typography
  // - 41.3s: Beat 5 signature literally signs "— Umar" with ink-flow & flourish
  // - 44.5s -> 47.1s: Full message rests gracefully for reading
  // - 47.1s: Text screen smoothly fades out over 1.8s, sharp Milky Way restores
  // - 48.9s+: Galaxy loads its second phase: sharp rotating galaxy with corner portraits & dedication
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotionUI(mq.matches);
    const onMq = (e: MediaQueryListEvent) => setReducedMotionUI(e.matches);
    mq.addEventListener("change", onMq);

    let elapsedMs = 0;
    let lastTick = performance.now();
    let prevPhase = 0;

    const smoothstep01 = (t: number) => {
      const x = t < 0 ? 0 : t > 1 ? 1 : t;
      return x * x * (3 - 2 * x);
    };

    const timer = window.setInterval(() => {
      const now = performance.now();
      const dt = Math.min(250, now - lastTick);
      lastTick = now;

      if (document.hidden || selectedSrcRef.current !== null) return;
      elapsedMs += dt;

      let nextPhase = 0;
      let blurMix = 0;

      // The text screen fades in 0.4s later (24.5s) and fades out 0.3s later (47.4s -> 49.2s)
      // with controlled writing pace across Beats 1..5
      if (elapsedMs < 24500) {
        nextPhase = 0;
        blurMix = 0;
      } else if (elapsedMs < 25700) {
        // 24.5s -> 25.7s: backdrop dim & blur ramp in (1.2s smooth cinematic breathing room)
        nextPhase = 1;
        blurMix = smoothstep01((elapsedMs - 24500) / 1200);
      } else if (elapsedMs < 28500) {
        // 25.7s -> 28.5s: Beat 1 appears & writes itself
        nextPhase = 2;
        blurMix = 1;
      } else if (elapsedMs < 32400) {
        // 28.5s -> 32.4s: Beat 2 appears & writes itself
        nextPhase = 3;
        blurMix = 1;
      } else if (elapsedMs < 37600) {
        // 32.4s -> 37.6s: Beat 3 appears & writes itself
        nextPhase = 4;
        blurMix = 1;
      } else if (elapsedMs < 42000) {
        // 37.6s -> 42.0s: Beat 4 appears & writes itself
        nextPhase = 5;
        blurMix = 1;
      } else if (elapsedMs < 47400) {
        // 42.0s -> 47.4s: Beat 5 (Connected SVG signature traces & rests peacefully before fade-out)
        nextPhase = 6;
        blurMix = 1;
      } else if (elapsedMs < 49200) {
        // 47.4s -> 49.2s: Text screen fades out gently and sharp Milky Way restores
        nextPhase = 7;
        blurMix = 1 - smoothstep01((elapsedMs - 47400) / 1800);
      } else {
        // 49.2s+: Main text finished! Corner portraits & glowy self-writing dedication appear.
        nextPhase = 8;
        blurMix = 0;
      }

      finaleVisualRef.current.blurMix = blurMix;

      if (nextPhase !== prevPhase) {
        prevPhase = nextPhase;
        setFinalePhase(nextPhase);
      }
    }, 80);

    return () => {
      window.clearInterval(timer);
      mq.removeEventListener("change", onMq);
    };
  }, []);

  const closeSelectedMemory = useCallback(() => {
    setSelectedSrc(null);
    setModalImgReady(false);
    pullBackFromFocusRef.current?.();
  }, []);

  useEffect(() => {
    if (!selectedSrc) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeSelectedMemory();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectedSrc, closeSelectedMemory]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: false,
        powerPreference: "high-performance",
      });
    } catch {
      setWebglError(true);
      return;
    }

    const isMobile = window.innerWidth < 768;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const sizes = {
      width: window.innerWidth,
      height: window.innerHeight,
    };

    const dprCap = Math.min(window.devicePixelRatio || 1, isMobile ? 1.25 : 1.5);
    renderer.setSize(sizes.width, sizes.height);
    renderer.setPixelRatio(dprCap);
    renderer.setClearColor(0x030308, 1);

    const scene = new THREE.Scene();

    // Diagonal Milky Way barred-spiral framing tuned for both desktop and mobile viewports
    const isPortrait = sizes.width / sizes.height < 0.85;
    const camera = new THREE.PerspectiveCamera(isPortrait ? 68 : 72, sizes.width / sizes.height, 0.03, 90);
    const introStartPos = new THREE.Vector3(0.45, 0.34, 0.48);
    const overviewCamPos = isPortrait
      ? new THREE.Vector3(2.45, 2.55, 2.45)
      : new THREE.Vector3(2.8, 2.5, 2.8);
    camera.position.copy(reducedMotion ? overviewCamPos : introStartPos);
    scene.add(camera);

    const controls = new OrbitControls(camera, canvas);
    controls.enableDamping = true;
    controls.dampingFactor = 0.055;
    controls.enablePan = false;
    controls.minDistance = 0.28;
    controls.maxDistance = 8.5;
    controls.rotateSpeed = isMobile ? 0.65 : 0.8;
    controls.zoomSpeed = isMobile ? 0.85 : 1.05;

    let userInteracting = false;
    const onControlStart = () => {
      userInteracting = true;
    };
    const onControlEnd = () => {
      userInteracting = false;
    };
    controls.addEventListener("start", onControlStart);
    controls.addEventListener("end", onControlEnd);

    // 1. Dense, expansive Milky Way barred-spiral starfield (108k desktop / 54k mobile)
    const params = {
      count: isMobile ? 54000 : 108000,
      radius: 3.35,
      branches: 4,
      spin: 3.15,
      insideColor: "#FFFDF8",
      goldColor: "#FFCE73",
      ivoryWhite: "#F8FAFF",
      roseColor: "#E87AB5",
      magentaColor: "#B975F5",
      lavenderColor: "#C5A6FF",
      violetColor: "#8C68E8",
      cyanColor: "#7ED2FF",
      blueWhiteColor: "#5AA2FF",
    };

    const starGlowTex = createStarGlowTexture();
    const nebulaGlowTex = createNebulaGlowTexture();

    const pointsGeo = new THREE.BufferGeometry();
    const positions = new Float32Array(params.count * 3);
    const colors = new Float32Array(params.count * 3);
    const sizesAttr = new Float32Array(params.count);
    const phasesAttr = new Float32Array(params.count);
    const alphasAttr = new Float32Array(params.count);

    const cInside = new THREE.Color(params.insideColor);
    const cGold = new THREE.Color(params.goldColor);
    const cWhite = new THREE.Color(params.ivoryWhite);
    const cRose = new THREE.Color(params.roseColor);
    const cMagenta = new THREE.Color(params.magentaColor);
    const cLavender = new THREE.Color(params.lavenderColor);
    const cViolet = new THREE.Color(params.violetColor);
    const cCyan = new THREE.Color(params.cyanColor);
    const cBlueWhite = new THREE.Color(params.blueWhiteColor);
    const multiColorPool = [cGold, cRose, cMagenta, cLavender, cViolet, cCyan, cBlueWhite, cWhite];
    const tmpColor = new THREE.Color();

    const barAngle = -0.58;
    const cosB = Math.cos(barAngle);
    const sinB = Math.sin(barAngle);

    let placed = 0;
    let seedWalk = 0;
    while (placed < params.count) {
      seedWalk++;
      const i3 = placed * 3;
      const negX = Math.random() < 0.5 ? 1 : -1;
      const negY = Math.random() < 0.5 ? 1 : -1;
      const negZ = Math.random() < 0.5 ? 1 : -1;

      // Dense, bright central galactic bar (~14% of stars) feeding the spiral arms across view cleanly
      if (placed % 7 === 0) {
        const uAlong = (Math.random() + Math.random()) - 1.0;
        const barAlong = uAlong * 0.65;
        const barFrac = Math.min(1, Math.abs(barAlong) / 0.65);
        const uAcross = (Math.random() + Math.random() + Math.random()) / 3 - 0.5;
        const barAcross = uAcross * (0.62 - barFrac * 0.24);
        positions[i3] = barAlong * cosB - barAcross * sinB;
        positions[i3 + 1] = Math.pow(Math.random(), 2.7) * negY * 0.16 * (1 - barFrac * 0.45);
        positions[i3 + 2] = barAlong * sinB + barAcross * cosB;

        tmpColor.copy(cInside).lerp(cGold, barFrac * 0.85);
        if (Math.random() > 0.7) tmpColor.lerp(cRose, 0.32);
        colors[i3] = tmpColor.r;
        colors[i3 + 1] = tmpColor.g;
        colors[i3 + 2] = tmpColor.b;

        const isBrightStar = Math.random() > 0.84;
        sizesAttr[placed] = isBrightStar ? 2.5 + Math.random() * 2.0 : 1.0 + Math.random() * 1.4;
        alphasAttr[placed] = (0.72 + Math.random() * 0.28) * (1 - barFrac * 0.2);
        phasesAttr[placed] = Math.random() * Math.PI * 2;
        placed++;
        continue;
      }

      // Sweeping curved logarithmic spiral arms packed with multi-colored stars & subtle dust lanes
      const isOuterTrail = seedWalk % 5 === 0;
      const r = isOuterTrail
        ? (0.45 + Math.pow(Math.random(), 0.9) * 0.62) * params.radius
        : Math.pow(Math.random(), 1.75) * params.radius;
      const armChoice = seedWalk % 6;
      const branchIndex = armChoice < 2 ? 0 : armChoice < 4 ? 2 : armChoice === 4 ? 1 : 3;
      const isMinorSpur = branchIndex === 1 || branchIndex === 3;

      const branchAngle = (branchIndex / params.branches) * Math.PI * 2 + barAngle;
      const spinAngle = r * params.spin + Math.log(1 + r * 2.3) * 0.64;

      const gaussianApprox = ((Math.random() + Math.random() + Math.random()) / 3 - 0.5) * 2.0;
      const angularWidth = (isMinorSpur ? 0.28 : 0.36) * (0.55 + 0.6 * (r / params.radius));
      const deltaAngle = gaussianApprox * angularWidth;

      // Subtle inner concave dark dust lanes
      if (!isMinorSpur && r > 0.42 && r < 2.35 && deltaAngle > -0.16 && deltaAngle < -0.05) {
        if (Math.random() < 0.42) continue;
      }

      const finalAngle = branchAngle + spinAngle + deltaAngle;
      const radialJitter = (Math.random() - 0.5) * (0.1 + r * 0.09);
      const radiusActual = Math.max(0.05, r + radialJitter);

      positions[i3] = Math.cos(finalAngle) * radiusActual;
      positions[i3 + 1] =
        Math.pow(Math.random(), 2.8) * negY * (0.08 + Math.exp(-r * 2.0) * 0.4);
      positions[i3 + 2] = Math.sin(finalAngle) * radiusActual;

      // Rich coherent multi-color stellar blend across ivory, champagne gold, rose, magenta, lavender, violet, cyan & cobalt blue
      const t = Math.min(1.12, r / params.radius);
      const jitterT = Math.max(0, Math.min(1, t + (Math.random() - 0.5) * 0.2));
      if (jitterT < 0.18) {
        tmpColor.copy(cInside).lerp(cGold, jitterT / 0.18);
      } else if (jitterT < 0.42) {
        const u = (jitterT - 0.18) / 0.24;
        tmpColor.copy(cGold).lerp(Math.random() > 0.35 ? cRose : cWhite, u);
      } else if (jitterT < 0.68) {
        const u = (jitterT - 0.42) / 0.26;
        tmpColor.copy(cRose).lerp(Math.random() > 0.4 ? cMagenta : cLavender, u);
      } else if (jitterT < 0.88) {
        const u = (jitterT - 0.68) / 0.2;
        tmpColor.copy(cMagenta).lerp(Math.random() > 0.4 ? cBlueWhite : cViolet, u);
      } else {
        const u = (jitterT - 0.88) / 0.12;
        tmpColor.copy(cBlueWhite).lerp(cCyan, u);
      }

      // Natural sparkling multicolored stellar diversity mixed throughout arms
      if (Math.random() > 0.68) {
        const accent = multiColorPool[seedWalk % multiColorPool.length];
        tmpColor.lerp(accent, 0.45 + Math.random() * 0.35);
      }

      colors[i3] = tmpColor.r;
      colors[i3 + 1] = tmpColor.g;
      colors[i3 + 2] = tmpColor.b;

      const tier = Math.random();
      if (tier > 0.945) {
        sizesAttr[placed] = 3.5 + Math.random() * 2.4;
        alphasAttr[placed] = 0.9 + Math.random() * 0.1;
      } else if (tier > 0.66) {
        sizesAttr[placed] = 1.75 + Math.random() * 1.4;
        alphasAttr[placed] = 0.66 + Math.random() * 0.3;
      } else {
        sizesAttr[placed] = 0.85 + Math.random() * 0.95;
        alphasAttr[placed] = 0.38 + Math.random() * 0.38;
      }
      alphasAttr[placed] *= (isMinorSpur ? 0.82 : 1.0) * (1.0 - t * 0.14);
      phasesAttr[placed] = negX * (Math.random() * Math.PI * 2);
      placed++;
    }

    pointsGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    pointsGeo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    pointsGeo.setAttribute("aSize", new THREE.BufferAttribute(sizesAttr, 1));
    pointsGeo.setAttribute("aPhase", new THREE.BufferAttribute(phasesAttr, 1));
    pointsGeo.setAttribute("aAlpha", new THREE.BufferAttribute(alphasAttr, 1));

    const galaxyRoot = new THREE.Group();
    scene.add(galaxyRoot);

    const pointsMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: dprCap },
        uScale: { value: isMobile ? 5.2 : 4.5 },
        uAwaken: { value: reducedMotion ? 1.0 : 0.0 },
      },
      vertexShader: `
        attribute float aSize;
        attribute float aPhase;
        attribute float aAlpha;
        varying vec3 vColor;
        varying float vAlpha;
        uniform float uTime;
        uniform float uPixelRatio;
        uniform float uScale;
        uniform float uAwaken;
        void main() {
          vColor = color;
          float twinkle = 0.88 + 0.12 * sin(uTime * 1.35 + aPhase);
          float radialDist = length(position.xz) / 3.05;
          float awakenMask = smoothstep(radialDist - 0.25, radialDist + 0.08, uAwaken * 1.34);
          vAlpha = aAlpha * twinkle * awakenMask;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          float dist = max(0.32, -mvPos.z);
          gl_PointSize = clamp(aSize * uScale * uPixelRatio / dist, 1.2, 24.0);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          vec2 uv = gl_PointCoord - vec2(0.5);
          float d2 = dot(uv, uv) * 4.0;
          if (d2 > 1.0) discard;
          float core = exp(-d2 * 11.0);
          float halo = exp(-d2 * 3.2) * 0.54;
          float intensity = (core + halo) * vAlpha;
          vec3 starCol = mix(vColor, vec3(1.0, 0.99, 0.96), core * 0.55);
          gl_FragColor = vec4(starCol * intensity, intensity);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexColors: true,
    });

    const starPoints = new THREE.Points(pointsGeo, pointsMat);
    galaxyRoot.add(starPoints);

    // Rich multicolored glowing nebula dust band & H-II star-forming clouds
    const nebulaCount = isMobile ? 960 : 1950;
    const nebulaGeo = new THREE.BufferGeometry();
    const nebulaPos = new Float32Array(nebulaCount * 3);
    const nebulaCol = new Float32Array(nebulaCount * 3);
    for (let i = 0; i < nebulaCount; i++) {
      const i3 = i * 3;
      const neg = Math.random() < 0.5 ? 1 : -1;
      const r = (0.14 + Math.pow(Math.random(), 0.92) * 0.94) * params.radius;
      const spinAngle = r * params.spin + Math.log(1 + r * 2.3) * 0.64;
      const branchAngle = ((i % params.branches) / params.branches) * Math.PI * 2 + barAngle;
      const angOffset = (Math.random() - 0.5) * (0.3 + r * 0.16);

      nebulaPos[i3] = Math.cos(branchAngle + spinAngle + angOffset) * r;
      nebulaPos[i3 + 1] = Math.pow(Math.random(), 2.2) * neg * 0.11;
      nebulaPos[i3 + 2] = Math.sin(branchAngle + spinAngle + angOffset) * r;

      const t = r / params.radius;
      if (t < 0.28) {
        tmpColor.copy(cGold).lerp(cRose, t / 0.28);
      } else if (t < 0.58) {
        tmpColor.copy(cRose).lerp(cMagenta, (t - 0.28) / 0.3);
      } else if (t < 0.82) {
        tmpColor.copy(cMagenta).lerp(cBlueWhite, (t - 0.58) / 0.24);
      } else {
        tmpColor.copy(cBlueWhite).lerp(cCyan, Math.min(1, (t - 0.82) / 0.18));
      }
      nebulaCol[i3] = tmpColor.r;
      nebulaCol[i3 + 1] = tmpColor.g;
      nebulaCol[i3 + 2] = tmpColor.b;
    }
    nebulaGeo.setAttribute("position", new THREE.BufferAttribute(nebulaPos, 3));
    nebulaGeo.setAttribute("color", new THREE.BufferAttribute(nebulaCol, 3));
    const nebulaMat = new THREE.PointsMaterial({
      size: isMobile ? 0.32 : 0.3,
      map: nebulaGlowTex,
      sizeAttenuation: true,
      depthWrite: false,
      transparent: true,
      opacity: 0.16,
      blending: THREE.AdditiveBlending,
      vertexColors: true,
    });
    const nebulaPoints = new THREE.Points(nebulaGeo, nebulaMat);
    galaxyRoot.add(nebulaPoints);

    // Dense, noticeably warmer & brighter central galactic bulge
    const coreGeo = new THREE.BufferGeometry();
    const coreCount = isMobile ? 3200 : 5800;
    const corePos = new Float32Array(coreCount * 3);
    const coreCol = new Float32Array(coreCount * 3);
    const coreSizes = new Float32Array(coreCount);
    const corePhases = new Float32Array(coreCount);
    const coreAlphas = new Float32Array(coreCount);
    for (let i = 0; i < coreCount; i++) {
      const i3 = i * 3;
      const rr = Math.pow(Math.random(), 2.4) * 0.72;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      corePos[i3] = Math.sin(phi) * Math.cos(theta) * rr;
      corePos[i3 + 1] = Math.cos(phi) * rr * 0.4;
      corePos[i3 + 2] = Math.sin(phi) * Math.sin(theta) * rr;
      const ratio = Math.min(1, rr / 0.72);
      tmpColor.copy(cInside).lerp(cGold, ratio * 0.85);
      coreCol[i3] = tmpColor.r;
      coreCol[i3 + 1] = tmpColor.g;
      coreCol[i3 + 2] = tmpColor.b;
      coreSizes[i] = 1.6 + (1 - ratio) * 2.2 + Math.random() * 1.1;
      corePhases[i] = Math.random() * Math.PI * 2;
      coreAlphas[i] = 0.55 + (1 - ratio) * 0.45;
    }
    coreGeo.setAttribute("position", new THREE.BufferAttribute(corePos, 3));
    coreGeo.setAttribute("color", new THREE.BufferAttribute(coreCol, 3));
    coreGeo.setAttribute("aSize", new THREE.BufferAttribute(coreSizes, 1));
    coreGeo.setAttribute("aPhase", new THREE.BufferAttribute(corePhases, 1));
    coreGeo.setAttribute("aAlpha", new THREE.BufferAttribute(coreAlphas, 1));
    const coreMat = pointsMat.clone();
    coreMat.uniforms = {
      uTime: pointsMat.uniforms.uTime,
      uPixelRatio: pointsMat.uniforms.uPixelRatio,
      uScale: { value: isMobile ? 5.1 : 4.5 },
      uAwaken: pointsMat.uniforms.uAwaken,
    };
    const corePoints = new THREE.Points(coreGeo, coreMat);
    galaxyRoot.add(corePoints);

    // Dummy reference kept for cleanup compatibility
    const gemGeo = new THREE.BufferGeometry();
    const gemMat = new THREE.PointsMaterial({ visible: false });

    // Soft central galactic core bloom halo
    const coreHaloMat = new THREE.SpriteMaterial({
      map: nebulaGlowTex,
      color: new THREE.Color("#FFE9BE"),
      transparent: true,
      opacity: 0.46,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const coreHaloSprite = new THREE.Sprite(coreHaloMat);
    coreHaloSprite.scale.set(2.15, 1.35, 1);
    galaxyRoot.add(coreHaloSprite);

    // Distant deep-space background starfield for vast scale
    const bgCount = isMobile ? 1200 : 2400;
    const bgGeo = new THREE.BufferGeometry();
    const bgPos = new Float32Array(bgCount * 3);
    for (let i = 0; i < bgCount; i++) {
      const i3 = i * 3;
      const rBg = 9 + Math.random() * 18;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      bgPos[i3] = rBg * Math.sin(phi) * Math.cos(theta);
      bgPos[i3 + 1] = rBg * Math.cos(phi);
      bgPos[i3 + 2] = rBg * Math.sin(phi) * Math.sin(theta);
    }
    bgGeo.setAttribute("position", new THREE.BufferAttribute(bgPos, 3));
    const bgMat = new THREE.PointsMaterial({
      size: isMobile ? 0.045 : 0.035,
      map: starGlowTex,
      color: new THREE.Color("#E8EEFF"),
      sizeAttenuation: true,
      depthWrite: false,
      transparent: true,
      opacity: 0.62,
      blending: THREE.AdditiveBlending,
    });
    const bgStars = new THREE.Points(bgGeo, bgMat);
    scene.add(bgStars);

    // 2. Luminous miniature celestial photo planets embedded across all 3 spiral arms
    // Each planet uses spherical curvature projection, limb darkening, atmospheric Fresnel rim lighting,
    // and champagne/ivory/lavender/rose cosmic corona matching surrounding stars.
    const spritesGroup = new THREE.Group();
    galaxyRoot.add(spritesGroup);

    const createdTextures: THREE.Texture[] = [];
    const createdMaterials: THREE.SpriteMaterial[] = [];
    const spriteObjects: Array<{
      sprite: THREE.Sprite;
      orbitSpeed: number;
      bobPhase: number;
      baseY: number;
      baseScale: number;
      pulseSpeed: number;
    }> = [];
    const raycastSprites: THREE.Sprite[] = [];

    const spriteCount = isMobile ? 260 : 380;
    let isDisposed = false;

    const PLANET_RIMS = [
      { core: "rgba(255, 248, 235, 1.0)", glow: "rgba(255, 224, 150, 0.72)", outer: "rgba(240, 200, 110, 0)" }, // Brilliant Champagne Gold
      { core: "rgba(248, 240, 255, 1.0)", glow: "rgba(215, 195, 255, 0.68)", outer: "rgba(180, 160, 250, 0)" }, // Luminous Lavender
      { core: "rgba(255, 240, 248, 1.0)", glow: "rgba(255, 185, 210, 0.68)", outer: "rgba(240, 160, 190, 0)" }, // Luminous Rose
    ] as const;

    // Precompute shared spherical shading + Fresnel rim + specular crescent overlay once for all planets
    const PLANET_DIM = 192;
    const PLANET_CX = PLANET_DIM / 2;
    const PLANET_CY = PLANET_DIM / 2;
    const PLANET_SPHERE_R = Math.floor(PLANET_DIM * 0.4);
    const sharedOverlay = document.createElement("canvas");
    sharedOverlay.width = PLANET_DIM;
    sharedOverlay.height = PLANET_DIM;
    const ovCtx = sharedOverlay.getContext("2d");
    if (ovCtx) {
      // Subtle spherical limb darkening + Fresnel rim
      const limbGrad = ovCtx.createRadialGradient(
        PLANET_CX - PLANET_SPHERE_R * 0.12,
        PLANET_CY - PLANET_SPHERE_R * 0.14,
        PLANET_SPHERE_R * 0.25,
        PLANET_CX,
        PLANET_CY,
        PLANET_SPHERE_R
      );
      limbGrad.addColorStop(0, "rgba(255, 252, 245, 0)");
      limbGrad.addColorStop(0.72, "rgba(10, 8, 18, 0.12)");
      limbGrad.addColorStop(0.92, "rgba(255, 240, 215, 0.28)");
      limbGrad.addColorStop(1, "rgba(255, 245, 225, 0.58)");
      ovCtx.fillStyle = limbGrad;
      ovCtx.beginPath();
      ovCtx.arc(PLANET_CX, PLANET_CY, PLANET_SPHERE_R, 0, Math.PI * 2);
      ovCtx.fill();

      // Delicate top-left celestial crescent specular highlight
      const spec = ovCtx.createRadialGradient(
        PLANET_CX - PLANET_SPHERE_R * 0.35,
        PLANET_CY - PLANET_SPHERE_R * 0.38,
        0,
        PLANET_CX - PLANET_SPHERE_R * 0.35,
        PLANET_CY - PLANET_SPHERE_R * 0.38,
        PLANET_SPHERE_R * 0.82
      );
      spec.addColorStop(0, "rgba(255, 255, 255, 0.42)");
      spec.addColorStop(0.35, "rgba(255, 250, 240, 0.16)");
      spec.addColorStop(1, "rgba(255, 252, 245, 0)");
      ovCtx.fillStyle = spec;
      ovCtx.beginPath();
      ovCtx.arc(PLANET_CX, PLANET_CY, PLANET_SPHERE_R, 0, Math.PI * 2);
      ovCtx.fill();
    }

    const createCelestialPlanetTexture = async (
      src: string,
      rimVariant: (typeof PLANET_RIMS)[number],
      focal?: { fx: number; fy: number }
    ): Promise<THREE.CanvasTexture | null> => {
      try {
        let bmp: ImageBitmap | HTMLImageElement;
        let iw = 0;
        let ih = 0;
        if (typeof createImageBitmap === "function") {
          const resp = await fetch(src);
          if (!resp.ok || isDisposed) return null;
          const blob = await resp.blob();
          if (isDisposed) return null;
          bmp = await createImageBitmap(blob);
          iw = bmp.width;
          ih = bmp.height;
        } else {
          const img = new Image();
          img.crossOrigin = "anonymous";
          img.src = src;
          await img.decode();
          bmp = img;
          iw = img.width;
          ih = img.height;
        }
        if (isDisposed || iw === 0 || ih === 0) {
          if ("close" in bmp && typeof bmp.close === "function") bmp.close();
          return null;
        }

        const cv = document.createElement("canvas");
        cv.width = PLANET_DIM;
        cv.height = PLANET_DIM;
        const c = cv.getContext("2d");
        if (!c) {
          if ("close" in bmp && typeof bmp.close === "function") bmp.close();
          return null;
        }

        const outerR = PLANET_DIM * 0.5;
        const halo = c.createRadialGradient(
          PLANET_CX,
          PLANET_CY,
          PLANET_SPHERE_R * 0.85,
          PLANET_CX,
          PLANET_CY,
          outerR
        );
        halo.addColorStop(0, rimVariant.core);
        halo.addColorStop(0.38, rimVariant.glow);
        halo.addColorStop(1, rimVariant.outer);
        c.fillStyle = halo;
        c.beginPath();
        c.arc(PLANET_CX, PLANET_CY, outerR, 0, Math.PI * 2);
        c.fill();

        const cropSize = PLANET_SPHERE_R * 2;
        const imgScale = Math.max(cropSize / iw, cropSize / ih);
        const dw = iw * imgScale;
        const dh = ih * imgScale;
        const fx = focal?.fx ?? 0.5;
        const fy = focal?.fy ?? (ih > iw ? 0.38 : 0.45);
        const drawX =
          PLANET_CX - PLANET_SPHERE_R + Math.min(0, Math.max(cropSize - dw, cropSize * 0.5 - fx * dw));
        const drawY =
          PLANET_CY - PLANET_SPHERE_R + Math.min(0, Math.max(cropSize - dh, cropSize * 0.5 - fy * dh));

        c.save();
        c.beginPath();
        c.arc(PLANET_CX, PLANET_CY, PLANET_SPHERE_R, 0, Math.PI * 2);
        c.clip();
        c.drawImage(bmp, drawX, drawY, dw, dh);
        c.drawImage(sharedOverlay, 0, 0);
        c.restore();

        if ("close" in bmp && typeof bmp.close === "function") bmp.close();

        const tex = new THREE.CanvasTexture(cv);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.needsUpdate = true;
        return tex;
      } catch {
        return null;
      }
    };

    // Decode & upload planet textures quickly in parallel async batches (~1s total, zero mount freeze)
    (async () => {
      const valid: Array<{ item: MemoryMedia; mat: THREE.SpriteMaterial }> = [];
      const batchSize = 8;
      for (let start = 0; start < ALL_MEMORY_MEDIA.length; start += batchSize) {
        if (isDisposed) return;
        const slice = ALL_MEMORY_MEDIA.slice(start, start + batchSize);
        const batchResults = await Promise.all(
          slice.map(async (item, localIdx) => {
            const idx = start + localIdx;
            const rimVariant = PLANET_RIMS[idx % PLANET_RIMS.length];
            const tex = await createCelestialPlanetTexture(item.src, rimVariant, {
              fx: item.fx ?? 0.5,
              fy: item.fy ?? 0.42,
            });
            if (!tex || isDisposed) return null;
            createdTextures.push(tex);
            const mat = new THREE.SpriteMaterial({
              map: tex,
              transparent: true,
              opacity: 0.95,
              depthWrite: false,
            });
            createdMaterials.push(mat);
            return { item, mat };
          })
        );
        for (const r of batchResults) {
          if (r) valid.push(r);
        }
      }

      if (isDisposed || valid.length === 0) return;

      const shrutiEntries = valid.filter((v) => v.item.src.includes("/images/shruti/"));
      const otherEntries = valid.filter((v) => !v.item.src.includes("/images/shruti/"));

      const shuffledOrder: typeof valid = [];
      const maxRounds = 18;
      for (let round = 0; round < maxRounds; round++) {
        // Two full passes of Shruti's portraits per round so her photos richly crowd the spiral arms
        for (let sub = 0; sub < 2; sub++) {
          const roundShruti = [...shrutiEntries].sort(() => Math.random() - 0.5);
          for (let k = 0; k < roundShruti.length; k++) {
            if (
              shuffledOrder.length > 0 &&
              shuffledOrder[shuffledOrder.length - 1].item.src === roundShruti[k].item.src &&
              roundShruti.length > 1
            ) {
              const swapIdx = (k + 1) % roundShruti.length;
              [roundShruti[k], roundShruti[swapIdx]] = [roundShruti[swapIdx], roundShruti[k]];
            }
            shuffledOrder.push(roundShruti[k]);
          }
        }
        if (otherEntries.length > 0) {
          shuffledOrder.push(otherEntries[round % otherEntries.length]);
        }
      }

      // O(1) spatial hash grid prevents O(N^2) spacing checks across candidate attempts
      const gridCell = 0.72;
      const spatialGrid = new Map<string, Array<{ x: number; y: number; z: number; src: string }>>();
      const cellKey = (gx: number, gz: number) => `${gx},${gz}`;
      const minSamePhotoDistSq = 0.62 * 0.62;
      const minAnyPhotoDistSq = 0.14 * 0.14;

      for (let i = 0; i < spriteCount; i++) {
        if (isDisposed) return;
        const entry = shuffledOrder[i % shuffledOrder.length];
        let bestX = 0;
        let bestY = 0;
        let bestZ = 0;
        let bestR = 0.5;

        for (let attempt = 0; attempt < 22; attempt++) {
          const r = 0.24 + Math.pow(Math.random(), 1.0) * (params.radius - 0.12);
          const spinAngle = r * params.spin + Math.log(1 + r * 2.4) * 0.68;
          const branchIdx = (i + attempt) % params.branches;
          const branchAngle = (branchIdx / params.branches) * Math.PI * 2 + barAngle;
          const spread = 0.22 * (0.55 + r / params.radius);
          const cx = Math.cos(branchAngle + spinAngle) * r + (Math.random() - 0.5) * spread;
          const cy = (Math.random() - 0.5) * 0.22;
          const cz = Math.sin(branchAngle + spinAngle) * r + (Math.random() - 0.5) * spread;

          const gx = Math.floor(cx / gridCell);
          const gz = Math.floor(cz / gridCell);
          let tooClose = false;

          outerLoop: for (let ox = -1; ox <= 1; ox++) {
            for (let oz = -1; oz <= 1; oz++) {
              const bucket = spatialGrid.get(cellKey(gx + ox, gz + oz));
              if (!bucket) continue;
              for (let pIdx = 0; pIdx < bucket.length; pIdx++) {
                const p = bucket[pIdx];
                const dx = cx - p.x;
                const dy = cy - p.y;
                const dz = cz - p.z;
                const distSq = dx * dx + dy * dy + dz * dz;
                if (p.src === entry.item.src && distSq < minSamePhotoDistSq) {
                  tooClose = true;
                  break outerLoop;
                }
                if (distSq < minAnyPhotoDistSq) {
                  tooClose = true;
                  break outerLoop;
                }
              }
            }
          }

          bestX = cx;
          bestY = cy;
          bestZ = cz;
          bestR = r;
          if (!tooClose) break;
        }

        const bgx = Math.floor(bestX / gridCell);
        const bgz = Math.floor(bestZ / gridCell);
        const k = cellKey(bgx, bgz);
        const list = spatialGrid.get(k);
        const pt = { x: bestX, y: bestY, z: bestZ, src: entry.item.src };
        if (list) list.push(pt);
        else spatialGrid.set(k, [pt]);

        const sprite = new THREE.Sprite(entry.mat);
        sprite.position.set(bestX, bestY, bestZ);

        const isHeroPlanet = i % 4 === 0;
        const baseScale = isMobile
          ? isHeroPlanet
            ? 0.14 + Math.random() * 0.035
            : 0.086 + Math.random() * 0.038
          : isHeroPlanet
            ? 0.13 + Math.random() * 0.035
            : 0.078 + Math.random() * 0.032;
        sprite.scale.set(baseScale, baseScale, 1);
        sprite.userData = { src: entry.item.src };

        spritesGroup.add(sprite);
        raycastSprites.push(sprite);
        spriteObjects.push({
          sprite,
          orbitSpeed: (0.015 + Math.random() * 0.018) * (1 - Math.min(0.65, bestR / params.radius)),
          bobPhase: Math.random() * Math.PI * 2,
          baseY: bestY,
          baseScale,
          pulseSpeed: 0.9 + Math.random() * 1.1,
        });

        if (i % 45 === 44) {
          await new Promise<void>((res) => setTimeout(res, 8));
        }
      }
    })();

    // Camera entry pull-back & smooth click-focus choreography
    let introElapsed = 0;
    const introDuration = reducedMotion ? 0 : 3.2;

    const focusAnim: CameraFocusAnim = {
      active: false,
      elapsed: 0,
      duration: 0.72,
      startPos: new THREE.Vector3(),
      endPos: new THREE.Vector3(),
      startTarget: new THREE.Vector3(),
      endTarget: new THREE.Vector3(),
    };
    const savedBeforeFocus = {
      pos: overviewCamPos.clone(),
      target: new THREE.Vector3(0, 0, 0),
    };

    const startCameraGlide = (
      endPos: THREE.Vector3,
      endTarget: THREE.Vector3,
      duration: number,
      onDone?: () => void
    ) => {
      if (reducedMotion) {
        camera.position.copy(endPos);
        controls.target.copy(endTarget);
        controls.update();
        onDone?.();
        return;
      }
      focusAnim.active = true;
      focusAnim.elapsed = 0;
      focusAnim.duration = duration;
      focusAnim.startPos.copy(camera.position);
      focusAnim.endPos.copy(endPos);
      focusAnim.startTarget.copy(controls.target);
      focusAnim.endTarget.copy(endTarget);
      focusAnim.onDone = onDone;
    };

    resetCameraFnRef.current = () => {
      introElapsed = introDuration;
      startCameraGlide(overviewCamPos, new THREE.Vector3(0, 0, 0), 0.85);
    };

    pullBackFromFocusRef.current = () => {
      startCameraGlide(savedBeforeFocus.pos, savedBeforeFocus.target, 0.7);
    };

    // Raycaster tap to glide camera toward a glowing memory planet and reveal it
    let selectedOpen = false;
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downX = 0;
    let downY = 0;

    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };

    const onPointerUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return;
      pointer.x = (e.clientX / sizes.width) * 2 - 1;
      pointer.y = -(e.clientY / sizes.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(raycastSprites, false);
      if (hits.length > 0) {
        const hitObj = hits[0].object;
        const src = hitObj.userData?.src as string | undefined;
        if (!src) return;

        savedBeforeFocus.pos.copy(camera.position);
        savedBeforeFocus.target.copy(controls.target);

        const worldPos = new THREE.Vector3();
        hitObj.getWorldPosition(worldPos);
        const dir = camera.position.clone().sub(worldPos);
        if (dir.lengthSq() < 0.0001) dir.set(0.4, 0.3, 0.4);
        dir.normalize();
        const zoomPos = worldPos.clone().add(dir.multiplyScalar(0.42));

        introElapsed = introDuration;
        selectedOpen = true;
        setModalImgReady(false);
        const pre = new Image();
        pre.src = src;
        if (typeof pre.decode === "function") {
          pre.decode().catch(() => { });
        }
        if (soundEnabledRef.current) audioSynth.playGentleChime(783.99);

        startCameraGlide(zoomPos, worldPos, 0.62, () => {
          setSelectedSrc(src);
        });
      }
    };

    canvas.addEventListener("pointerdown", onPointerDown);
    canvas.addEventListener("pointerup", onPointerUp);

    // Lightweight WebGL 2-pass optical Gaussian blur + darkening post-process for the text overlay
    // (avoids expensive CSS backdrop-filter; active ONLY when blurMix > 0.002)
    let rtFull: THREE.WebGLRenderTarget | null = null;
    let rtBlurA: THREE.WebGLRenderTarget | null = null;
    let rtBlurB: THREE.WebGLRenderTarget | null = null;

    const blurScene = new THREE.Scene();
    const blurCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const quadGeo = new THREE.PlaneGeometry(2, 2);

    const blurPassMat = new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: null as THREE.Texture | null },
        uTexelStep: { value: new THREE.Vector2(1 / 400, 0) },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
      `,
      fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform vec2 uTexelStep;
        varying vec2 vUv;
        void main() {
          vec4 sum = texture2D(tDiffuse, vUv) * 0.227027;
          sum += texture2D(tDiffuse, clamp(vUv + uTexelStep * 1.5, 0.0, 1.0)) * 0.1945946;
          sum += texture2D(tDiffuse, clamp(vUv - uTexelStep * 1.5, 0.0, 1.0)) * 0.1945946;
          sum += texture2D(tDiffuse, clamp(vUv + uTexelStep * 3.5, 0.0, 1.0)) * 0.1216216;
          sum += texture2D(tDiffuse, clamp(vUv - uTexelStep * 3.5, 0.0, 1.0)) * 0.1216216;
          sum += texture2D(tDiffuse, clamp(vUv + uTexelStep * 6.0, 0.0, 1.0)) * 0.0702703;
          sum += texture2D(tDiffuse, clamp(vUv - uTexelStep * 6.0, 0.0, 1.0)) * 0.0702703;
          gl_FragColor = sum;
        }
      `,
      depthTest: false,
      depthWrite: false,
    });

    const compositeMat = new THREE.ShaderMaterial({
      uniforms: {
        tSharp: { value: null as THREE.Texture | null },
        tBlur: { value: null as THREE.Texture | null },
        uMix: { value: 0 },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
      `,
      fragmentShader: `
        uniform sampler2D tSharp;
        uniform sampler2D tBlur;
        uniform float uMix;
        varying vec2 vUv;
        void main() {
          vec4 sharp = texture2D(tSharp, vUv);
          vec4 blurred = texture2D(tBlur, vUv);
          float dist = length(vUv - vec2(0.5)) * 1.414;
          float vig = mix(1.0, 0.55, smoothstep(0.25, 1.0, dist));
          // Darken substantially while retaining clearly perceptible blurred Milky Way core & spiral silhouette
          vec3 darkBlurred = blurred.rgb * 0.56 * vig;
          vec3 darkSharp = sharp.rgb * 0.28 * vig;
          vec3 targetBg = mix(darkSharp, darkBlurred, 0.94);
          gl_FragColor = vec4(mix(sharp.rgb, targetBg, uMix), 1.0);
        }
      `,
      depthTest: false,
      depthWrite: false,
    });

    const postQuad = new THREE.Mesh(quadGeo, blurPassMat);
    blurScene.add(postQuad);

    const ensureBlurTargets = () => {
      const fullW = Math.max(1, Math.round(sizes.width * Math.min(dprCap, 1.25)));
      const fullH = Math.max(1, Math.round(sizes.height * Math.min(dprCap, 1.25)));
      const blurW = Math.max(160, Math.round(sizes.width * 0.22));
      const blurH = Math.max(96, Math.round(sizes.height * 0.22));
      if (!rtFull || rtFull.width !== fullW || rtFull.height !== fullH) {
        rtFull?.dispose();
        rtBlurA?.dispose();
        rtBlurB?.dispose();
        const opts = { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true };
        const bOpts = { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
        rtFull = new THREE.WebGLRenderTarget(fullW, fullH, opts);
        rtBlurA = new THREE.WebGLRenderTarget(blurW, blurH, bOpts);
        rtBlurB = new THREE.WebGLRenderTarget(blurW, blurH, bOpts);
      }
    };

    const onResize = () => {
      sizes.width = window.innerWidth;
      sizes.height = window.innerHeight;
      camera.aspect = sizes.width / sizes.height;
      camera.updateProjectionMatrix();
      const nextDpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.25 : 1.5);
      renderer.setSize(sizes.width, sizes.height);
      renderer.setPixelRatio(nextDpr);
      pointsMat.uniforms.uPixelRatio.value = nextDpr;
      coreMat.uniforms.uPixelRatio.value = nextDpr;
      rtFull?.dispose();
      rtFull = null;
    };
    window.addEventListener("resize", onResize);

    // Render loop (tab-visibility aware so hidden tabs pause cleanly without time jumps)
    let rafId = 0;
    let prevTime = performance.now();
    let isTabHidden = document.hidden;
    let awakenElapsed = reducedMotion ? 3.2 : 0;

    const tick = (now: number) => {
      if (isDisposed || isTabHidden) return;
      const dt = Math.min((now - prevTime) / 1000, 0.05);
      prevTime = now;

      // Smooth luminous core-outward awakening reveal integrated directly into Chapter 12 mount
      if (awakenElapsed < 3.2) {
        awakenElapsed = Math.min(3.2, awakenElapsed + dt);
        const ap = awakenElapsed / 3.2;
        const easedAwaken = 1 - Math.pow(1 - ap, 2.4);
        pointsMat.uniforms.uAwaken.value = easedAwaken;
        nebulaMat.opacity = 0.13 * easedAwaken;
        // Core blooms warmly first, then settles naturally into galactic bulge
        const coreFlash = Math.sin(Math.min(1, ap * 1.45) * Math.PI) * 0.42;
        coreHaloMat.opacity = 0.46 * Math.min(1, ap * 2.2) + coreFlash;
      }

      if (focusAnim.active) {
        focusAnim.elapsed += dt;
        const p = Math.min(1, focusAnim.elapsed / focusAnim.duration);
        const eased = 1 - Math.pow(1 - p, 3);
        camera.position.lerpVectors(focusAnim.startPos, focusAnim.endPos, eased);
        controls.target.lerpVectors(focusAnim.startTarget, focusAnim.endTarget, eased);
        controls.update();
        if (p >= 1) {
          focusAnim.active = false;
          const cb = focusAnim.onDone;
          focusAnim.onDone = undefined;
          cb?.();
        }
      } else if (introElapsed < introDuration) {
        introElapsed += dt;
        const p = Math.min(1, introElapsed / introDuration);
        const eased = 1 - Math.pow(1 - p, 3);
        camera.position.lerpVectors(introStartPos, overviewCamPos, eased);
        camera.lookAt(0, 0, 0);
      } else {
        controls.update();
      }

      if (!reducedMotion && !userInteracting && !focusAnim.active && !selectedOpen) {
        // Serene cosmic spiral drift + subtle star twinkle
        const rotSpeed = 0.042 * dt;
        galaxyRoot.rotation.y += rotSpeed;
        bgStars.rotation.y += rotSpeed * 0.15;
        const tSec = now * 0.001;
        pointsMat.uniforms.uTime.value = tSec;

        for (let i = 0; i < spriteObjects.length; i += 4) {
          const item = spriteObjects[i];
          item.sprite.position.y =
            item.baseY + Math.sin(tSec * item.pulseSpeed * 0.55 + item.bobPhase) * 0.007;
        }
      }

      if (!selectedOpen || focusAnim.active || userInteracting) {
        const blurMix = reducedMotion ? 0 : finaleVisualRef.current.blurMix;
        if (blurMix > 0.002) {
          ensureBlurTargets();
          renderer.setRenderTarget(rtFull);
          renderer.render(scene, camera);

          const bw = rtBlurA!.width;
          const bh = rtBlurA!.height;
          postQuad.material = blurPassMat;
          blurPassMat.uniforms.tDiffuse.value = rtFull!.texture;
          blurPassMat.uniforms.uTexelStep.value.set(1.2 / bw, 0);
          renderer.setRenderTarget(rtBlurA);
          renderer.render(blurScene, blurCam);

          blurPassMat.uniforms.tDiffuse.value = rtBlurA!.texture;
          blurPassMat.uniforms.uTexelStep.value.set(0, 1.2 / bh);
          renderer.setRenderTarget(rtBlurB);
          renderer.render(blurScene, blurCam);

          postQuad.material = compositeMat;
          compositeMat.uniforms.tSharp.value = rtFull!.texture;
          compositeMat.uniforms.tBlur.value = rtBlurB!.texture;
          compositeMat.uniforms.uMix.value = blurMix;
          renderer.setRenderTarget(null);
          renderer.render(blurScene, blurCam);
        } else {
          renderer.setRenderTarget(null);
          renderer.render(scene, camera);
        }
      }
      rafId = requestAnimationFrame(tick);
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        isTabHidden = true;
        cancelAnimationFrame(rafId);
      } else {
        isTabHidden = false;
        prevTime = performance.now();
        if (!isDisposed) {
          rafId = requestAnimationFrame(tick);
        }
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    if (!isTabHidden) {
      rafId = requestAnimationFrame(tick);
    }

    const origPullBack = pullBackFromFocusRef.current;
    pullBackFromFocusRef.current = () => {
      selectedOpen = false;
      origPullBack?.();
    };

    return () => {
      isDisposed = true;
      cancelAnimationFrame(rafId);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("resize", onResize);
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointerup", onPointerUp);
      controls.removeEventListener("start", onControlStart);
      controls.removeEventListener("end", onControlEnd);
      controls.dispose();
      rtFull?.dispose();
      rtBlurA?.dispose();
      rtBlurB?.dispose();
      quadGeo.dispose();
      blurPassMat.dispose();
      compositeMat.dispose();
      pointsGeo.dispose();
      pointsMat.dispose();
      nebulaGeo.dispose();
      nebulaMat.dispose();
      gemGeo.dispose();
      gemMat.dispose();
      coreGeo.dispose();
      coreMat.dispose();
      coreHaloMat.dispose();
      bgGeo.dispose();
      bgMat.dispose();
      starGlowTex.dispose();
      nebulaGlowTex.dispose();
      createdMaterials.forEach((m) => m.dispose());
      createdTextures.forEach((t) => t.dispose());
      renderer.dispose();
    };
  }, []);

  const handleReplayJourney = () => {
    if (soundEnabled) audioSynth.playGentleChime(523.25);
    reset();
  };

  if (webglError) {
    return (
      <section
        style={{
          position: "fixed",
          inset: 0,
          background: "radial-gradient(ellipse at center, #1d1532 0%, #05050a 100%)",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          padding: "2rem",
          textAlign: "center",
        }}
      >
        <p style={{ fontFamily: "var(--font-serif)", fontSize: "1.8rem", color: "#FFF2E4", marginBottom: "1rem" }}>
          All these little moments, together, make one beautiful universe.
        </p>
        <button onClick={handleReplayJourney} className="scene-continue-btn">
          <RotateCcw size={14} />
          <span>Replay Journey</span>
        </button>
      </section>
    );
  }

  return (
    <section
      style={{
        position: "fixed",
        inset: 0,
        backgroundColor: "#030308",
        overflow: "hidden",
      }}
      aria-label="Chapter 12: The Memory Galaxy"
    >
      <canvas
        ref={canvasRef}
        style={{ display: "block", width: "100%", height: "100%", touchAction: "none" }}
      />

      {/* Poetic Exploration Caption (Visible during initial exploration & after galaxy restores) */}
      {(finalePhase === 0 || finalePhase === 7) && (
        <div
          style={{
            position: "fixed",
            bottom: "max(4.4rem, calc(var(--safe-bottom) + 3.4rem))",
            left: 0,
            right: 0,
            textAlign: "center",
            padding: "0 1.25rem",
            pointerEvents: "none",
            zIndex: 25,
            animation: "galaxyCaptionIn 1.4s ease forwards",
          }}
        >
          <p
            style={{
              fontFamily: "var(--font-serif)",
              fontStyle: "italic",
              fontSize: "clamp(1.08rem, 2.5vw, 1.5rem)",
              color: "rgba(255, 242, 228, 0.9)",
              textShadow: "0 0 18px rgba(233, 199, 125, 0.35), 0 2px 18px rgba(0, 0, 0, 0.95)",
            }}
          >
            All these little moments, together, make one beautiful universe.
          </p>
          <p
            style={{
              fontSize: "0.72rem",
              letterSpacing: "0.14em",
              textTransform: "uppercase",
              color: "rgba(233, 199, 125, 0.72)",
              marginTop: "0.35rem",
            }}
          >
            Drag to orbit • Zoom in to discover • Tap any star
          </p>
        </div>
      )}

      {/* Post-Finale Atmospheric Corner Portraits & Glowy Self-Writing Dedication (appears ONLY after main text fades out) */}
      {finalePhase >= 8 && (
        <>
          {/* Upper-Left Portrait (1000019963.jpg) — softly dimmed and blended into the starry sky */}
          <div
            aria-hidden="true"
            style={{
              position: "fixed",
              top: "max(3.8rem, calc(var(--safe-top) + 3.0rem))",
              left: "max(0.75rem, var(--safe-left))",
              width: "clamp(108px, 16vw, 220px)",
              aspectRatio: "1 / 1.15",
              zIndex: 18,
              pointerEvents: "none",
              opacity: cornersEmerged ? 0.44 : 0,
              transform: cornersEmerged ? "scale(1) translateY(0)" : "scale(0.92) translateY(8px)",
              transition: "opacity 2.8s cubic-bezier(0.22, 1, 0.36, 1), transform 3.2s cubic-bezier(0.22, 1, 0.36, 1)",
            }}
          >
            <div
              style={{
                position: "absolute",
                inset: "-24%",
                background:
                  "radial-gradient(ellipse at 50% 48%, rgba(233, 199, 125, 0.14) 0%, rgba(185, 117, 245, 0.08) 42%, transparent 72%)",
                filter: "blur(14px)",
              }}
            />
            <img
              src="/images/shruti/1000019963.jpg"
              alt=""
              style={{
                position: "relative",
                width: "100%",
                height: "100%",
                objectFit: "cover",
                objectPosition: "50% 45%",
                mixBlendMode: "screen",
                filter: "brightness(0.88) contrast(1.06) saturate(0.82)",
                maskImage:
                  "radial-gradient(ellipse 46% 48% at 50% 48%, rgba(0,0,0,1) 14%, rgba(0,0,0,0.55) 46%, rgba(0,0,0,0.12) 70%, transparent 90%)",
                WebkitMaskImage:
                  "radial-gradient(ellipse 46% 48% at 50% 48%, rgba(0,0,0,1) 14%, rgba(0,0,0,0.55) 46%, rgba(0,0,0,0.12) 70%, transparent 90%)",
              }}
            />
          </div>

          {/* Upper-Right Portrait (1000019969.jpg) — softly dimmed and blended into the starry sky */}
          <div
            aria-hidden="true"
            style={{
              position: "fixed",
              top: "max(3.8rem, calc(var(--safe-top) + 3.0rem))",
              right: "max(0.75rem, var(--safe-right))",
              width: "clamp(108px, 16vw, 220px)",
              aspectRatio: "1 / 1.15",
              zIndex: 18,
              pointerEvents: "none",
              opacity: cornersEmerged ? 0.44 : 0,
              transform: cornersEmerged ? "scale(1) translateY(0)" : "scale(0.92) translateY(8px)",
              transition: "opacity 3.1s cubic-bezier(0.22, 1, 0.36, 1), transform 3.4s cubic-bezier(0.22, 1, 0.36, 1)",
            }}
          >
            <div
              style={{
                position: "absolute",
                inset: "-24%",
                background:
                  "radial-gradient(ellipse at 50% 48%, rgba(217, 166, 183, 0.14) 0%, rgba(126, 210, 255, 0.08) 42%, transparent 72%)",
                filter: "blur(14px)",
              }}
            />
            <img
              src="/images/shruti/1000019969.jpg"
              alt=""
              style={{
                position: "relative",
                width: "100%",
                height: "100%",
                objectFit: "cover",
                objectPosition: "50% 34%",
                mixBlendMode: "screen",
                filter: "brightness(0.88) contrast(1.06) saturate(0.82)",
                maskImage:
                  "radial-gradient(ellipse 46% 48% at 50% 48%, rgba(0,0,0,1) 14%, rgba(0,0,0,0.55) 46%, rgba(0,0,0,0.12) 70%, transparent 90%)",
                WebkitMaskImage:
                  "radial-gradient(ellipse 46% 48% at 50% 48%, rgba(0,0,0,1) 14%, rgba(0,0,0,0.55) 46%, rgba(0,0,0,0.12) 70%, transparent 90%)",
              }}
            />
          </div>

          {/* Glowy Self-Writing Personal Dedication Over Sharp Rotating Galaxy (fades out after reading hold) */}
          <div
            aria-live="polite"
            className="galaxy-second-msg"
            style={{
              transform:
                secondMsgPhase === "visible"
                  ? "translate(-50%, 0)"
                  : "translate(-50%, 8px)",
              opacity: secondMsgPhase === "visible" ? 1 : 0,
              transition: "opacity 1.4s ease, transform 1.4s ease",
            }}
          >
            {secondMsgPhase !== "hidden" && (
              <p
                style={{
                  fontFamily: "var(--font-serif)",
                  fontStyle: "italic",
                  fontSize: "clamp(1.22rem, 3.3vw, 1.92rem)",
                  fontWeight: 500,
                  letterSpacing: "0.025em",
                  color: "#FFF9EC",
                  textShadow:
                    "0 0 22px rgba(255, 224, 150, 0.72), 0 0 42px rgba(233, 199, 125, 0.45), 0 2px 14px rgba(0, 0, 0, 0.96)",
                  margin: 0,
                }}
              >
                <SelfWritingLine
                  text="Enjoy your personal galaxy, Shruti."
                  charStepMs={46}
                  reducedMotion={reducedMotionUI}
                />
              </p>
            )}
          </div>
        </>
      )}

      {/* Galaxy-Embedded Luminous Finale Overlay (WebGL background blurs/darkens gently behind crisp text;
          Appears after 25s, fades out 1 full second earlier at 48s, and appears once only) */}
      <div
        aria-live="polite"
        style={{
          position: "fixed",
          inset: 0,
          background: reducedMotionUI
            ? "radial-gradient(ellipse 80% 72% at 50% 48%, rgba(5, 4, 14, 0.78) 0%, rgba(2, 2, 8, 0.92) 100%)"
            : "radial-gradient(ellipse 85% 75% at 50% 48%, rgba(4, 3, 12, 0.16) 0%, rgba(2, 2, 8, 0.44) 100%)",
          opacity: finalePhase >= 1 && finalePhase < 7 ? 1 : 0,
          transition:
            finalePhase === 7
              ? "opacity 1.6s cubic-bezier(0.22, 1, 0.36, 1)"
              : "opacity 1.25s cubic-bezier(0.22, 1, 0.36, 1)",
          pointerEvents: "none",
          zIndex: 35,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          padding: "2rem 1.5rem",
          textAlign: "center",
        }}
      >
        {finalePhase >= 2 && (
          <div
            style={{
              maxWidth: "min(92vw, 44rem)",
              width: "100%",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: "clamp(0.85rem, 2.4dvh, 1.45rem)",
            }}
          >
            {/* Beat 1: And one last thing, Gheli... */}
            <p
              style={{
                fontFamily: "var(--font-serif)",
                fontStyle: "italic",
                fontSize: "clamp(1.55rem, 4.6vw, 2.6rem)",
                fontWeight: 400,
                letterSpacing: "0.01em",
                color: "#FFF9F2",
                textShadow: "0 2px 14px rgba(0, 0, 0, 0.95), 0 0 1px rgba(0, 0, 0, 0.8)",
                lineHeight: 1.3,
                margin: 0,
              }}
            >
              <SelfWritingLine
                text="And one last thing, Gheli..."
                charStepMs={52}
                reducedMotion={reducedMotionUI}
              />
            </p>

            {/* Beat 2: You don't have to remember every little thing in here. */}
            {finalePhase >= 3 && (
              <p
                style={{
                  fontFamily: "var(--font-serif)",
                  fontSize: "clamp(1.22rem, 3.5vw, 1.85rem)",
                  fontWeight: 400,
                  letterSpacing: "0.015em",
                  color: "#F6EFE6",
                  textShadow: "0 2px 12px rgba(0, 0, 0, 0.95), 0 0 1px rgba(0, 0, 0, 0.8)",
                  lineHeight: 1.45,
                  margin: 0,
                }}
              >
                <SelfWritingLine
                  text="You don't have to remember every little thing in here."
                  charStepMs={46}
                  reducedMotion={reducedMotionUI}
                />
              </p>
            )}

            {/* Beat 3: Just remember that, somewhere, someone thought you were worth making an entire universe for. */}
            {finalePhase >= 4 && (
              <p
                style={{
                  fontFamily: "var(--font-serif)",
                  fontSize: "clamp(1.25rem, 3.7vw, 1.95rem)",
                  fontWeight: 500,
                  letterSpacing: "0.012em",
                  color: "#FCE7C8",
                  textShadow: "0 2px 14px rgba(0, 0, 0, 0.95), 0 0 1px rgba(0, 0, 0, 0.8)",
                  lineHeight: 1.45,
                  margin: 0,
                }}
              >
                <SelfWritingLine
                  text="Just remember that, somewhere, someone thought you were worth making an entire universe for."
                  charStepMs={42}
                  reducedMotion={reducedMotionUI}
                />
              </p>
            )}

            {/* Beat 4: And I hope, whenever you look up at the stars, one of them makes you smile. */}
            {finalePhase >= 5 && (
              <p
                style={{
                  fontFamily: "var(--font-serif)",
                  fontStyle: "italic",
                  fontSize: "clamp(1.22rem, 3.6vw, 1.9rem)",
                  fontWeight: 400,
                  letterSpacing: "0.015em",
                  color: "#F3E3EE",
                  textShadow: "0 2px 12px rgba(0, 0, 0, 0.95), 0 0 1px rgba(0, 0, 0, 0.8)",
                  lineHeight: 1.45,
                  marginTop: "0.15rem",
                  marginBottom: 0,
                }}
              >
                <SelfWritingLine
                  text="And I hope, whenever you look up at the stars, one of them makes you smile."
                  charStepMs={42}
                  reducedMotion={reducedMotionUI}
                />
              </p>
            )}

            {/* Beat 5: Classy handwritten signature that literally signs his name */}
            {finalePhase >= 6 && (
              <LiterallySigningSignature
                name="— Umar"
                reducedMotion={reducedMotionUI}
              />
            )}
          </div>
        )}
      </div>

      {/* Galaxy Controls */}
      <div
        style={{
          position: "fixed",
          bottom: "max(1.1rem, var(--safe-bottom))",
          left: "50%",
          transform: "translateX(-50%)",
          display: "flex",
          alignItems: "center",
          gap: "0.65rem",
          zIndex: 30,
          opacity: finalePhase >= 1 && finalePhase < 7 ? 0.25 : 1,
          transition: "opacity 1.2s ease",
        }}
      >
        <button
          type="button"
          onClick={() => resetCameraFnRef.current?.()}
          className="hud-btn"
        >
          <Compass size={13} />
          <span>Reset View</span>
        </button>

        <button type="button" onClick={handleReplayJourney} className="hud-btn">
          <RotateCcw size={13} />
          <span>Replay</span>
        </button>
      </div>

      {/* Focused Memory Reveal after gliding close */}
      {selectedSrc && (
        <div
          onClick={closeSelectedMemory}
          role="dialog"
          aria-modal="true"
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 90,
            background:
              "radial-gradient(circle at center, rgba(8, 6, 20, 0.24) 0%, rgba(3, 3, 10, 0.56) 78%)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "1.5rem",
          }}
        >
          <button
            type="button"
            onClick={closeSelectedMemory}
            className="hud-btn"
            style={{
              position: "fixed",
              top: "max(4.4rem, calc(var(--safe-top) + 3.5rem))",
              right: "max(1.2rem, var(--safe-right))",
              minWidth: "42px",
              minHeight: "42px",
              justifyContent: "center",
              zIndex: 95,
            }}
            aria-label="Return to galaxy"
          >
            <X size={16} />
          </button>

          <div
            onClick={(e) => e.stopPropagation()}
            className="galaxy-memory-portal"
            style={{
              position: "relative",
              padding: "6px",
              borderRadius: "16px",
              border: "1px solid rgba(233, 199, 125, 0.42)",
              background: "rgba(12, 10, 24, 0.48)",
              backdropFilter: "blur(8px)",
              WebkitBackdropFilter: "blur(8px)",
              boxShadow:
                "0 28px 80px rgba(0,0,0,0.75), 0 0 46px rgba(233, 199, 125, 0.22), 0 0 90px rgba(185, 117, 245, 0.16)",
              opacity: modalImgReady ? 1 : 0,
              transform: modalImgReady ? "scale(1)" : "scale(0.66)",
              filter: modalImgReady ? "blur(0px)" : "blur(8px)",
              transition:
                "opacity 0.52s cubic-bezier(0.22, 1, 0.36, 1), transform 0.62s cubic-bezier(0.22, 1, 0.36, 1), filter 0.52s ease",
            }}
          >
            <img
              ref={(el) => {
                if (el && el.complete && el.naturalWidth > 0 && !modalImgReady) {
                  setModalImgReady(true);
                }
              }}
              src={selectedSrc}
              alt="Memory detail"
              decoding="sync"
              onLoad={() => setModalImgReady(true)}
              style={{
                display: "block",
                maxWidth: "84vw",
                maxHeight: "74dvh",
                width: "auto",
                height: "auto",
                objectFit: "contain",
                borderRadius: "11px",
              }}
            />
          </div>
        </div>
      )}

      <style jsx global>{`
        .galaxy-second-msg {
          position: fixed;
          top: max(4.4rem, calc(var(--safe-top) + 3.4rem));
          left: 50%;
          width: min(60vw, 30rem);
          text-align: center;
          pointer-events: none;
          z-index: 25;
        }
        @media (max-width: 640px) {
          .galaxy-second-msg {
            top: max(11.8rem, calc(var(--safe-top) + 10.4rem));
            width: min(88vw, 24rem);
          }
        }
        @keyframes galaxyCaptionIn {
          from {
            opacity: 0;
            transform: translateY(8px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        @keyframes galaxyCharWrite {
          0% {
            opacity: 0;
            transform: translateY(4px) scale(0.96);
          }
          65% {
            opacity: 1;
            transform: translateY(-0.5px) scale(1.01);
          }
          100% {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }
        @keyframes signSparkleFade {
          0% {
            opacity: 0;
            transform: scale(0.65);
          }
          100% {
            opacity: 1;
            transform: scale(1);
          }
        }
        @keyframes literallySignInk {
          0% {
            clip-path: inset(0 100% 0 0);
            -webkit-clip-path: inset(0 100% 0 0);
            opacity: 0.3;
          }
          8% {
            opacity: 1;
          }
          100% {
            clip-path: inset(0 0% 0 0);
            -webkit-clip-path: inset(0 0% 0 0);
            opacity: 1;
          }
        }
        @keyframes penNibGlide {
          0% {
            left: 0%;
            opacity: 0;
            transform: translate(-50%, -50%) scale(0.5);
          }
          6% {
            opacity: 1;
            transform: translate(-50%, -50%) scale(1.15);
          }
          92% {
            left: 100%;
            opacity: 1;
            transform: translate(-50%, -50%) scale(1);
          }
          100% {
            left: 100%;
            opacity: 0;
            transform: translate(-50%, -50%) scale(0.2);
          }
        }
        @keyframes flourishDraw {
          0% {
            stroke-dashoffset: 160;
          }
          100% {
            stroke-dashoffset: 0;
          }
        }
      `}</style>
    </section>
  );
}
