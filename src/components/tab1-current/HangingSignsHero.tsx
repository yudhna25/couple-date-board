'use client';

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  applyWindPush,
  computePerfProfile,
  evaluateLoopState,
  rubber,
  SpringSignState,
  stepSignPhysics,
} from '@/lib/physics';
import {
  fillRibbonSplineBuffer,
  RIBBON_FRAGMENT_SHADER,
  RIBBON_VERTEX_SHADER,
} from '@/lib/ribbon-math';
import {
  formatCountdownParts,
  formatVnDateTime,
  resolveDateState,
} from '@/lib/time';
import {
  DatePlan,
  INTIMACY_LABELS,
  PartnerId,
} from '@/types/domain';

interface HangingSignsHeroProps {
  heroDates: DatePlan[];
  selectedDateId: string;
  onSelectDateId: (id: string) => void;
  viewerId: PartnerId;
  ribbonText: string;
  nowMs: number;
  onRateDateClick?: (date: DatePlan) => void;
}

export function HangingSignsHero({
  heroDates,
  selectedDateId,
  onSelectDateId,
  viewerId,
  ribbonText,
  nowMs,
  onRateDateClick,
}: HangingSignsHeroProps) {
  const heroRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const signRef = useRef<HTMLDivElement | null>(null);
  const leftLineRef = useRef<SVGLineElement | null>(null);
  const rightLineRef = useRef<SVGLineElement | null>(null);

  const springRef = useRef<SpringSignState>({
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    r: 0,
    vr: 0,
    dragging: false,
  });
  const dragOriginRef = useRef<{ startX: number; startY: number }>({
    startX: 0,
    startY: 0,
  });
  const isHeroVisibleRef = useRef<boolean>(true);
  const [, setTick] = useState(0);

  const activeDate =
    heroDates.find((d) => d.id === selectedDateId) || heroDates[0] || null;

  useEffect(() => {
    const heroEl = heroRef.current;
    const canvasEl = canvasRef.current;
    if (!heroEl || !canvasEl) return;

    const perf = computePerfProfile({
      viewportWidth: window.innerWidth,
      coarsePointer: window.matchMedia('(pointer: coarse)').matches,
      devicePixelRatio: window.devicePixelRatio || 1,
    });
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let renderer: THREE.WebGLRenderer | null = null;
    let scene: THREE.Scene | null = null;
    let camera: THREE.OrthographicCamera | null = null;
    let material: THREE.ShaderMaterial | null = null;
    let geometry: THREE.PlaneGeometry | null = null;
    const splineBuf = new Float32Array((perf.ribbonSegments + 1) * 3);

    try {
      renderer = new THREE.WebGLRenderer({
        canvas: canvasEl,
        alpha: true,
        antialias: perf.antialias,
        powerPreference: 'low-power',
      });
      renderer.setPixelRatio(perf.maxDpr);
      renderer.setSize(heroEl.clientWidth || 600, heroEl.clientHeight || 380, false);

      scene = new THREE.Scene();
      camera = new THREE.OrthographicCamera(-300, 300, 190, -190, 0.1, 1000);
      camera.position.z = 100;

      geometry = new THREE.PlaneGeometry(560, 46, perf.ribbonSegments, 1);
      material = new THREE.ShaderMaterial({
        vertexShader: RIBBON_VERTEX_SHADER,
        fragmentShader: RIBBON_FRAGMENT_SHADER,
        transparent: true,
        uniforms: {
          uTime: { value: 0 },
          uColor: { value: new THREE.Color('#FC322A') },
          uCut: { value: 0.0 },
        },
      });
      const mesh = new THREE.Mesh(geometry, material);
      scene.add(mesh);
    } catch {
      // Fallback gracefully to SVG/CSS if WebGL2 context fails in headless/test browser
      renderer = null;
    }

    let rafId = 0;
    let lastTime = performance.now();

    const updateDomPose = (s: SpringSignState) => {
      if (signRef.current) {
        const rotY = Math.max(-14, Math.min(14, s.x * 0.12));
        const rotX = Math.max(-10, Math.min(10, -s.y * 0.1));
        signRef.current.style.transform = `translate3d(${s.x.toFixed(1)}px, ${s.y.toFixed(
          1
        )}px, 0) rotateZ(${s.r.toFixed(2)}deg) rotateY(${rotY.toFixed(
          1
        )}deg) rotateX(${rotX.toFixed(1)}deg)`;
      }

      if (leftLineRef.current && rightLineRef.current) {
        leftLineRef.current.setAttribute('x2', String(180 + s.x * 0.85));
        leftLineRef.current.setAttribute('y2', String(88 + s.y * 0.85));
        rightLineRef.current.setAttribute('x2', String(420 + s.x * 0.85));
        rightLineRef.current.setAttribute('y2', String(88 + s.y * 0.85));
      }
    };

    const frame = (now: number) => {
      const deltaMs = now - lastTime;
      const s = springRef.current;
      const busy =
        s.dragging ||
        Math.abs(s.x) > 0.05 ||
        Math.abs(s.y) > 0.05 ||
        Math.abs(s.vx) > 0.1 ||
        Math.abs(s.vy) > 0.1;

      const loopDecision = evaluateLoopState({
        isHeroVisible: isHeroVisibleRef.current,
        isDocumentHidden: document.hidden,
        reducedMotion,
        lite: perf.lite,
        busy,
        deltaMs,
      });

      if (!loopDecision.shouldKeepRaf) {
        rafId = 0;
        return;
      }

      if (!loopDecision.shouldDrawFrame) {
        rafId = requestAnimationFrame(frame);
        return;
      }

      lastTime = now;
      const dtSec = Math.min(0.04, Math.max(0.008, deltaMs / 1000));
      springRef.current = stepSignPhysics(springRef.current, dtSec);
      updateDomPose(springRef.current);

      if (renderer && scene && camera && material) {
        fillRibbonSplineBuffer(
          [
            [-280, -10, 0],
            [-90 + springRef.current.x * 0.5, 14 + springRef.current.y * 0.5, 0],
            [90 + springRef.current.x * 0.5, -14 + springRef.current.y * 0.5, 0],
            [280, 10, 0],
          ],
          splineBuf,
          perf.ribbonSegments
        );
        material.uniforms.uTime.value = now * 0.001;
        renderer.render(scene, camera);
      }

      rafId = requestAnimationFrame(frame);
    };

    const ensureLoopRunning = () => {
      if (rafId === 0) {
        lastTime = performance.now();
        rafId = requestAnimationFrame(frame);
      }
    };

    const io = new IntersectionObserver(
      (entries) => {
        isHeroVisibleRef.current = entries[0]?.isIntersecting ?? true;
        if (isHeroVisibleRef.current) {
          ensureLoopRunning();
        }
      },
      { threshold: 0.05 }
    );
    io.observe(heroEl);

    const onVisibility = () => {
      if (!document.hidden && isHeroVisibleRef.current) {
        ensureLoopRunning();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    // Draw initial frame
    if (renderer && scene && camera) {
      renderer.render(scene, camera);
    }
    ensureLoopRunning();

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      io.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      geometry?.dispose();
      material?.dispose();
      renderer?.dispose();
    };
  }, [selectedDateId]);

  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragOriginRef.current = {
      startX: e.clientX - springRef.current.x,
      startY: e.clientY - springRef.current.y,
    };
    springRef.current = {
      ...springRef.current,
      dragging: true,
      vx: 0,
      vy: 0,
    };
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!springRef.current.dragging) {
      // Subtle wind push on hover
      springRef.current = applyWindPush(
        springRef.current,
        e.movementX * 8,
        e.movementY * 8
      );
      return;
    }
    const rawDx = e.clientX - dragOriginRef.current.startX;
    const rawDy = e.clientY - dragOriginRef.current.startY;
    const rx = rubber(rawDx, 110);
    const ry = rubber(rawDy, 90);
    springRef.current = {
      ...springRef.current,
      x: rx,
      y: ry,
      r: rx * 0.12,
    };
    if (signRef.current) {
      signRef.current.style.transform = `translate3d(${rx.toFixed(1)}px, ${ry.toFixed(
        1
      )}px, 0) rotateZ(${(rx * 0.12).toFixed(2)}deg)`;
    }
  }

  function handlePointerUp() {
    springRef.current = {
      ...springRef.current,
      dragging: false,
    };
    setTick((t) => t + 1);
  }

  if (!activeDate) {
    return (
      <div className="tactile-card" style={{ textAlign: 'center', padding: 36 }}>
        <h2 className="display-title" style={{ fontSize: '1.8rem' }}>
          Chưa có lịch hẹn nào đang chờ
        </h2>
        <p style={{ color: 'var(--muted)', marginTop: 8 }}>
          Bấm nút <strong>“＋ Tạo Lịch Hẹn Mới”</strong> ở góc trên để treo tấm bảng hẹn hò đầu tiên nhé!
        </p>
      </div>
    );
  }

  const resolved = resolveDateState(activeDate, viewerId, nowMs);
  const cd = formatCountdownParts(resolved.countdownTargetMs, nowMs);

  return (
    <div>
      {/* Quick selector for up to 3 Hanging Signs */}
      {heroDates.length > 1 && (
        <div
          role="tablist"
          aria-label="Chọn bảng hiệu lịch hẹn"
          style={{
            display: 'flex',
            justifyContent: 'center',
            gap: 10,
            marginBottom: 8,
            flexWrap: 'wrap',
          }}
        >
          {heroDates.map((d, idx) => {
            const isSelected = d.id === activeDate.id;
            const dState = resolveDateState(d, viewerId, nowMs);
            return (
              <button
                key={d.id}
                role="tab"
                aria-selected={isSelected}
                type="button"
                onClick={() => onSelectDateId(d.id)}
                className="tactile-btn"
                style={{
                  background: isSelected ? 'var(--sun)' : 'var(--card)',
                  color: isSelected ? '#221429' : 'var(--ink)',
                  padding: '7px 14px',
                  fontSize: '0.84rem',
                }}
              >
                <span>🪧 Hẹn #{idx + 1}:</span>
                <span>
                  {dState.isSecretLocked ? 'Lịch Bí Mật 🔒' : d.title}
                </span>
              </button>
            );
          })}
        </div>
      )}

      <div ref={heroRef} className="hero-stage">
        {/* 3D WebGL Ribbon Canvas behind Hanging Sign */}
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            pointerEvents: 'none',
            zIndex: 1,
          }}
        />

        {/* Ribbon Banner Text Overlay */}
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            top: '50%',
            left: 0,
            right: 0,
            transform: 'translateY(-50%) rotate(-3deg)',
            background: 'var(--hot)',
            color: '#fff',
            fontWeight: 900,
            fontSize: '0.78rem',
            letterSpacing: '0.18em',
            padding: '5px 0',
            textAlign: 'center',
            borderTop: '2px solid #221429',
            borderBottom: '2px solid #221429',
            zIndex: 2,
            opacity: 0.92,
            pointerEvents: 'none',
          }}
        >
          {ribbonText}  ✦  {ribbonText}
        </div>

        {/* Dual Hanging Strings SVG */}
        <svg className="strings" viewBox="0 0 600 380" preserveAspectRatio="none">
          <line
            ref={leftLineRef}
            x1="180"
            y1="0"
            x2="180"
            y2="88"
            stroke="var(--border)"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          <line
            ref={rightLineRef}
            x1="420"
            y1="0"
            x2="420"
            y2="88"
            stroke="var(--border)"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
        </svg>

        {/* Physical Draggable Hanging Sign */}
        <div
          ref={signRef}
          className="signwrap"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
        >
          <div className={`sign ${resolved.isSecretLocked ? 'secret-locked' : ''}`}>
            <div className="eye l" />
            <div className="eye r" />

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 8,
                marginBottom: 10,
                padding: '0 22px',
              }}
            >
              <span
                style={{
                  fontSize: '0.75rem',
                  fontWeight: 800,
                  padding: '3px 10px',
                  borderRadius: 999,
                  background: resolved.isSecretLocked ? 'var(--violet)' : '#221429',
                  color: '#fff',
                }}
              >
                {resolved.isSecretLocked
                  ? '🔒 BÍ MẬT TỚI GIỜ G'
                  : activeDate.visibility === 'secret'
                  ? '🔓 LỊCH BÍ MẬT (ĐÃ MỞ)'
                  : '☀️ LỊCH CÔNG KHAI'}
              </span>

              {!resolved.isSecretLocked && activeDate.vibe && (
                <span
                  style={{
                    fontSize: '0.75rem',
                    fontWeight: 800,
                    padding: '3px 10px',
                    borderRadius: 999,
                    background: 'var(--card)',
                    color: '#221429',
                    border: '2px solid #221429',
                  }}
                >
                  ✦ {INTIMACY_LABELS[activeDate.vibe]}
                </span>
              )}
            </div>

            <h2
              className="display-title"
              style={{
                fontSize: '1.9rem',
                textAlign: 'center',
                marginBottom: 12,
                lineHeight: 1.15,
              }}
            >
              {resolved.isSecretLocked ? 'Lịch Hẹn Bí Mật 🔒' : activeDate.title}
            </h2>

            {/* Countdown or Live Stage Progress */}
            {resolved.isSecretLocked ? (
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontSize: '0.82rem', opacity: 0.85, marginBottom: 6 }}>
                  Đếm ngược tới thời điểm mở khóa kế hoạch ({formatVnDateTime(activeDate.revealAt!)}):
                </div>
                <div
                  className="tabular-nums display-title"
                  style={{
                    fontSize: '2.3rem',
                    letterSpacing: '0.06em',
                    background: 'rgba(255,255,255,0.12)',
                    borderRadius: 16,
                    padding: '8px 14px',
                    border: '2px solid var(--sun)',
                  }}
                >
                  {cd.days}d : {cd.hours}h : {cd.minutes}m : {cd.seconds}s
                </div>
              </div>
            ) : resolved.phase === 'before' ? (
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontSize: '0.82rem', fontWeight: 700, marginBottom: 6 }}>
                  Đếm ngược tới giờ bắt đầu buổi hẹn:
                </div>
                <div
                  className="tabular-nums display-title"
                  style={{
                    fontSize: '2.35rem',
                    background: 'var(--card)',
                    color: '#221429',
                    borderRadius: 18,
                    padding: '8px 14px',
                    border: '2.5px solid #221429',
                  }}
                >
                  {cd.days}d : {cd.hours}h : {cd.minutes}m : {cd.seconds}s
                </div>
              </div>
            ) : resolved.phase === 'during' && resolved.activeStage ? (
              <div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: '0.82rem',
                    fontWeight: 800,
                    marginBottom: 4,
                  }}
                >
                  <span>🔥 Đang diễn ra: {resolved.activeStage.title}</span>
                  <span className="tabular-nums">{resolved.stageProgressPct}%</span>
                </div>
                <div
                  role="progressbar"
                  aria-valuenow={resolved.stageProgressPct}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  style={{
                    height: 12,
                    borderRadius: 999,
                    background: 'var(--card)',
                    border: '2px solid #221429',
                    overflow: 'hidden',
                    marginBottom: 8,
                  }}
                >
                  <div
                    style={{
                      width: `${resolved.stageProgressPct}%`,
                      height: '100%',
                      background: 'var(--hot)',
                      transition: 'width 0.4s ease',
                    }}
                  />
                </div>
                <div
                  className="tabular-nums"
                  style={{ fontSize: '0.85rem', fontWeight: 800, textAlign: 'center' }}
                >
                  Còn lại chặng này: {cd.hours}:{cd.minutes}:{cd.seconds}
                  {resolved.nextStage && ` · Tiếp theo: ${resolved.nextStage.title}`}
                </div>
              </div>
            ) : resolved.phase === 'gap' ? (
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontWeight: 800, marginBottom: 4 }}>
                  ⏳ Nghỉ chuyển chặng — Sắp bắt đầu: {resolved.nextStage?.title}
                </div>
                <div className="tabular-nums display-title" style={{ fontSize: '1.9rem' }}>
                  {cd.hours}h : {cd.minutes}m : {cd.seconds}s
                </div>
              </div>
            ) : (
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontWeight: 800, marginBottom: 10 }}>
                  🎉 Buổi hẹn đã khép lại! Cùng chấm điểm để đóng gói vào Kho kỷ niệm nhé.
                </div>
                {onRateDateClick && (
                  <button
                    type="button"
                    onClick={() => onRateDateClick(activeDate)}
                    className="tactile-btn hot"
                  >
                    ⭐ Chấm điểm & Lưu kỷ niệm ngay
                  </button>
                )}
              </div>
            )}

            <div
              style={{
                textAlign: 'center',
                fontSize: '0.73rem',
                marginTop: 10,
                opacity: 0.75,
                fontWeight: 700,
              }}
            >
              ✋ Nắm kéo bảng hiệu để đung đưa vật lý
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
