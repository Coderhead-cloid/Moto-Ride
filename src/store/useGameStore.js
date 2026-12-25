import { create } from 'zustand';

export const BIKES = [
  { id: 'gt650', label: 'Continental GT 650', file: '/glb/VH_RE_ContinentalGT650.glb', tankHex: '#b91c1c' },
  { id: 'himalayan650', label: 'Himalayan 650', file: '/glb/VH_RE_Himalayan650.glb', tankHex: '#526d7a' },
  { id: 'bmw1250', label: 'BMW R 1250 GS', file: '/glb/VH_BMW_R1250GS.glb', tankHex: '#e5e7eb' },
  { id: 'ktm390', label: 'KTM 390 Adventure', file: '/glb/VH_KTM390Adventure.glb', tankHex: '#ea580c' },
];

export const ENVIRONMENTS = [
  {
    id: 'indus',
    label: 'Indus River Highway',
    envFile: '/glb/EN_IndusRiverHighway.glb',
    roadFile: '/glb/EN_Road_IndusRiverHighway.glb',
  },
  {
    id: 'switchback',
    label: 'Ladakh Switchback',
    envFile: '/glb/EN_LadakhSwitchback.glb',
    roadFile: '/glb/EN_Road_LadakhSwitchback.glb',
  },
  {
    id: 'gorge',
    label: 'Himalayan Gorge Road',
    envFile: '/glb/EN_HimalayanGorgeRoad.glb',
    roadFile: '/glb/EN_Road_HimalayanGorge.glb',
  },
];

export const GRAPHICS_PRESETS = {
  low: {
    label: 'Low',
    desc: 'Battery / Budget Mobile',
    dpr: 0.85,
    shadows: false,
    shadowMapSize: 0,
    fogDensity: 0.0024,
    postprocessing: false,
    birds: 6,
    waterClearcoat: 0.25,
    anisotropy: 2,
  },
  medium: {
    label: 'Medium',
    desc: 'Balanced Mobile',
    dpr: 1,
    shadows: true,
    shadowMapSize: 512,
    fogDensity: 0.0018,
    postprocessing: false,
    birds: 12,
    waterClearcoat: 0.55,
    anisotropy: 4,
  },
  high: {
    label: 'High',
    desc: 'Default Desktop / Phone',
    dpr: [1, 1.5],
    shadows: true,
    shadowMapSize: 1024,
    fogDensity: 0.0014,
    postprocessing: false,
    birds: 18,
    waterClearcoat: 0.85,
    anisotropy: 6,
  },
  ultra: {
    label: 'Ultra',
    desc: 'PC / High-End Showcase',
    dpr: [1.5, 2],
    shadows: true,
    shadowMapSize: 2048,
    fogDensity: 0.0011,
    postprocessing: true,
    birds: 28,
    waterClearcoat: 1.0,
    anisotropy: 8,
  },
};

const STORAGE_KEY = 'moto_ride_settings_v1';

function loadSavedSettings() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

function saveSettings(partial) {
  try {
    const prev = loadSavedSettings();
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...prev, ...partial }));
  } catch {
    // ignore storage quota / privacy mode errors
  }
}

const saved = loadSavedSettings();

export const useGameStore = create((set) => ({
  started: false,
  settingsOpen: false,
  isMuted: Boolean(saved.isMuted ?? false),
  ambientEnabled: saved.ambientEnabled !== false,
  graphicsQuality: GRAPHICS_PRESETS[saved.graphicsQuality] ? saved.graphicsQuality : 'high',
  touchMode: ['auto', 'on', 'off'].includes(saved.touchMode) ? saved.touchMode : 'auto',

  mode: 'ON_BIKE',             // 'ON_BIKE' | 'ON_FOOT'
  cameraMode: 'THIRD_PERSON',  // 'FIRST_PERSON' | 'THIRD_PERSON'

  selectedBikeId: saved.selectedBikeId && BIKES.some((b) => b.id === saved.selectedBikeId) ? saved.selectedBikeId : 'gt650',
  selectedEnvId: saved.selectedEnvId && ENVIRONMENTS.some((e) => e.id === saved.selectedEnvId) ? saved.selectedEnvId : 'indus',

  // Live telemetry (mutated directly via getState() inside useFrame — zero React re-renders!)
  speed: 0,      // 0 - 160 km/h
  rpm: 1100,     // 1100 - 8500
  gear: 1,       // 1 - 5
  throttle: 0,
  brake: 0,
  steerAngle: 0, // -1 .. +1
  lean: 0,
  pitch: 0,      // brake dive / accel squat
  odometerKm: 0,
  isOffRoad: false,

  bikeTransform: { position: [0, 0, 0], rotationY: 0 },
  playerPosition: [-1.8, 1.65, 0],
  playerYaw: 0,
  playerPitch: 0,
  nearBike: true,
  cameraYawOffset: 0,

  // Multi-touch safe independent input flags
  input: {
    forward: false,
    backward: false,
    left: false,
    right: false,
    sprint: false,
  },

  startRide: () => set({ started: true }),
  setSettingsOpen: (open) => set({ settingsOpen: open }),
  toggleSettings: () => set((s) => ({ settingsOpen: !s.settingsOpen })),
  toggleMute: () =>
    set((s) => {
      const next = !s.isMuted;
      saveSettings({ isMuted: next });
      return { isMuted: next };
    }),
  setAmbientEnabled: (val) => {
    saveSettings({ ambientEnabled: val });
    set({ ambientEnabled: val });
  },
  setGraphicsQuality: (q) => {
    if (!GRAPHICS_PRESETS[q]) return;
    saveSettings({ graphicsQuality: q });
    set({ graphicsQuality: q });
  },
  setTouchMode: (m) => {
    saveSettings({ touchMode: m });
    set({ touchMode: m });
  },
  setBike: (id) => {
    saveSettings({ selectedBikeId: id });
    set({ selectedBikeId: id });
  },
  setEnv: (id) => {
    saveSettings({ selectedEnvId: id });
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
        const px = bx - Math.cos(rot) * 1.7;
        const pz = bz + Math.sin(rot) * 1.7;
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
