import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useProjectStore } from '../store/useProjectStore';
import { WALL_MATERIALS, Wall } from '../types/floorplan';
import { WifiGridResult } from '../engine/wifiSimulation';
import { SensorFovResult, isSensorDevice } from '../engine/sensorSimulation';
import { CATEGORY_META } from '../data/deviceCatalog';

interface Canvas2DProps {
  wifiResult: WifiGridResult;
  sensorResults: Record<string, SensorFovResult>;
}

export const Canvas2D: React.FC<Canvas2DProps> = ({
  wifiResult,
  sensorResults,
}) => {
  const {
    project,
    activeTool,
    placingCatalogItem,
    drawingWallMaterial,
    selectedDeviceId,
    selectedWallId,
    selectDevice,
    selectWall,
    addDeviceAt,
    updateDevice,
    addWall,
    setActiveTool,
    updateUnderlay,
    showWifiHeatmap,
    showSensorFov,
    showRoomLabels,
    avatarEnabled,
    avatarPosition,
    setAvatarPosition,
  } = useProjectStore();

  const svgRef = useRef<SVGSVGElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState<[number, number]>([0, 0]);
  const [isPanning, setIsPanning] = useState(false);
  const panStartRef = useRef<[number, number, number, number]>([0, 0, 0, 0]);

  const [draggingDeviceId, setDraggingDeviceId] = useState<string | null>(null);
  const [drawStart, setDrawStart] = useState<[number, number] | null>(null);
  const [hoverPos, setHoverPos] = useState<[number, number] | null>(null);

  // Scale calibration state
  const [calibStart, setCalibStart] = useState<[number, number] | null>(null);
  const [calibEnd, setCalibEnd] = useState<[number, number] | null>(null);
  const [calibInputMm, setCalibInputMm] = useState('9690');

  // 将 Wi-Fi 热力图 RGBA 转为 dataURL 贴到 SVG Image 上（快速且清晰）
  const heatmapDataUrl = useMemo(() => {
    if (!showWifiHeatmap || wifiResult.stats.emitterCount === 0) return null;
    const canvas = document.createElement('canvas');
    canvas.width = wifiResult.cols;
    canvas.height = wifiResult.rows;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    const imgData = new ImageData(
      new Uint8ClampedArray(wifiResult.rgba),
      wifiResult.cols,
      wifiResult.rows
    );
    ctx.putImageData(imgData, 0, 0);
    return canvas.toDataURL();
  }, [showWifiHeatmap, wifiResult]);

  // ESC 取消当前画墙或放置模式
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDrawStart(null);
        setCalibStart(null);
        setCalibEnd(null);
        setActiveTool('select');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setActiveTool]);

  const pad = 1200;
  const vbW = (project.totalWidthMm + pad * 2) / zoom;
  const vbH = (project.totalDepthMm + pad * 2) / zoom;
  const vbX = -pad + (project.totalWidthMm + pad * 2 - vbW) / 2 - pan[0];
  const vbY = -pad + (project.totalDepthMm + pad * 2 - vbH) / 2 - pan[1];

  const clientToWorld = (clientX: number, clientY: number): [number, number] => {
    const svg = svgRef.current;
    if (!svg) return [0, 0];
    const rect = svg.getBoundingClientRect();
    // Account for preserveAspectRatio="xMidYMid meet"
    const scaleX = rect.width / vbW;
    const scaleY = rect.height / vbH;
    const scale = Math.min(scaleX, scaleY);
    const renderedW = vbW * scale;
    const renderedH = vbH * scale;
    const offsetX = (rect.width - renderedW) / 2;
    const offsetY = (rect.height - renderedH) / 2;
    const wx = vbX + (clientX - rect.left - offsetX) / scale;
    const wy = vbY + (clientY - rect.top - offsetY) / scale;
    return [Math.round(wx), Math.round(wy)];
  };

  /** 画墙正交吸附与端点吸附（误差 < 220mm 自动吸合已有墙端点） */
  const snapPoint = (
    raw: [number, number],
    origin: [number, number] | null
  ): [number, number] => {
    let [x, y] = raw;
    // Snap to existing wall endpoints
    for (const w of project.walls) {
      for (const pt of [w.start, w.end]) {
        if (Math.hypot(x - pt[0], y - pt[1]) < 220) {
          return [pt[0], pt[1]];
        }
      }
    }
    // Orthogonal snap relative to origin
    if (origin) {
      const dx = Math.abs(x - origin[0]);
      const dy = Math.abs(y - origin[1]);
      if (dx < 180) x = origin[0];
      else if (dy < 180) y = origin[1];
    }
    return [Math.round(x / 10) * 10, Math.round(y / 10) * 10];
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.button === 1 || (e.button === 0 && e.altKey)) {
      setIsPanning(true);
      panStartRef.current = [e.clientX, e.clientY, pan[0], pan[1]];
      return;
    }

    const raw = clientToWorld(e.clientX, e.clientY);

    if (activeTool === 'calibrate_scale') {
      if (!calibStart || calibEnd) {
        setCalibStart(raw);
        setCalibEnd(null);
      } else {
        setCalibEnd(raw);
      }
      return;
    }

    if (activeTool === 'draw_wall') {
      const snapped = snapPoint(raw, drawStart);
      if (!drawStart) {
        setDrawStart(snapped);
      } else {
        if (Math.hypot(snapped[0] - drawStart[0], snapped[1] - drawStart[1]) > 100) {
          addWall(drawStart, snapped, drawingWallMaterial);
          setDrawStart(snapped); // 支持连续画墙，按 ESC 结束
        }
      }
      return;
    }

    if (activeTool === 'place_device' && placingCatalogItem) {
      addDeviceAt(placingCatalogItem, raw[0], raw[1]);
      return;
    }

    if (avatarEnabled) {
      setAvatarPosition(raw);
      return;
    }

    selectDevice(null);
    selectWall(null);
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (isPanning) {
      const [sx, sy, px, py] = panStartRef.current;
      const svg = svgRef.current;
      if (!svg) return;
      const rect = svg.getBoundingClientRect();
      const scale = Math.min(rect.width / vbW, rect.height / vbH);
      setPan([px + (e.clientX - sx) / scale, py + (e.clientY - sy) / scale]);
      return;
    }

    const raw = clientToWorld(e.clientX, e.clientY);
    setHoverPos(activeTool === 'draw_wall' ? snapPoint(raw, drawStart) : raw);

    if (draggingDeviceId) {
      const dev = project.devices.find((d) => d.id === draggingDeviceId);
      if (dev) {
        updateDevice(draggingDeviceId, {
          position: [raw[0], raw[1], dev.position[2]],
        });
      }
    }
  };

  const handlePointerUp = () => {
    setIsPanning(false);
    setDraggingDeviceId(null);
  };

  const handleWheel = (e: React.WheelEvent<SVGSVGElement>) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.12 : 0.89;
    setZoom((z) => Math.max(0.45, Math.min(4.5, z * factor)));
  };

  const applyScaleCalibration = () => {
    if (!calibStart || !calibEnd) return;
    const measuredMm = Math.hypot(
      calibEnd[0] - calibStart[0],
      calibEnd[1] - calibStart[1]
    );
    const targetMm = parseFloat(calibInputMm);
    if (measuredMm < 10 || !Number.isFinite(targetMm) || targetMm <= 100) return;
    const ratio = targetMm / measuredMm;
    updateUnderlay({
      widthMm: Math.round(project.underlay.widthMm * ratio),
      heightMm: Math.round(project.underlay.heightMm * ratio),
    });
    setCalibStart(null);
    setCalibEnd(null);
    setActiveTool('draw_wall');
  };

  return (
    <div className="relative w-full h-full bg-slate-950 overflow-hidden">
      <svg
        ref={svgRef}
        className={`w-full h-full ${
          activeTool === 'draw_wall' || activeTool === 'calibrate_scale'
            ? 'cursor-crosshair'
            : isPanning
            ? 'cursor-grabbing'
            : 'cursor-default'
        }`}
        viewBox={`${vbX} ${vbY} ${vbW} ${vbH}`}
        preserveAspectRatio="xMidYMid meet"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onWheel={handleWheel}
      >
        <defs>
          <pattern
            id="grid-500"
            width="500"
            height="500"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M 500 0 L 0 0 0 500"
              fill="none"
              stroke="#1e293b"
              strokeWidth="12"
            />
          </pattern>
          <pattern
            id="grid-2000"
            width="2000"
            height="2000"
            patternUnits="userSpaceOnUse"
          >
            <rect width="2000" height="2000" fill="url(#grid-500)" />
            <path
              d="M 2000 0 L 0 0 0 2000"
              fill="none"
              stroke="#334155"
              strokeWidth="22"
            />
          </pattern>
        </defs>

        {/* 背景网格 */}
        <rect
          x={-15000}
          y={-15000}
          width={40000}
          height={40000}
          fill="url(#grid-2000)"
        />

        {/* 上传的原始户型底图（半透明垫底便于 30 秒微调与描图） */}
        {project.underlay.imageUrl && project.underlay.visible && (
          <image
            href={project.underlay.imageUrl}
            x={project.underlay.offsetXMm}
            y={project.underlay.offsetYMm}
            width={project.underlay.widthMm}
            height={project.underlay.heightMm}
            opacity={project.underlay.opacity}
            preserveAspectRatio="none"
            style={{ pointerEvents: 'none' }}
          />
        )}

        {/* 房间地板色块 */}
        {project.rooms.map((room) => (
          <polygon
            key={room.id}
            points={room.polygon.map((p) => `${p[0]},${p[1]}`).join(' ')}
            fill={room.floorColor ?? '#1e293b'}
            fillOpacity={project.underlay.visible ? 0.35 : 0.72}
            stroke="#334155"
            strokeWidth={20}
          />
        ))}

        {/* 2D Wi-Fi 热力图 */}
        {heatmapDataUrl && (
          <image
            href={heatmapDataUrl}
            x={wifiResult.minX}
            y={wifiResult.minY}
            width={wifiResult.widthMm}
            height={wifiResult.depthMm}
            opacity={0.78}
            preserveAspectRatio="none"
            style={{ pointerEvents: 'none' }}
          />
        )}

        {/* 2D 传感器覆盖视场（遇墙截断） */}
        {showSensorFov &&
          project.devices.filter(isSensorDevice).map((dev) => {
            const fov = sensorResults[dev.id];
            if (!fov || fov.polygon.length < 3) return null;
            const hasBleed = fov.bleedRooms.length > 0;
            const triggered = fov.avatarDetected;
            const strokeColor = triggered
              ? '#22d3ee'
              : hasBleed
              ? '#f97316'
              : '#34d399';
            return (
              <polygon
                key={dev.id}
                points={fov.polygon.map((p) => `${p[0]},${p[1]}`).join(' ')}
                fill={strokeColor}
                fillOpacity={triggered ? 0.36 : 0.2}
                stroke={strokeColor}
                strokeWidth={28}
                strokeDasharray={hasBleed ? '90 50' : undefined}
                style={{ pointerEvents: 'none' }}
              />
            );
          })}

        {/* 墙体渲染（实心粗线=承重墙，浅色细线=隔断墙） */}
        {project.walls.map((w: Wall) => {
          const mat = WALL_MATERIALS[w.material];
          const isSelected = selectedWallId === w.id;
          return (
            <g key={w.id}>
              <line
                x1={w.start[0]}
                y1={w.start[1]}
                x2={w.end[0]}
                y2={w.end[1]}
                stroke={isSelected ? '#38bdf8' : mat.color2D}
                strokeWidth={w.thickness}
                strokeLinecap="square"
                className="cursor-pointer"
                onPointerDown={(e) => {
                  if (activeTool !== 'select') return;
                  e.stopPropagation();
                  selectWall(w.id);
                }}
              />
              {/* 轻体墙内芯描边区分承重墙 */}
              {w.material === 'drywall' && !isSelected && (
                <line
                  x1={w.start[0]}
                  y1={w.start[1]}
                  x2={w.end[0]}
                  y2={w.end[1]}
                  stroke="#cbd5e1"
                  strokeWidth={Math.max(30, w.thickness - 55)}
                  style={{ pointerEvents: 'none' }}
                />
              )}
              {w.material === 'glass' && (
                <line
                  x1={w.start[0]}
                  y1={w.start[1]}
                  x2={w.end[0]}
                  y2={w.end[1]}
                  stroke="#38bdf8"
                  strokeWidth={60}
                  strokeDasharray="120 60"
                  style={{ pointerEvents: 'none' }}
                />
              )}
            </g>
          );
        })}

        {/* 门窗洞口标注 */}
        {project.openings.map((op) => {
          const wall = project.walls.find((w) => w.id === op.wallId);
          if (!wall) return null;
          const dx = wall.end[0] - wall.start[0];
          const dy = wall.end[1] - wall.start[1];
          const len = Math.max(1, Math.hypot(dx, dy));
          const ux = dx / len;
          const uy = dy / len;
          const c1x = wall.start[0] + ux * (op.offsetAlongWall - op.width / 2);
          const c1y = wall.start[1] + uy * (op.offsetAlongWall - op.width / 2);
          const c2x = wall.start[0] + ux * (op.offsetAlongWall + op.width / 2);
          const c2y = wall.start[1] + uy * (op.offsetAlongWall + op.width / 2);
          return (
            <line
              key={op.id}
              x1={c1x}
              y1={c1y}
              x2={c2x}
              y2={c2y}
              stroke={op.type === 'door' ? '#fbbf24' : '#38bdf8'}
              strokeWidth={wall.thickness + 30}
              strokeOpacity={0.85}
              style={{ pointerEvents: 'none' }}
            />
          );
        })}

        {/* 房间名称标签 */}
        {showRoomLabels &&
          project.rooms.map((room) => {
            const cx =
              room.polygon.reduce((s, p) => s + p[0], 0) / room.polygon.length;
            const cy =
              room.polygon.reduce((s, p) => s + p[1], 0) / room.polygon.length;
            return (
              <text
                key={`lbl-${room.id}`}
                x={cx}
                y={cy}
                textAnchor="middle"
                dominantBaseline="central"
                fill="#e2e8f0"
                fontSize={240}
                fontWeight={600}
                style={{ pointerEvents: 'none' }}
              >
                {room.name}
              </text>
            );
          })}

        {/* 总宽 / 总深毫米尺寸标尺 */}
        <g style={{ pointerEvents: 'none' }} opacity={0.65}>
          <line
            x1={0}
            y1={-450}
            x2={project.totalWidthMm}
            y2={-450}
            stroke="#64748b"
            strokeWidth={22}
          />
          <text
            x={project.totalWidthMm / 2}
            y={-650}
            textAnchor="middle"
            fill="#94a3b8"
            fontSize={240}
          >
            {project.totalWidthMm} mm ({(project.totalWidthMm / 1000).toFixed(2)}m)
          </text>
          <line
            x1={-450}
            y1={0}
            x2={-450}
            y2={project.totalDepthMm}
            stroke="#64748b"
            strokeWidth={22}
          />
          <text
            x={-680}
            y={project.totalDepthMm / 2}
            textAnchor="middle"
            fill="#94a3b8"
            fontSize={240}
            transform={`rotate(-90, -680, ${project.totalDepthMm / 2})`}
          >
            {project.totalDepthMm} mm ({(project.totalDepthMm / 1000).toFixed(2)}m)
          </text>
        </g>

        {/* 智能设备点位（可拖拽） */}
        {project.devices.map((dev) => {
          const [x, y] = dev.position;
          const meta = CATEGORY_META[dev.category];
          const isSelected = selectedDeviceId === dev.id;
          const triggered = Boolean(sensorResults[dev.id]?.avatarDetected);
          const rad = (dev.rotationDeg * Math.PI) / 180;
          return (
            <g
              key={dev.id}
              transform={`translate(${x}, ${y})`}
              className="cursor-grab active:cursor-grabbing"
              onPointerDown={(e) => {
                if (activeTool !== 'select') return;
                e.stopPropagation();
                selectDevice(dev.id);
                setDraggingDeviceId(dev.id);
              }}
            >
              {isSelected && (
                <circle
                  r={300}
                  fill="none"
                  stroke="#38bdf8"
                  strokeWidth={36}
                  strokeDasharray="80 50"
                />
              )}
              <circle
                r={190}
                fill={triggered ? '#06b6d4' : '#0f172a'}
                stroke={meta.color}
                strokeWidth={45}
              />
              {/* 方向指针（传感器/摄像头） */}
              {isSensorDevice(dev) && (
                <line
                  x1={0}
                  y1={0}
                  x2={Math.cos(rad) * 380}
                  y2={Math.sin(rad) * 380}
                  stroke={meta.color}
                  strokeWidth={42}
                  strokeLinecap="round"
                />
              )}
              <text
                y={355}
                textAnchor="middle"
                fill={isSelected ? '#38bdf8' : '#f8fafc'}
                stroke="#020617"
                strokeWidth={45}
                paintOrder="stroke"
                fontSize={170}
                fontWeight={600}
                style={{ pointerEvents: 'none' }}
              >
                {dev.name}
              </text>
            </g>
          );
        })}

        {/* 虚拟测试人员 */}
        {avatarEnabled && (
          <g transform={`translate(${avatarPosition[0]}, ${avatarPosition[1]})`}>
            <circle r={240} fill="#06b6d4" fillOpacity={0.28} stroke="#22d3ee" strokeWidth={36} />
            <circle r={95} fill="#22d3ee" />
          </g>
        )}

        {/* 正在绘制的墙体实时预览 */}
        {activeTool === 'draw_wall' && drawStart && hoverPos && (
          <g style={{ pointerEvents: 'none' }}>
            <line
              x1={drawStart[0]}
              y1={drawStart[1]}
              x2={hoverPos[0]}
              y2={hoverPos[1]}
              stroke="#38bdf8"
              strokeWidth={WALL_MATERIALS[drawingWallMaterial].defaultThickness}
              strokeOpacity={0.75}
              strokeDasharray="120 60"
            />
            <text
              x={(drawStart[0] + hoverPos[0]) / 2}
              y={(drawStart[1] + hoverPos[1]) / 2 - 180}
              textAnchor="middle"
              fill="#38bdf8"
              fontSize={220}
              fontWeight={700}
            >
              {Math.round(
                Math.hypot(hoverPos[0] - drawStart[0], hoverPos[1] - drawStart[1])
              )}{' '}
              mm
            </text>
          </g>
        )}

        {/* 比例尺校准线 */}
        {activeTool === 'calibrate_scale' && calibStart && (calibEnd || hoverPos) && (() => {
          const end = calibEnd ?? hoverPos!;
          return (
            <g style={{ pointerEvents: 'none' }}>
              <line
                x1={calibStart[0]}
                y1={calibStart[1]}
                x2={end[0]}
                y2={end[1]}
                stroke="#f59e0b"
                strokeWidth={55}
              />
              <circle cx={calibStart[0]} cy={calibStart[1]} r={110} fill="#f59e0b" />
              <circle cx={end[0]} cy={end[1]} r={110} fill="#f59e0b" />
            </g>
          );
        })()}
      </svg>

      {/* 比例尺校准弹窗 */}
      {activeTool === 'calibrate_scale' && calibStart && calibEnd && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 bg-slate-900/95 border border-amber-500/60 rounded-xl p-3.5 shadow-2xl flex items-center gap-3">
          <span className="text-xs text-amber-200 font-medium">
            该线段真实长度 (mm):
          </span>
          <input
            type="number"
            value={calibInputMm}
            onChange={(e) => setCalibInputMm(e.target.value)}
            className="w-24 px-2 py-1 text-xs rounded bg-slate-950 border border-slate-700 text-slate-100"
          />
          <button
            onClick={applyScaleCalibration}
            className="px-3 py-1 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer"
          >
            应用比例缩放
          </button>
          <button
            onClick={() => {
              setCalibStart(null);
              setCalibEnd(null);
            }}
            className="text-xs text-slate-400 hover:text-slate-200 cursor-pointer"
          >
            重选
          </button>
        </div>
      )}

      {/* 左下角 2D 快捷操作提示 */}
      <div className="absolute bottom-3 left-3 flex items-center gap-3 text-[11px] text-slate-300 bg-slate-900/85 border border-slate-700/70 backdrop-blur-md px-3 py-1.5 rounded-lg">
        {activeTool === 'draw_wall' ? (
          <span className="text-sky-300 font-medium">
            画墙模式（{WALL_MATERIALS[drawingWallMaterial].shortLabel}）：依次点击起点/拐点自动正交吸附，按 ESC 结束
          </span>
        ) : activeTool === 'calibrate_scale' ? (
          <span className="text-amber-300 font-medium">
            比例尺校准：在底图上依次点击一面已知长度墙体的两端
          </span>
        ) : (
          <span>
            滚轮缩放 · Alt+左键/中键平移 · <b>拖动设备实时更新 2D/3D 信号图</b>
          </span>
        )}
        <button
          onClick={() => {
            setZoom(1);
            setPan([0, 0]);
          }}
          className="ml-2 px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
        >
          重置视角
        </button>
      </div>
    </div>
  );
};
