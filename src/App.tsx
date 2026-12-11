import React, { useMemo } from 'react';
import { useProjectStore } from './store/useProjectStore';
import { computeWifiHeatmap } from './engine/wifiSimulation';
import { computeSensorFov, isSensorDevice, SensorFovResult } from './engine/sensorSimulation';
import { runWiringAndDesignChecks } from './engine/wiringChecker';
import { TopBar } from './components/TopBar';
import { LeftCatalog } from './components/LeftCatalog';
import { RightInspector } from './components/RightInspector';
import { Scene3D } from './components/Scene3D';
import { Canvas2D } from './components/Canvas2D';

export function App() {
  const { project, viewMode, signalBand, avatarEnabled, avatarPosition } =
    useProjectStore();

  // 1. 实时计算全屋 Wi-Fi / Zigbee 穿墙衰减热力图
  const wifiResult = useMemo(
    () => computeWifiHeatmap(project, signalBand, 145),
    [project.walls, project.openings, project.rooms, project.devices, project.totalWidthMm, project.totalDepthMm, signalBand]
  );

  // 2. 实时计算全屋传感器/摄像头 3D 视场遮挡与跨区误触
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
  }, [project.walls, project.openings, project.rooms, project.devices, avatarEnabled, avatarPosition]);

  // 3. 实时水电改造与设计避坑诊断
  const wiringChecks = useMemo(
    () => runWiringAndDesignChecks(project, wifiResult, sensorResults),
    [project, wifiResult, sensorResults]
  );

  return (
    <div className="w-screen h-screen flex flex-col bg-slate-950 text-slate-100 overflow-hidden">
      <TopBar />
      <main className="flex-1 flex min-h-0 overflow-hidden">
        <LeftCatalog wifiResult={wifiResult} />
        <section className="flex-1 relative min-w-0 h-full overflow-hidden">
          {viewMode === '3d' ? (
            <Scene3D wifiResult={wifiResult} sensorResults={sensorResults} />
          ) : (
            <Canvas2D wifiResult={wifiResult} sensorResults={sensorResults} />
          )}

          {/* 右上角信号色阶图例（热力图开启时显示） */}
          <div className="pointer-events-none absolute top-3 right-3 flex flex-col items-end gap-1.5">
            <div className="px-2.5 py-1.5 rounded-lg bg-slate-900/80 border border-slate-700/70 backdrop-blur-md text-[10px] text-slate-300 flex items-center gap-2">
              <span className="font-semibold text-slate-200">{project.name}</span>
              <span className="text-slate-500">|</span>
              <span className="font-mono text-sky-300">
                {(project.totalWidthMm / 1000).toFixed(2)}m ×{' '}
                {(project.totalDepthMm / 1000).toFixed(2)}m
              </span>
            </div>
            <div className="px-2.5 py-1 rounded-lg bg-slate-900/80 border border-slate-700/70 backdrop-blur-md flex items-center gap-2 text-[10px] text-slate-400">
              <span>-35dBm</span>
              <div className="w-24 h-2 rounded-full bg-gradient-to-r from-cyan-400 via-emerald-400 via-amber-400 to-rose-500" />
              <span>-85dBm</span>
            </div>
          </div>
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
