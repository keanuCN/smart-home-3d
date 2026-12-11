import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Download,
  Info,
  MousePointerClick,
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
    rows.push([
      '合计',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      `${project.devices.length}台设备`,
      totalBudget,
    ]);
    const csv =
      '\uFEFF' +
      [header, ...rows]
        .map((r) =>
          r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')
        )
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
    <aside className="w-[300px] shrink-0 bg-white border-l border-slate-200 flex flex-col h-full overflow-hidden">
      {/* 顶部三标签：克制的下划线导航 */}
      <div className="grid grid-cols-3 border-b border-slate-200 px-2">
        <button
          onClick={() => setRightTab('inspector')}
          className={`py-3 text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer border-b-2 transition ${
            rightTab === 'inspector'
              ? 'border-blue-600 text-blue-700 font-semibold'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Sliders className="w-3.5 h-3.5" />
          <span>属性</span>
        </button>
        <button
          onClick={() => setRightTab('wiring')}
          className={`py-3 text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer border-b-2 transition ${
            rightTab === 'wiring'
              ? 'border-blue-600 text-blue-700 font-semibold'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Zap className="w-3.5 h-3.5" />
          <span>诊断</span>
          {criticalAndWarnCount > 0 && (
            <span className="px-1.5 py-0.2 rounded-full bg-rose-100 text-rose-700 text-[10px] font-bold tabular-nums">
              {criticalAndWarnCount}
            </span>
          )}
        </button>
        <button
          onClick={() => setRightTab('bom')}
          className={`py-3 text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer border-b-2 transition ${
            rightTab === 'bom'
              ? 'border-blue-600 text-blue-700 font-semibold'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <ClipboardList className="w-3.5 h-3.5" />
          <span>清单</span>
        </button>
      </div>

      {/* === TAB 1: 属性检查器 === */}
      {rightTab === 'inspector' && (
        <div className="flex-1 overflow-y-auto p-4 space-y-5">
          {selectedDevice ? (
            <>
              <div className="flex items-start justify-between gap-2 pb-3 border-b border-slate-100">
                <div>
                  <span
                    className="inline-block px-2 py-0.5 rounded-md text-[11px] font-semibold mb-1.5"
                    style={{
                      backgroundColor:
                        CATEGORY_META[selectedDevice.category].bgSoft,
                      color: CATEGORY_META[selectedDevice.category].color,
                    }}
                  >
                    {CATEGORY_META[selectedDevice.category].label}
                  </span>
                  <div className="text-xs text-slate-500">
                    {selectedDevice.specs.brand} · {selectedDevice.specs.modelName}{' '}
                    ·{' '}
                    <span className="font-semibold tabular-nums text-slate-800">
                      ¥{selectedDevice.specs.priceCny}
                    </span>
                  </div>
                </div>
                <button
                  onClick={() => deleteDevice(selectedDevice.id)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer transition"
                  title="删除设备"
                  aria-label="删除设备"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              {/* 基础名称 */}
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-700">
                  设备名称
                </label>
                <input
                  value={selectedDevice.name}
                  onChange={(e) =>
                    updateDevice(selectedDevice.id, { name: e.target.value })
                  }
                  className="w-full h-9 px-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-900 outline-none focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 transition"
                />
              </div>

              {/* 空间定位 */}
              <div className="space-y-2.5 pt-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-800">
                    空间坐标 (mm)
                  </span>
                  <span className="text-[11px] font-medium text-blue-600 bg-blue-50 px-2 py-0.5 rounded-md">
                    {selectedDevice.roomName ?? '全屋'}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(['X 轴', 'Y 轴', '高度 Z'] as const).map((axis, idx) => (
                    <div key={axis}>
                      <div className="text-[11px] text-slate-500 mb-1">
                        {axis}
                      </div>
                      <input
                        type="number"
                        step={50}
                        value={selectedDevice.position[idx]}
                        onChange={(e) => {
                          const val = Number(e.target.value) || 0;
                          const next = [...selectedDevice.position] as [
                            number,
                            number,
                            number,
                          ];
                          next[idx] = val;
                          updateDevice(selectedDevice.id, { position: next });
                        }}
                        className="w-full h-8 px-2 rounded-lg bg-slate-50 border border-slate-200 text-xs tabular-nums text-slate-900 outline-none focus:bg-white focus:border-blue-500"
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* 路由器 / 网关发射参数 */}
              {(selectedDevice.category === 'wifi_router' ||
                selectedDevice.category === 'hub_gateway') && (
                <div className="space-y-2.5 pt-3 border-t border-slate-100">
                  <div className="flex justify-between items-center text-xs">
                    <span className="font-semibold text-slate-800">
                      发射功率 (Tx Power)
                    </span>
                    <span className="tabular-nums font-semibold text-blue-600">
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
                    className="w-full"
                  />
                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    拖动路由器位置可实时查看承重剪力墙对 5GHz 信号的衰减影响。
                  </p>
                </div>
              )}

              {/* 传感器 / 摄像头参数 */}
              {isSensorDevice(selectedDevice) &&
                (() => {
                  const fov = sensorResults[selectedDevice.id];
                  return (
                    <div className="space-y-4 pt-3 border-t border-slate-100">
                      <div className="space-y-1.5">
                        <div className="flex justify-between text-xs">
                          <span className="font-medium text-slate-700">
                            水平朝向角度
                          </span>
                          <span className="tabular-nums font-semibold text-slate-900">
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
                          className="w-full"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex justify-between text-xs">
                          <span className="font-medium text-slate-700">
                            有效探测距离
                          </span>
                          <span className="tabular-nums font-semibold text-slate-900">
                            {(
                              (selectedDevice.specs.maxRangeMm ?? 5000) / 1000
                            ).toFixed(1)}{' '}
                            m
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
                          className="w-full"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex justify-between text-xs">
                          <span className="font-medium text-slate-700">
                            水平视场角 (FOV)
                          </span>
                          <span className="tabular-nums font-semibold text-slate-900">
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
                          className="w-full"
                        />
                      </div>

                      {fov && fov.bleedRooms.length > 0 && (
                        <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
                          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                          <div className="leading-relaxed">
                            <b>跨区误触预警</b>：探测波束穿门扫入「
                            {fov.bleedRooms.join('、')}」，建议旋转角度或缩短探测半径。
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })()}

              {/* 照明参数 */}
              {selectedDevice.category === 'smart_light' && (
                <div className="space-y-4 pt-3 border-t border-slate-100">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-800">
                      灯具电源
                    </span>
                    <button
                      onClick={() =>
                        updateDeviceSpecs(selectedDevice.id, {
                          isOn: !selectedDevice.specs.isOn,
                        })
                      }
                      className={`px-3 py-1 rounded-full text-xs font-medium cursor-pointer transition ${
                        selectedDevice.specs.isOn
                          ? 'bg-blue-600 text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {selectedDevice.specs.isOn ? '开启' : '关闭'}
                    </button>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium text-slate-700">亮度</span>
                      <span className="tabular-nums font-semibold text-slate-900">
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
                      className="w-full"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs items-center">
                      <span className="font-medium text-slate-700">色温</span>
                      <span className="flex items-center gap-1.5 tabular-nums font-semibold text-slate-900">
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-slate-300"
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
                      className="w-full"
                    />
                  </div>
                </div>
              )}

              {/* 电动窗帘参数 */}
              {selectedDevice.category === 'smart_curtain' && (
                <div className="space-y-4 pt-3 border-t border-slate-100">
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium text-slate-700">
                        窗帘开合比例
                      </span>
                      <span className="tabular-nums font-semibold text-slate-900">
                        {Math.round(
                          (selectedDevice.specs.curtainOpenRatio ?? 0.7) * 100
                        )}
                        %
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
                      className="w-full"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium text-slate-700">
                        滑轨长度
                      </span>
                      <span className="tabular-nums font-semibold text-slate-900">
                        {(
                          (selectedDevice.specs.curtainWidthMm ?? 3000) / 1000
                        ).toFixed(1)}{' '}
                        m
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
                      className="w-full"
                    />
                  </div>
                </div>
              )}
            </>
          ) : selectedWall ? (
            <div className="space-y-5">
              <div className="flex items-start justify-between pb-3 border-b border-slate-100">
                <div>
                  <div className="text-sm font-semibold text-slate-900">
                    墙体结构属性
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    修改材质将实时重新计算 Wi-Fi 穿墙损耗
                  </div>
                </div>
                <button
                  onClick={() => deleteWall(selectedWall.id)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                  title="删除墙体"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-semibold text-slate-800">
                  墙体材质（5GHz 射频衰减）
                </label>
                <div className="space-y-1.5">
                  {(Object.keys(WALL_MATERIALS) as WallMaterial[]).map(
                    (matKey) => {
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
                          className={`w-full px-3 py-2.5 rounded-xl border text-left flex items-center justify-between cursor-pointer transition ${
                            active
                              ? 'bg-blue-50 border-blue-500 text-blue-800'
                              : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <span className="text-xs font-medium">{m.label}</span>
                          <span className="text-xs tabular-nums text-slate-500">
                            -{m.attenuation5G} dB
                          </span>
                        </button>
                      );
                    }
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100">
                <div>
                  <label className="text-xs text-slate-600">墙厚 (mm)</label>
                  <input
                    type="number"
                    step={20}
                    value={selectedWall.thickness}
                    onChange={(e) =>
                      updateWall(selectedWall.id, {
                        thickness: Math.max(40, Number(e.target.value) || 120),
                      })
                    }
                    className="mt-1 w-full h-8 px-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs tabular-nums text-slate-900"
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-600">层高 (mm)</label>
                  <input
                    type="number"
                    step={100}
                    value={selectedWall.height}
                    onChange={(e) =>
                      updateWall(selectedWall.id, {
                        height: Math.max(1000, Number(e.target.value) || 2800),
                      })
                    }
                    className="mt-1 w-full h-8 px-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs tabular-nums text-slate-900"
                  />
                </div>
              </div>
            </div>
          ) : (
            <div className="py-12 px-4 text-center flex flex-col items-center">
              <div className="w-10 h-10 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mb-3">
                <MousePointerClick className="w-5 h-5" />
              </div>
              <div className="text-xs font-semibold text-slate-800">
                选中画布中的设备或墙体
              </div>
              <p className="mt-1.5 text-xs text-slate-500 leading-relaxed">
                可直接拖动路由器调整 5G 覆盖，旋转毫米波雷达避开邻屋误触，或点击承重墙修改材质衰减。
              </p>
            </div>
          )}
        </div>
      )}

      {/* === TAB 2: 水电与仿真避坑诊断 === */}
      {rightTab === 'wiring' && (
        <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5">
          {wiringChecks.length === 0 ? (
            <div className="py-12 text-center text-emerald-700 flex flex-col items-center gap-2">
              <CheckCircle2 className="w-8 h-8 text-emerald-500" />
              <span className="text-xs font-medium">
                当前全屋方案未发现水电或信号隐患
              </span>
            </div>
          ) : (
            wiringChecks.map((item) => {
              const style =
                item.severity === 'critical'
                  ? 'bg-rose-50 border-rose-200 text-rose-950'
                  : item.severity === 'warning'
                  ? 'bg-amber-50 border-amber-200 text-amber-950'
                  : 'bg-slate-50 border-slate-200 text-slate-800';
              return (
                <div
                  key={item.id}
                  onClick={() => {
                    if (item.deviceId) selectDevice(item.deviceId);
                  }}
                  className={`p-3 rounded-xl border ${style} ${
                    item.deviceId
                      ? 'cursor-pointer hover:shadow-xs transition'
                      : ''
                  }`}
                >
                  <div className="flex items-start gap-2">
                    {item.severity === 'info' ? (
                      <Info className="w-4 h-4 shrink-0 mt-0.5 text-blue-600" />
                    ) : (
                      <AlertTriangle
                        className={`w-4 h-4 shrink-0 mt-0.5 ${
                          item.severity === 'critical'
                            ? 'text-rose-600'
                            : 'text-amber-600'
                        }`}
                      />
                    )}
                    <div className="min-w-0">
                      <div className="text-xs font-semibold leading-snug">
                        {item.title}
                      </div>
                      <p className="mt-1 text-[11px] leading-relaxed opacity-85">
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

      {/* === TAB 3: BOM 清单与预算 === */}
      {rightTab === 'bom' && (
        <div className="flex-1 flex flex-col overflow-hidden">
          <div className="p-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
            <div>
              <div className="text-[11px] text-slate-500">
                预估硬件总预算（{project.devices.length} 台）
              </div>
              <div className="text-xl font-bold tabular-nums text-slate-900 mt-0.5">
                ¥ {totalBudget.toLocaleString()}
              </div>
            </div>
            <button
              onClick={handleExportBomCsv}
              className="h-8 px-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer transition"
            >
              <Download className="w-3.5 h-3.5" />
              导出 CSV
            </button>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-100 px-2 py-1">
            {project.devices.map((dev) => {
              const meta = CATEGORY_META[dev.category];
              return (
                <div
                  key={dev.id}
                  onClick={() => selectDevice(dev.id)}
                  className="px-2.5 py-2.5 rounded-lg hover:bg-slate-50 cursor-pointer flex items-center justify-between gap-2 transition"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-slate-900 truncate">
                      {dev.name}
                    </div>
                    <div className="text-[11px] text-slate-500 flex items-center gap-1.5 mt-0.5">
                      <span
                        className="font-medium"
                        style={{ color: meta.color }}
                      >
                        {meta.short}
                      </span>
                      <span className="text-slate-300">·</span>
                      <span>{dev.roomName ?? '全屋'}</span>
                      <span className="text-slate-300">·</span>
                      <span className="truncate">{dev.specs.modelName}</span>
                    </div>
                  </div>
                  <div className="text-xs font-semibold tabular-nums text-slate-800 shrink-0">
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
