export const WORKOUT_TYPES = [
  { id: 'running',  label: 'Running',  hasSpeed: true  },
  { id: 'walking',  label: 'Walking',  hasSpeed: true  },
  { id: 'cycling',  label: 'Cycling',  hasSpeed: true  },
  { id: 'hiit',     label: 'HIIT',     hasSpeed: false },
  { id: 'strength', label: 'Strength', hasSpeed: false },
  { id: 'open',     label: 'Open',     hasSpeed: false },
];

export function formatDuration(seconds) {
  if (!seconds || seconds < 0) return '00:00';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function formatDistance(meters) {
  if (!meters || meters <= 0) return '--';
  if (meters < 1000) return `${meters}m`;
  return `${(meters / 1000).toFixed(2)}km`;
}

export function formatPace(speedMs) {
  if (!speedMs || speedMs <= 0) return '--:--';
  const secPerKm = 1000 / speedMs;
  const mins = Math.floor(secPerKm / 60);
  const secs = Math.round(secPerKm % 60);
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function formatSpeed(speedMs) {
  if (!speedMs || speedMs <= 0) return '--';
  return `${(speedMs * 3.6).toFixed(1)}km/h`;
}

// HR zone 1–5 based on 190bpm max
export function hrZone(hr) {
  if (!hr || hr <= 0) return 0;
  const pct = hr / 190;
  if (pct >= 0.9) return 5;
  if (pct >= 0.8) return 4;
  if (pct >= 0.7) return 3;
  if (pct >= 0.6) return 2;
  return 1;
}

// Simulate realistic Apple Watch-style workout data
const PROFILES = {
  running:  { hrBase: 130, hrRange: 28, speedMs: 3.0, met: 8.5 },
  walking:  { hrBase: 95,  hrRange: 20, speedMs: 1.4, met: 3.5 },
  cycling:  { hrBase: 125, hrRange: 28, speedMs: 7.5, met: 7.0 },
  hiit:     { hrBase: 145, hrRange: 30, speedMs: 0,   met: 10.0 },
  strength: { hrBase: 100, hrRange: 25, speedMs: 0,   met: 5.0 },
  open:     { hrBase: 110, hrRange: 25, speedMs: 0,   met: 5.5 },
};

export function simulateMetrics(elapsed, workoutType) {
  const p = PROFILES[workoutType] || PROFILES.running;
  const warmup = Math.min(elapsed / 240, 1);
  const wave = Math.sin(elapsed / 60) * 6 + Math.sin(elapsed / 23) * 3;
  const hr = Math.max(55, Math.round(p.hrBase + p.hrRange * warmup + wave));
  const calories = Math.round((p.met * 75 * elapsed) / 3600);
  const distance = Math.round(p.speedMs * elapsed);
  return { heartRate: hr, calories, distance, speedMs: p.speedMs };
}
