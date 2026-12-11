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
import { SlidingSegmentedControl } from './ui/Controls';

const BAND_OPTIONS: { value: SignalBand; label: string }[] = [
  { value: '5G', label: '5G' },
  { value: '2.4G', label: '2.4G' },
  { value: 'zigbee', label: 'Zigbee' },
];

const SCENE_OPTIONS: { value: ScenePreset; label: string; icon: React.ReactNode }[] = [
  { value: 'day', label: '日光', icon: <Sun className="w-3.5 h-3.5" /> },
  { value: 'home', label: '回家', icon: <Home className="w-3.5 h-3.5" /> },
  { value: 'cinema', label: '观影', icon: <Tv className="w-3.5 h-3.5" /> },
  { value: 'night_walk', label: '起夜', icon: <Moon className="w-3.5 h-3.5" /> },
];

/**
 * 画布底部悬浮控制岛（Uiverse 触感交互升级版）
 * 带立体白滑动分段器与物理按压反馈胶囊按键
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
      <div className="bg-white/95 backdrop-blur-md rounded-2xl shadow-[0_10px_32px_rgba(15,23,42,0.12),inset_0_1px_0_rgba(255,255,255,0.9)] border border-slate-200/85 px-2.5 py-1.5 flex items-center gap-2">
        {/* Wi-Fi 热力图开关 + 滑动频段选择器 */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowWifiHeatmap(!showWifiHeatmap)}
            className={`h-8 px-3 rounded-xl text-xs font-medium flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              showWifiHeatmap ? 'uiv-btn-active-blue' : 'uiv-btn-surface'
            }`}
          >
            <Wifi className="w-3.5 h-3.5" />
            <span>信号热力</span>
          </button>

          {showWifiHeatmap && (
            <SlidingSegmentedControl
              ariaLabel="无线频段切换"
              options={BAND_OPTIONS}
              value={signalBand}
              onChange={setSignalBand}
              size="xs"
            />
          )}
        </div>

        <div className="h-4 w-px bg-slate-200 shrink-0" />

        {/* 雷达视场 */}
        <button
          type="button"
          onClick={() => setShowSensorFov(!showSensorFov)}
          className={`h-8 px-3 rounded-xl text-xs font-medium flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
            showSensorFov ? 'uiv-btn-active-emerald' : 'uiv-btn-surface'
          }`}
        >
          <Radio className="w-3.5 h-3.5" />
          <span>雷达视场</span>
        </button>

        {/* 房间标签 */}
        <button
          type="button"
          onClick={() => setShowRoomLabels(!showRoomLabels)}
          className={`h-8 px-2.5 rounded-xl text-xs font-medium flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
            showRoomLabels
              ? 'uiv-btn-surface border-slate-300 text-slate-900'
              : 'text-slate-500 hover:bg-slate-100 hover:text-slate-800 border border-transparent transition'
          }`}
          title="显示或隐藏房间名称标注"
        >
          <Tag className="w-3.5 h-3.5" />
          <span className="hidden md:inline">标注</span>
        </button>

        {/* 矮墙剖切（3D 专用） */}
        {viewMode === '3d' && (
          <button
            type="button"
            onClick={() => setShowWallCutaway(!showWallCutaway)}
            className={`h-8 px-3 rounded-xl text-xs font-medium flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              showWallCutaway ? 'uiv-btn-active-blue' : 'uiv-btn-surface'
            }`}
            title="降低墙体高度便于俯视全屋信号与传感器覆盖"
          >
            <Layers className="w-3.5 h-3.5" />
            <span>剖切视图</span>
          </button>
        )}

        {/* 灯光与窗帘场景滑块（3D 专用） */}
        {viewMode === '3d' && (
          <>
            <div className="h-4 w-px bg-slate-200 shrink-0" />
            <SlidingSegmentedControl
              ariaLabel="智能家居灯光场景"
              options={SCENE_OPTIONS}
              value={scenePreset}
              onChange={applyScenePreset}
              size="xs"
            />
          </>
        )}
      </div>
    </div>
  );
};
