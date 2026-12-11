import React, { useState } from 'react';
import {
  Camera,
  Eye,
  EyeOff,
  Lightbulb,
  PenTool,
  Plus,
  Radio,
  Router,
  Ruler,
  SlidersHorizontal,
  ToggleLeft,
  Wifi,
} from 'lucide-react';
import { useProjectStore } from '../store/useProjectStore';
import {
  CATEGORY_META,
  CatalogItem,
  DEVICE_CATALOG,
} from '../data/deviceCatalog';
import {
  DeviceCategory,
  WALL_MATERIALS,
  WallMaterial,
} from '../types/floorplan';
import { WifiGridResult } from '../engine/wifiSimulation';

interface LeftCatalogProps {
  wifiResult: WifiGridResult;
}

const CAT_GROUPS: { id: string; label: string; cats: DeviceCategory[] }[] = [
  { id: 'all', label: '全部', cats: [] },
  { id: 'net', label: '网络', cats: ['wifi_router', 'hub_gateway'] },
  { id: 'sensor', label: '传感', cats: ['presence_sensor', 'pir_sensor', 'camera'] },
  { id: 'light', label: '光控', cats: ['smart_light', 'smart_curtain', 'smart_switch'] },
];

function getCatIcon(cat: DeviceCategory) {
  switch (cat) {
    case 'wifi_router':
    case 'hub_gateway':
      return <Router className="w-3.5 h-3.5" />;
    case 'presence_sensor':
    case 'pir_sensor':
      return <Radio className="w-3.5 h-3.5" />;
    case 'camera':
      return <Camera className="w-3.5 h-3.5" />;
    case 'smart_light':
      return <Lightbulb className="w-3.5 h-3.5" />;
    case 'smart_curtain':
      return <SlidersHorizontal className="w-3.5 h-3.5" />;
    case 'smart_switch':
      return <ToggleLeft className="w-3.5 h-3.5" />;
  }
}

export const LeftCatalog: React.FC<LeftCatalogProps> = ({ wifiResult }) => {
  const {
    project,
    viewMode,
    setViewMode,
    activeTool,
    setActiveTool,
    placingCatalogItem,
    startPlacingDevice,
    addDeviceAt,
    drawingWallMaterial,
    setDrawingWallMaterial,
    updateUnderlay,
    signalBand,
  } = useProjectStore();

  const [groupFilter, setGroupFilter] = useState('all');

  const filteredCatalog = DEVICE_CATALOG.filter((item) => {
    const g = CAT_GROUPS.find((x) => x.id === groupFilter);
    if (!g || g.cats.length === 0) return true;
    return g.cats.includes(item.category);
  });

  const handleQuickAdd = (e: React.MouseEvent, item: CatalogItem) => {
    e.stopPropagation();
    addDeviceAt(
      item,
      Math.round(project.totalWidthMm * 0.48),
      Math.round(project.totalDepthMm * 0.48)
    );
  };

  return (
    <aside className="w-68 shrink-0 bg-slate-900/95 border-r border-slate-800 flex flex-col h-full overflow-hidden">
      {/* 1. Wi-Fi 信号实时健康仪表盘 */}
      <div className="p-3 border-b border-slate-800 bg-slate-950/60">
        <div className="flex items-center justify-between mb-1.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
            <Wifi className="w-3.5 h-3.5 text-emerald-400" />
            <span>
              {signalBand === 'zigbee' ? 'Zigbee 覆盖' : `${signalBand} Wi-Fi 覆盖`}
            </span>
          </div>
          <span className="text-[11px] font-mono text-slate-400">
            均值 {wifiResult.stats.avgRssi} dBm
          </span>
        </div>

        {/* 覆盖占比色条 */}
        <div className="h-2 w-full rounded-full overflow-hidden flex bg-slate-800 mb-1.5">
          <div
            style={{ width: `${wifiResult.stats.excellentPct}%` }}
            className="bg-emerald-400 transition-all duration-300"
            title={`极佳 ${wifiResult.stats.excellentPct}%`}
          />
          <div
            style={{ width: `${wifiResult.stats.goodPct}%` }}
            className="bg-amber-400 transition-all duration-300"
            title={`良好 ${wifiResult.stats.goodPct}%`}
          />
          <div
            style={{ width: `${wifiResult.stats.weakPct}%` }}
            className="bg-rose-500 transition-all duration-300"
            title={`弱信号死角 ${wifiResult.stats.weakPct}%`}
          />
        </div>

        <div className="flex items-center justify-between text-[10px] text-slate-400">
          <span className="text-emerald-400">
            极佳 {wifiResult.stats.excellentPct}%
          </span>
          <span className="text-amber-300">良好 {wifiResult.stats.goodPct}%</span>
          <span className="text-rose-400">死角 {wifiResult.stats.weakPct}%</span>
        </div>

        {wifiResult.stats.worstRoom && wifiResult.stats.weakPct > 8 && (
          <div className="mt-2 px-2 py-1 rounded bg-rose-500/10 border border-rose-500/25 text-[10px] text-rose-300">
            最弱区域：<b>{wifiResult.stats.worstRoom}</b>（约{' '}
            {wifiResult.stats.worstRoomAvg} dBm），可拖入 PoE AP 测试补盲
          </div>
        )}
      </div>

      {/* 2. 户型底图与画墙工具（随时可切到 2D 描图/纠偏） */}
      <div className="p-3 border-b border-slate-800 space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            户型编辑与底图对照
          </span>
          {project.underlay.imageUrl && (
            <button
              onClick={() => {
                if (viewMode !== '2d') setViewMode('2d');
                updateUnderlay({ visible: !project.underlay.visible });
              }}
              className={`text-[10px] px-1.5 py-0.5 rounded flex items-center gap-1 cursor-pointer ${
                project.underlay.visible
                  ? 'bg-sky-500/20 text-sky-300'
                  : 'bg-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              {project.underlay.visible ? (
                <Eye className="w-3 h-3" />
              ) : (
                <EyeOff className="w-3 h-3" />
              )}
              {project.underlay.visible ? '隐藏底图' : '显示原图'}
            </button>
          )}
        </div>

        {project.underlay.imageUrl && project.underlay.visible && (
          <div className="space-y-1.5 p-2 rounded-lg bg-slate-950/70 border border-slate-800">
            <div className="flex items-center justify-between text-[10px] text-slate-400">
              <span>底图透明度</span>
              <span>{Math.round(project.underlay.opacity * 100)}%</span>
            </div>
            <input
              type="range"
              min={0.1}
              max={0.9}
              step={0.05}
              value={project.underlay.opacity}
              onChange={(e) =>
                updateUnderlay({ opacity: parseFloat(e.target.value) })
              }
              className="w-full accent-sky-500 h-1"
            />
            <button
              onClick={() => {
                setViewMode('2d');
                setActiveTool('calibrate_scale');
              }}
              className={`w-full py-1 rounded text-[11px] flex items-center justify-center gap-1 cursor-pointer ${
                activeTool === 'calibrate_scale'
                  ? 'bg-amber-500 text-slate-950 font-semibold'
                  : 'bg-slate-800 hover:bg-slate-700 text-amber-300'
              }`}
            >
              <Ruler className="w-3 h-3" />
              两点校准底图比例尺
            </button>
          </div>
        )}

        <div className="grid grid-cols-2 gap-1.5">
          <button
            onClick={() => {
              setViewMode('2d');
              setActiveTool(activeTool === 'draw_wall' ? 'select' : 'draw_wall');
            }}
            className={`py-1.5 px-2 rounded-lg text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer border transition ${
              activeTool === 'draw_wall'
                ? 'bg-sky-500 text-slate-950 border-sky-400 font-semibold'
                : 'bg-slate-800/80 border-slate-700 text-slate-200 hover:bg-slate-800'
            }`}
          >
            <PenTool className="w-3.5 h-3.5" />
            {activeTool === 'draw_wall' ? '正在画墙...' : '2D 绘制墙体'}
          </button>

          <select
            value={drawingWallMaterial}
            onChange={(e) =>
              setDrawingWallMaterial(e.target.value as WallMaterial)
            }
            className="py-1.5 px-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-200 outline-none cursor-pointer"
          >
            {(Object.keys(WALL_MATERIALS) as WallMaterial[]).map((m) => (
              <option key={m} value={m}>
                {WALL_MATERIALS[m].shortLabel} ({WALL_MATERIALS[m].attenuation5G}dB)
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* 3. 智能家居真实设备库 */}
      <div className="px-3 pt-2.5 pb-1.5 flex items-center justify-between">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          智能设备库（点击放置）
        </span>
        <span className="text-[10px] text-slate-500">
          已放 {project.devices.length} 台
        </span>
      </div>

      {/* 分类筛选 */}
      <div className="px-3 pb-2 flex items-center gap-1">
        {CAT_GROUPS.map((g) => (
          <button
            key={g.id}
            onClick={() => setGroupFilter(g.id)}
            className={`flex-1 py-1 rounded text-[11px] cursor-pointer transition ${
              groupFilter === g.id
                ? 'bg-slate-800 text-sky-300 font-medium'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {g.label}
          </button>
        ))}
      </div>

      {/* 设备列表 */}
      <div className="flex-1 overflow-y-auto px-3 pb-4 space-y-1.5">
        {filteredCatalog.map((item) => {
          const meta = CATEGORY_META[item.category];
          const isPlacing =
            activeTool === 'place_device' &&
            placingCatalogItem?.catalogId === item.catalogId;
          return (
            <div
              key={item.catalogId}
              onClick={() => startPlacingDevice(item)}
              className={`group p-2.5 rounded-xl border cursor-pointer transition ${
                isPlacing
                  ? 'bg-sky-500/15 border-sky-400 shadow-sm shadow-sky-500/20'
                  : 'bg-slate-950/60 border-slate-800/90 hover:border-slate-600 hover:bg-slate-800/60'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <div
                    className="w-7 h-7 rounded-lg shrink-0 flex items-center justify-center"
                    style={{
                      backgroundColor: `${meta.color}1f`,
                      color: meta.color,
                    }}
                  >
                    {getCatIcon(item.category)}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-slate-100 truncate">
                      {item.name}
                    </div>
                    <div className="text-[10px] text-slate-400 flex items-center gap-1.5">
                      <span>{item.specs.brand}</span>
                      <span>·</span>
                      <span className="text-amber-300 font-mono">
                        ¥{item.specs.priceCny}
                      </span>
                    </div>
                  </div>
                </div>
                <button
                  onClick={(e) => handleQuickAdd(e, item)}
                  className="opacity-70 group-hover:opacity-100 p-1 rounded-md bg-slate-800 hover:bg-sky-500 hover:text-slate-950 text-slate-300 cursor-pointer transition"
                  title="快速添加到空间中心"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
              <p className="mt-1.5 text-[10px] leading-relaxed text-slate-400 line-clamp-2">
                {item.description}
              </p>
            </div>
          );
        })}
      </div>
    </aside>
  );
};
