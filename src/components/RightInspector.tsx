import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Download,
  Info,
  Sliders,
  Trash2,
  Zap,
} from 'lucide-react';
import { useProjectStore } from '../store/useProjectStore';
import {
  WALL_MATERIALS,
  WallMaterial,
  WiringCheckItem,
} from '../types/floorplan';
import { CATEGORY_META } from '../data/deviceCatalog';
import { SensorFovResult, isSensorDevice } from '../engine/sensorSimulation';
import { kelvinToHex } from '../engine/geometry';

interface RightInspectorProps {
  wiringChecks: WiringCheckItem[];
  sensorResults: Record<string, SensorFovResult>;
}

export const RightInspector: React.FC<RightInspectorProps> = ({
  wiringChecks,
  sensorResults,
}) => {
  const {
    project,
    selectedDeviceId,
    selectedWallId,
    selectDevice,
    updateDevice,
    updateDeviceSpecs,
    deleteDevice,
    updateWall,
    deleteWall,
    rightTab,
    setRightTab,
  } = useProjectStore();

  const selectedDevice = project.devices.find((d) => d.id === selectedDeviceId);
  const selectedWall = project.walls.find((w) => w.id === selectedWallId);

  const criticalAndWarnCount = wiringChecks.filter(
    (c) => c.severity === 'critical' || c.severity === 'warning'
  ).length;

  const totalBudget = project.devices.reduce(
    (sum, d) => sum + (d.specs.priceCny || 0),
    0
  );

  const handleExportBomCsv = () => {
    const header = [
      '设备名称',
      '分类',
      '房间',
      '品牌',
      '型号',
      '支持生态',
      '坐标X(mm)',
      '坐标Y(mm)',
      '安装高度(mm)',
      '水电要求',
      '参考单价(元)',
    ];
    const rows = project.devices.map((d) => {
      const reqs: string[] = [];
      if (d.specs.requiresNeutralWire) reqs.push('预留零线');
      if (d.specs.requiresPowerSocket) reqs.push('预留220V电源');
      if (d.specs.requiresPoeCable) reqs.push('预埋Cat6A PoE网线');
      return [
        d.name,
        CATEGORY_META[d.category].label,
        d.roomName ?? '全屋',
        d.specs.brand,
        d.specs.modelName,
        d.specs.ecosystems.join('/'),
        d.position[0],
        d.position[1],
        d.position[2],
        reqs.join(' + ') || '免布线/常规',
        d.specs.priceCny,
      ];
    });
    rows.push(['合计', '', '', '', '', '', '', '', '', `${project.devices.length}台设备`, totalBudget]);
    const csv =
      '\uFEFF' +
      [header, ...rows]
        .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))
        .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.name}_智能家居BOM与点位清单.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <aside className="w-76 shrink-0 bg-slate-900/95 border-l border-slate-800 flex flex-col h-full overflow-hidden">
      {/* 顶部三标签 */}
      <div className="grid grid-cols-3 border-b border-slate-800 bg-slate-950/60">
        <button
          onClick={() => setRightTab('inspector')}
          className={`py-2.5 text-xs font-medium flex items-center justify-center gap-1 cursor-pointer border-b-2 transition ${
            rightTab === 'inspector'
              ? 'border-sky-400 text-sky-300'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <Sliders className="w-3.5 h-3.5" />
          属性
        </button>
        <button
          onClick={() => setRightTab('wiring')}
          className={`py-2.5 text-xs font-medium flex items-center justify-center gap-1 cursor-pointer border-b-2 transition ${
            rightTab === 'wiring'
              ? 'border-amber-400 text-amber-300'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <Zap className="w-3.5 h-3.5" />
          避坑诊断
          {criticalAndWarnCount > 0 && (
            <span className="px-1.5 py-0.2 rounded-full bg-rose-500 text-white text-[10px] font-bold">
              {criticalAndWarnCount}
            </span>
          )}
        </button>
        <button
          onClick={() => setRightTab('bom')}
          className={`py-2.5 text-xs font-medium flex items-center justify-center gap-1 cursor-pointer border-b-2 transition ${
            rightTab === 'bom'
              ? 'border-emerald-400 text-emerald-300'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <ClipboardList className="w-3.5 h-3.5" />
          BOM清单
        </button>
      </div>

      {/* === TAB 1: 属性检查器 === */}
      {rightTab === 'inspector' && (
        <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
          {selectedDevice ? (
            <>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span
                    className="inline-block px-1.5 py-0.5 rounded text-[10px] font-semibold mb-1"
                    style={{
                      backgroundColor: `${CATEGORY_META[selectedDevice.category].color}22`,
                      color: CATEGORY_META[selectedDevice.category].color,
                    }}
                  >
                    {CATEGORY_META[selectedDevice.category].label}
                  </span>
                  <div className="text-[11px] text-slate-400">
                    {selectedDevice.specs.brand} · {selectedDevice.specs.modelName} ·{' '}
                    <span className="text-amber-300">
                      ¥{selectedDevice.specs.priceCny}
                    </span>
                  </div>
                </div>
                <button
                  onClick={() => deleteDevice(selectedDevice.id)}
                  className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/25 text-rose-400 cursor-pointer"
                  title="删除设备"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* 名称 */}
              <div className="space-y-1">
                <label className="text-[11px] text-slate-400">设备名称</label>
                <input
                  value={selectedDevice.name}
                  onChange={(e) =>
                    updateDevice(selectedDevice.id, { name: e.target.value })
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-100 outline-none focus:border-sky-500"
                />
              </div>

              {/* 3D 坐标与高度 */}
              <div className="space-y-2 p-2.5 rounded-xl bg-slate-950/70 border border-slate-800">
                <div className="flex items-center justify-between text-[11px] text-slate-300 font-medium">
                  <span>空间定位 (mm)</span>
                  <span className="text-[10px] text-sky-400">
                    所在：{selectedDevice.roomName ?? '全屋'}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['X', 'Y', '高度Z'] as const).map((axis, idx) => (
                    <div key={axis}>
                      <div className="text-[10px] text-slate-500 mb-0.5">{axis}</div>
                      <input
                        type="number"
                        step={50}
                        value={selectedDevice.position[idx]}
                        onChange={(e) => {
                          const val = Number(e.target.value) || 0;
                          const next: [number, number, number] = [
                            ...selectedDevice.position,
                          ] as [number, number, number];
                          next[idx] = val;
                          updateDevice(selectedDevice.id, { position: next });
                        }}
                        className="w-full px-2 py-1 rounded bg-slate-900 border border-slate-700 text-xs font-mono text-slate-100"
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* 路由器/网关参数 */}
              {(selectedDevice.category === 'wifi_router' ||
                selectedDevice.category === 'hub_gateway') && (
                <div className="space-y-2 p-2.5 rounded-xl bg-slate-950/70 border border-slate-800">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-300">发射功率 (Tx Power)</span>
                    <span className="font-mono text-sky-300">
                      {selectedDevice.specs.txPowerDbm ?? 22} dBm
                    </span>
                  </div>
                  <input
                    type="range"
                    min={10}
                    max={27}
                    step={1}
                    value={selectedDevice.specs.txPowerDbm ?? 22}
                    onChange={(e) =>
                      updateDeviceSpecs(selectedDevice.id, {
                        txPowerDbm: Number(e.target.value),
                      })
                    }
                    className="w-full accent-sky-400"
                  />
                  <p className="text-[10px] text-slate-500">
                    提示：拖动路由器观察混凝土剪力墙背后的 5GHz 衰减变化
                  </p>
                </div>
              )}

              {/* 传感器 / 摄像头视场参数 */}
              {isSensorDevice(selectedDevice) && (() => {
                const fov = sensorResults[selectedDevice.id];
                return (
                  <div className="space-y-3 p-2.5 rounded-xl bg-slate-950/70 border border-slate-800">
                    <div className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="text-slate-300">水平朝向角度</span>
                        <span className="font-mono text-emerald-300">
                          {selectedDevice.rotationDeg}°
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={360}
                        step={5}
                        value={selectedDevice.rotationDeg}
                        onChange={(e) =>
                          updateDevice(selectedDevice.id, {
                            rotationDeg: Number(e.target.value),
                          })
                        }
                        className="w-full accent-emerald-400"
                      />
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="text-slate-300">有效探测距离</span>
                        <span className="font-mono text-emerald-300">
                          {((selectedDevice.specs.maxRangeMm ?? 5000) / 1000).toFixed(1)} m
                        </span>
                      </div>
                      <input
                        type="range"
                        min={1500}
                        max={9000}
                        step={200}
                        value={selectedDevice.specs.maxRangeMm ?? 5000}
                        onChange={(e) =>
                          updateDeviceSpecs(selectedDevice.id, {
                            maxRangeMm: Number(e.target.value),
                          })
                        }
                        className="w-full accent-emerald-400"
                      />
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="text-slate-300">水平视场角 (FOV)</span>
                        <span className="font-mono text-emerald-300">
                          {selectedDevice.specs.fovHorizontalDeg ?? 120}°
                        </span>
                      </div>
                      <input
                        type="range"
                        min={30}
                        max={360}
                        step={10}
                        value={selectedDevice.specs.fovHorizontalDeg ?? 120}
                        onChange={(e) =>
                          updateDeviceSpecs(selectedDevice.id, {
                            fovHorizontalDeg: Number(e.target.value),
                          })
                        }
                        className="w-full accent-emerald-400"
                      />
                    </div>

                    {fov && fov.bleedRooms.length > 0 && (
                      <div className="p-2 rounded-lg bg-amber-500/15 border border-amber-500/40 text-[11px] text-amber-200 flex items-start gap-1.5">
                        <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                        <div>
                          <b>跨区误触预警</b>：波束穿门扫入「
                          {fov.bleedRooms.join('、')}」，建议旋转角度或缩短探测半径。
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* 灯光参数 */}
              {selectedDevice.category === 'smart_light' && (
                <div className="space-y-3 p-2.5 rounded-xl bg-slate-950/70 border border-slate-800">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-slate-300">灯具开关</span>
                    <button
                      onClick={() =>
                        updateDeviceSpecs(selectedDevice.id, {
                          isOn: !selectedDevice.specs.isOn,
                        })
                      }
                      className={`px-3 py-1 rounded-full text-xs font-semibold cursor-pointer ${
                        selectedDevice.specs.isOn
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      {selectedDevice.specs.isOn ? '已开启' : '已关闭'}
                    </button>
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-300">亮度</span>
                      <span className="font-mono text-amber-300">
                        {selectedDevice.specs.brightness ?? 80}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={selectedDevice.specs.brightness ?? 80}
                      onChange={(e) =>
                        updateDeviceSpecs(selectedDevice.id, {
                          brightness: Number(e.target.value),
                          isOn: Number(e.target.value) > 0,
                        })
                      }
                      className="w-full accent-amber-400"
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-xs items-center">
                      <span className="text-slate-300">色温</span>
                      <span className="flex items-center gap-1.5 font-mono text-slate-200">
                        <span
                          className="w-3 h-3 rounded-full border border-white/30"
                          style={{
                            backgroundColor: kelvinToHex(
                              selectedDevice.specs.colorTempK ?? 4000
                            ),
                          }}
                        />
                        {selectedDevice.specs.colorTempK ?? 4000} K
                      </span>
                    </div>
                    <input
                      type="range"
                      min={2700}
                      max={6500}
                      step={100}
                      value={selectedDevice.specs.colorTempK ?? 4000}
                      onChange={(e) =>
                        updateDeviceSpecs(selectedDevice.id, {
                          colorTempK: Number(e.target.value),
                        })
                      }
                      className="w-full accent-amber-300"
                    />
                  </div>
                </div>
              )}

              {/* 电动窗帘参数 */}
              {selectedDevice.category === 'smart_curtain' && (
                <div className="space-y-3 p-2.5 rounded-xl bg-slate-950/70 border border-slate-800">
                  <div className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-300">窗帘开合比例</span>
                      <span className="font-mono text-purple-300">
                        {Math.round((selectedDevice.specs.curtainOpenRatio ?? 0.7) * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={selectedDevice.specs.curtainOpenRatio ?? 0.7}
                      onChange={(e) =>
                        updateDeviceSpecs(selectedDevice.id, {
                          curtainOpenRatio: Number(e.target.value),
                        })
                      }
                      className="w-full accent-purple-400"
                    />
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-300">滑轨长度</span>
                      <span className="font-mono text-purple-300">
                        {((selectedDevice.specs.curtainWidthMm ?? 3000) / 1000).toFixed(1)} m
                      </span>
                    </div>
                    <input
                      type="range"
                      min={1500}
                      max={6000}
                      step={100}
                      value={selectedDevice.specs.curtainWidthMm ?? 3000}
                      onChange={(e) =>
                        updateDeviceSpecs(selectedDevice.id, {
                          curtainWidthMm: Number(e.target.value),
                        })
                      }
                      className="w-full accent-purple-400"
                    />
                  </div>
                </div>
              )}
            </>
          ) : selectedWall ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-semibold text-slate-100">
                    墙体结构属性
                  </div>
                  <div className="text-[10px] text-slate-400">
                    修改材质将实时改变 Wi-Fi 穿墙衰减热力图
                  </div>
                </div>
                <button
                  onClick={() => deleteWall(selectedWall.id)}
                  className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/25 text-rose-400 cursor-pointer"
                  title="删除墙体"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] text-slate-400">
                  墙体材质与 5GHz 射频衰减
                </label>
                <div className="grid grid-cols-1 gap-1.5">
                  {(Object.keys(WALL_MATERIALS) as WallMaterial[]).map((matKey) => {
                    const m = WALL_MATERIALS[matKey];
                    const active = selectedWall.material === matKey;
                    return (
                      <button
                        key={matKey}
                        onClick={() =>
                          updateWall(selectedWall.id, {
                            material: matKey,
                            thickness: m.defaultThickness,
                          })
                        }
                        className={`p-2 rounded-lg border text-left flex items-center justify-between cursor-pointer transition ${
                          active
                            ? 'bg-sky-500/15 border-sky-400 text-sky-200'
                            : 'bg-slate-950/60 border-slate-800 text-slate-300 hover:border-slate-600'
                        }`}
                      >
                        <span className="text-xs font-medium">{m.label}</span>
                        <span className="text-[10px] font-mono text-slate-400">
                          -{m.attenuation5G} dB
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] text-slate-400">墙厚 (mm)</label>
                  <input
                    type="number"
                    step={20}
                    value={selectedWall.thickness}
                    onChange={(e) =>
                      updateWall(selectedWall.id, {
                        thickness: Math.max(40, Number(e.target.value) || 120),
                      })
                    }
                    className="mt-1 w-full px-2 py-1 rounded bg-slate-950 border border-slate-700 text-xs font-mono text-slate-100"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-400">层高 (mm)</label>
                  <input
                    type="number"
                    step={100}
                    value={selectedWall.height}
                    onChange={(e) =>
                      updateWall(selectedWall.id, {
                        height: Math.max(1000, Number(e.target.value) || 2800),
                      })
                    }
                    className="mt-1 w-full px-2 py-1 rounded bg-slate-950 border border-slate-700 text-xs font-mono text-slate-100"
                  />
                </div>
              </div>
            </div>
          ) : (
            <div className="py-10 text-center space-y-2">
              <div className="text-xs text-slate-300 font-medium">
                点击任意 3D 设备或墙体以编辑属性
              </div>
              <p className="text-[11px] text-slate-500 leading-relaxed px-3">
                试试选中客厅主路由并拖动位置，或点击主卫下方的深灰承重墙切换材质，观察 5GHz 热力图与雷达视场的实时响应。
              </p>
            </div>
          )}
        </div>
      )}

      {/* === TAB 2: 水电改造与避坑自动诊断 === */}
      {rightTab === 'wiring' && (
        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {wiringChecks.length === 0 ? (
            <div className="py-10 text-center text-emerald-400 flex flex-col items-center gap-2">
              <CheckCircle2 className="w-7 h-7" />
              <span className="text-xs">当前全屋方案未发现水电或信号隐患</span>
            </div>
          ) : (
            wiringChecks.map((item) => {
              const style =
                item.severity === 'critical'
                  ? 'bg-rose-500/10 border-rose-500/35 text-rose-200'
                  : item.severity === 'warning'
                  ? 'bg-amber-500/10 border-amber-500/35 text-amber-200'
                  : 'bg-sky-500/10 border-sky-500/30 text-sky-200';
              return (
                <div
                  key={item.id}
                  onClick={() => {
                    if (item.deviceId) selectDevice(item.deviceId);
                  }}
                  className={`p-2.5 rounded-xl border ${style} ${
                    item.deviceId ? 'cursor-pointer hover:brightness-110' : ''
                  }`}
                >
                  <div className="flex items-start gap-1.5">
                    {item.severity === 'info' ? (
                      <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-sky-400" />
                    ) : (
                      <AlertTriangle
                        className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${
                          item.severity === 'critical'
                            ? 'text-rose-400'
                            : 'text-amber-400'
                        }`}
                      />
                    )}
                    <div className="min-w-0">
                      <div className="text-xs font-semibold leading-snug">
                        {item.title}
                      </div>
                      <p className="mt-1 text-[10px] leading-relaxed opacity-85">
                        {item.detail}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* === TAB 3: BOM 设备清单与预算 === */}
      {rightTab === 'bom' && (
        <div className="flex-1 flex flex-col overflow-hidden">
          <div className="p-3 bg-slate-950/70 border-b border-slate-800 flex items-center justify-between">
            <div>
              <div className="text-[10px] text-slate-400">
                预估智能硬件总预算 ({project.devices.length} 台)
              </div>
              <div className="text-lg font-bold font-mono text-emerald-400">
                ¥ {totalBudget.toLocaleString()}
              </div>
            </div>
            <button
              onClick={handleExportBomCsv}
              className="px-2.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              导出 CSV
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-1.5">
            {project.devices.map((dev) => {
              const meta = CATEGORY_META[dev.category];
              return (
                <div
                  key={dev.id}
                  onClick={() => selectDevice(dev.id)}
                  className="p-2 rounded-lg bg-slate-950/60 border border-slate-800 hover:border-slate-600 cursor-pointer flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-slate-100 truncate">
                      {dev.name}
                    </div>
                    <div className="text-[10px] text-slate-400 flex items-center gap-1.5">
                      <span style={{ color: meta.color }}>{meta.short}</span>
                      <span>·</span>
                      <span>{dev.roomName ?? '全屋'}</span>
                      <span>·</span>
                      <span>{dev.specs.modelName}</span>
                    </div>
                  </div>
                  <div className="text-xs font-mono text-amber-300 shrink-0">
                    ¥{dev.specs.priceCny}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </aside>
  );
};
