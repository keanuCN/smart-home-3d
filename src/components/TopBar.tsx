import React, { useRef } from 'react';
import {
  Box,
  Download,
  FlipHorizontal2,
  FolderOpen,
  Footprints,
  Home,
  Map,
  Upload,
} from 'lucide-react';
import { useProjectStore } from '../store/useProjectStore';
import { SlidingSegmentedControl } from './ui/Controls';
import { ViewMode } from '../types/floorplan';

const VIEW_OPTIONS: { value: ViewMode; label: string; icon: React.ReactNode }[] = [
  { value: '3d', label: '3D 模型', icon: <Box className="w-3.5 h-3.5" /> },
  { value: '2d', label: '2D 图纸', icon: <Map className="w-3.5 h-3.5" /> },
];

export const TopBar: React.FC = () => {
  const {
    project,
    viewMode,
    setViewMode,
    loadPreset,
    setUnderlayImage,
    avatarEnabled,
    setAvatarEnabled,
    importProjectJson,
    mirrorHorizontal,
    showToast,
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
          setUnderlayImage(
            reader.result as string,
            baseW,
            Math.round(baseW / aspect)
          );
          showToast('户型图已载入 2D 画布，可进行比例尺校准');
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
    showToast('工程方案 JSON 已导出');
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (
          parsed &&
          Array.isArray(parsed.walls) &&
          Array.isArray(parsed.devices)
        ) {
          importProjectJson(parsed);
          showToast(`已载入方案：${parsed.name ?? '未命名户型'}`);
        }
      } catch {
        showToast('工程文件格式无效，请选择正确的 .json 文件');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <header className="h-[54px] shrink-0 bg-white border-b border-slate-200 px-4 flex items-center justify-between gap-4 z-20">
      {/* 左侧：品牌 + 户型选择器 + 东/西户镜像 + 导入户型图 */}
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="flex items-center gap-2 shrink-0">
          <div className="w-7.5 h-7.5 rounded-xl bg-gradient-to-b from-slate-800 to-slate-950 text-white flex items-center justify-center shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_2px_6px_rgba(15,23,42,0.18)]">
            <Home className="w-4 h-4" />
          </div>
          <span className="text-sm font-semibold tracking-tight text-slate-900 whitespace-nowrap">
            智居 3D
          </span>
        </div>

        <div className="h-4 w-px bg-slate-200 shrink-0" />

        <select
          aria-label="选择户型样板"
          value={
            project.id === 'jinmao-101' || project.id === 'compact-89'
              ? project.id
              : 'blank'
          }
          onChange={(e) => {
            const val = e.target.value as 'jinmao-101' | 'compact-89' | 'blank';
            loadPreset(val);
            showToast(
              val === 'jinmao-101'
                ? '已载入：金茂锦棠 101㎡ 样板'
                : val === 'compact-89'
                ? '已载入：经典 89㎡ 两居样板'
                : '已切换至空白画布，可上传户型图绘制'
            );
          }}
          className="h-8 px-2.5 pr-6 rounded-xl uiv-btn-surface text-xs font-medium outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 cursor-pointer"
        >
          <option value="jinmao-101">金茂锦棠 101㎡ · 三室两厅</option>
          <option value="compact-89">经典 89㎡ · 南北两居</option>
          <option value="blank">+ 新建空白户型</option>
        </select>

        <button
          type="button"
          onClick={mirrorHorizontal}
          className={`h-8 px-3 rounded-xl text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer uiv-icon-flip-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 ${
            project.mirroredX ? 'uiv-btn-active-blue' : 'uiv-btn-surface'
          }`}
          title="一键左右镜像翻转，快速切换东户 / 西户朝向"
        >
          <FlipHorizontal2 className="w-3.5 h-3.5 uiv-icon" />
          <span>{project.mirroredX ? '东户 · 已镜像' : '西户 · 原向'}</span>
        </button>

        <button
          type="button"
          onClick={() => imgInputRef.current?.click()}
          className="h-8 px-3 rounded-xl uiv-btn-surface uiv-icon-lift-hover text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
          title="上传户型图图片垫底并校准比例尺"
        >
          <Upload className="w-3.5 h-3.5 text-slate-500 uiv-icon" />
          <span>导入户型图</span>
        </button>
        <input
          ref={imgInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleFloorplanUpload}
        />
      </div>

      {/* 中间：物理滑动分段视图切换器 */}
      <div className="shrink-0">
        <SlidingSegmentedControl
          ariaLabel="视图模式切换"
          options={VIEW_OPTIONS}
          value={viewMode}
          onChange={setViewMode}
          size="sm"
        />
      </div>

      {/* 右侧：走动演练 + 工程读写 */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={() => {
            const next = !avatarEnabled;
            setAvatarEnabled(next);
            showToast(
              next
                ? '走动演练已开启：点击地面或按 WASD 触发传感器'
                : '已退出走动演练'
            );
          }}
          className={`h-8 px-3 rounded-xl text-xs font-medium flex items-center gap-1.5 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 ${
            avatarEnabled ? 'uiv-btn-accent' : 'uiv-btn-surface'
          }`}
          title="放置虚拟测试人员，在屋内走动实时触发雷达与灯光联动"
        >
          {avatarEnabled ? (
            <span className="w-2 h-2 rounded-full bg-white uiv-live-dot" />
          ) : (
            <Footprints className="w-3.5 h-3.5 text-slate-500" />
          )}
          <span>{avatarEnabled ? '演练中 · 点击结束' : '走动演练'}</span>
        </button>

        <div className="h-4 w-px bg-slate-200" />

        <button
          type="button"
          onClick={() => jsonInputRef.current?.click()}
          className="h-8 px-2.5 rounded-xl uiv-btn-surface text-xs font-medium flex items-center gap-1.5 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
          title="打开已保存的工程 JSON"
        >
          <FolderOpen className="w-3.5 h-3.5 text-slate-500" />
          <span className="hidden sm:inline">打开</span>
        </button>

        <button
          type="button"
          onClick={handleExportJson}
          className="h-8 px-3.5 rounded-xl uiv-btn-primary text-xs font-medium flex items-center gap-1.5 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/40"
          title="保存当前方案为工程 JSON 文件"
        >
          <Download className="w-3.5 h-3.5" />
          <span>保存方案</span>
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
