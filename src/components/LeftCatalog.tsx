import React, { useState } from 'react';
import {
  Camera,
  Eye,
  EyeOff,
  FlipHorizontal2,
  FlipVertical2,
  Lightbulb,
  PenTool,
  Plus,
  Radio,
  RotateCw,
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
import { SlidingSegmentedControl, TactileRange } from './ui/Controls';

interface LeftCatalogProps {
  wifiResult: WifiGridResult;
}

type GroupKey = 'all' | 'net' | 'sensor' | 'light';

const CAT_GROUPS: { value: GroupKey; label: string; cats: DeviceCategory[] }[] = [
  { value: 'all', label: '全部', cats: [] },
  { value: 'net', label: '网络', cats: ['wifi_router', 'hub_gateway'] },
  { value: 'sensor', label: '传感', cats: ['presence_sensor', 'pir_sensor', 'camera'] },
  { value: 'light', label: '光控', cats: ['smart_light', 'smart_curtain', 'smart_switch'] },
];

const ORIENTATION_OPTIONS: { value: 'west' | 'east'; label: string }[] = [
  { value: 'west', label: '西户' },
  { value: 'east', label: '东户' },
];

function getCatIcon(cat: DeviceCategory) {
  switch (cat) {
    case 'wifi_router':
    case 'hub_gateway':
      return <Router className="w-4 h-4" />;
    case 'presence_sensor':
    case 'pir_sensor':
      return <Radio className="w-4 h-4" />;
    case 'camera':
      return <Camera className="w-4 h-4" />;
    case 'smart_light':
      return <Lightbulb className="w-4 h-4" />;
    case 'smart_curtain':
      return <SlidersHorizontal className="w-4 h-4" />;
    case 'smart_switch':
      return <ToggleLeft className="w-4 h-4" />;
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
    mirrorHorizontal,
    mirrorVertical,
    rotateProject90,
  } = useProjectStore();

  const [groupFilter, setGroupFilter] = useState<GroupKey>('all');

  const filteredCatalog = DEVICE_CATALOG.filter((item) => {
    const g = CAT_GROUPS.find((x) => x.value === groupFilter);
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
    <aside className="w-[272px] shrink-0 bg-white border-r border-slate-200 flex flex-col h-full overflow-hidden">
      {/* 1. 无线覆盖评估 */}
      <div className="px-4 py-3.5 border-b border-slate-100">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
            <Wifi className="w-3.5 h-3.5 text-blue-600" />
            <span>
              {signalBand === 'zigbee'
                ? 'Zigbee 网络质量'
                : `${signalBand} Wi-Fi 覆盖`}
            </span>
          </div>
          <span className="text-xs font-semibold tabular-nums text-slate-700">
            {wifiResult.stats.avgRssi} dBm
          </span>
        </div>

        <div className="h-2 w-full rounded-full overflow-hidden flex bg-slate-100 shadow-[inset_0_1px_2px_rgba(15,23,42,0.08)] mb-2">
          <div
            style={{ width: `${wifiResult.stats.excellentPct}%` }}
            className="bg-emerald-500 transition-all duration-300"
          />
          <div
            style={{ width: `${wifiResult.stats.goodPct}%` }}
            className="bg-amber-400 transition-all duration-300"
          />
          <div
            style={{ width: `${wifiResult.stats.weakPct}%` }}
            className="bg-rose-500 transition-all duration-300"
          />
        </div>

        <div className="flex items-center justify-between text-[11px] tabular-nums text-slate-500">
          <span className="flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            极佳 {wifiResult.stats.excellentPct}%
          </span>
          <span className="flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
            良好 {wifiResult.stats.goodPct}%
          </span>
          <span className="flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
            弱区 {wifiResult.stats.weakPct}%
          </span>
        </div>

        {wifiResult.stats.worstRoom && wifiResult.stats.weakPct > 8 && (
          <p className="mt-2.5 text-[11px] leading-relaxed text-amber-800 bg-amber-50 border border-amber-200/70 rounded-xl px-2.5 py-1.5">
            最弱区域为 <b>{wifiResult.stats.worstRoom}</b>（约{' '}
            <span className="tabular-nums">{wifiResult.stats.worstRoomAvg}</span>{' '}
            dBm），建议添加 PoE AP 补盲。
          </p>
        )}
      </div>

      {/* 2. 户型朝向镜像与描图工具 */}
      <div className="px-4 py-3 border-b border-slate-100 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-800">
            户型朝向与墙体
          </span>
          {project.underlay.imageUrl && (
            <button
              type="button"
              onClick={() => {
                if (viewMode !== '2d') setViewMode('2d');
                updateUnderlay({ visible: !project.underlay.visible });
              }}
              className={`text-[11px] font-medium px-2 py-0.5 rounded-lg flex items-center gap-1 cursor-pointer transition ${
                project.underlay.visible
                  ? 'uiv-btn-active-blue'
                  : 'text-slate-500 hover:bg-slate-100 hover:text-slate-800'
              }`}
            >
              {project.underlay.visible ? (
                <Eye className="w-3 h-3" />
              ) : (
                <EyeOff className="w-3 h-3" />
              )}
              {project.underlay.visible ? '隐藏原图' : '对照原图'}
            </button>
          )}
        </div>

        {/* 丝滑西户/东户切换 + 带方向微动效的镜像与旋转键 */}
        <div className="flex items-center gap-1.5">
          <div className="flex-1 min-w-0">
            <SlidingSegmentedControl
              ariaLabel="西户与东户切换"
              options={ORIENTATION_OPTIONS}
              value={project.mirroredX ? 'east' : 'west'}
              onChange={(val) => {
                if ((val === 'east') !== Boolean(project.mirroredX)) {
                  mirrorHorizontal();
                }
              }}
              size="xs"
              fullWidth
            />
          </div>

          <button
            type="button"
            onClick={mirrorHorizontal}
            className="w-7.5 h-7.5 rounded-xl uiv-btn-surface uiv-icon-flip-hover flex items-center justify-center cursor-pointer shrink-0"
            title="左右镜像翻转（东/西户互转）"
            aria-label="左右镜像翻转"
          >
            <FlipHorizontal2 className="w-3.5 h-3.5 uiv-icon" />
          </button>

          <button
            type="button"
            onClick={mirrorVertical}
            className={`w-7.5 h-7.5 rounded-xl uiv-icon-flip-y-hover flex items-center justify-center cursor-pointer shrink-0 ${
              project.mirroredY ? 'uiv-btn-active-blue' : 'uiv-btn-surface'
            }`}
            title="上下镜像翻转（南北互转）"
            aria-label="上下镜像翻转"
          >
            <FlipVertical2 className="w-3.5 h-3.5 uiv-icon" />
          </button>

          <button
            type="button"
            onClick={rotateProject90}
            className="w-7.5 h-7.5 rounded-xl uiv-btn-surface uiv-icon-spin-hover flex items-center justify-center cursor-pointer shrink-0"
            title="整屋顺时针旋转 90°"
            aria-label="顺时针旋转 90°"
          >
            <RotateCw className="w-3.5 h-3.5 uiv-icon" />
          </button>
        </div>

        {project.underlay.imageUrl && project.underlay.visible && (
          <div className="space-y-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 uiv-panel-fade">
            <div className="flex items-center justify-between text-[11px] text-slate-600">
              <span>底图不透明度</span>
              <span className="tabular-nums font-semibold text-slate-800">
                {Math.round(project.underlay.opacity * 100)}%
              </span>
            </div>
            <TactileRange
              ariaLabel="底图不透明度"
              min={0.1}
              max={0.9}
              step={0.05}
              value={project.underlay.opacity}
              onChange={(v) => updateUnderlay({ opacity: v })}
            />
            <button
              type="button"
              onClick={() => {
                setViewMode('2d');
                setActiveTool('calibrate_scale');
              }}
              className={`w-full h-7.5 rounded-xl text-[11px] font-medium flex items-center justify-center gap-1.5 cursor-pointer ${
                activeTool === 'calibrate_scale'
                  ? 'uiv-btn-accent'
                  : 'uiv-btn-surface'
              }`}
            >
              <Ruler className="w-3.5 h-3.5" />
              两点校准比例尺
            </button>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              setViewMode('2d');
              setActiveTool(activeTool === 'draw_wall' ? 'select' : 'draw_wall');
            }}
            className={`h-8 px-2.5 rounded-xl text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer ${
              activeTool === 'draw_wall' ? 'uiv-btn-accent' : 'uiv-btn-surface'
            }`}
          >
            <PenTool className="w-3.5 h-3.5" />
            <span>{activeTool === 'draw_wall' ? '画墙中' : '绘制墙体'}</span>
          </button>

          <select
            aria-label="绘制墙体材质"
            value={drawingWallMaterial}
            onChange={(e) =>
              setDrawingWallMaterial(e.target.value as WallMaterial)
            }
            className="h-8 px-2 rounded-xl uiv-btn-surface text-xs outline-none focus:border-blue-500 cursor-pointer truncate"
          >
            {(Object.keys(WALL_MATERIALS) as WallMaterial[]).map((m) => (
              <option key={m} value={m}>
                {WALL_MATERIALS[m].shortLabel} · {WALL_MATERIALS[m].attenuation5G}dB
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* 3. 智能设备目录 */}
      <div className="px-4 pt-3.5 pb-2 flex items-center justify-between">
        <span className="text-xs font-semibold text-slate-800">智能设备库</span>
        <span className="text-[11px] tabular-nums text-slate-500">
          已布置 {project.devices.length} 台
        </span>
      </div>

      <div className="px-4 pb-2.5">
        <SlidingSegmentedControl
          ariaLabel="设备分类筛选"
          options={CAT_GROUPS.map(({ value, label }) => ({ value, label }))}
          value={groupFilter}
          onChange={setGroupFilter}
          size="xs"
          fullWidth
        />
      </div>

      <div className="flex-1 overflow-y-auto px-2 pb-4 space-y-1">
        {filteredCatalog.map((item) => {
          const meta = CATEGORY_META[item.category];
          const isPlacing =
            activeTool === 'place_device' &&
            placingCatalogItem?.catalogId === item.catalogId;
          return (
            <div
              key={item.catalogId}
              onClick={() => startPlacingDevice(item)}
              className={`group px-2.5 py-2.5 rounded-xl cursor-pointer border transition-all duration-150 ${
                isPlacing
                  ? 'bg-blue-50/90 border-blue-300 shadow-[0_2px_10px_rgba(37,99,235,0.10)]'
                  : 'bg-transparent border-transparent hover:bg-slate-50 hover:border-slate-200/70'
              }`}
            >
              <div className="flex items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className="w-8 h-8 rounded-xl shrink-0 flex items-center justify-center transition-transform duration-200 group-hover:scale-105"
                    style={{
                      backgroundColor: meta.bgSoft,
                      color: meta.color,
                    }}
                  >
                    {getCatIcon(item.category)}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 truncate">
                      {item.name}
                    </div>
                    <div className="text-[11px] text-slate-500 flex items-center gap-1.5 mt-0.5">
                      <span>{item.specs.brand}</span>
                      <span className="text-slate-300">·</span>
                      <span className="font-medium tabular-nums text-slate-700">
                        ¥{item.specs.priceCny}
                      </span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={(e) => handleQuickAdd(e, item)}
                  className="w-7 h-7 rounded-lg uiv-btn-surface group-hover:border-blue-300 hover:!bg-blue-600 hover:!text-white hover:!border-blue-600 flex items-center justify-center text-slate-500 cursor-pointer shrink-0 uiv-icon-spin-hover"
                  title="快速添加到空间中心"
                  aria-label={`添加 ${item.name}`}
                >
                  <Plus className="w-3.5 h-3.5 uiv-icon" />
                </button>
              </div>
              <p className="mt-1.5 pl-[42px] text-[11px] leading-relaxed text-slate-500 line-clamp-2">
                {item.description}
              </p>
            </div>
          );
        })}
      </div>
    </aside>
  );
};
