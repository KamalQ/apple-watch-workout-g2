import { useCallback } from 'react';
import useWorkout from './hooks/useWorkout';
import HomeView from './components/HomeView';
import WorkoutView from './components/WorkoutView';
import SummaryView from './components/SummaryView';
import './App.css';

export default function App() {
  const workout = useWorkout();

  const handleStart = useCallback((type) => {
    workout.start(type);
  }, [workout]);

  const handlePauseResume = useCallback(() => {
    if (workout.phase === 'active') workout.pause();
    else if (workout.phase === 'paused') workout.resume();
  }, [workout]);

  const handleStop = useCallback(() => {
    workout.stop();
  }, [workout]);

  const handleDone = useCallback(() => {
    workout.reset();
  }, [workout]);

  return (
    <div id="app-container">
      {workout.phase === 'idle' && (
        <HomeView
          syncUrl={workout.syncUrl}
          setSyncUrl={workout.setSyncUrl}
          syncMode={workout.syncMode}
          setSyncMode={workout.setSyncMode}
          authToken={workout.authToken}
          setAuthToken={workout.setAuthToken}
          onStart={handleStart}
        />
      )}

      {(workout.phase === 'active' || workout.phase === 'paused') && (
        <WorkoutView
          phase={workout.phase}
          workoutType={workout.workoutType}
          metrics={workout.metrics}
          liveStatus={workout.liveStatus}
          onPauseResume={handlePauseResume}
          onStop={handleStop}
        />
      )}

      {workout.phase === 'done' && (
        <SummaryView
          workoutType={workout.workoutType}
          summary={workout.summary}
          onDone={handleDone}
        />
      )}
    </div>
  );
}
