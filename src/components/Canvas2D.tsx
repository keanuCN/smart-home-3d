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

  const [calibStart, setCalibStart] = useState<[number, number] | null>(null);
  const [calibEnd, setCalibEnd] = useState<[number, number] | null>(null);
  const [calibInputMm, setCalibInputMm] = useState('9690');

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

  const pad = 1300;
  const vbW = (project.totalWidthMm + pad * 2) / zoom;
  const vbH = (project.totalDepthMm + pad * 2) / zoom;
  const vbX = -pad + (project.totalWidthMm + pad * 2 - vbW) / 2 - pan[0];
  const vbY = -pad + (project.totalDepthMm + pad * 2 - vbH) / 2 - pan[1];

  const clientToWorld = (clientX: number, clientY: number): [number, number] => {
    const svg = svgRef.current;
    if (!svg) return [0, 0];
    const rect = svg.getBoundingClientRect();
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

  const snapPoint = (
    raw: [number, number],
    origin: [number, number] | null
  ): [number, number] => {
    let [x, y] = raw;
    for (const w of project.walls) {
      for (const pt of [w.start, w.end]) {
        if (Math.hypot(x - pt[0], y - pt[1]) < 220) {
          return [pt[0], pt[1]];
        }
      }
    }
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
          setDrawStart(snapped);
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
    <div className="relative w-full h-full bg-[#F8FAFC] overflow-hidden">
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
            id="grid-500-light"
            width="500"
            height="500"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M 500 0 L 0 0 0 500"
              fill="none"
              stroke="#EEF2F6"
              strokeWidth="12"
            />
          </pattern>
          <pattern
            id="grid-2000-light"
            width="2000"
            height="2000"
            patternUnits="userSpaceOnUse"
          >
            <rect width="2000" height="2000" fill="url(#grid-500-light)" />
            <path
              d="M 2000 0 L 0 0 0 2000"
              fill="none"
              stroke="#E2E8F0"
              strokeWidth="20"
            />
          </pattern>
        </defs>

        {/* 建筑制图纸网格背景 */}
        <rect
          x={-15000}
          y={-15000}
          width={40000}
          height={40000}
          fill="url(#grid-2000-light)"
        />

        {/* 上传的原始户型底图（支持随东/西户镜像同步翻转） */}
        {project.underlay.imageUrl &&
          project.underlay.visible &&
          (() => {
            const u = project.underlay;
            const cx = u.offsetXMm + u.widthMm / 2;
            const cy = u.offsetYMm + u.heightMm / 2;
            const sx = u.flipX ? -1 : 1;
            const sy = u.flipY ? -1 : 1;
            const transform =
              u.flipX || u.flipY
                ? `translate(${cx}, ${cy}) scale(${sx}, ${sy}) translate(${-cx}, ${-cy})`
                : undefined;
            return (
              <image
                href={u.imageUrl ?? undefined}
                x={u.offsetXMm}
                y={u.offsetYMm}
                width={u.widthMm}
                height={u.heightMm}
                opacity={u.opacity}
                transform={transform}
                preserveAspectRatio="none"
                style={{ pointerEvents: 'none' }}
              />
            );
          })()}

        {/* 房间浅色建筑平面块 */}
        {project.rooms.map((room) => (
          <polygon
            key={room.id}
            points={room.polygon.map((p) => `${p[0]},${p[1]}`).join(' ')}
            fill={room.floorColor ?? '#F3EFE8'}
            fillOpacity={project.underlay.visible ? 0.35 : 0.85}
            stroke="#CBD5E1"
            strokeWidth={18}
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
            opacity={0.62}
            preserveAspectRatio="none"
            style={{ pointerEvents: 'none' }}
          />
        )}

        {/* 2D 传感器覆盖视场 */}
        {showSensorFov &&
          project.devices.filter(isSensorDevice).map((dev) => {
            const fov = sensorResults[dev.id];
            if (!fov || fov.polygon.length < 3) return null;
            const hasBleed = fov.bleedRooms.length > 0;
            const triggered = fov.avatarDetected;
            const strokeColor = triggered
              ? '#2563EB'
              : hasBleed
              ? '#D97706'
              : '#059669';
            return (
              <polygon
                key={dev.id}
                points={fov.polygon.map((p) => `${p[0]},${p[1]}`).join(' ')}
                fill={strokeColor}
                fillOpacity={triggered ? 0.28 : 0.16}
                stroke={strokeColor}
                strokeWidth={26}
                strokeDasharray={hasBleed ? '90 50' : undefined}
                style={{ pointerEvents: 'none' }}
              />
            );
          })}

        {/* 墙体渲染（深炭黑实心=承重墙，双线浅白内芯=轻体墙） */}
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
                stroke={isSelected ? '#2563EB' : mat.color2D}
                strokeWidth={w.thickness}
                strokeLinecap="square"
                className="cursor-pointer"
                onPointerDown={(e) => {
                  if (activeTool !== 'select') return;
                  e.stopPropagation();
                  selectWall(w.id);
                }}
              />
              {w.material === 'drywall' && !isSelected && (
                <line
                  x1={w.start[0]}
                  y1={w.start[1]}
                  x2={w.end[0]}
                  y2={w.end[1]}
                  stroke="#FFFFFF"
                  strokeWidth={Math.max(36, w.thickness - 52)}
                  style={{ pointerEvents: 'none' }}
                />
              )}
              {w.material === 'glass' && (
                <line
                  x1={w.start[0]}
                  y1={w.start[1]}
                  x2={w.end[0]}
                  y2={w.end[1]}
                  stroke="#0284C7"
                  strokeWidth={55}
                  strokeDasharray="120 60"
                  style={{ pointerEvents: 'none' }}
                />
              )}
            </g>
          );
        })}

        {/* 门窗开口 */}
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
              stroke={op.type === 'door' ? '#D97706' : '#0284C7'}
              strokeWidth={wall.thickness + 24}
              strokeOpacity={0.85}
              style={{ pointerEvents: 'none' }}
            />
          );
        })}

        {/* 房间标注 */}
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
                fill="#334155"
                stroke="#FFFFFF"
                strokeWidth={55}
                paintOrder="stroke"
                fontSize={220}
                fontWeight={600}
                style={{ pointerEvents: 'none' }}
              >
                {room.name}
              </text>
            );
          })}

        {/* 毫米工程尺寸标尺 */}
        <g style={{ pointerEvents: 'none' }}>
          <line
            x1={0}
            y1={-460}
            x2={project.totalWidthMm}
            y2={-460}
            stroke="#94A3B8"
            strokeWidth={20}
          />
          <text
            x={project.totalWidthMm / 2}
            y={-650}
            textAnchor="middle"
            fill="#475569"
            fontSize={220}
            fontWeight={500}
          >
            {project.totalWidthMm} mm ({(project.totalWidthMm / 1000).toFixed(2)}m)
          </text>
          <line
            x1={-460}
            y1={0}
            x2={-460}
            y2={project.totalDepthMm}
            stroke="#94A3B8"
            strokeWidth={20}
          />
          <text
            x={-680}
            y={project.totalDepthMm / 2}
            textAnchor="middle"
            fill="#475569"
            fontSize={220}
            fontWeight={500}
            transform={`rotate(-90, -680, ${project.totalDepthMm / 2})`}
          >
            {project.totalDepthMm} mm ({(project.totalDepthMm / 1000).toFixed(2)}m)
          </text>
        </g>

        {/* 智能设备点位（清爽白芯 + 语义彩环） */}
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
                  stroke="#2563EB"
                  strokeWidth={34}
                  strokeDasharray="80 50"
                />
              )}
              <circle
                r={185}
                fill={triggered ? '#2563EB' : '#FFFFFF'}
                stroke={meta.color}
                strokeWidth={46}
              />
              {isSensorDevice(dev) && (
                <line
                  x1={0}
                  y1={0}
                  x2={Math.cos(rad) * 370}
                  y2={Math.sin(rad) * 370}
                  stroke={meta.color}
                  strokeWidth={40}
                  strokeLinecap="round"
                />
              )}
              <text
                y={355}
                textAnchor="middle"
                fill={isSelected ? '#1D4ED8' : '#0F172A'}
                stroke="#FFFFFF"
                strokeWidth={55}
                paintOrder="stroke"
                fontSize={165}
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
            <circle
              r={240}
              fill="#2563EB"
              fillOpacity={0.22}
              stroke="#2563EB"
              strokeWidth={34}
            />
            <circle r={95} fill="#2563EB" />
          </g>
        )}

        {/* 画墙预览 */}
        {activeTool === 'draw_wall' && drawStart && hoverPos && (
          <g style={{ pointerEvents: 'none' }}>
            <line
              x1={drawStart[0]}
              y1={drawStart[1]}
              x2={hoverPos[0]}
              y2={hoverPos[1]}
              stroke="#2563EB"
              strokeWidth={WALL_MATERIALS[drawingWallMaterial].defaultThickness}
              strokeOpacity={0.75}
              strokeDasharray="120 60"
            />
            <text
              x={(drawStart[0] + hoverPos[0]) / 2}
              y={(drawStart[1] + hoverPos[1]) / 2 - 180}
              textAnchor="middle"
              fill="#1D4ED8"
              stroke="#FFFFFF"
              strokeWidth={55}
              paintOrder="stroke"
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
        {activeTool === 'calibrate_scale' &&
          calibStart &&
          (calibEnd || hoverPos) &&
          (() => {
            const end = calibEnd ?? hoverPos!;
            return (
              <g style={{ pointerEvents: 'none' }}>
                <line
                  x1={calibStart[0]}
                  y1={calibStart[1]}
                  x2={end[0]}
                  y2={end[1]}
                  stroke="#D97706"
                  strokeWidth={55}
                />
                <circle cx={calibStart[0]} cy={calibStart[1]} r={110} fill="#D97706" />
                <circle cx={end[0]} cy={end[1]} r={110} fill="#D97706" />
              </g>
            );
          })()}
      </svg>

      {/* 比例尺校准浮条 */}
      {activeTool === 'calibrate_scale' && calibStart && calibEnd && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 bg-white border border-slate-200 rounded-2xl px-4 py-3 shadow-lg flex items-center gap-3 z-20">
          <span className="text-xs text-slate-700 font-medium">
            该线段真实长度 (mm):
          </span>
          <input
            type="number"
            value={calibInputMm}
            onChange={(e) => setCalibInputMm(e.target.value)}
            className="w-24 h-8 px-2.5 text-xs tabular-nums rounded-lg bg-slate-50 border border-slate-200 text-slate-900"
          />
          <button
            onClick={applyScaleCalibration}
            className="h-8 px-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium cursor-pointer"
          >
            应用缩放
          </button>
          <button
            onClick={() => {
              setCalibStart(null);
              setCalibEnd(null);
            }}
            className="text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
          >
            重选
          </button>
        </div>
      )}

      {/* 左上角 2D 提示与视角重置 */}
      <div className="absolute top-3.5 left-3.5 flex items-center gap-2 z-10">
        <div className="px-3 py-1.5 rounded-xl bg-white/90 backdrop-blur-md border border-slate-200/80 shadow-[0_2px_10px_rgba(15,23,42,0.05)] text-[11px] text-slate-600">
          {activeTool === 'draw_wall' ? (
            <span className="text-blue-700 font-medium">
              画墙模式（{WALL_MATERIALS[drawingWallMaterial].shortLabel}）：依次点击拐点自动吸附，ESC 结束
            </span>
          ) : activeTool === 'calibrate_scale' ? (
            <span className="text-amber-700 font-medium">
              比例尺校准：依次点击底图上已知长度墙体的两端
            </span>
          ) : (
            <span>
              滚轮缩放 · Alt+拖动平移 ·{' '}
              <span className="font-medium text-slate-900">拖动设备实时更新热力图</span>
            </span>
          )}
        </div>
        <button
          onClick={() => {
            setZoom(1);
            setPan([0, 0]);
          }}
          className="px-2.5 py-1.5 rounded-xl bg-white/90 hover:bg-white border border-slate-200/80 shadow-[0_2px_10px_rgba(15,23,42,0.05)] text-[11px] font-medium text-slate-700 cursor-pointer transition"
        >
          重置视角
        </button>
      </div>
    </div>
  );
};
