# Apple Watch → G2 Bridge — Setup Guide

This guide sets up a zero-cost data pipeline:

```
Apple Watch
    │ (Bluetooth, always synced)
    ▼
iPhone HealthKit
    │
iOS Shortcut (runs every 15s during workout)
    │ PUT (pre-signed URL)
    ▼
AWS S3 object  ← public GET
    ▲
Even Hub WebView (polls every 15s)
    │
    ▼
G2 glasses display
```

---

## Step 1 — Create the S3 bucket

1. Open **AWS Console → S3 → Create bucket**
2. Name: e.g. `aw-workout-bridge` (must be globally unique)
3. Region: pick closest to you (note it for later — e.g. `us-east-1`)
4. **Block Public Access settings:** uncheck **"Block all public access"** and confirm the warning
5. Leave all other settings as default → **Create bucket**

---

## Step 2 — Configure CORS on the bucket

1. S3 bucket → **Permissions** tab → **Cross-origin resource sharing (CORS)** → Edit
2. Paste:

```json
[
  {
    "AllowedHeaders": ["*"],
    "AllowedMethods": ["GET", "PUT"],
    "AllowedOrigins": ["*"],
    "MaxAgeSeconds": 30
  }
]
```

3. Save changes

---

## Step 3 — Set bucket policy for public GET

1. S3 bucket → **Permissions** tab → **Bucket policy** → Edit
2. Paste (replace `aw-workout-bridge` with your bucket name):

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": "*",
      "Action": "s3:GetObject",
      "Resource": "arn:aws:s3:::aw-workout-bridge/workout"
    }
  ]
}
```

3. Save changes

---

## Step 4 — Generate a pre-signed PUT URL (7-day expiry)

Run once from your terminal (requires AWS CLI with credentials):

```bash
aws s3 presign s3://aw-workout-bridge/workout \
  --expires-in 604800 \
  --region us-east-1
```

Copy the output — this is the Shortcut's write endpoint. It looks like:

```
https://aw-workout-bridge.s3.us-east-1.amazonaws.com/workout?X-Amz-Algorithm=...
```

> **Note:** Regenerate this URL every 7 days with the same command.

---

## Step 5 — Configure the G2 app

1. Open the Workout app in Even Hub → tap **Apple Watch Sync** → tap **Live Sync**
2. **Sync URL:** `https://aw-workout-bridge.s3.us-east-1.amazonaws.com`
   (base URL only — no `/workout` suffix, no query params)
3. Tap **Save**

---

## Step 6 — Create the iOS Shortcut (Workout Started)

Open **Shortcuts → Automation → New Automation → Workout → Started**
- Workout type: All workouts (or specific types)
- Run immediately (disable "Ask before running")

Add these actions in order:

```
① Set Variable "WorkoutStart" to → Shortcut Input > Workout > Start Date

② Repeat (no condition — runs until manually stopped or workout ends):

   a. Find Health Samples: Heart Rate
      Sort by: Start Date (Latest First)
      Limit: 1
      → Set Variable "HR" to: Numbers from result

   b. Find Health Samples: Active Energy Burned
      Filter: Start Date is after WorkoutStart
      → Sum Numbers → Set Variable "Cals"

   c. Find Health Samples: Distance Walking Running
      (use "Distance Cycling" for cycling workouts)
      Filter: Start Date is after WorkoutStart
      → Sum Numbers → Set Variable "DistKM"

   d. Date → Format Date (Custom format: leave as epoch seconds)
      OR: Calculate: Current Date − WorkoutStart
      → Set Variable "Elapsed" (seconds)

   e. Dictionary:
        heartRate   → HR
        elapsedTime → Elapsed
        calories    → Cals
        distance    → (DistKM × 1000)   ← convert km to meters
        active      → true

   f. Get Contents of URL:
        URL:     [PASTE PRE-SIGNED PUT URL FROM STEP 4]
        Method:  PUT
        Headers: Content-Type: application/json
        Body:    JSON → Dictionary from step e

   g. Wait: 15 seconds

③ End Repeat
```

---

## Step 6b — Create the iOS Shortcut (Workout Ended)

Create a second automation: **Workout → Ended**

Single action:
```
Get Contents of URL:
  URL:    [PASTE PRE-SIGNED PUT URL FROM STEP 4]
  Method: PUT
  Headers: Content-Type: application/json
  Body:   JSON → { "active": false, "heartRate": 0 }
```

This tells the G2 app the workout is over.

---

## Step 7 — Test the pipeline

**Verify upload works:**
```bash
aws s3 cp - s3://aw-workout-bridge/workout \
  --content-type application/json \
  --region us-east-1 \
  <<< '{"heartRate":150,"elapsedTime":60,"calories":10,"distance":200,"active":true}'
```

**Verify public read + CORS:**
```bash
curl -I https://aw-workout-bridge.s3.us-east-1.amazonaws.com/workout
# Look for: Access-Control-Allow-Origin: *
curl https://aw-workout-bridge.s3.us-east-1.amazonaws.com/workout
# Should return: {"heartRate":150,...}
```

**Test from the app:**
- G2 app → Apple Watch Sync → Live Sync → tap **Test Connection**
- Should show: `✓ Connected — heartRate: 150`

**End-to-end test:**
1. Start a workout on Apple Watch
2. iOS Shortcut auto-triggers
3. Within 15s, G2 app displays real heart rate
4. G2 glasses HUD updates with live data

---

## Maintenance

| Task | When | Command |
|---|---|---|
| Regenerate pre-signed URL | Every 7 days | `aws s3 presign s3://YOUR-BUCKET/workout --expires-in 604800 --region YOUR-REGION` |
| Update Shortcut URL | After regenerating | Open Shortcut → update the URL in step f (and 6b) |

---

## JSON contract

The Shortcut PUTs this shape; the G2 app reads all fields:

```json
{
  "heartRate": 142,
  "elapsedTime": 745,
  "calories": 184,
  "distance": 1820,
  "active": true
}
```

- `distance`: meters (Shortcuts gives km — multiply × 1000 in step e)
- `elapsedTime`: seconds since workout start
- `active: false`: sent when workout ends (app shows session as stopped)
- No `speed` field needed — pace is computed as `distance / elapsedTime`

---

## Cost estimate

At 15s polling, a 1-hour workout = ~240 PUT + ~240 GET requests.

| Tier | Cost |
|---|---|
| AWS Free tier (first 12 months) | $0.00 — 20,000 GET free/month |
| After free tier | ~$0.0001 per workout |

S3 storage cost for one JSON object: effectively $0.00.
