"use client";

import React, { useEffect, useRef, useState } from "react";
import "./animated-flower-stage.css";

interface Props {
  /** Mounts & begins growth strictly after all crimson flowers complete blooming */
  active: boolean;
  reducedMotion?: boolean;
}

interface CompanionRow {
  kind: 2 | 3;
  left: string;
  scale: number;
  stem: number;
  bottom: number;
  delay: number;
  hue: number;
  idx: number;
}

// Companion flowers beside the main cluster (exact gardenRows + fieldRows from animated-flower/script.js)
const GARDEN_ROWS: CompanionRow[] = [
  { kind: 3, left: "-25vmin", scale: 0.3, stem: 29, bottom: 11, delay: 3.6, hue: 18, idx: 0 },
  { kind: 2, left: "-17vmin", scale: 0.38, stem: 36, bottom: 7, delay: 2.4, hue: -12, idx: 1 },
  { kind: 3, left: "-9vmin", scale: 0.29, stem: 25, bottom: 14, delay: 4.2, hue: 24, idx: 2 },
  { kind: 2, left: "8vmin", scale: 0.41, stem: 38, bottom: 6, delay: 1.9, hue: -8, idx: 3 },
  { kind: 3, left: "21vmin", scale: 0.32, stem: 31, bottom: 12, delay: 4.7, hue: 16, idx: 4 },
];

const FIELD_ROWS: CompanionRow[] = [
  { kind: 3, left: "-46vw", scale: 0.34, stem: 63, bottom: 9, delay: 3.4, hue: -8, idx: 0 },
  { kind: 2, left: "-37vw", scale: 0.42, stem: 45, bottom: 3, delay: 4.8, hue: 10, idx: 1 },
  { kind: 3, left: "-28vw", scale: 0.31, stem: 70, bottom: 13, delay: 2.9, hue: 22, idx: 2 },
  { kind: 2, left: "-19vw", scale: 0.4, stem: 52, bottom: 5, delay: 5.2, hue: -14, idx: 3 },
  { kind: 3, left: "-9vw", scale: 0.33, stem: 60, bottom: 11, delay: 4.1, hue: 5, idx: 4 },
  { kind: 2, left: "3vw", scale: 0.39, stem: 48, bottom: 4, delay: 5.8, hue: 18, idx: 5 },
  { kind: 3, left: "14vw", scale: 0.32, stem: 68, bottom: 12, delay: 3.8, hue: -10, idx: 6 },
  { kind: 2, left: "25vw", scale: 0.43, stem: 44, bottom: 2, delay: 4.6, hue: 26, idx: 7 },
  { kind: 3, left: "36vw", scale: 0.35, stem: 57, bottom: 8, delay: 5.5, hue: -5, idx: 8 },
  { kind: 2, left: "46vw", scale: 0.3, stem: 66, bottom: 14, delay: 3.1, hue: 14, idx: 9 },
  { kind: 3, left: "-43vw", scale: 0.62, stem: 28, bottom: 2, delay: 6.3, hue: 12, idx: 10 },
  { kind: 2, left: "-31vw", scale: 0.8, stem: 22, bottom: 5, delay: 7.2, hue: -16, idx: 11 },
  { kind: 3, left: "-17vw", scale: 0.68, stem: 35, bottom: 1, delay: 6.8, hue: 24, idx: 12 },
  { kind: 2, left: "-4vw", scale: 0.86, stem: 25, bottom: 4, delay: 8.1, hue: 3, idx: 13 },
  { kind: 3, left: "11vw", scale: 0.64, stem: 39, bottom: 0, delay: 7.5, hue: -10, idx: 14 },
  { kind: 2, left: "27vw", scale: 0.78, stem: 27, bottom: 3, delay: 8.7, hue: 18, idx: 15 },
  { kind: 3, left: "40vw", scale: 0.7, stem: 34, bottom: 1, delay: 6.6, hue: -5, idx: 16 },
];

function ButterflyMarkup({ extraClass }: { extraClass: string }) {
  return (
    <div className={`butterfly ${extraClass}`}>
      <div className="butterfly__body">
        <div className="butterfly__head" />
        <div className="butterfly__thorax" />
        <div className="butterfly__abdomen" />
        <div className="butterfly__antenna butterfly__antenna--left" />
        <div className="butterfly__antenna butterfly__antenna--right" />
        <div className="butterfly__leg butterfly__leg--fl" />
        <div className="butterfly__leg butterfly__leg--fr" />
        <div className="butterfly__leg butterfly__leg--ml" />
        <div className="butterfly__leg butterfly__leg--mr" />
        <div className="butterfly__leg butterfly__leg--hl" />
        <div className="butterfly__leg butterfly__leg--hr" />
      </div>
      <div className="butterfly__wing butterfly__wing--fw-left" />
      <div className="butterfly__wing butterfly__wing--fw-right" />
      <div className="butterfly__wing butterfly__wing--hw-left" />
      <div className="butterfly__wing butterfly__wing--hw-right" />
    </div>
  );
}

function FlowerLeafCrown({ idSuffix, withLights }: { idSuffix: string; withLights?: boolean }) {
  return (
    <div className={`flower__leafs flower__leafs--${idSuffix}`}>
      <div className="flower__leaf flower__leaf--1" />
      <div className="flower__leaf flower__leaf--2" />
      <div className="flower__leaf flower__leaf--3" />
      <div className="flower__leaf flower__leaf--4" />
      <div className="flower__white-circle" />
      {withLights && (
        <>
          <div className="flower__light flower__light--1" />
          <div className="flower__light flower__light--2" />
          <div className="flower__light flower__light--3" />
          <div className="flower__light flower__light--4" />
          <div className="flower__light flower__light--5" />
          <div className="flower__light flower__light--6" />
          <div className="flower__light flower__light--7" />
          <div className="flower__light flower__light--8" />
        </>
      )}
    </div>
  );
}

function StemLeafSet({ count, stemHeight }: { count: 4 | 6; stemHeight?: string }) {
  return (
    <div className="flower__line" style={stemHeight ? { height: stemHeight } : undefined}>
      <div className="flower__line__leaf flower__line__leaf--1" />
      <div className="flower__line__leaf flower__line__leaf--2" />
      <div className="flower__line__leaf flower__line__leaf--3" />
      <div className="flower__line__leaf flower__line__leaf--4" />
      {count === 6 && (
        <>
          <div className="flower__line__leaf flower__line__leaf--5" />
          <div className="flower__line__leaf flower__line__leaf--6" />
        </>
      )}
    </div>
  );
}

export function OriginalAnimatedFlowerStage({ active, reducedMotion = false }: Props) {
  const stageRef = useRef<HTMLDivElement>(null);
  const [loaded, setLoaded] = useState(false);
  const [paused, setPaused] = useState(false);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    setIsMobile(window.innerWidth < 768);
  }, []);

  useEffect(() => {
    const onVis = () => setPaused(document.hidden);
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  // Original timing + zero-layout-thrash smooth butterfly landing on .flower__leafs--1..3
  useEffect(() => {
    if (!active) return;

    const raf = requestAnimationFrame(() => setLoaded(true));
    if (reducedMotion) return () => cancelAnimationFrame(raf);

    const stage = stageRef.current;
    if (!stage) return () => cancelAnimationFrame(raf);

    const timeouts: number[] = [];
    const landingRafs: number[] = [];
    let cancelled = false;

    const landingProfiles = [
      { className: "butterfly--1", flower: ".flower__leafs--1", scale: 0.52, rotate: 5 },
      { className: "butterfly--2", flower: ".flower__leafs--2", scale: 0.48, rotate: -5 },
      { className: "butterfly--3", flower: ".flower__leafs--3", scale: 0.44, rotate: 10 },
    ];

    const ease = (v: number) => (1 - Math.cos(Math.PI * v)) / 2;
    const lerp = (a: number, b: number, p: number) => a + (b - a) * p;

    const landButterfly = (profile: (typeof landingProfiles)[number], phaseIdx: number) => {
      const bf = stage.querySelector<HTMLElement>(`.butterflies > .${profile.className}`);
      const flower = stage.querySelector<HTMLElement>(profile.flower);
      const nectar = flower?.querySelector<HTMLElement>(".flower__white-circle");
      const bfRoot = stage.querySelector<HTMLElement>(".butterflies");
      if (!bf || !flower || !nectar || !bfRoot || bf.classList.contains("is-landed")) return;

      // Read start transform & nectar destination ONCE before rAF loop (zero per-frame layout reflow!)
      const cs = getComputedStyle(bf).transform;
      const start = cs && cs !== "none"
        ? (() => {
            const m = new DOMMatrixReadOnly(cs);
            return { x: m.m41, y: m.m42, scale: Math.hypot(m.a, m.b) || 0.55, rotate: Math.atan2(m.b, m.a) * (180 / Math.PI) };
          })()
        : { x: 0, y: 0, scale: 0.55, rotate: 0 };

      const rootRect = bfRoot.getBoundingClientRect();
      const nectarRect = nectar.getBoundingClientRect();
      const bfHeight = bf.offsetHeight;
      const unit = Math.min(window.innerWidth, window.innerHeight) / 100;
      const targetX = nectarRect.left + nectarRect.width * 0.5 - 6 * unit * profile.scale - rootRect.left;
      const targetY = nectarRect.top + nectarRect.height * 0.45 - 4.25 * unit * profile.scale - (rootRect.top - bfHeight);

      bf.classList.add("is-landing");
      const startedAt = performance.now();
      const duration = 9000;
      const phase = phaseIdx * 1.4;

      const move = (now: number) => {
        if (cancelled) return;
        const rawProgress = Math.min((now - startedAt) / duration, 1);
        const progress = ease(rawProgress);
        const flutter = 1 - progress;

        const x = lerp(start.x, targetX, progress) + Math.sin(rawProgress * Math.PI * 3 + phase) * unit * 0.8 * flutter;
        const y =
          lerp(start.y, targetY, progress) -
          Math.sin(rawProgress * Math.PI) * unit * 4 * flutter +
          Math.cos(rawProgress * Math.PI * 3 + phase) * unit * 0.6 * flutter;
        const scale = lerp(start.scale, profile.scale, progress);
        const rotate = lerp(start.rotate, profile.rotate, progress) + Math.sin(rawProgress * Math.PI * 3 + phase) * 7 * flutter;

        bf.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${scale.toFixed(3)}) rotate(${rotate.toFixed(1)}deg)`;

        if (rawProgress < 1) {
          landingRafs.push(requestAnimationFrame(move));
        } else {
          bf.classList.remove("is-landing");
          bf.classList.add("is-landed");
          flower.appendChild(bf);
          bf.style.removeProperty("transform");
        }
      };

      landingRafs.push(requestAnimationFrame(move));
    };

    const startTimer = window.setTimeout(() => {
      landingProfiles.forEach((profile, index) => {
        timeouts.push(window.setTimeout(() => landButterfly(profile, index), index * 1250));
      });
    }, 8400);
    timeouts.push(startTimer);

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      timeouts.forEach(clearTimeout);
      landingRafs.forEach(cancelAnimationFrame);
    };
  }, [active, reducedMotion]);

  if (!active) return null;

  const visibleFieldRows = isMobile
    ? FIELD_ROWS.filter((_, i) => i % 3 === 0)
    : FIELD_ROWS.filter((_, i) => i % 2 === 0 || i >= 12);

  const toneClass = (hue: number) =>
    hue <= -10 ? "flower--tone-violet" : hue >= 15 ? "flower--tone-blush" : hue > 0 ? "flower--tone-warm" : "";

  return (
    <div
      ref={stageRef}
      aria-hidden="true"
      className={`af-stage${loaded ? " af-stage--active" : " af-not-loaded"}${paused ? " af-paused" : ""}`}
    >
      <div className="flowers af-flowers">
        {/* Subtle ground-emergence light cue signaling where the original flower awakens */}
        <div className="af-emergence-cue" aria-hidden="true">
          {[0, 1, 2, 3, 4, 5].map((idx) => (
            <span
              key={`cue-${idx}`}
              className="af-emergence-mote"
              style={{ "--mote-idx": idx } as React.CSSProperties}
            />
          ))}
        </div>

        {/* Accompanying smaller garden & field flowers beside the larger main flowers */}
        {visibleFieldRows.map((row) => (
          <div
            key={`fld-${row.idx}`}
            className={`flower flower--garden ${toneClass(row.hue)}`}
            style={
              {
                left: row.left,
                bottom: `${row.bottom}vmin`,
                scale: String(row.scale),
                zIndex: Math.round(row.scale * 10),
                animationDelay: `${-(row.idx % 7) * 0.72}s`,
                animationDuration: `${5.8 + (row.idx % 4) * 0.65}s`,
                "--grow-delay": `${row.delay}s`,
              } as React.CSSProperties
            }
          >
            <FlowerLeafCrown idSuffix={`field-${row.idx}`} />
            <StemLeafSet count={4} stemHeight={`${row.stem}vmin`} />
          </div>
        ))}

        {GARDEN_ROWS.map((row) => (
          <div
            key={`grd-${row.idx}`}
            className={`flower flower--garden ${toneClass(row.hue)}`}
            style={
              {
                left: row.left,
                bottom: `${row.bottom}vmin`,
                scale: String(row.scale),
                zIndex: Math.round(row.scale * 10),
                animationDelay: `${-(row.idx % 7) * 0.72}s`,
                animationDuration: `${5.8 + (row.idx % 4) * 0.65}s`,
                "--grow-delay": `${row.delay}s`,
              } as React.CSSProperties
            }
          >
            <FlowerLeafCrown idSuffix={`garden-${row.idx}`} />
            <StemLeafSet count={4} stemHeight={`${row.stem}vmin`} />
          </div>
        ))}

        {/* Cloned companions flower--4 & flower--5 */}
        <div className="flower flower--5">
          <FlowerLeafCrown idSuffix="5" />
          <StemLeafSet count={4} />
        </div>
        <div className="flower flower--4">
          <FlowerLeafCrown idSuffix="4" />
          <StemLeafSet count={4} />
        </div>

        {/* Iconic Tall Animated Hero Trio: flower--1, flower--2, flower--3 */}
        <div className="flower flower--1">
          <FlowerLeafCrown idSuffix="1" withLights />
          <StemLeafSet count={6} />
        </div>

        <div className="flower flower--2">
          <FlowerLeafCrown idSuffix="2" withLights />
          <StemLeafSet count={4} />
        </div>

        <div className="flower flower--3">
          <FlowerLeafCrown idSuffix="3" withLights />
          <StemLeafSet count={4} />
        </div>

        {/* All Original Grasses */}
        <div className="grow-ans" style={{ "--d": "1.2s" } as React.CSSProperties}>
          <div className="flower__g-long">
            <div className="flower__g-long__top" />
            <div className="flower__g-long__bottom" />
          </div>
        </div>

        {[1, 2].map((num) => (
          <div key={`grass-${num}`} className="growing-grass">
            <div className={`flower__grass flower__grass--${num}`}>
              <div className="flower__grass--top" />
              <div className="flower__grass--bottom" />
              {[1, 2, 3, 4, 5, 6, 7, 8].map((li) => (
                <div key={li} className={`flower__grass__leaf flower__grass__leaf--${li}`} />
              ))}
              <div className="flower__grass__overlay" />
            </div>
          </div>
        ))}

        <div className="grow-ans" style={{ "--d": "2.4s" } as React.CSSProperties}>
          <div className="flower__g-right flower__g-right--1"><div className="leaf" /></div>
        </div>
        <div className="grow-ans" style={{ "--d": "2.8s" } as React.CSSProperties}>
          <div className="flower__g-right flower__g-right--2"><div className="leaf" /></div>
        </div>

        <div className="grow-ans" style={{ "--d": "2.8s" } as React.CSSProperties}>
          <div className="flower__g-front">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((idx) => (
              <div key={idx} className={`flower__g-front__leaf-wrapper flower__g-front__leaf-wrapper--${idx}`}>
                <div className="flower__g-front__leaf" />
              </div>
            ))}
            <div className="flower__g-front__line" />
          </div>
        </div>

        <div className="grow-ans" style={{ "--d": "3.2s" } as React.CSSProperties}>
          <div className="flower__g-fr">
            <div className="leaf" />
            {[1, 2, 3, 4, 5, 6, 7, 8].map((idx) => (
              <div key={idx} className={`flower__g-fr__leaf flower__g-fr__leaf--${idx}`} />
            ))}
          </div>
        </div>

        {[
          [3, 2.2, 3.4, 3.6],
          [3.6, 3.8, 4, 4.2],
          [4, 4.2, 4.4, 4.6],
          [4, 4.2, 3, 3.6],
          [4, 4.2, 3, 3.6],
          [4, 4.2, 3, 3.6],
          [4.2, 4.4, 4.6, 4.8],
          [3, 3.2, 3.5, 3.6],
        ].map((delays, gIdx) => (
          <div key={`lg-${gIdx}`} className={`long-g long-g--${gIdx}`}>
            {delays.map((d, lIdx) => (
              <div key={lIdx} className="grow-ans" style={{ "--d": `${d}s` } as React.CSSProperties}>
                <div className={`leaf leaf--${lIdx}`} />
              </div>
            ))}
          </div>
        ))}

        {/* Original Butterflies (3 gradual-entry landing + 3 weaving roamers) */}
        <div className="butterflies" aria-hidden="true">
          <ButterflyMarkup extraClass="butterfly--1" />
          <ButterflyMarkup extraClass="butterfly--2" />
          <ButterflyMarkup extraClass="butterfly--3" />
          <ButterflyMarkup extraClass="butterfly--1 butterfly--roamer butterfly--roamer-a" />
          <ButterflyMarkup extraClass="butterfly--2 butterfly--roamer butterfly--roamer-b" />
          <ButterflyMarkup extraClass="butterfly--3 butterfly--roamer butterfly--roamer-c" />
        </div>
      </div>
    </div>
  );
}
