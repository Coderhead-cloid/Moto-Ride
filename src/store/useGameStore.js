import { create } from 'zustand';

export const BIKES = [
  { id: 'gt650', label: 'Continental GT 650', file: '/glb/VH_RE_ContinentalGT650.glb', tankHex: '#b91c1c', engineProfile: 'twin_deep' },
  { id: 'himalayan650', label: 'Himalayan 650', file: '/glb/VH_RE_Himalayan650.glb', tankHex: '#526d7a', engineProfile: 'thump' },
  { id: 'bmw1250', label: 'BMW R 1250 GS', file: '/glb/VH_BMW_R1250GS.glb', tankHex: '#e5e7eb', engineProfile: 'boxer' },
  { id: 'ktm390', label: 'KTM 390 Adventure', file: '/glb/VH_KTM390Adventure.glb', tankHex: '#ea580c', engineProfile: 'rally' },
];

export const ENVIRONMENTS = [
  { id: 'indus', label: 'Indus River Highway', envFile: '/glb/EN_IndusRiverHighway.glb', roadFile: '/glb/EN_Road_IndusRiverHighway.glb' },
  { id: 'switchback', label: 'Ladakh Switchback', envFile: '/glb/EN_LadakhSwitchback.glb', roadFile: '/glb/EN_Road_LadakhSwitchback.glb' },
  { id: 'gorge', label: 'Himalayan Gorge Road', envFile: '/glb/EN_HimalayanGorgeRoad.glb', roadFile: '/glb/EN_Road_HimalayanGorge.glb' },
];

export const TIME_PRESETS = {
  morning: { label: 'Morning', sunPos: [110, 42, -90], bg: '#6da9de', fog: '#a6c6e2', sunColor: '#fff2d8', sunInt: 1.9, hemiSky: '#9ecbff', hemiInt: 0.85, night: false },
  midday:  { label: 'Midday',  sunPos: [120, 82, -100], bg: '#4a90d9', fog: '#8eb6d9', sunColor: '#fff4df', sunInt: 2.1, hemiSky: '#93c5fd', hemiInt: 0.85, night: false },
  golden:  { label: 'Golden',  sunPos: [130, 24, -120], bg: '#5a82b5', fog: '#d6bfa0', sunColor: '#ffd699', sunInt: 2.15, hemiSky: '#9db8db', hemiInt: 0.72, night: false },
  sunset:  { label: 'Sunset',  sunPos: [140, 9, -130], bg: '#3e4e7a', fog: '#d49a79', sunColor: '#ffad70', sunInt: 1.65, hemiSky: '#7d8db5', hemiInt: 0.55, night: true },
  night:   { label: 'Night',   sunPos: [-60, -25, -80], bg: '#0b1324', fog: '#142038', sunColor: '#8aaad8', sunInt: 0.45, hemiSky: '#243a63', hemiInt: 0.35, night: true },
};

export const GRAPHICS_PRESETS = {
  low: { label: 'Low', desc: 'Battery / Budget Mobile', dpr: 0.85, shadows: false, shadowMapSize: 0, fogDensity: 0.0024, birds: 6, waterClearcoat: 0.25, anisotropy: 2 },
  medium: { label: 'Medium', desc: 'Balanced Mobile', dpr: 1, shadows: true, shadowMapSize: 512, fogDensity: 0.0018, birds: 12, waterClearcoat: 0.55, anisotropy: 4 },
  high: { label: 'High', desc: 'Default Desktop / Phone', dpr: [1, 1.5], shadows: true, shadowMapSize: 1024, fogDensity: 0.0014, birds: 18, waterClearcoat: 0.85, anisotropy: 6 },
  ultra: { label: 'Ultra', desc: 'PC / High-End Showcase', dpr: [1.5, 2], shadows: true, shadowMapSize: 2048, fogDensity: 0.0011, birds: 28, waterClearcoat: 1.0, anisotropy: 8 },
};

export const ROADSIDE_STOPS = [
  { id: 'chai', type: 'chai', name: 'Ladakh Chai Tapri', pos: [9.4, 0, -24], radius: 9.5, prompt: 'Drink Masala Chai (R) — +100% Warmth' },
  { id: 'dhaba', type: 'dhaba', name: 'Pangong View Dhaba', pos: [-10.2, 0, -54], radius: 11.5, prompt: 'Eat Momos & Rest (R) — +100% Warmth' },
  { id: 'fuel', type: 'fuel', name: 'Himalayan Fuel Stop', pos: [10.4, 0, -108], radius: 11.0, prompt: 'Refuel Tank (R) — +100% Fuel' },
];

export const CHECKPOINTS = [
  { id: 0, name: 'Chai Tapri Bend', z: -24 },
  { id: 1, name: 'Pangong Viewpoint', z: -54 },
  { id: 2, name: 'Himalayan Fuel Outpost', z: -108 },
  { id: 3, name: 'Khardung La Gateway', z: -195 },
  { id: 4, name: 'High Pass Summit', z: -290 },
];

const STORAGE_KEY = 'moto_ride_settings_v2';

function loadSaved() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
  } catch {
    return {};
  }
}

function saveSaved(partial) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...loadSaved(), ...partial }));
  } catch {
    // ignore storage errors
  }
}

const saved = loadSaved();

export const useGameStore = create((set) => ({
  started: false,
  settingsOpen: false,
  photoMode: false,
  isMuted: Boolean(saved.isMuted ?? false),
  ambientEnabled: saved.ambientEnabled !== false,
  graphicsQuality: GRAPHICS_PRESETS[saved.graphicsQuality] ? saved.graphicsQuality : 'high',
  touchMode: ['auto', 'on', 'off'].includes(saved.touchMode) ? saved.touchMode : 'auto',
  timeOfDay: TIME_PRESETS[saved.timeOfDay] ? saved.timeOfDay : 'midday',
  headlightsOn: false,

  mode: 'ON_BIKE',             // 'ON_BIKE' | 'ON_FOOT'
  cameraMode: 'THIRD_PERSON',  // 'FIRST_PERSON' | 'THIRD_PERSON'

  selectedBikeId: saved.selectedBikeId && BIKES.some((b) => b.id === saved.selectedBikeId) ? saved.selectedBikeId : 'gt650',
  selectedEnvId: saved.selectedEnvId && ENVIRONMENTS.some((e) => e.id === saved.selectedEnvId) ? saved.selectedEnvId : 'indus',

  // Live telemetry (mutated directly via getState() inside useFrame — zero React re-renders!)
  speed: 0,
  rpm: 1100,
  gear: 1,
  throttle: 0,
  brake: 0,
  steerAngle: 0,
  lean: 0,
  pitch: 0,
  odometerKm: 0,
  isOffRoad: false,

  // Survival & Expedition loop
  fuel: 100,
  warmth: 100,
  checkpointIdx: 0,
  activeStop: null,
  toast: null,

  bikeTransform: { position: [0, 0, 0], rotationY: 0 },
  playerPosition: [-1.8, 1.65, 0],
  playerYaw: 0,
  playerPitch: 0,
  nearBike: true,
  cameraYawOffset: 0,

  input: { forward: false, backward: false, left: false, right: false, sprint: false },

  startRide: () => set({ started: true }),
  setSettingsOpen: (open) => set({ settingsOpen: open }),
  toggleSettings: () => set((s) => ({ settingsOpen: !s.settingsOpen })),
  togglePhotoMode: () => set((s) => ({ photoMode: !s.photoMode, settingsOpen: false })),
  toggleHeadlights: () => set((s) => ({ headlightsOn: !s.headlightsOn })),
  setTimeOfDay: (tod) => {
    if (!TIME_PRESETS[tod]) return;
    saveSaved({ timeOfDay: tod });
    set({ timeOfDay: tod, headlightsOn: TIME_PRESETS[tod].night });
  },
  showToast: (msg) => {
    set({ toast: msg });
    setTimeout(() => {
      set((s) => (s.toast === msg ? { toast: null } : s));
    }, 2800);
  },
  toggleMute: () =>
    set((s) => {
      const next = !s.isMuted;
      saveSaved({ isMuted: next });
      return { isMuted: next };
    }),
  setAmbientEnabled: (val) => {
    saveSaved({ ambientEnabled: val });
    set({ ambientEnabled: val });
  },
  setGraphicsQuality: (q) => {
    if (!GRAPHICS_PRESETS[q]) return;
    saveSaved({ graphicsQuality: q });
    set({ graphicsQuality: q });
  },
  setTouchMode: (m) => {
    saveSaved({ touchMode: m });
    set({ touchMode: m });
  },
  setBike: (id) => {
    saveSaved({ selectedBikeId: id });
    set({ selectedBikeId: id });
  },
  setEnv: (id) => {
    saveSaved({ selectedEnvId: id });
    set({ selectedEnvId: id });
  },
  toggleCameraMode: () =>
    set((s) => ({
      cameraMode: s.cameraMode === 'FIRST_PERSON' ? 'THIRD_PERSON' : 'FIRST_PERSON',
    })),
  setInput: (key, val) =>
    set((s) => ({
      input: { ...s.input, [key]: val },
    })),
  toggleMount: () =>
    set((s) => {
      if (s.mode === 'ON_BIKE') {
        const [bx, by, bz] = s.bikeTransform.position;
        const rot = s.bikeTransform.rotationY;
        const px = bx - Math.cos(rot) * 1.75;
        const pz = bz + Math.sin(rot) * 1.75;
        return {
          mode: 'ON_FOOT',
          speed: 0,
          throttle: 0,
          brake: 0,
          pitch: 0,
          playerPosition: [px, by + 1.65, pz],
          playerYaw: rot,
          playerPitch: 0,
          nearBike: true,
        };
      }
      return { mode: 'ON_BIKE', nearBike: true };
    }),
}));
