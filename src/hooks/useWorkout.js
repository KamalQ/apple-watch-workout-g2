import { useState, useEffect, useRef, useCallback } from 'react';
import { simulateMetrics, formatPace, formatSpeed } from '../lib/workoutTypes';

const TICK_MS = 15000; // matches iOS Shortcut update rate

export default function useWorkout() {
  const [phase, setPhase] = useState('idle'); // idle | active | paused | done
  const [workoutType, setWorkoutType] = useState('running');
  const [syncUrl, setSyncUrlState] = useState(() => {
    try { return localStorage.getItem('aw_sync_url') || ''; } catch { return ''; }
  });
  const [syncMode, setSyncModeState] = useState(() => {
    try { return localStorage.getItem('aw_sync_mode') || 'demo'; } catch { return 'demo'; }
  });
  const [authToken, setAuthTokenState] = useState(() => {
    try { return localStorage.getItem('aw_auth_token') || ''; } catch { return ''; }
  });
  const [metrics, setMetrics] = useState({
    heartRate: 0, elapsed: 0, calories: 0, distance: 0, pace: null, speed: null,
  });
  const [summary, setSummary] = useState(null);
  const [liveStatus, setLiveStatus] = useState('demo'); // 'ok' | 'error' | 'demo'

  const startAtRef = useRef(null);
  const pausedAtRef = useRef(null);
  const pausedTotalRef = useRef(0);
  const tickRef = useRef(null);

  // Mutable refs for use inside async callbacks
  const phaseRef = useRef(phase);
  const workoutTypeRef = useRef(workoutType);
  const syncUrlRef = useRef(syncUrl);
  const syncModeRef = useRef(syncMode);
  const authTokenRef = useRef(authToken);

  useEffect(() => { phaseRef.current = phase; }, [phase]);
  useEffect(() => { workoutTypeRef.current = workoutType; }, [workoutType]);
  useEffect(() => { syncUrlRef.current = syncUrl; }, [syncUrl]);
  useEffect(() => { syncModeRef.current = syncMode; }, [syncMode]);
  useEffect(() => { authTokenRef.current = authToken; }, [authToken]);

  const setSyncUrl = useCallback((url) => {
    setSyncUrlState(url);
    try { localStorage.setItem('aw_sync_url', url); } catch {}
  }, []);

  const setSyncMode = useCallback((mode) => {
    setSyncModeState(mode);
    try { localStorage.setItem('aw_sync_mode', mode); } catch {}
  }, []);

  const setAuthToken = useCallback((token) => {
    setAuthTokenState(token);
    try { localStorage.setItem('aw_auth_token', token); } catch {}
  }, []);

  const getElapsed = useCallback(() => {
    if (!startAtRef.current) return 0;
    const now = Date.now();
    const paused = pausedTotalRef.current + (pausedAtRef.current ? now - pausedAtRef.current : 0);
    return Math.floor((now - startAtRef.current - paused) / 1000);
  }, []);

  const buildMetrics = useCallback(async () => {
    const elapsed = getElapsed();
    const type = workoutTypeRef.current;

    // Try live polling first
    if (syncModeRef.current === 'live' && syncUrlRef.current) {
      try {
        const headers = {};
        if (authTokenRef.current) headers['Authorization'] = `Bearer ${authTokenRef.current}`;
        const res = await fetch(`${syncUrlRef.current}/workout`, {
          signal: AbortSignal.timeout(4000),
          headers,
        });
        if (res.ok) {
          const d = await res.json();
          setLiveStatus('ok');
          // Compute speedMs from distance/elapsedTime if no explicit speed field
          const speedMs = d.speed ?? d.speedMs
            ?? (d.distance && d.elapsedTime ? d.distance / d.elapsedTime : null);
          return {
            heartRate: d.heartRate ?? d.heart_rate ?? 0,
            elapsed: d.elapsedTime ?? d.elapsed_time ?? elapsed,
            calories: d.calories ?? d.activeCalories ?? 0,
            distance: d.distance ?? 0,
            pace: speedMs ? formatPace(speedMs) : (d.pace ?? null),
            speed: speedMs ? formatSpeed(speedMs) : null,
          };
        }
      } catch {
        // Fall through to demo simulation
      }
      setLiveStatus('error');
    } else {
      setLiveStatus('demo');
    }

    // Demo / fallback simulation
    const sim = simulateMetrics(elapsed, type);
    return {
      heartRate: sim.heartRate,
      elapsed,
      calories: sim.calories,
      distance: sim.distance,
      pace: sim.speedMs > 0 ? formatPace(sim.speedMs) : null,
      speed: sim.speedMs > 0 ? formatSpeed(sim.speedMs) : null,
    };
  }, [getElapsed]);

  const tick = useCallback(async () => {
    if (phaseRef.current !== 'active') return;
    const m = await buildMetrics();
    setMetrics(m);
  }, [buildMetrics]);

  const start = useCallback((type) => {
    setWorkoutType(type);
    workoutTypeRef.current = type;
    startAtRef.current = Date.now();
    pausedAtRef.current = null;
    pausedTotalRef.current = 0;
    setSummary(null);
    setMetrics({ heartRate: 0, elapsed: 0, calories: 0, distance: 0, pace: null, speed: null });
    setPhase('active');
  }, []);

  const pause = useCallback(() => {
    setPhase((prev) => {
      if (prev !== 'active') return prev;
      pausedAtRef.current = Date.now();
      return 'paused';
    });
  }, []);

  const resume = useCallback(() => {
    setPhase((prev) => {
      if (prev !== 'paused') return prev;
      pausedTotalRef.current += Date.now() - (pausedAtRef.current ?? Date.now());
      pausedAtRef.current = null;
      return 'active';
    });
  }, []);

  const stop = useCallback(() => {
    const elapsed = getElapsed();
    setMetrics((m) => {
      setSummary({ ...m, elapsed });
      return m;
    });
    setPhase('done');
  }, [getElapsed]);

  const reset = useCallback(() => {
    startAtRef.current = null;
    pausedAtRef.current = null;
    pausedTotalRef.current = 0;
    setSummary(null);
    setMetrics({ heartRate: 0, elapsed: 0, calories: 0, distance: 0, pace: null, speed: null });
    setLiveStatus('demo');
    setPhase('idle');
  }, []);

  // Polling tick
  useEffect(() => {
    if (phase === 'active') {
      tick();
      tickRef.current = setInterval(tick, TICK_MS);
    } else {
      clearInterval(tickRef.current);
    }
    return () => clearInterval(tickRef.current);
  }, [phase, tick]);

  return {
    phase, workoutType,
    syncUrl, setSyncUrl,
    syncMode, setSyncMode,
    authToken, setAuthToken,
    liveStatus,
    metrics,
    summary,
    getElapsed,
    start, pause, resume, stop, reset,
  };
}
