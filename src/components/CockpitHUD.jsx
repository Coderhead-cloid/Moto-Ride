import { useEffect, useRef } from 'react';
import { useGameStore } from '../store/useGameStore';

export function CockpitHUD() {
  const mode = useGameStore((s) => s.mode);
  const cameraMode = useGameStore((s) => s.cameraMode);
  const started = useGameStore((s) => s.started);

  const speedNeedleRef = useRef(null);
  const rpmNeedleRef = useRef(null);
  const odoTextRef = useRef(null);
  const rpmTextRef = useRef(null);

  const visible = started && mode === 'ON_BIKE' && cameraMode === 'FIRST_PERSON';

  // Drive needle rotation & LCD text via direct DOM refs (zero React re-renders!)
  useEffect(() => {
    if (!visible) return;
    let rafId;
    const tick = () => {
      const s = useGameStore.getState();
      const speedFrac = Math.min(1, Math.max(0, Math.abs(s.speed) / 160));
      const rpmFrac = Math.min(1, Math.max(0, s.rpm / 8500));

      const speedDeg = -135 + speedFrac * 270;
      const rpmDeg = -135 + rpmFrac * 270;

      if (speedNeedleRef.current) {
        speedNeedleRef.current.style.transform = `rotate(${speedDeg}deg)`;
      }
      if (rpmNeedleRef.current) {
        rpmNeedleRef.current.style.transform = `rotate(${rpmDeg}deg)`;
      }
      if (odoTextRef.current) {
        odoTextRef.current.textContent = `${s.odometerKm.toFixed(1)} KM`;
      }
      if (rpmTextRef.current) {
        rpmTextRef.current.textContent = `${Math.round(s.rpm)}`;
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [visible]);

  if (!visible) return null;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-15 flex items-end justify-center gap-4 px-4 sm:gap-7">
      {/* Left Analog Speedometer (0 - 160 km/h) */}
      <div className="relative h-28 w-28 rounded-full border-4 border-slate-300/90 bg-slate-950/90 shadow-2xl sm:h-36 sm:w-36">
        <div className="absolute inset-2 rounded-full border border-white/15" />
        {[0, 20, 40, 60, 80, 100, 120, 140, 160].map((v, i) => {
          const deg = -135 + (i / 8) * 270;
          return (
            <div
              key={v}
              style={{ transform: `rotate(${deg}deg)` }}
              className="absolute inset-0 flex justify-center pt-1.5"
            >
              <span
                style={{ transform: `rotate(${-deg}deg)` }}
                className={`text-[8px] font-bold sm:text-[10px] ${v >= 140 ? 'text-red-400' : 'text-slate-100'}`}
              >
                {v}
              </span>
            </div>
          );
        })}
        <div
          ref={speedNeedleRef}
          className="absolute bottom-1/2 left-1/2 h-[38%] w-1 -translate-x-1/2 origin-bottom rounded-full bg-red-500 shadow"
        />
        <div className="absolute left-1/2 top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-slate-200" />
        <div className="absolute bottom-5 left-1/2 -translate-x-1/2 rounded bg-emerald-950/90 px-1.5 py-0.5 text-[9px] font-mono font-bold text-emerald-300">
          <span ref={odoTextRef}>0.0 KM</span>
        </div>
      </div>

      {/* Right Analog Tachometer (1 - 8.5k RPM) */}
      <div className="relative h-28 w-28 rounded-full border-4 border-slate-300/90 bg-slate-950/90 shadow-2xl sm:h-36 sm:w-36">
        <div className="absolute inset-2 rounded-full border border-white/15" />
        {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((v, i) => {
          const deg = -135 + (i / 8) * 270;
          return (
            <div
              key={v}
              style={{ transform: `rotate(${deg}deg)` }}
              className="absolute inset-0 flex justify-center pt-1.5"
            >
              <span
                style={{ transform: `rotate(${-deg}deg)` }}
                className={`text-[9px] font-bold sm:text-[10px] ${v >= 7 ? 'text-red-400' : 'text-slate-100'}`}
              >
                {v}
              </span>
            </div>
          );
        })}
        <div
          ref={rpmNeedleRef}
          className="absolute bottom-1/2 left-1/2 h-[38%] w-1 -translate-x-1/2 origin-bottom rounded-full bg-red-500 shadow"
        />
        <div className="absolute left-1/2 top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-slate-200" />
        <div className="absolute bottom-5 left-1/2 -translate-x-1/2 rounded bg-slate-900/90 px-1.5 py-0.5 text-[9px] font-mono font-bold text-amber-300">
          <span ref={rpmTextRef}>1100</span> RPM
        </div>
      </div>
    </div>
  );
}
