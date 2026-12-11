import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, ThreeEvent, useFrame } from '@react-three/fiber';
import { ContactShadows, Grid, Html, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { useProjectStore } from '../store/useProjectStore';
import {
  Opening,
  Room,
  SmartDevice,
  WALL_MATERIALS,
  Wall,
} from '../types/floorplan';
import {
  decomposeWallWithOpenings,
  kelvinToHex,
  wallLength,
} from '../engine/geometry';
import { WifiGridResult } from '../engine/wifiSimulation';
import { SensorFovResult, isSensorDevice } from '../engine/sensorSimulation';
import { CATEGORY_META } from '../data/deviceCatalog';

const S = 0.001; // mm -> meters

interface Scene3DProps {
  wifiResult: WifiGridResult;
  sensorResults: Record<string, SensorFovResult>;
}

/** 房间地板 */
const RoomFloorMesh: React.FC<{ room: Room; showLabel: boolean }> = ({
  room,
  showLabel,
}) => {
  const { geometry, center } = useMemo(() => {
    const shape = new THREE.Shape();
    let cx = 0,
      cy = 0;
    room.polygon.forEach(([x, y], idx) => {
      // Shape is in XY, rotated -PI/2 around X so shape +Y maps to -Z, hence use -y
      if (idx === 0) shape.moveTo(x * S, -y * S);
      else shape.lineTo(x * S, -y * S);
      cx += x;
      cy += y;
    });
    shape.closePath();
    const geom = new THREE.ShapeGeometry(shape);
    geom.rotateX(-Math.PI / 2);
    const n = Math.max(1, room.polygon.length);
    return { geometry: geom, center: [cx / n, cy / n] as [number, number] };
  }, [room.polygon]);

  useEffect(() => () => geometry.dispose(), [geometry]);

  return (
    <group>
      <mesh geometry={geometry} position={[0, 0.005, 0]} receiveShadow>
        <meshStandardMaterial
          color={room.floorColor ?? '#283140'}
          roughness={0.85}
          metalness={0.05}
        />
      </mesh>
      {showLabel && (
        <Html
          position={[center[0] * S, 0.14, center[1] * S]}
          center
          distanceFactor={12}
          style={{ pointerEvents: 'none' }}
        >
          <div className="px-2 py-0.5 rounded bg-slate-950/75 border border-slate-700/60 text-[11px] font-medium text-slate-200 whitespace-nowrap backdrop-blur-xs">
            {room.name}
          </div>
        </Html>
      )}
    </group>
  );
};

/** 带精准门窗开洞的 3D 墙体 */
const WallMesh3D: React.FC<{
  wall: Wall;
  openings: Opening[];
  selected: boolean;
  cutaway: boolean;
  onSelect: () => void;
}> = ({ wall, openings, selected, cutaway, onSelect }) => {
  const len = wallLength(wall);
  const angle = Math.atan2(wall.end[1] - wall.start[1], wall.end[0] - wall.start[0]);
  const matSpec = WALL_MATERIALS[wall.material];
  const segments = useMemo(
    () => decomposeWallWithOpenings(wall, openings),
    [wall, openings]
  );

  const wallOpenings = useMemo(
    () => openings.filter((o) => o.wallId === wall.id),
    [openings, wall.id]
  );

  const maxH = cutaway ? 1100 : wall.height;

  return (
    <group
      position={[wall.start[0] * S, 0, wall.start[1] * S]}
      rotation={[0, -angle, 0]}
    >
      {segments.map((seg, i) => {
        if (seg.bottomY >= maxH) return null;
        const clampedH = Math.min(seg.height, maxH - seg.bottomY);
        if (clampedH <= 10) return null;

        return (
          <mesh
            key={i}
            position={[
              seg.centerOffset * S,
              (seg.bottomY + clampedH / 2) * S,
              0,
            ]}
            castShadow
            receiveShadow
            onClick={(e) => {
              e.stopPropagation();
              onSelect();
            }}
          >
            <boxGeometry
              args={[seg.length * S, clampedH * S, wall.thickness * S]}
            />
            <meshStandardMaterial
              color={selected ? '#38bdf8' : matSpec.color3D}
              roughness={wall.material === 'glass' ? 0.15 : 0.8}
              metalness={wall.material === 'glass' ? 0.2 : 0.08}
              transparent={wall.material === 'glass' || cutaway}
              opacity={
                wall.material === 'glass'
                  ? 0.35
                  : cutaway
                  ? 0.88
                  : 1
              }
            />
          </mesh>
        );
      })}

      {/* 承重墙顶部深色结构标识带 */}
      {wall.material === 'concrete_bearing' && (
        <mesh position={[(len / 2) * S, maxH * S + 0.006, 0]}>
          <boxGeometry args={[len * S, 0.012, (wall.thickness + 10) * S]} />
          <meshBasicMaterial color={selected ? '#38bdf8' : '#1e293b'} />
        </mesh>
      )}

      {/* 门窗玻璃与框体示意 */}
      {wallOpenings.map((op) => {
        if (op.sillHeight >= maxH) return null;
        const clampedH = Math.min(op.height, maxH - op.sillHeight);
        const isGlass = op.type !== 'door';

        return (
          <group
            key={op.id}
            position={[
              op.offsetAlongWall * S,
              (op.sillHeight + clampedH / 2) * S,
              0,
            ]}
          >
            {isGlass ? (
              <mesh>
                <boxGeometry args={[op.width * S, clampedH * S, 0.04]} />
                <meshStandardMaterial
                  color="#38bdf8"
                  transparent
                  opacity={0.22}
                  roughness={0.1}
                  metalness={0.3}
                />
              </mesh>
            ) : (
              /* 半开门扇示意 */
              <group position={[(-op.width / 2) * S, 0, 0]} rotation={[0, -0.55, 0]}>
                <mesh position={[(op.width / 2) * S, 0, 0]} castShadow>
                  <boxGeometry args={[op.width * S, clampedH * S, 0.045]} />
                  <meshStandardMaterial
                    color="#785a40"
                    roughness={0.7}
                    transparent={cutaway}
                    opacity={cutaway ? 0.65 : 0.92}
                  />
                </mesh>
              </group>
            )}
          </group>
        );
      })}
    </group>
  );
};

/** Wi-Fi / Zigbee 热力图 3D 平面 */
const WifiHeatmapPlane: React.FC<{ wifiResult: WifiGridResult }> = ({
  wifiResult,
}) => {
  const texture = useMemo(() => {
    const tex = new THREE.DataTexture(
      wifiResult.rgba,
      wifiResult.cols,
      wifiResult.rows,
      THREE.RGBAFormat
    );
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearFilter;
    // Flip Y=false maps row 0 to UV v=0; in plane rotated -PI/2 around X, v=1 is -Z (top), v=0 is +Z (bottom)
    tex.flipY = true;
    tex.needsUpdate = true;
    return tex;
  }, [wifiResult]);

  useEffect(() => () => texture.dispose(), [texture]);

  if (wifiResult.stats.emitterCount === 0) return null;

  return (
    <mesh
      position={[
        (wifiResult.minX + wifiResult.widthMm / 2) * S,
        0.025,
        (wifiResult.minY + wifiResult.depthMm / 2) * S,
      ]}
      rotation={[-Math.PI / 2, 0, 0]}
    >
      <planeGeometry args={[wifiResult.widthMm * S, wifiResult.depthMm * S]} />
      <meshBasicMaterial
        map={texture}
        transparent
        opacity={0.78}
        depthWrite={false}
      />
    </mesh>
  );
};

/** 传感器 3D 覆盖视场（遇墙精准截断） */
const SensorFovMesh: React.FC<{
  device: SmartDevice;
  fov: SensorFovResult;
  selected: boolean;
}> = ({ device, fov, selected }) => {
  const { shapeGeom, linePoints } = useMemo(() => {
    if (fov.polygon.length < 3) return { shapeGeom: null, linePoints: null };
    const shape = new THREE.Shape();
    const pts: THREE.Vector3[] = [];
    fov.polygon.forEach(([x, y], idx) => {
      if (idx === 0) shape.moveTo(x * S, -y * S);
      else shape.lineTo(x * S, -y * S);
      pts.push(new THREE.Vector3(x * S, 0.08, y * S));
    });
    shape.closePath();
    pts.push(pts[0].clone());

    const geom = new THREE.ShapeGeometry(shape);
    geom.rotateX(-Math.PI / 2);
    const lineGeom = new THREE.BufferGeometry().setFromPoints(pts);
    return { shapeGeom: geom, linePoints: lineGeom };
  }, [fov.polygon]);

  useEffect(() => {
    return () => {
      shapeGeom?.dispose();
      linePoints?.dispose();
    };
  }, [shapeGeom, linePoints]);

  if (!shapeGeom || !linePoints) return null;

  const hasBleed = fov.bleedRooms.length > 0;
  const triggered = fov.avatarDetected;
  const baseColor = triggered
    ? '#22d3ee'
    : hasBleed
    ? '#f97316'
    : device.category === 'camera'
    ? '#fb923c'
    : '#34d399';

  return (
    <group>
      <mesh geometry={shapeGeom} position={[0, 0.06, 0]}>
        <meshBasicMaterial
          color={baseColor}
          transparent
          opacity={triggered ? 0.42 : selected ? 0.34 : 0.22}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
      <lineLoop geometry={linePoints}>
        <lineBasicMaterial color={baseColor} />
      </lineLoop>
    </group>
  );
};

/** 3D 智能家居设备模型 + 灯光/窗帘动态演练 */
const SmartDeviceMesh3D: React.FC<{
  device: SmartDevice;
  selected: boolean;
  triggered: boolean;
  avatarAutoLightBoost: boolean;
  onSelect: () => void;
  onPointerDownDrag: (e: ThreeEvent<PointerEvent>) => void;
}> = ({
  device,
  selected,
  triggered,
  avatarAutoLightBoost,
  onSelect,
  onPointerDownDrag,
}) => {
  const [x, y, z] = device.position;
  const rotY = (-device.rotationDeg * Math.PI) / 180;
  const meta = CATEGORY_META[device.category];

  const isLightOn =
    device.category === 'smart_light' &&
    ((device.specs.isOn && (device.specs.brightness ?? 0) > 0) ||
      avatarAutoLightBoost);
  const effectiveBrightness = avatarAutoLightBoost
    ? Math.max(device.specs.brightness ?? 0, 80)
    : device.specs.brightness ?? 80;
  const lightColor = kelvinToHex(device.specs.colorTempK ?? 4000);

  return (
    <group
      position={[x * S, z * S, y * S]}
      rotation={[0, rotY, 0]}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
      onPointerDown={(e) => {
        e.stopPropagation();
        onPointerDownDrag(e);
      }}
    >
      {/* 选中高亮底圈 */}
      {selected && (
        <mesh position={[0, -z * S + 0.09, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.26, 0.34, 32]} />
          <meshBasicMaterial color="#38bdf8" side={THREE.DoubleSide} />
        </mesh>
      )}

      {/* 垂直定位参考线（连接到地面，方便 3D 空间感） */}
      <mesh position={[0, (-z * S) / 2, 0]}>
        <cylinderGeometry args={[0.005, 0.005, z * S, 6]} />
        <meshBasicMaterial
          color={selected ? '#38bdf8' : meta.color}
          transparent
          opacity={selected ? 0.65 : 0.22}
        />
      </mesh>

      {/* === 1. 路由器 / AP === */}
      {device.category === 'wifi_router' && (
        <group>
          <mesh castShadow>
            <boxGeometry args={[0.26, 0.055, 0.16]} />
            <meshStandardMaterial color="#1e293b" roughness={0.35} metalness={0.4} />
          </mesh>
          {/* 天线 */}
          {[-0.09, -0.03, 0.03, 0.09].map((ax, idx) => (
            <mesh key={idx} position={[ax, 0.11, -0.05]}>
              <cylinderGeometry args={[0.008, 0.01, 0.18, 8]} />
              <meshStandardMaterial color="#334155" />
            </mesh>
          ))}
          {/* 信号呼吸灯 */}
          <mesh position={[0, 0.03, 0.082]}>
            <boxGeometry args={[0.08, 0.012, 0.006]} />
            <meshBasicMaterial color="#38bdf8" />
          </mesh>
        </group>
      )}

      {/* === 2. 智能网关 === */}
      {device.category === 'hub_gateway' && (
        <group>
          <mesh castShadow>
            <boxGeometry args={[0.16, 0.045, 0.16]} />
            <meshStandardMaterial color="#312e81" roughness={0.3} metalness={0.3} />
          </mesh>
          <mesh position={[0, 0.026, 0]}>
            <cylinderGeometry args={[0.04, 0.04, 0.006, 20]} />
            <meshBasicMaterial color="#818cf8" />
          </mesh>
        </group>
      )}

      {/* === 3. 毫米波雷达 / 红外人体传感器 === */}
      {(device.category === 'presence_sensor' ||
        device.category === 'pir_sensor') && (
        <group>
          <mesh castShadow>
            <cylinderGeometry args={[0.075, 0.075, 0.04, 24]} />
            <meshStandardMaterial
              color={triggered ? '#06b6d4' : '#f1f5f9'}
              emissive={triggered ? '#06b6d4' : '#000000'}
              emissiveIntensity={triggered ? 0.6 : 0}
              roughness={0.3}
            />
          </mesh>
          {/* 朝向箭头指示 (+X 方向) */}
          <mesh position={[0.11, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
            <coneGeometry args={[0.03, 0.08, 12]} />
            <meshBasicMaterial color={triggered ? '#22d3ee' : '#34d399'} />
          </mesh>
        </group>
      )}

      {/* === 4. 安防摄像头 === */}
      {device.category === 'camera' && (
        <group>
          <mesh castShadow>
            <sphereGeometry args={[0.075, 20, 20]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.25} />
          </mesh>
          <mesh position={[0.065, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
            <cylinderGeometry args={[0.032, 0.032, 0.03, 16]} />
            <meshStandardMaterial color="#0f172a" roughness={0.1} metalness={0.8} />
          </mesh>
        </group>
      )}

      {/* === 5. 智能照明灯具 === */}
      {device.category === 'smart_light' && (
        <group>
          <mesh>
            <cylinderGeometry args={[0.24, 0.26, 0.045, 28]} />
            <meshStandardMaterial
              color={isLightOn ? lightColor : '#475569'}
              emissive={isLightOn ? lightColor : '#000000'}
              emissiveIntensity={isLightOn ? (effectiveBrightness / 100) * 1.4 : 0}
              roughness={0.25}
            />
          </mesh>
          {isLightOn && (
            <pointLight
              position={[0, -0.22, 0]}
              color={lightColor}
              intensity={(effectiveBrightness / 100) * 4.5}
              distance={6.5}
              decay={1.8}
            />
          )}
        </group>
      )}

      {/* === 6. 电动窗帘电机 + 动态开合帘布 === */}
      {device.category === 'smart_curtain' && (() => {
        const trackW = (device.specs.curtainWidthMm ?? 3000) * S;
        const openRatio = Math.max(0.05, Math.min(1, device.specs.curtainOpenRatio ?? 0.7));
        const panelW = (trackW / 2) * (1 - openRatio * 0.82);
        const dropH = Math.max(1.8, z * S - 0.12);
        return (
          <group>
            {/* 静音滑轨 */}
            <mesh>
              <boxGeometry args={[trackW, 0.045, 0.06]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.6} roughness={0.3} />
            </mesh>
            {/* 左侧帘布 */}
            <mesh position={[-trackW / 2 + panelW / 2, -dropH / 2, 0]} castShadow>
              <boxGeometry args={[panelW, dropH, 0.05]} />
              <meshStandardMaterial color="#a78bfa" transparent opacity={0.72} roughness={0.9} />
            </mesh>
            {/* 右侧帘布 */}
            <mesh position={[trackW / 2 - panelW / 2, -dropH / 2, 0]} castShadow>
              <boxGeometry args={[panelW, dropH, 0.05]} />
              <meshStandardMaterial color="#a78bfa" transparent opacity={0.72} roughness={0.9} />
            </mesh>
          </group>
        );
      })()}

      {/* === 7. 智能墙壁开关 === */}
      {device.category === 'smart_switch' && (
        <group>
          <mesh>
            <boxGeometry args={[0.09, 0.09, 0.025]} />
            <meshStandardMaterial color="#e2e8f0" roughness={0.2} />
          </mesh>
          <mesh position={[0, 0, 0.015]}>
            <boxGeometry args={[0.05, 0.01, 0.005]} />
            <meshBasicMaterial color="#38bdf8" />
          </mesh>
        </group>
      )}

      {/* 选中时悬浮简洁标签 */}
      {(selected || triggered) && (
        <Html
          position={[0, 0.35, 0]}
          center
          style={{ pointerEvents: 'none' }}
        >
          <div
            className={`px-2 py-0.5 rounded text-[11px] font-medium whitespace-nowrap shadow-lg border ${
              triggered
                ? 'bg-cyan-950/90 border-cyan-400 text-cyan-200'
                : 'bg-slate-900/90 border-sky-400/80 text-sky-100'
            }`}
          >
            {triggered ? '⚡ 触发: ' : ''}
            {device.name}
          </div>
        </Html>
      )}
    </group>
  );
};

/** 可交互移动的虚拟人（用于联动触发测试） */
const VirtualAvatar3D: React.FC<{ position: [number, number] }> = ({
  position,
}) => {
  const ringRef = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (ringRef.current) {
      const s = 1 + Math.sin(clock.getElapsedTime() * 4) * 0.12;
      ringRef.current.scale.set(s, s, 1);
    }
  });

  return (
    <group position={[position[0] * S, 0, position[1] * S]}>
      {/* 身体 */}
      <mesh position={[0, 0.72, 0]} castShadow>
        <capsuleGeometry args={[0.18, 0.78, 8, 16]} />
        <meshStandardMaterial color="#38bdf8" roughness={0.35} />
      </mesh>
      {/* 头部 */}
      <mesh position={[0, 1.48, 0]} castShadow>
        <sphereGeometry args={[0.17, 16, 16]} />
        <meshStandardMaterial color="#e0f2fe" roughness={0.4} />
      </mesh>
      {/* 脚底光环 */}
      <mesh
        ref={ringRef}
        position={[0, 0.04, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <ringGeometry args={[0.28, 0.38, 32]} />
        <meshBasicMaterial color="#22d3ee" side={THREE.DoubleSide} />
      </mesh>
      <Html position={[0, 1.88, 0]} center style={{ pointerEvents: 'none' }}>
        <div className="px-2 py-0.5 rounded-full bg-cyan-500/90 text-slate-950 text-[10px] font-bold whitespace-nowrap shadow">
          测试人员 (WASD / 点击地板移动)
        </div>
      </Html>
    </group>
  );
};

export const Scene3D: React.FC<Scene3DProps> = ({
  wifiResult,
  sensorResults,
}) => {
  const {
    project,
    selectedDeviceId,
    selectedWallId,
    selectDevice,
    selectWall,
    activeTool,
    placingCatalogItem,
    addDeviceAt,
    updateDevice,
    showWifiHeatmap,
    showSensorFov,
    showRoomLabels,
    showWallCutaway,
    scenePreset,
    avatarEnabled,
    avatarPosition,
    setAvatarPosition,
  } = useProjectStore();

  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const [draggingDeviceId, setDraggingDeviceId] = useState<string | null>(null);

  const centerX = (project.totalWidthMm / 2) * S;
  const centerZ = (project.totalDepthMm / 2) * S;

  // WASD 键盘控制虚拟人走动
  useEffect(() => {
    if (!avatarEnabled) return;
    const step = 280; // mm
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        document.activeElement &&
        ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)
      ) {
        return;
      }
      const [ax, ay] = useProjectStore.getState().avatarPosition;
      if (e.key === 'w' || e.key === 'W' || e.key === 'ArrowUp') {
        setAvatarPosition([ax, Math.max(300, ay - step)]);
      } else if (e.key === 's' || e.key === 'S' || e.key === 'ArrowDown') {
        setAvatarPosition([ax, Math.min(project.totalDepthMm - 200, ay + step)]);
      } else if (e.key === 'a' || e.key === 'A' || e.key === 'ArrowLeft') {
        setAvatarPosition([Math.max(200, ax - step), ay]);
      } else if (e.key === 'd' || e.key === 'D' || e.key === 'ArrowRight') {
        setAvatarPosition([Math.min(project.totalWidthMm - 200, ax + step), ay]);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [avatarEnabled, project.totalWidthMm, project.totalDepthMm, setAvatarPosition]);

  // 计算哪些房间有传感器正被虚拟人触发（用于自动点亮同房间灯光）
  const triggeredRooms = useMemo(() => {
    const rooms = new Set<string>();
    if (!avatarEnabled) return rooms;
    for (const dev of project.devices) {
      if (sensorResults[dev.id]?.avatarDetected && dev.roomName) {
        rooms.add(dev.roomName);
      }
    }
    return rooms;
  }, [avatarEnabled, project.devices, sensorResults]);

  const ambientIntensity =
    scenePreset === 'day'
      ? 1.25
      : scenePreset === 'home'
      ? 0.8
      : scenePreset === 'cinema'
      ? 0.25
      : scenePreset === 'night_walk'
      ? 0.18
      : 0.3;

  const dirLightIntensity =
    scenePreset === 'day' ? 1.25 : scenePreset === 'home' ? 0.72 : 0.15;

  const handleFloorClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    const xMm = e.point.x / S;
    const yMm = e.point.z / S;
    if (activeTool === 'place_device' && placingCatalogItem) {
      addDeviceAt(placingCatalogItem, xMm, yMm);
      return;
    }
    if (avatarEnabled) {
      setAvatarPosition([Math.round(xMm), Math.round(yMm)]);
      return;
    }
    selectDevice(null);
    selectWall(null);
  };

  const handleFloorPointerMove = (e: ThreeEvent<PointerEvent>) => {
    if (!draggingDeviceId) return;
    e.stopPropagation();
    const dev = project.devices.find((d) => d.id === draggingDeviceId);
    if (!dev) return;
    const xMm = Math.max(0, Math.min(project.totalWidthMm, Math.round(e.point.x / S)));
    const yMm = Math.max(0, Math.min(project.totalDepthMm, Math.round(e.point.z / S)));
    updateDevice(draggingDeviceId, {
      position: [xMm, yMm, dev.position[2]],
    });
  };

  return (
    <div
      className="relative w-full h-full bg-slate-950"
      onPointerUp={() => setDraggingDeviceId(null)}
    >
      <Canvas
        shadows
        camera={{
          position: [centerX + 5.8, 11.2, centerZ + 9.2],
          fov: 42,
          near: 0.1,
          far: 100,
        }}
      >
        <color
          attach="background"
          args={[scenePreset === 'day' ? '#131c2e' : '#090e1a']}
        />

        {/* 环境光与太阳方向光 */}
        <ambientLight intensity={ambientIntensity} />
        <directionalLight
          position={[centerX + 6, 14, centerZ - 4]}
          intensity={dirLightIntensity}
          castShadow
          shadow-mapSize={[1024, 1024]}
        />

        {/* 无限网格参考地面 */}
        <Grid
          position={[centerX, -0.01, centerZ]}
          args={[30, 30]}
          cellSize={0.5}
          cellThickness={0.5}
          cellColor="#1e293b"
          sectionSize={2}
          sectionThickness={1}
          sectionColor="#334155"
          fadeDistance={28}
        />

        {/* 交互拾取隐形平面（用于点击放置、拖拽设备、移动虚拟人） */}
        <mesh
          position={[centerX, 0.002, centerZ]}
          rotation={[-Math.PI / 2, 0, 0]}
          onClick={handleFloorClick}
          onPointerMove={handleFloorPointerMove}
          onPointerUp={() => setDraggingDeviceId(null)}
        >
          <planeGeometry args={[40, 40]} />
          <meshBasicMaterial visible={false} />
        </mesh>

        {/* 房间地板 */}
        {project.rooms.map((room) => (
          <RoomFloorMesh
            key={room.id}
            room={room}
            showLabel={showRoomLabels}
          />
        ))}

        {/* Wi-Fi / Zigbee 热力图 */}
        {showWifiHeatmap && <WifiHeatmapPlane wifiResult={wifiResult} />}

        {/* 传感器 3D 视场扇区 */}
        {showSensorFov &&
          project.devices
            .filter(isSensorDevice)
            .map((dev) => {
              const fov = sensorResults[dev.id];
              if (!fov) return null;
              return (
                <SensorFovMesh
                  key={dev.id}
                  device={dev}
                  fov={fov}
                  selected={selectedDeviceId === dev.id}
                />
              );
            })}

        {/* 3D 墙体与门窗 */}
        {project.walls.map((wall) => (
          <WallMesh3D
            key={wall.id}
            wall={wall}
            openings={project.openings}
            selected={selectedWallId === wall.id}
            cutaway={showWallCutaway}
            onSelect={() => selectWall(wall.id)}
          />
        ))}

        {/* 3D 智能家居设备 */}
        {project.devices.map((dev) => {
          const triggered = Boolean(sensorResults[dev.id]?.avatarDetected);
          const autoBoost =
            avatarEnabled &&
            dev.category === 'smart_light' &&
            Boolean(dev.roomName && triggeredRooms.has(dev.roomName));
          return (
            <SmartDeviceMesh3D
              key={dev.id}
              device={dev}
              selected={selectedDeviceId === dev.id}
              triggered={triggered}
              avatarAutoLightBoost={autoBoost}
              onSelect={() => selectDevice(dev.id)}
              onPointerDownDrag={() => {
                selectDevice(dev.id);
                setDraggingDeviceId(dev.id);
              }}
            />
          );
        })}

        {/* 虚拟测试人员 */}
        {avatarEnabled && <VirtualAvatar3D position={avatarPosition} />}

        <ContactShadows
          position={[centerX, 0.001, centerZ]}
          opacity={0.35}
          scale={18}
          blur={1.8}
          far={4}
        />

        <OrbitControls
          ref={controlsRef}
          target={[centerX, 0.4, centerZ]}
          enabled={!draggingDeviceId}
          maxPolarAngle={Math.PI / 2 - 0.05}
          minDistance={2.5}
          maxDistance={28}
        />
      </Canvas>

      {/* 左下角交互提示条 */}
      <div className="pointer-events-none absolute bottom-3 left-3 flex items-center gap-2 text-[11px] text-slate-300 bg-slate-900/80 border border-slate-700/70 backdrop-blur-md px-3 py-1.5 rounded-lg">
        {activeTool === 'place_device' && placingCatalogItem ? (
          <span className="text-sky-300 font-medium">
            点击 3D 地板放置「{placingCatalogItem.name}」（ESC 取消）
          </span>
        ) : avatarEnabled ? (
          <span className="text-cyan-300 font-medium">
            虚拟人演练中：点击任意地面或按 WASD 移动，实时测试传感器与灯光联动
          </span>
        ) : (
          <span>
            左键旋转 · 右键平移 · 滚轮缩放 · <b>按住设备可直接拖动位置</b>
          </span>
        )}
      </div>
    </div>
  );
};
