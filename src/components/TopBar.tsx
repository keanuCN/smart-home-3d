import React, { useRef } from 'react';
import {
  Box,
  Cpu,
  Download,
  Eye,
  Footprints,
  Home,
  Layers,
  Map,
  Moon,
  Radio,
  Sun,
  Tv,
  Upload,
  Wifi,
} from 'lucide-react';
import { useProjectStore } from '../store/useProjectStore';
import { ScenePreset, SignalBand } from '../types/floorplan';

const SCENE_OPTIONS: { id: ScenePreset; label: string; icon: React.ReactNode }[] = [
  { id: 'day', label: '白天', icon: <Sun className="w-3.5 h-3.5" /> },
  { id: 'home', label: '回家', icon: <Home className="w-3.5 h-3.5" /> },
  { id: 'cinema', label: '观影', icon: <Tv className="w-3.5 h-3.5" /> },
  { id: 'night_walk', label: '起夜', icon: <Moon className="w-3.5 h-3.5" /> },
];

export const TopBar: React.FC = () => {
  const {
    project,
    viewMode,
    setViewMode,
    loadPreset,
    setUnderlayImage,
    showWifiHeatmap,
    setShowWifiHeatmap,
    signalBand,
    setSignalBand,
    showSensorFov,
    setShowSensorFov,
    showWallCutaway,
    setShowWallCutaway,
    scenePreset,
    applyScenePreset,
    avatarEnabled,
    setAvatarEnabled,
    importProjectJson,
  } = useProjectStore();

  const imgInputRef = useRef<HTMLInputElement | null>(null);
  const jsonInputRef = useRef<HTMLInputElement | null>(null);

  const handleFloorplanUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const img = new Image();
        img.onload = () => {
          const aspect = img.width / Math.max(1, img.height);
          const baseW = 10000;
          setUnderlayImage(reader.result as string, baseW, Math.round(baseW / aspect));
        };
        img.src = reader.result;
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(project, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.name.replace(/\s+/g, '_')}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (parsed && Array.isArray(parsed.walls) && Array.isArray(parsed.devices)) {
          importProjectJson(parsed);
        }
      } catch {
        alert('工程 JSON 格式无效');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <header className="h-12 shrink-0 bg-slate-900/95 border-b border-slate-800 px-3 flex items-center justify-between gap-2 overflow-x-auto z-20">
      {/* 左侧品牌 + 户型选择 */}
      <div className="flex items-center gap-2 shrink-0">
        <div className="flex items-center gap-1.5 pr-2 border-r border-slate-800 shrink-0">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-sky-400 to-indigo-500 flex items-center justify-center shadow-md shadow-sky-500/20 shrink-0">
            <Cpu className="w-4 h-4 text-slate-950" />
          </div>
          <div className="leading-tight whitespace-nowrap">
            <div className="text-xs font-bold tracking-wide text-slate-100">
              智居 3D
            </div>
            <div className="text-[10px] text-slate-400">智能家居仿真</div>
          </div>
        </div>

        <select
          value={
            project.id === 'jinmao-101' || project.id === 'compact-89'
              ? project.id
              : 'blank'
          }
          onChange={(e) =>
            loadPreset(e.target.value as 'jinmao-101' | 'compact-89' | 'blank')
          }
          className="h-7.5 max-w-44 px-2 rounded-lg bg-slate-800/90 border border-slate-700 text-xs text-slate-100 outline-none focus:border-sky-500 cursor-pointer shrink-0"
        >
          <option value="jinmao-101">金茂锦棠 101㎡</option>
          <option value="compact-89">经典 89㎡ 两居</option>
          <option value="blank">+ 空白画布</option>
        </select>

        <button
          onClick={() => imgInputRef.current?.click()}
          className="h-7.5 px-2.5 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/40 text-sky-300 text-xs font-medium flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition"
          title="上传新户型图垫底并校准比例尺"
        >
          <Upload className="w-3.5 h-3.5 shrink-0" />
          <span>传户型图</span>
        </button>
        <input
          ref={imgInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleFloorplanUpload}
        />
      </div>

      {/* 中间：3D / 2D 切换 + 仿真图层控制 */}
      <div className="flex items-center gap-1.5 shrink-0">
        <div className="flex items-center bg-slate-950 p-0.5 rounded-lg border border-slate-800 shrink-0">
          <button
            onClick={() => setViewMode('3d')}
            className={`px-2 py-1 rounded-md text-xs font-medium flex items-center gap-1 whitespace-nowrap cursor-pointer transition ${
              viewMode === '3d'
                ? 'bg-sky-500 text-slate-950 font-semibold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Box className="w-3.5 h-3.5 shrink-0" />
            3D
          </button>
          <button
            onClick={() => setViewMode('2d')}
            className={`px-2 py-1 rounded-md text-xs font-medium flex items-center gap-1 whitespace-nowrap cursor-pointer transition ${
              viewMode === '2d'
                ? 'bg-sky-500 text-slate-950 font-semibold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Map className="w-3.5 h-3.5 shrink-0" />
            2D 编辑
          </button>
        </div>

        {/* Wi-Fi 开关与频段 */}
        <div className="flex items-center bg-slate-950 p-0.5 rounded-lg border border-slate-800 shrink-0">
          <button
            onClick={() => setShowWifiHeatmap(!showWifiHeatmap)}
            className={`px-2 py-1 rounded-md text-xs flex items-center gap-1 whitespace-nowrap cursor-pointer transition ${
              showWifiHeatmap
                ? 'bg-emerald-500/20 text-emerald-300'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Wifi className="w-3.5 h-3.5 shrink-0" />
            热力图
          </button>
          {showWifiHeatmap && (
            <div className="flex items-center pl-1 border-l border-slate-800 ml-0.5">
              {(['5G', '2.4G', 'zigbee'] as SignalBand[]).map((b) => (
                <button
                  key={b}
                  onClick={() => setSignalBand(b)}
                  className={`px-1.5 py-0.5 rounded text-[10px] font-mono whitespace-nowrap cursor-pointer ${
                    signalBand === b
                      ? 'bg-emerald-500 text-slate-950 font-bold'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {b === 'zigbee' ? 'Zigbee' : b}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* 传感器视场 */}
        <button
          onClick={() => setShowSensorFov(!showSensorFov)}
          className={`h-7.5 px-2 rounded-lg border text-xs flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition ${
            showSensorFov
              ? 'bg-teal-500/15 border-teal-500/40 text-teal-300'
              : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
          }`}
        >
          <Radio className="w-3.5 h-3.5 shrink-0" />
          雷达视场
        </button>

        {/* 墙体剖切透视 */}
        {viewMode === '3d' && (
          <button
            onClick={() => setShowWallCutaway(!showWallCutaway)}
            className={`h-7.5 px-2 rounded-lg border text-xs flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition ${
              showWallCutaway
                ? 'bg-indigo-500/20 border-indigo-400/50 text-indigo-300'
                : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
            }`}
            title="降低墙高便于俯视全屋热力图与传感器覆盖"
          >
            <Layers className="w-3.5 h-3.5 shrink-0" />
            矮墙剖切
          </button>
        )}

        {/* 虚拟人联动测试 */}
        <button
          onClick={() => setAvatarEnabled(!avatarEnabled)}
          className={`h-7.5 px-2 rounded-lg border text-xs flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition ${
            avatarEnabled
              ? 'bg-cyan-500 text-slate-950 border-cyan-400 font-semibold shadow-sm shadow-cyan-500/30'
              : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-600'
          }`}
          title="放置虚拟测试人员，在屋内走动测试传感器与灯光联动"
        >
          <Footprints className="w-3.5 h-3.5 shrink-0" />
          走动演练
        </button>
      </div>

      {/* 右侧：场景灯光预设 + 工程保存 */}
      <div className="flex items-center gap-1.5 shrink-0">
        <div className="hidden xl:flex items-center bg-slate-950 p-0.5 rounded-lg border border-slate-800 shrink-0">
          {SCENE_OPTIONS.map((sc) => (
            <button
              key={sc.id}
              onClick={() => applyScenePreset(sc.id)}
              className={`px-1.5 py-1 rounded-md text-[11px] flex items-center gap-1 whitespace-nowrap cursor-pointer transition ${
                scenePreset === sc.id
                  ? 'bg-amber-500/20 text-amber-300 font-medium'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {sc.icon}
              {sc.label}
            </button>
          ))}
        </div>

        <button
          onClick={handleExportJson}
          className="h-7.5 px-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs text-slate-200 flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
          title="导出工程 JSON"
        >
          <Download className="w-3.5 h-3.5 shrink-0" />
          保存
        </button>
        <button
          onClick={() => jsonInputRef.current?.click()}
          className="h-7.5 px-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs text-slate-400 hover:text-slate-200 flex items-center shrink-0 cursor-pointer"
          title="导入已有工程 JSON"
        >
          <Eye className="w-3.5 h-3.5" />
        </button>
        <input
          ref={jsonInputRef}
          type="file"
          accept=".json"
          className="hidden"
          onChange={handleImportJson}
        />
      </div>
    </header>
  );
};
