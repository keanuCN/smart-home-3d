import React, { useMemo } from 'react';
import { useProjectStore } from './store/useProjectStore';
import { computeWifiHeatmap } from './engine/wifiSimulation';
import {
  computeSensorFov,
  isSensorDevice,
  SensorFovResult,
} from './engine/sensorSimulation';
import { runWiringAndDesignChecks } from './engine/wiringChecker';
import { TopBar } from './components/TopBar';
import { LeftCatalog } from './components/LeftCatalog';
import { RightInspector } from './components/RightInspector';
import { Scene3D } from './components/Scene3D';
import { Canvas2D } from './components/Canvas2D';
import { CanvasDock } from './components/CanvasDock';

export function App() {
  const {
    project,
    viewMode,
    signalBand,
    showWifiHeatmap,
    avatarEnabled,
    avatarPosition,
  } = useProjectStore();

  const wifiResult = useMemo(
    () => computeWifiHeatmap(project, signalBand, 145),
    [
      project.walls,
      project.openings,
      project.rooms,
      project.devices,
      project.totalWidthMm,
      project.totalDepthMm,
      signalBand,
    ]
  );

  const sensorResults = useMemo(() => {
    const map: Record<string, SensorFovResult> = {};
    for (const dev of project.devices) {
      if (isSensorDevice(dev)) {
        map[dev.id] = computeSensorFov(
          project,
          dev,
          avatarEnabled ? avatarPosition : null
        );
      }
    }
    return map;
  }, [
    project.walls,
    project.openings,
    project.rooms,
    project.devices,
    avatarEnabled,
    avatarPosition,
  ]);

  const wiringChecks = useMemo(
    () => runWiringAndDesignChecks(project, wifiResult, sensorResults),
    [project, wifiResult, sensorResults]
  );

  return (
    <div className="w-screen h-screen flex flex-col bg-[#F4F5F7] text-slate-900 overflow-hidden">
      <TopBar />
      <main className="flex-1 flex min-h-0 overflow-hidden">
        <LeftCatalog wifiResult={wifiResult} />
        <section className="flex-1 relative min-w-0 h-full overflow-hidden">
          {viewMode === '3d' ? (
            <Scene3D wifiResult={wifiResult} sensorResults={sensorResults} />
          ) : (
            <Canvas2D wifiResult={wifiResult} sensorResults={sensorResults} />
          )}

          {/* 右上角轻量尺度与信号色阶浮标 */}
          <div className="pointer-events-none absolute top-3.5 right-3.5 flex flex-col items-end gap-1.5 z-10">
            <div className="px-3 py-1.5 rounded-xl bg-white/90 backdrop-blur-md shadow-[0_2px_12px_rgba(15,23,42,0.06)] border border-slate-200/80 text-xs text-slate-700 flex items-center gap-2">
              <span className="font-semibold text-slate-900">{project.name}</span>
              <span className="text-slate-300">|</span>
              <span className="tabular-nums font-medium text-slate-600">
                {(project.totalWidthMm / 1000).toFixed(2)}m ×{' '}
                {(project.totalDepthMm / 1000).toFixed(2)}m
              </span>
            </div>

            {showWifiHeatmap && (
              <div className="px-3 py-1.5 rounded-xl bg-white/90 backdrop-blur-md shadow-[0_2px_12px_rgba(15,23,42,0.06)] border border-slate-200/80 flex items-center gap-2 text-[11px] tabular-nums text-slate-600">
                <span className="font-medium text-emerald-700">-35 dBm</span>
                <div className="w-24 h-2 rounded-full bg-gradient-to-r from-emerald-500 via-amber-400 to-rose-500" />
                <span className="font-medium text-rose-700">-85 dBm</span>
              </div>
            )}
          </div>

          {/* 居中底部悬浮控制岛 */}
          <CanvasDock />
        </section>
        <RightInspector
          wiringChecks={wiringChecks}
          sensorResults={sensorResults}
        />
      </main>
    </div>
  );
}

export default App;
