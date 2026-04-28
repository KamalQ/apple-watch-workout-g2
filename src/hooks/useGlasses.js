import { useState, useRef, useCallback, useEffect } from 'react';
import {
  waitForEvenAppBridge,
  CreateStartUpPageContainer,
  RebuildPageContainer,
  TextContainerProperty,
  TextContainerUpgrade,
  OsEventTypeList,
} from '@evenrealities/even_hub_sdk';
import { formatDuration, formatDistance, hrZone } from '../lib/workoutTypes';

// Canvas: 576×288
// ┌──────────────────── hdr ─────────────────────┐ y=2,  h=40  (isEventCapture=1)
// ├────── hr ──────┬─────────── mtr ─────────────┤ y=44, h=196
// └──────────────── sbar ────────────────────────┘ y=242, h=44

const METRIC_VIEWS = ['distance', 'calories'];

// Container layout definitions (borders/positions never change, only content does)
const CONTAINERS = [
  { id: 1, name: 'hdr',  x: 6, y: 2,   w: 564, h: 40,  bc: 5, ec: 1 },
  { id: 2, name: 'hr',   x: 6, y: 44,  w: 268, h: 196, bc: 8, ec: 0 },
  { id: 3, name: 'mtr',  x: 280, y: 44, w: 290, h: 196, bc: 5, ec: 0 },
  { id: 4, name: 'sbar', x: 6, y: 242, w: 564, h: 44,  bc: 5, ec: 0 },
];

function buildHeader(type, elapsed) {
  const label = type.toUpperCase();
  const time = formatDuration(elapsed);
  const pad = Math.max(2, 58 - label.length - time.length);
  return ` ${label}${' '.repeat(pad)}${time}`;
}

function buildHrPanel(hr, zone) {
  const hrStr = hr > 0 ? String(hr) : '--';
  const zoneLine = zone > 0 ? `\n\n   Zone ${zone}` : '';
  return `\n\n\n   HR\n\n   ${hrStr}\n\n   bpm${zoneLine}`;
}

function buildMetricsPanel(metrics, type, view) {
  const { distance, calories, pace, speed, elapsed } = metrics;

  if (view === 'distance') {
    const distStr = formatDistance(distance);
    if (type === 'cycling' && speed) {
      return `\n Distance\n   ${distStr}\n\n Speed\n   ${speed}`;
    }
    if (pace) {
      return `\n Distance\n   ${distStr}\n\n Pace\n   ${pace} /km`;
    }
    // No speed data (HIIT/Strength/Open) — show time breakdown
    return `\n Calories\n   ${calories > 0 ? calories + ' cal' : '--'}\n\n Duration\n   ${formatDuration(elapsed)}`;
  }

  // calories view
  return `\n Calories\n   ${calories > 0 ? calories + ' cal' : '--'}\n\n Duration\n   ${formatDuration(elapsed)}`;
}

function buildStatusBar(phase) {
  if (phase === 'paused') {
    return ` ○ PAUSED   ${'─'.repeat(31)}   tap: resume`;
  }
  return ` ● ACTIVE   ${'━'.repeat(31)}   tap: pause`;
}

function buildContents(type, elapsed, metrics, viewIdx, phase) {
  const zone = hrZone(metrics.heartRate);
  return [
    buildHeader(type, elapsed),
    buildHrPanel(metrics.heartRate, zone),
    buildMetricsPanel(metrics, type, METRIC_VIEWS[viewIdx]),
    buildStatusBar(phase),
  ];
}

function buildPageConfig(contents) {
  return {
    containerTotalNum: 4,
    textObject: CONTAINERS.map((c, i) =>
      new TextContainerProperty({
        xPosition: c.x, yPosition: c.y, width: c.w, height: c.h,
        containerID: c.id, containerName: c.name,
        content: contents[i],
        isEventCapture: c.ec,
        borderWidth: 1, borderColor: c.bc, borderRdaius: 3, paddingLength: c.ec ? 4 : 6,
      })
    ),
  };
}

export default function useGlasses({ onPauseResume }) {
  const [status, setStatus] = useState('Waiting for bridge...');
  const [connected, setConnected] = useState(false);
  const [metricView, setMetricView] = useState(0);

  const bridgeRef = useRef(null);
  const startedRef = useRef(false);
  const metricViewRef = useRef(0);
  const onPauseResumeRef = useRef(onPauseResume);
  onPauseResumeRef.current = onPauseResume;

  // Track previous content lengths for textContainerUpgrade
  const contentLenRef = useRef([0, 0, 0, 0]);

  // Render queue: serialize all glass updates to prevent race conditions
  const renderQueueRef = useRef(Promise.resolve());

  const enqueueRender = useCallback((fn) => {
    renderQueueRef.current = renderQueueRef.current
      .then(fn)
      .catch((err) => console.warn('[glasses] render error:', err.message));
  }, []);

  // Flicker-free update: uses textContainerUpgrade for each container
  // instead of rebuildPageContainer which destroys and recreates all containers
  const updateDisplay = useCallback((type, elapsed, metrics, phase) => {
    enqueueRender(async () => {
      const bridge = bridgeRef.current;
      if (!bridge || !startedRef.current) return;

      const contents = buildContents(type, elapsed, metrics, metricViewRef.current, phase);

      for (let i = 0; i < CONTAINERS.length; i++) {
        const c = CONTAINERS[i];
        const oldLen = contentLenRef.current[i] || contents[i].length;
        await bridge.textContainerUpgrade(new TextContainerUpgrade({
          containerID: c.id,
          containerName: c.name,
          contentOffset: 0,
          contentLength: oldLen,
          content: contents[i],
        }));
        contentLenRef.current[i] = contents[i].length;
      }
    });
  }, [enqueueRender]);

  // Full page creation or rebuild (used for initial display and layout changes)
  const showDisplay = useCallback((type, elapsed, metrics, phase) => {
    enqueueRender(async () => {
      const bridge = bridgeRef.current;
      if (!bridge) return;

      const contents = buildContents(type, elapsed, metrics, metricViewRef.current, phase);
      const config = buildPageConfig(contents);

      if (!startedRef.current) {
        const rc = await bridge.createStartUpPageContainer(new CreateStartUpPageContainer(config));
        if (rc === 0) startedRef.current = true;
      } else {
        await bridge.rebuildPageContainer(new RebuildPageContainer(config));
      }

      // Seed content lengths for future textContainerUpgrade calls
      contentLenRef.current = contents.map((c) => c.length);
    });
  }, [enqueueRender]);

  const shutdown = useCallback(() => {
    enqueueRender(async () => {
      const bridge = bridgeRef.current;
      if (!bridge) return;
      await bridge.shutDownPageContainer(0);
      startedRef.current = false;
      contentLenRef.current = [0, 0, 0, 0];
      setStatus('Display off');
    });
  }, [enqueueRender]);

  const cycleMetricView = useCallback(() => {
    setMetricView((prev) => {
      const next = (prev + 1) % METRIC_VIEWS.length;
      metricViewRef.current = next;
      return next;
    });
  }, []);

  useEffect(() => {
    let disposed = false;
    let lastClickAt = 0;

    async function init() {
      try {
        const bridge = await waitForEvenAppBridge();
        if (disposed) return;
        bridgeRef.current = bridge;
        setStatus('Bridge connected');
        setConnected(true);

        bridge.onEvenHubEvent((event) => {
          if (disposed) return;
          const now = Date.now();

          // Deduplicate: ignore events within 400ms of the last
          if (now - lastClickAt < 400) return;

          const et = event.textEvent?.eventType ?? event.sysEvent?.eventType;

          if (et === OsEventTypeList.DOUBLE_CLICK_EVENT) {
            lastClickAt = now;
            // Double tap → cycle secondary metric view
            cycleMetricView();
          } else if (et === OsEventTypeList.CLICK_EVENT || et === undefined) {
            // Single tap (CLICK_EVENT = 0 becomes undefined in some SDK versions)
            if (event.textEvent || event.sysEvent) {
              lastClickAt = now;
              onPauseResumeRef.current?.();
            }
          }

          // Foreground lifecycle
          if (et === OsEventTypeList.FOREGROUND_ENTER_EVENT) {
            setConnected(true);
            setStatus('Bridge connected');
          } else if (et === OsEventTypeList.FOREGROUND_EXIT_EVENT) {
            setStatus('App backgrounded');
          }
        });

        bridge.onDeviceStatusChanged((ds) => {
          if (disposed) return;
          if (ds.isConnected?.()) {
            setStatus(`Connected — Battery: ${ds.batteryLevel ?? '?'}%`);
            setConnected(true);
          } else {
            setConnected(false);
            setStatus('Glasses disconnected');
          }
        });
      } catch {
        if (disposed) return;
        setStatus('No bridge — preview mode');
      }
    }

    init();
    return () => { disposed = true; };
  }, [cycleMetricView]);

  return {
    status, connected,
    metricView,
    showDisplay, updateDisplay, shutdown,
  };
}
