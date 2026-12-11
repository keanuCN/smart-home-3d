import React from 'react';
import {
  Home,
  Layers,
  Moon,
  Radio,
  Sun,
  Tag,
  Tv,
  Wifi,
} from 'lucide-react';
import { useProjectStore } from '../store/useProjectStore';
import { ScenePreset, SignalBand } from '../types/floorplan';

const SCENE_OPTIONS: { id: ScenePreset; label: string; icon: React.ReactNode }[] = [
  { id: 'day', label: '日光', icon: <Sun className="w-3.5 h-3.5" /> },
  { id: 'home', label: '回家', icon: <Home className="w-3.5 h-3.5" /> },
  { id: 'cinema', label: '观影', icon: <Tv className="w-3.5 h-3.5" /> },
  { id: 'night_walk', label: '起夜', icon: <Moon className="w-3.5 h-3.5" /> },
];

/**
 * 画布底部居中悬浮控制岛（类似 Figma / Shapr3D 的空间操作工具坞）
 * 将图层开关、频段切换、剖切视角与场景氛围从顶部栏解耦，提升画布呼吸感
 */
export const CanvasDock: React.FC = () => {
  const {
    viewMode,
    showWifiHeatmap,
    setShowWifiHeatmap,
    signalBand,
    setSignalBand,
    showSensorFov,
    setShowSensorFov,
    showRoomLabels,
    setShowRoomLabels,
    showWallCutaway,
    setShowWallCutaway,
    scenePreset,
    applyScenePreset,
  } = useProjectStore();

  return (
    <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-10 max-w-[calc(100%-24px)] overflow-x-auto">
      <div className="bg-white/95 backdrop-blur-md rounded-2xl shadow-[0_8px_28px_rgba(15,23,42,0.10)] border border-slate-200/80 px-2 py-1.5 flex items-center gap-1.5">
        {/* Wi-Fi 热力图开关 + 频段 */}
        <div className="flex items-center gap-0.5">
          <button
            onClick={() => setShowWifiHeatmap(!showWifiHeatmap)}
            className={`h-8 px-2.5 rounded-xl text-xs font-medium flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition ${
              showWifiHeatmap
                ? 'bg-blue-50 text-blue-700'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <Wifi className="w-3.5 h-3.5" />
            <span>信号热力</span>
          </button>

          {showWifiHeatmap && (
            <div className="flex items-center bg-slate-100 p-0.5 rounded-lg ml-0.5">
              {(['5G', '2.4G', 'zigbee'] as SignalBand[]).map((b) => (
                <button
                  key={b}
                  onClick={() => setSignalBand(b)}
                  className={`px-2 py-0.5 rounded-md text-[11px] font-medium whitespace-nowrap cursor-pointer transition ${
                    signalBand === b
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {b === 'zigbee' ? 'Zigbee' : b}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="h-4 w-px bg-slate-200 shrink-0" />

        {/* 雷达视场 */}
        <button
          onClick={() => setShowSensorFov(!showSensorFov)}
          className={`h-8 px-2.5 rounded-xl text-xs font-medium flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition ${
            showSensorFov
              ? 'bg-emerald-50 text-emerald-700'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
          }`}
        >
          <Radio className="w-3.5 h-3.5" />
          <span>雷达视场</span>
        </button>

        {/* 房间标签 */}
        <button
          onClick={() => setShowRoomLabels(!showRoomLabels)}
          className={`h-8 px-2 rounded-xl text-xs font-medium flex items-center gap-1 whitespace-nowrap cursor-pointer transition ${
            showRoomLabels
              ? 'bg-slate-100 text-slate-900'
              : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
          }`}
          title="显示或隐藏房间名称标注"
        >
          <Tag className="w-3.5 h-3.5" />
          <span className="hidden md:inline">标注</span>
        </button>

        {/* 矮墙剖切（3D 专用） */}
        {viewMode === '3d' && (
          <button
            onClick={() => setShowWallCutaway(!showWallCutaway)}
            className={`h-8 px-2.5 rounded-xl text-xs font-medium flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition ${
              showWallCutaway
                ? 'bg-blue-50 text-blue-700'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
            title="降低墙体高度便于俯视全屋信号与传感器覆盖"
          >
            <Layers className="w-3.5 h-3.5" />
            <span>剖切视图</span>
          </button>
        )}

        {/* 灯光与窗帘场景演练（3D 专用） */}
        {viewMode === '3d' && (
          <>
            <div className="h-4 w-px bg-slate-200 shrink-0" />
            <div className="flex items-center bg-slate-100 p-0.5 rounded-xl">
              {SCENE_OPTIONS.map((sc) => (
                <button
                  key={sc.id}
                  onClick={() => applyScenePreset(sc.id)}
                  className={`h-7 px-2.5 rounded-lg text-xs font-medium flex items-center gap-1 whitespace-nowrap cursor-pointer transition ${
                    scenePreset === sc.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {sc.icon}
                  <span>{sc.label}</span>
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
