import { useState } from 'react';
import { WORKOUT_TYPES } from '../lib/workoutTypes';

export default function HomeView({ syncUrl, setSyncUrl, syncMode, setSyncMode, authToken, setAuthToken, onStart }) {
  const [selected, setSelected] = useState('running');
  const [showSync, setShowSync] = useState(false);
  const [urlDraft, setUrlDraft] = useState(syncUrl);
  const [authDraft, setAuthDraft] = useState(authToken);
  const [testResult, setTestResult] = useState(null); // null | { ok, message }
  const [testing, setTesting] = useState(false);

  function handleStart() {
    onStart(selected);
  }

  function saveSyncUrl() {
    setSyncUrl(urlDraft.trim());
    setAuthToken(authDraft.trim());
    setTestResult(null);
  }

  async function testConnection() {
    const url = urlDraft.trim();
    if (!url) {
      setTestResult({ ok: false, message: 'Enter a Sync URL first' });
      return;
    }
    setTesting(true);
    setTestResult(null);
    try {
      const headers = {};
      if (authDraft.trim()) headers['Authorization'] = `Bearer ${authDraft.trim()}`;
      const res = await fetch(`${url}/workout`, {
        signal: AbortSignal.timeout(5000),
        headers,
      });
      if (res.ok) {
        const d = await res.json();
        const hr = d.heartRate ?? d.heart_rate;
        if (hr != null) {
          setTestResult({ ok: true, message: `Connected — heartRate: ${hr}` });
        } else {
          setTestResult({ ok: true, message: 'Connected — no heartRate field yet' });
        }
      } else {
        setTestResult({ ok: false, message: `HTTP ${res.status} — check bucket policy` });
      }
    } catch (err) {
      if (err.name === 'TimeoutError' || err.name === 'AbortError') {
        setTestResult({ ok: false, message: 'Connection timed out' });
      } else {
        setTestResult({ ok: false, message: 'Connection failed — check URL and CORS' });
      }
    } finally {
      setTesting(false);
    }
  }

  return (
    <>
      <header className="screen-header">
        <h1>Apple Watch Workout</h1>
        <p className="subtitle">Mirror your workout metrics on G2 glasses</p>
      </header>

      <div className="card">
        <p className="card-label">Select Workout</p>
        <div className="workout-grid">
          {WORKOUT_TYPES.map((w) => (
            <button
              key={w.id}
              className={`workout-btn${selected === w.id ? ' selected' : ''}`}
              onClick={() => setSelected(w.id)}
            >
              {w.label}
            </button>
          ))}
        </div>
        <button className="btn-primary" onClick={handleStart}>
          Start Workout
        </button>
      </div>

      <div className="card">
        <button className="collapse-toggle" onClick={() => setShowSync((v) => !v)}>
          <span>Apple Watch Sync</span>
          <span className={`badge ${syncMode === 'live' ? 'badge-live' : 'badge-demo'}`}>
            {syncMode === 'live' ? 'Live' : 'Demo'}
          </span>
          <span className="chevron">{showSync ? '▲' : '▼'}</span>
        </button>

        {showSync && (
          <div className="sync-settings">
            <div className="mode-row">
              <button
                className={`mode-btn${syncMode === 'demo' ? ' active' : ''}`}
                onClick={() => setSyncMode('demo')}
              >
                Demo
              </button>
              <button
                className={`mode-btn${syncMode === 'live' ? ' active' : ''}`}
                onClick={() => setSyncMode('live')}
              >
                Live Sync
              </button>
            </div>

            {syncMode === 'live' && (
              <>
                <p className="sync-hint">
                  Polls <code>/workout</code> every 15s from your S3 bucket (or any HTTP endpoint).
                </p>
                <div className="url-row">
                  <input
                    type="url"
                    className="url-input"
                    placeholder="https://your-bucket.s3.us-east-1.amazonaws.com"
                    value={urlDraft}
                    onChange={(e) => setUrlDraft(e.target.value)}
                  />
                </div>
                <div className="url-row" style={{ marginTop: 6 }}>
                  <input
                    type="text"
                    className="url-input"
                    placeholder="Auth token (optional)"
                    value={authDraft}
                    onChange={(e) => setAuthDraft(e.target.value)}
                  />
                  <button className="btn-save" onClick={saveSyncUrl}>
                    Save
                  </button>
                </div>
                {syncUrl && (
                  <p className="url-saved">Polling: {syncUrl}/workout</p>
                )}
                <div className="test-row">
                  <button className="btn-test" onClick={testConnection} disabled={testing}>
                    {testing ? 'Testing...' : 'Test Connection'}
                  </button>
                  {testResult && (
                    <span className={`test-result ${testResult.ok ? 'test-ok' : 'test-fail'}`}>
                      {testResult.ok ? '✓' : '✗'} {testResult.message}
                    </span>
                  )}
                </div>

                <details className="api-docs">
                  <summary>How to set up</summary>
                  <ol className="setup-steps">
                    <li>Create S3 bucket + configure CORS + generate pre-signed PUT URL<br /><em>See <code>bridge/SETUP.md</code> for full instructions</em></li>
                    <li>Paste the S3 base URL above as your Sync URL and tap Save</li>
                    <li>Set up the iOS Shortcut using the pre-signed PUT URL<br /><em>See <code>bridge/SETUP.md</code> Step 6</em></li>
                    <li>Start a workout on Apple Watch → run the Shortcut → tap Test Connection</li>
                  </ol>
                </details>

                <details className="api-docs">
                  <summary>Expected JSON format</summary>
                  <pre className="api-pre">{`GET /workout → {
  "heartRate": 142,
  "elapsedTime": 745,
  "calories": 184,
  "distance": 1820,
  "active": true
}
// distance in meters; pace computed from distance/elapsedTime`}</pre>
                </details>
              </>
            )}
          </div>
        )}
      </div>
    </>
  );
}
