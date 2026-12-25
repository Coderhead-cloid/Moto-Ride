import { useEffect, useState } from 'react';
import { BIKES, ENVIRONMENTS, GRAPHICS_PRESETS, useGameStore } from '../store/useGameStore';
import { audioEngine } from '../utils/audio';

export function HUD() {
  const started = useGameStore((s) => s.started);
  const isMuted = useGameStore((s) => s.isMuted);
  const ambientEnabled = useGameStore((s) => s.ambientEnabled);
  const graphicsQuality = useGameStore((s) => s.graphicsQuality);
  const touchMode = useGameStore((s) => s.touchMode);
  const settingsOpen = useGameStore((s) => s.settingsOpen);

  const mode = useGameStore((s) => s.mode);
  const cameraMode = useGameStore((s) => s.cameraMode);
  const speed = useGameStore((s) => s.speed);
  const gear = useGameStore((s) => s.gear);
  const nearBike = useGameStore((s) => s.nearBike);
  const selectedBikeId = useGameStore((s) => s.selectedBikeId);
  const selectedEnvId = useGameStore((s) => s.selectedEnvId);

  const startRide = useGameStore((s) => s.startRide);
  const toggleMute = useGameStore((s) => s.toggleMute);
  const setAmbientEnabled = useGameStore((s) => s.setAmbientEnabled);
  const setGraphicsQuality = useGameStore((s) => s.setGraphicsQuality);
  const setTouchMode = useGameStore((s) => s.setTouchMode);
  const toggleSettings = useGameStore((s) => s.toggleSettings);
  const setSettingsOpen = useGameStore((s) => s.setSettingsOpen);
  const toggleCameraMode = useGameStore((s) => s.toggleCameraMode);
  const toggleMount = useGameStore((s) => s.toggleMount);
  const setBike = useGameStore((s) => s.setBike);
  const setEnv = useGameStore((s) => s.setEnv);
  const setInput = useGameStore((s) => s.setInput);

  const [isTouchDevice, setIsTouchDevice] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const detected = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    setIsTouchDevice(detected);
  }, []);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement || document.webkitFullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    document.addEventListener('webkitfullscreenchange', onFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      document.removeEventListener('webkitfullscreenchange', onFsChange);
    };
  }, []);

  const toggleFullscreen = async () => {
    try {
      const el = document.documentElement;
      if (!document.fullscreenElement && !document.webkitFullscreenElement) {
        if (el.requestFullscreen) await el.requestFullscreen();
        else if (el.webkitRequestFullscreen) await el.webkitRequestFullscreen();
      } else {
        if (document.exitFullscreen) await document.exitFullscreen();
        else if (document.webkitExitFullscreen) await document.webkitExitFullscreen();
      }
    } catch {
      // Ignore fullscreen rejection on restricted embedded contexts
    }
  };

  useEffect(() => {
    audioEngine.setMuted(isMuted);
  }, [isMuted]);

  useEffect(() => {
    audioEngine.setAmbientEnabled(ambientEnabled);
  }, [ambientEnabled]);

  const showTouch = touchMode === 'on' || (touchMode === 'auto' && isTouchDevice);

  // Keyboard bindings
  useEffect(() => {
    const down = (e) => {
      if (e.code === 'KeyW' || e.code === 'ArrowUp') setInput('forward', true);
      if (e.code === 'KeyS' || e.code === 'ArrowDown') setInput('backward', true);
      if (e.code === 'KeyA' || e.code === 'ArrowLeft') setInput('left', true);
      if (e.code === 'KeyD' || e.code === 'ArrowRight') setInput('right', true);
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') setInput('sprint', true);

      if (e.repeat) return;
      const st = useGameStore.getState();
      if (!st.started) return;

      if (e.code === 'KeyC' && st.mode === 'ON_BIKE') toggleCameraMode();
      if (e.code === 'KeyE') {
        if (st.mode === 'ON_BIKE' && Math.abs(st.speed) < 15) toggleMount();
        else if (st.mode === 'ON_FOOT' && st.nearBike) toggleMount();
      }
      if (e.code === 'Escape') setSettingsOpen(false);
    };
    const up = (e) => {
      if (e.code === 'KeyW' || e.code === 'ArrowUp') setInput('forward', false);
      if (e.code === 'KeyS' || e.code === 'ArrowDown') setInput('backward', false);
      if (e.code === 'KeyA' || e.code === 'ArrowLeft') setInput('left', false);
      if (e.code === 'KeyD' || e.code === 'ArrowRight') setInput('right', false);
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') setInput('sprint', false);
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, [setInput, toggleCameraMode, toggleMount, setSettingsOpen]);

  // Multi-touch safe pointer bindings (never cancel each other!)
  const bindTouch = (key) => ({
    onPointerDown: (e) => {
      e.preventDefault();
      e.stopPropagation();
      audioEngine.unlock();
      setInput(key, true);
    },
    onPointerUp: (e) => {
      e.preventDefault();
      e.stopPropagation();
      setInput(key, false);
    },
    onPointerLeave: () => setInput(key, false),
    onPointerCancel: () => setInput(key, false),
  });

  return (
    <div className="pointer-events-none fixed inset-0 z-20 select-none">
      {/* Start Screen Overlay */}
      {!started && (
        <div className="pointer-events-auto flex h-[100dvh] w-full flex-col items-center justify-end bg-gradient-to-t from-slate-950/75 via-transparent to-transparent px-4 pb-6 safe-bottom sm:justify-center sm:bg-slate-950/25 sm:pb-0">
          <div className="w-full max-w-xl rounded-3xl border border-white/20 bg-slate-950/75 p-5 shadow-2xl backdrop-blur-md sm:p-6">
            <p className="text-[11px] font-extrabold tracking-[0.26em] text-amber-400">
              LADAKH FREE-ROAM • CHAI TAPRI &amp; DHABA
            </p>
            <h1 className="mt-1 text-3xl font-black tracking-tight text-white sm:text-4xl">
              MOTO-RIDE
            </h1>

            <div className="mt-4">
              <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-300">
                Select Motorcycle
              </p>
              <div className="grid grid-cols-2 gap-2">
                {BIKES.map((b) => (
                  <button
                    key={b.id}
                    onClick={() => setBike(b.id)}
                    className={`rounded-xl border px-3 py-2 text-left text-xs font-bold transition ${
                      selectedBikeId === b.id
                        ? 'border-amber-400 bg-amber-500/20 text-white'
                        : 'border-white/15 bg-white/5 text-slate-200 hover:bg-white/10'
                    }`}
                  >
                    <span
                      className="mr-1.5 inline-block h-2.5 w-2.5 rounded-full border border-white/40"
                      style={{ background: b.tankHex }}
                    />
                    {b.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-3">
              <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-300">
                Select Ladakh Route
              </p>
              <div className="grid grid-cols-3 gap-2">
                {ENVIRONMENTS.map((e) => (
                  <button
                    key={e.id}
                    onClick={() => setEnv(e.id)}
                    className={`rounded-xl border px-2.5 py-2 text-[11px] font-bold transition ${
                      selectedEnvId === e.id
                        ? 'border-sky-400 bg-sky-500/20 text-white'
                        : 'border-white/15 bg-white/5 text-slate-200 hover:bg-white/10'
                    }`}
                  >
                    {e.label}
                  </button>
                ))}
              </div>
            </div>

            <button
              onClick={() => {
                audioEngine.unlock();
                startRide();
              }}
              className="mt-5 w-full rounded-full bg-gradient-to-r from-red-600 to-amber-500 py-3.5 text-base font-extrabold tracking-wide text-white shadow-lg transition hover:brightness-110 active:scale-95"
            >
              START RIDE →
            </button>
          </div>
        </div>
      )}

      {/* Active HUD */}
      {started && (
        <>
          {/* Top Bar */}
          <div className="safe-top safe-x flex items-center justify-between gap-2">
            {/* Top-Left Minimal Telemetry Pill */}
            <div className="flex items-center gap-2 rounded-full border border-white/20 bg-black/40 px-3.5 py-1.5 backdrop-blur-sm">
              <span className="text-lg font-black tabular-nums leading-none text-white">
                {mode === 'ON_BIKE' ? speed : 'WALK'}
              </span>
              {mode === 'ON_BIKE' && (
                <>
                  <span className="text-[10px] font-bold text-amber-400">KM/H</span>
                  <span className="text-white/30">•</span>
                  <span className="text-xs font-extrabold text-slate-100">G{gear}</span>
                </>
              )}
            </div>

            {/* Top-Right Compact Icon Row */}
            <div className="pointer-events-auto flex items-center gap-1.5">
              {mode === 'ON_BIKE' && (
                <button
                  onClick={toggleCameraMode}
                  title="Switch Camera (C)"
                  className="rounded-full border border-white/20 bg-black/40 px-2.5 py-1.5 text-[11px] font-bold text-white backdrop-blur-sm transition active:scale-95"
                >
                  {cameraMode === 'FIRST_PERSON' ? '3P' : '1P'}
                </button>
              )}
              <button
                onClick={() => {
                  const st = useGameStore.getState();
                  if (st.mode === 'ON_BIKE' && Math.abs(st.speed) < 15) toggleMount();
                  else if (st.mode === 'ON_FOOT' && st.nearBike) toggleMount();
                }}
                title="Mount / Dismount (E)"
                className="rounded-full border border-white/20 bg-black/40 px-2.5 py-1.5 text-[11px] font-bold text-white backdrop-blur-sm transition active:scale-95"
              >
                {mode === 'ON_BIKE' ? 'Off' : 'Ride'}
              </button>
              <button
                onClick={() => {
                  audioEngine.unlock();
                  toggleMute();
                }}
                title="Mute / Unmute"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-white/20 bg-black/40 text-sm text-white backdrop-blur-sm transition active:scale-95"
              >
                {isMuted ? '🔇' : '🔊'}
              </button>
              <button
                onClick={toggleFullscreen}
                title={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
                aria-label={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-white/20 bg-black/40 text-sm font-bold text-white backdrop-blur-sm transition active:scale-95 hover:border-amber-400"
              >
                {isFullscreen ? '⤫' : '⛶'}
              </button>
              <button
                onClick={toggleSettings}
                title="Graphics & Controls Settings"
                className={`flex h-8 w-8 items-center justify-center rounded-full border text-sm text-white backdrop-blur-sm transition active:scale-95 ${
                  settingsOpen ? 'border-amber-400 bg-amber-500/40' : 'border-white/20 bg-black/40'
                }`}
              >
                ⚙️
              </button>
            </div>
          </div>

          {/* Live Graphics & Settings Drawer */}
          {settingsOpen && (
            <div className="pointer-events-auto fixed right-3 top-14 z-40 w-[min(92vw,310px)] rounded-2xl border border-white/20 bg-slate-950/90 p-4 shadow-2xl backdrop-blur-md">
              <div className="flex items-center justify-between border-b border-white/10 pb-2">
                <h2 className="text-sm font-extrabold text-white">Settings</h2>
                <button
                  onClick={() => setSettingsOpen(false)}
                  className="text-xs font-bold text-slate-300 hover:text-white"
                >
                  ✕
                </button>
              </div>

              <div className="mt-3">
                <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-300">
                  Graphics Quality
                </p>
                <div className="grid grid-cols-2 gap-1.5">
                  {Object.entries(GRAPHICS_PRESETS).map(([key, p]) => (
                    <button
                      key={key}
                      onClick={() => setGraphicsQuality(key)}
                      className={`rounded-xl border px-2.5 py-2 text-left transition ${
                        graphicsQuality === key
                          ? 'border-amber-400 bg-amber-500/20 text-white'
                          : 'border-white/10 bg-white/5 text-slate-200 hover:bg-white/10'
                      }`}
                    >
                      <div className="text-xs font-extrabold">{p.label}</div>
                      <div className="text-[9px] text-slate-400">{p.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-3">
                <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-300">
                  Touch Controls
                </p>
                <div className="grid grid-cols-3 gap-1.5">
                  {['auto', 'on', 'off'].map((opt) => (
                    <button
                      key={opt}
                      onClick={() => setTouchMode(opt)}
                      className={`rounded-lg border py-1.5 text-xs font-bold capitalize transition ${
                        touchMode === opt
                          ? 'border-amber-400 bg-amber-500/25 text-white'
                          : 'border-white/10 bg-white/5 text-slate-300'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-3 py-2">
                <span className="text-xs font-bold text-slate-200">Bird &amp; Wind Ambient</span>
                <input
                  type="checkbox"
                  checked={ambientEnabled}
                  onChange={(e) => setAmbientEnabled(e.target.checked)}
                  className="h-4 w-4 accent-amber-400"
                />
              </div>

              <div className="mt-3 border-t border-white/10 pt-2 text-[10px] leading-relaxed text-slate-300">
                <b>WASD:</b> Ride / Walk • <b>E:</b> Get On/Off<br />
                <b>C:</b> Camera • <b>Shift:</b> Boost / Sprint
              </div>
            </div>
          )}

          {/* On-Foot Proximity Prompt */}
          {mode === 'ON_FOOT' && nearBike && (
            <div className="fixed bottom-24 left-1/2 -translate-x-1/2 rounded-full border border-amber-400/70 bg-black/70 px-5 py-1.5 text-xs font-extrabold text-amber-300 backdrop-blur-sm">
              Press E to ride
            </div>
          )}

          {/* Touch Controls (Mobile / Touch auto-detect or manual Settings toggle) */}
          {showTouch && mode === 'ON_BIKE' && (
            <div className="safe-bottom safe-x pointer-events-none fixed inset-x-0 bottom-0 flex items-end justify-between">
              {/* Bottom-Left Steer Buttons */}
              <div className="pointer-events-auto flex gap-2">
                <button
                  {...bindTouch('left')}
                  aria-label="Steer Left"
                  className="flex h-13 w-13 items-center justify-center rounded-full border border-white/30 bg-black/35 text-lg font-bold text-white backdrop-blur-sm transition active:scale-90 active:border-amber-400 active:bg-amber-500/45"
                >
                  ◀
                </button>
                <button
                  {...bindTouch('right')}
                  aria-label="Steer Right"
                  className="flex h-13 w-13 items-center justify-center rounded-full border border-white/30 bg-black/35 text-lg font-bold text-white backdrop-blur-sm transition active:scale-90 active:border-amber-400 active:bg-amber-500/45"
                >
                  ▶
                </button>
              </div>

              {/* Bottom-Right Brake + Slim Vertical ACCEL */}
              <div className="pointer-events-auto flex items-end gap-2">
                <button
                  {...bindTouch('backward')}
                  aria-label="Brake"
                  className="flex h-13 w-14 items-center justify-center rounded-2xl border border-white/30 bg-black/40 text-[10px] font-black tracking-wider text-red-300 backdrop-blur-sm transition active:scale-90 active:bg-red-600/60"
                >
                  BRAKE
                </button>
                <button
                  {...bindTouch('forward')}
                  aria-label="Accelerate"
                  className="flex h-24 w-13 items-center justify-center rounded-2xl border border-white/35 bg-black/40 text-[10px] font-black tracking-wider text-emerald-300 backdrop-blur-sm transition active:scale-95 active:bg-emerald-600/60"
                >
                  ACCEL
                </button>
              </div>
            </div>
          )}

          {/* On-Foot Compact Walk D-Pad (right side of screen remains free for 360° touch look!) */}
          {showTouch && mode === 'ON_FOOT' && (
            <div className="safe-bottom safe-x pointer-events-none fixed bottom-0 left-0">
              <div className="pointer-events-auto grid grid-cols-3 gap-1.5">
                <div />
                <button
                  {...bindTouch('forward')}
                  className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/25 bg-black/40 text-sm text-white backdrop-blur-sm active:bg-amber-500/50"
                >
                  ▲
                </button>
                <div />
                <button
                  {...bindTouch('left')}
                  className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/25 bg-black/40 text-sm text-white backdrop-blur-sm active:bg-amber-500/50"
                >
                  ◀
                </button>
                <button
                  {...bindTouch('backward')}
                  className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/25 bg-black/40 text-sm text-white backdrop-blur-sm active:bg-amber-500/50"
                >
                  ▼
                </button>
                <button
                  {...bindTouch('right')}
                  className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/25 bg-black/40 text-sm text-white backdrop-blur-sm active:bg-amber-500/50"
                >
                  ▶
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
