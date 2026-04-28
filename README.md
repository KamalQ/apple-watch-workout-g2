# Apple Watch Workout — G2 Glasses App

Mirrors live Apple Watch workout metrics (heart rate, calories, distance, pace) onto Even Realities G2 smart glasses in real time.

---

## What it does

- **Glasses HUD** — shows heart rate, heart-rate zone, distance, pace/speed, and calories on the G2 display
- **Phone companion UI** — workout selection, start/pause/stop controls, sync configuration
- **Live sync** — polls an AWS S3 bucket every 15 seconds, which an iOS Shortcut writes to during an active workout
- **Demo mode** — simulated data out of the box, no setup required

---

## How it works

```
Apple Watch  →  iPhone HealthKit  →  iOS Shortcut (PUT every 15s)
                                             ↓
                                        AWS S3 object
                                             ↓
                               Even Hub WebView (GET every 15s)
                                             ↓
                                     G2 glasses display
```

The iOS Shortcuts app (built into iPhone) reads HealthKit data during a workout and writes it to a public S3 object via a pre-signed PUT URL. The G2 app polls that URL every 15 seconds and renders the metrics on the glasses.

---

## Quick start (Demo mode)

No setup needed. Open the app in Even Hub, select a workout type, tap **Start Workout**. The glasses display simulated metrics.

---

## Quick start (Live sync with Apple Watch)

1. Follow **[bridge/SETUP.md](bridge/SETUP.md)** to:
   - Create an S3 bucket with public GET + pre-signed PUT
   - Create the iOS Shortcut automation

2. In the app → **Apple Watch Sync** → **Live Sync**:
   - Enter your S3 base URL: `https://YOUR-BUCKET.s3.REGION.amazonaws.com`
   - Tap **Save** → tap **Test Connection**

3. Start a workout on Apple Watch → the Shortcut triggers automatically → G2 glasses show real data within 15 seconds

---

## Glasses controls

| Action | Result |
|---|---|
| Single tap (ring/temple) | Pause / Resume |
| Double tap | Cycle metric views |

---

## Supported workout types

- Running
- Cycling
- Swimming
- Strength training
- HIIT
- Walking
- Yoga

---

## Metrics displayed

| Metric | Source |
|---|---|
| Heart rate (bpm) | Apple Watch HR sensor |
| Heart rate zone (Z1–Z5) | Computed from HR |
| Distance | Apple Watch GPS / pedometer |
| Pace (min/km) or Speed (km/h) | Computed from distance ÷ elapsed time |
| Calories (kcal) | Apple Watch active energy |
| Elapsed time | Workout start time |

---

## JSON data format

The iOS Shortcut sends:

```json
{
  "heartRate": 142,
  "elapsedTime": 745,
  "calories": 184,
  "distance": 1820,
  "active": true
}
```

- `distance` in meters
- `elapsedTime` in seconds
- `active: false` signals workout end

---

## Architecture notes

- **No server required** — S3 is a static object store; the bridge is a single JSON file
- **No credentials in the app** — the pre-signed URL handles write auth; read is public
- **Cost** — effectively $0/month at workout usage rates (AWS free tier covers it)
- **Polling interval** — 15 seconds matches the iOS Shortcut write frequency
- **Fallback** — if the live fetch fails, the app falls back to demo simulation automatically

---

## Development

```bash
cd apps/apple-watch-workout
npm install
npx vite --host
# scan qr.png in Even Hub TestFlight
```

To regenerate the QR code after changing the dev server IP/port:

```bash
node -e "
const QRCode = require('qrcode');
QRCode.toFile('qr.png', 'http://YOUR-IP:5173', { scale: 8, margin: 2 }, () => console.log('done'));
"
```

---

## Files

```
apple-watch-workout/
├── src/
│   ├── App.jsx                  # Root — view routing
│   ├── hooks/
│   │   ├── useWorkout.js        # State machine: metrics, polling, live/demo mode
│   │   └── useGlasses.js        # G2 SDK bridge — containers, events
│   ├── components/
│   │   ├── HomeView.jsx         # Workout selection + sync config
│   │   ├── WorkoutView.jsx      # Active workout HUD (phone + glasses)
│   │   └── SummaryView.jsx      # Post-workout summary
│   └── lib/
│       └── workoutTypes.js      # Types, simulation, formatters
├── bridge/
│   └── SETUP.md                 # Step-by-step S3 + Shortcut setup guide
└── app.json                     # Even Hub manifest
```
