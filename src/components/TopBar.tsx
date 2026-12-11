import React, { useRef } from 'react';
import {
  Box,
  Download,
  FolderOpen,
  Footprints,
  Home,
  Map,
  Upload,
} from 'lucide-react';
import { useProjectStore } from '../store/useProjectStore';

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
        if (
          parsed &&
          Array.isArray(parsed.walls) &&
          Array.isArray(parsed.devices)
        ) {
          importProjectJson(parsed);
        }
      } catch {
        alert('工程 JSON 格式无效，请选择由本工具导出的 .json 文件');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <header className="h-[52px] shrink-0 bg-white border-b border-slate-200 px-4 flex items-center justify-between gap-4 z-20">
      {/* 左侧：克制的品牌标识 + 户型选择 + 上传户型图 */}
      <div className="flex items-center gap-3 min-w-0">
        <div className="flex items-center gap-2 shrink-0">
          <div className="w-7 h-7 rounded-lg bg-slate-900 text-white flex items-center justify-center">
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
          onChange={(e) =>
            loadPreset(e.target.value as 'jinmao-101' | 'compact-89' | 'blank')
          }
          className="h-8 px-2.5 pr-6 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs font-medium text-slate-800 outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 focus-visible:border-blue-500 cursor-pointer transition"
        >
          <option value="jinmao-101">金茂锦棠 101㎡ · 三室两厅</option>
          <option value="compact-89">经典 89㎡ · 南北两居</option>
          <option value="blank">+ 新建空白户型</option>
        </select>

        <button
          onClick={() => imgInputRef.current?.click()}
          className="h-8 px-3 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 hover:text-slate-900 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 transition"
          title="上传户型图图片垫底并校准比例尺"
        >
          <Upload className="w-3.5 h-3.5 text-slate-500" />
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

      {/* 中间：极简苹果风分段视图切换器 */}
      <div
        role="tablist"
        aria-label="视图模式"
        className="flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200/80 shrink-0"
      >
        <button
          role="tab"
          aria-selected={viewMode === '3d'}
          onClick={() => setViewMode('3d')}
          className={`h-7 px-3 rounded-md text-xs font-medium flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition ${
            viewMode === '3d'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Box className="w-3.5 h-3.5" />
          <span>3D 模型</span>
        </button>
        <button
          role="tab"
          aria-selected={viewMode === '2d'}
          onClick={() => setViewMode('2d')}
          className={`h-7 px-3 rounded-md text-xs font-medium flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition ${
            viewMode === '2d'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Map className="w-3.5 h-3.5" />
          <span>2D 图纸</span>
        </button>
      </div>

      {/* 右侧：走动演练 + 工程读写 */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          onClick={() => setAvatarEnabled(!avatarEnabled)}
          className={`h-8 px-3 rounded-lg text-xs font-medium flex items-center gap-1.5 whitespace-nowrap cursor-pointer border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 transition ${
            avatarEnabled
              ? 'bg-blue-600 text-white border-blue-600'
              : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200'
          }`}
          title="放置虚拟测试人员，在屋内走动实时触发雷达与灯光联动"
        >
          <Footprints className="w-3.5 h-3.5" />
          <span>{avatarEnabled ? '结束走动测试' : '走动演练'}</span>
        </button>

        <div className="h-4 w-px bg-slate-200" />

        <button
          onClick={() => jsonInputRef.current?.click()}
          className="h-8 px-2.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-xs font-medium text-slate-700 flex items-center gap-1 whitespace-nowrap cursor-pointer transition"
          title="打开已保存的工程 JSON"
        >
          <FolderOpen className="w-3.5 h-3.5 text-slate-500" />
          <span className="hidden sm:inline">打开</span>
        </button>
        <button
          onClick={handleExportJson}
          className="h-8 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-medium text-white flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition"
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
