import { useEffect, useRef } from 'react';
import useGlasses from '../hooks/useGlasses';
import { formatDuration, formatDistance, hrZone, WORKOUT_TYPES } from '../lib/workoutTypes';

const ZONE_COLORS = ['', '#4CAF50', '#8BC34A', '#FF9800', '#FF5722', '#F44336'];
const ZONE_LABELS = ['', 'Z1 Easy', 'Z2 Fat Burn', 'Z3 Aerobic', 'Z4 Threshold', 'Z5 Max'];

export default function WorkoutView({ phase, workoutType, metrics, liveStatus, onPauseResume, onStop }) {
  const glasses = useGlasses({ onPauseResume });
  const glassesRef = useRef(glasses);
  glassesRef.current = glasses;

  const typeInfo = WORKOUT_TYPES.find((w) => w.id === workoutType) || WORKOUT_TYPES[0];
  const zone = hrZone(metrics.heartRate);

  // Show display on mount, shutdown on unmount
  useEffect(() => {
    glassesRef.current.showDisplay(workoutType, 0, metrics, 'active');
    return () => {
      glassesRef.current.shutdown();
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Sync glasses whenever metrics or phase changes
  useEffect(() => {
    if (phase === 'active' || phase === 'paused') {
      glassesRef.current.updateDisplay(workoutType, metrics.elapsed, metrics, phase);
    }
  }, [metrics, phase, workoutType]);

  return (
    <>
      <header className="screen-header">
        <div>
          <h1>{typeInfo.label}</h1>
          <p className={`subtitle${glasses.connected ? ' connected' : ''}`}>
            {glasses.status}
            {' '}
            <span className={`source-badge ${liveStatus === 'ok' ? 'source-live' : 'source-demo'}`}>
              {liveStatus === 'ok' ? '● LIVE' : '○ DEMO'}
            </span>
          </p>
        </div>
        <div className="elapsed-badge">{formatDuration(metrics.elapsed)}</div>
      </header>

      <div className="card metric-hero">
        <div className="hr-display">
          <span className="hr-value" style={{ color: zone > 0 ? ZONE_COLORS[zone] : undefined }}>
            {metrics.heartRate > 0 ? metrics.heartRate : '--'}
          </span>
          <span className="hr-unit">bpm</span>
        </div>
        {zone > 0 && (
          <div className="hr-zone" style={{ color: ZONE_COLORS[zone] }}>
            {ZONE_LABELS[zone]}
          </div>
        )}
      </div>

      <div className="card metric-grid">
        {typeInfo.hasSpeed && (
          <>
            <div className="metric-tile">
              <span className="metric-val">{formatDistance(metrics.distance)}</span>
              <span className="metric-lbl">Distance</span>
            </div>
            <div className="metric-tile">
              <span className="metric-val">
                {workoutType === 'cycling'
                  ? (metrics.speed || '--')
                  : (metrics.pace ? `${metrics.pace}/km` : '--')}
              </span>
              <span className="metric-lbl">{workoutType === 'cycling' ? 'Speed' : 'Pace'}</span>
            </div>
          </>
        )}
        <div className="metric-tile">
          <span className="metric-val">{metrics.calories > 0 ? metrics.calories : '--'}</span>
          <span className="metric-lbl">Calories</span>
        </div>
        {glasses.metricView === 1 && (
          <div className="metric-tile">
            <span className="metric-val">{formatDuration(metrics.elapsed)}</span>
            <span className="metric-lbl">Active Time</span>
          </div>
        )}
      </div>

      <div className="card">
        <p className="glasses-hint">
          Glasses: <strong>tap</strong> pause/resume &nbsp;·&nbsp; <strong>double-tap</strong> cycle metrics
        </p>
      </div>

      <div className="action-row">
        <button
          className={phase === 'paused' ? 'btn-primary' : 'btn-secondary'}
          onClick={onPauseResume}
        >
          {phase === 'paused' ? '▶ Resume' : '⏸ Pause'}
        </button>
        <button className="btn-danger" onClick={onStop}>
          End Workout
        </button>
      </div>

      {phase === 'paused' && (
        <div className="paused-banner">PAUSED</div>
      )}
    </>
  );
}
