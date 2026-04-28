import { formatDuration, formatDistance, WORKOUT_TYPES } from '../lib/workoutTypes';

export default function SummaryView({ workoutType, summary, onDone }) {
  const typeInfo = WORKOUT_TYPES.find((w) => w.id === workoutType) || WORKOUT_TYPES[0];

  const avgHr = summary?.heartRate ?? 0;
  const elapsed = summary?.elapsed ?? 0;
  const calories = summary?.calories ?? 0;
  const distance = summary?.distance ?? 0;

  // Pace: time per km
  let paceStr = '--';
  if (distance > 0 && elapsed > 0) {
    const secPerKm = (elapsed / distance) * 1000;
    const mins = Math.floor(secPerKm / 60);
    const secs = Math.round(secPerKm % 60);
    paceStr = `${mins}:${String(secs).padStart(2, '0')} /km`;
  }

  return (
    <>
      <header className="screen-header">
        <h1>Workout Complete</h1>
        <p className="subtitle">{typeInfo.label}</p>
      </header>

      <div className="card summary-card">
        <div className="summary-grid">
          <div className="summary-tile">
            <span className="summary-val">{formatDuration(elapsed)}</span>
            <span className="summary-lbl">Duration</span>
          </div>
          <div className="summary-tile">
            <span className="summary-val">{avgHr > 0 ? avgHr : '--'}</span>
            <span className="summary-lbl">Avg HR (bpm)</span>
          </div>
          <div className="summary-tile">
            <span className="summary-val">{calories > 0 ? `${calories}` : '--'}</span>
            <span className="summary-lbl">Calories</span>
          </div>
          {typeInfo.hasSpeed && (
            <>
              <div className="summary-tile">
                <span className="summary-val">{formatDistance(distance)}</span>
                <span className="summary-lbl">Distance</span>
              </div>
              <div className="summary-tile">
                <span className="summary-val">{paceStr !== '--:-- /km' ? paceStr : '--'}</span>
                <span className="summary-lbl">Avg Pace</span>
              </div>
            </>
          )}
        </div>
      </div>

      <button className="btn-primary" onClick={onDone}>
        Done
      </button>
    </>
  );
}
