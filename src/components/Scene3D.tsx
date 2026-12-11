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
const RoomFloorMesh: React.FC<{ room: Room; showLabel: boolean; isDarkScene: boolean }> = ({
  room,
  showLabel,
  isDarkScene,
}) => {
  const { geometry, center } = useMemo(() => {
    const shape = new THREE.Shape();
    let cx = 0,
      cy = 0;
    room.polygon.forEach(([x, y], idx) => {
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
      <mesh geometry={geometry} position={[0, 0.004, 0]} receiveShadow>
        <meshStandardMaterial
          color={room.floorColor ?? '#EFEBE3'}
          roughness={0.88}
          metalness={0.02}
        />
      </mesh>
      {showLabel && (
        <Html
          position={[center[0] * S, 0.14, center[1] * S]}
          center
          distanceFactor={12}
          style={{ pointerEvents: 'none' }}
        >
          <div
            className={`px-2 py-0.5 rounded-md text-[11px] font-medium whitespace-nowrap shadow-xs border ${
              isDarkScene
                ? 'bg-slate-900/80 border-slate-700 text-slate-100'
                : 'bg-white/90 border-slate-200/90 text-slate-700'
            }`}
          >
            {room.name}
          </div>
        </Html>
      )}
    </group>
  );
};

/** 建筑沙盘风格 3D 墙体与门窗 */
const WallMesh3D: React.FC<{
  wall: Wall;
  openings: Opening[];
  selected: boolean;
  cutaway: boolean;
  onSelect: () => void;
}> = ({ wall, openings, selected, cutaway, onSelect }) => {
  const len = wallLength(wall);
  const angle = Math.atan2(
    wall.end[1] - wall.start[1],
    wall.end[0] - wall.start[0]
  );
  const matSpec = WALL_MATERIALS[wall.material];
  const segments = useMemo(
    () => decomposeWallWithOpenings(wall, openings),
    [wall, openings]
  );

  const wallOpenings = useMemo(
    () => openings.filter((o) => o.wallId === wall.id),
    [openings, wall.id]
  );

  const maxH = cutaway ? 1050 : wall.height;

  const capColor = selected
    ? '#2563EB'
    : wall.material === 'concrete_bearing'
    ? '#475569'
    : wall.material === 'brick'
    ? '#94A3B8'
    : '#CBD5E1';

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
              color={selected ? '#60A5FA' : matSpec.color3D}
              roughness={wall.material === 'glass' ? 0.12 : 0.85}
              metalness={wall.material === 'glass' ? 0.15 : 0.03}
              transparent={wall.material === 'glass' || cutaway}
              opacity={
                wall.material === 'glass' ? 0.32 : cutaway ? 0.92 : 1
              }
            />
          </mesh>
        );
      })}

      {/* 墙顶建筑剖切盖帽（清晰区分承重剪力墙与轻体墙） */}
      {wall.material !== 'glass' && (
        <mesh position={[(len / 2) * S, maxH * S + 0.008, 0]}>
          <boxGeometry args={[len * S, 0.016, (wall.thickness + 8) * S]} />
          <meshStandardMaterial color={capColor} roughness={0.6} />
        </mesh>
      )}

      {/* 门窗与玻璃 */}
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
                  color="#7DD3FC"
                  transparent
                  opacity={0.28}
                  roughness={0.08}
                  metalness={0.2}
                />
              </mesh>
            ) : (
              /* 原木色半开门扇示意 */
              <group
                position={[(-op.width / 2) * S, 0, 0]}
                rotation={[0, -0.55, 0]}
              >
                <mesh position={[(op.width / 2) * S, 0, 0]} castShadow>
                  <boxGeometry args={[op.width * S, clampedH * S, 0.045]} />
                  <meshStandardMaterial
                    color="#B08968"
                    roughness={0.65}
                    transparent={cutaway}
                    opacity={cutaway ? 0.72 : 0.96}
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
        0.022,
        (wifiResult.minY + wifiResult.depthMm / 2) * S,
      ]}
      rotation={[-Math.PI / 2, 0, 0]}
    >
      <planeGeometry args={[wifiResult.widthMm * S, wifiResult.depthMm * S]} />
      <meshBasicMaterial
        map={texture}
        transparent
        opacity={0.62}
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
      pts.push(new THREE.Vector3(x * S, 0.065, y * S));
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
    ? '#0284C7'
    : hasBleed
    ? '#D97706'
    : device.category === 'camera'
    ? '#EA580C'
    : '#059669';

  return (
    <group>
      <mesh geometry={shapeGeom} position={[0, 0.05, 0]}>
        <meshBasicMaterial
          color={baseColor}
          transparent
          opacity={triggered ? 0.36 : selected ? 0.28 : 0.18}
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

/** 3D 智能家居设备模型（清爽工业设计风格） */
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
      {/* 选中靛蓝高亮底环 */}
      {selected && (
        <mesh position={[0, -z * S + 0.08, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.24, 0.32, 32]} />
          <meshBasicMaterial color="#2563EB" side={THREE.DoubleSide} />
        </mesh>
      )}

      {/* 极细垂直投影标线 */}
      <mesh position={[0, (-z * S) / 2, 0]}>
        <cylinderGeometry args={[0.004, 0.004, z * S, 6]} />
        <meshBasicMaterial
          color={selected ? '#2563EB' : meta.color}
          transparent
          opacity={selected ? 0.6 : 0.25}
        />
      </mesh>

      {/* === 1. 路由器 / AP === */}
      {device.category === 'wifi_router' && (
        <group>
          <mesh castShadow>
            <boxGeometry args={[0.26, 0.055, 0.16]} />
            <meshStandardMaterial color="#1E293B" roughness={0.35} metalness={0.25} />
          </mesh>
          {[-0.09, -0.03, 0.03, 0.09].map((ax, idx) => (
            <mesh key={idx} position={[ax, 0.11, -0.05]}>
              <cylinderGeometry args={[0.008, 0.01, 0.18, 8]} />
              <meshStandardMaterial color="#334155" />
            </mesh>
          ))}
          <mesh position={[0, 0.03, 0.082]}>
            <boxGeometry args={[0.08, 0.012, 0.006]} />
            <meshBasicMaterial color="#38BDF8" />
          </mesh>
        </group>
      )}

      {/* === 2. 智能中枢网关 === */}
      {device.category === 'hub_gateway' && (
        <group>
          <mesh castShadow>
            <boxGeometry args={[0.16, 0.045, 0.16]} />
            <meshStandardMaterial color="#334155" roughness={0.3} metalness={0.2} />
          </mesh>
          <mesh position={[0, 0.026, 0]}>
            <cylinderGeometry args={[0.036, 0.036, 0.006, 20]} />
            <meshBasicMaterial color="#6366F1" />
          </mesh>
        </group>
      )}

      {/* === 3. 毫米波雷达 / 红外传感器 === */}
      {(device.category === 'presence_sensor' ||
        device.category === 'pir_sensor') && (
        <group>
          <mesh castShadow>
            <cylinderGeometry args={[0.075, 0.075, 0.04, 24]} />
            <meshStandardMaterial
              color={triggered ? '#0284C7' : '#FFFFFF'}
              roughness={0.25}
            />
          </mesh>
          <mesh position={[0.11, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
            <coneGeometry args={[0.028, 0.075, 12]} />
            <meshBasicMaterial color={triggered ? '#0284C7' : '#059669'} />
          </mesh>
        </group>
      )}

      {/* === 4. 安防摄像头 === */}
      {device.category === 'camera' && (
        <group>
          <mesh castShadow>
            <sphereGeometry args={[0.075, 20, 20]} />
            <meshStandardMaterial color="#FFFFFF" roughness={0.2} />
          </mesh>
          <mesh position={[0.065, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
            <cylinderGeometry args={[0.032, 0.032, 0.03, 16]} />
            <meshStandardMaterial color="#0F172A" roughness={0.1} metalness={0.7} />
          </mesh>
        </group>
      )}

      {/* === 5. 智能照明灯具 === */}
      {device.category === 'smart_light' && (
        <group>
          <mesh>
            <cylinderGeometry args={[0.24, 0.26, 0.042, 28]} />
            <meshStandardMaterial
              color={isLightOn ? lightColor : '#CBD5E1'}
              emissive={isLightOn ? lightColor : '#000000'}
              emissiveIntensity={isLightOn ? (effectiveBrightness / 100) * 1.15 : 0}
              roughness={0.25}
            />
          </mesh>
          {isLightOn && (
            <pointLight
              position={[0, -0.22, 0]}
              color={lightColor}
              intensity={(effectiveBrightness / 100) * 3.8}
              distance={6.5}
              decay={1.8}
            />
          )}
        </group>
      )}

      {/* === 6. 电动窗帘电机 + 电动晾衣机 === */}
      {device.category === 'smart_curtain' &&
        (device.specs.mountType === 'ceiling' ? (
          /* 电动晾衣机隐藏主机 + 双晾衣杆 */
          <group>
            <mesh castShadow>
              <boxGeometry args={[1.35, 0.075, 0.34]} />
              <meshStandardMaterial color="#F8FAFC" roughness={0.3} />
            </mesh>
            <mesh position={[0, -0.042, 0]}>
              <boxGeometry args={[0.95, 0.01, 0.16]} />
              <meshBasicMaterial color="#FEF9C3" />
            </mesh>
            {[-0.22, 0.22].map((rz, idx) => (
              <mesh key={idx} position={[0, -0.22, rz]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.016, 0.016, 2.0, 12]} />
                <meshStandardMaterial color="#94A3B8" metalness={0.65} roughness={0.25} />
              </mesh>
            ))}
          </group>
        ) : (
          (() => {
            const trackW = (device.specs.curtainWidthMm ?? 3000) * S;
            const openRatio = Math.max(
              0.05,
              Math.min(1, device.specs.curtainOpenRatio ?? 0.7)
            );
            const panelW = (trackW / 2) * (1 - openRatio * 0.82);
            const dropH = Math.max(1.8, z * S - 0.12);
            return (
              <group>
                <mesh>
                  <boxGeometry args={[trackW, 0.042, 0.055]} />
                  <meshStandardMaterial
                    color="#64748B"
                    metalness={0.5}
                    roughness={0.35}
                  />
                </mesh>
                <mesh
                  position={[-trackW / 2 + panelW / 2, -dropH / 2, 0]}
                  castShadow
                >
                  <boxGeometry args={[panelW, dropH, 0.048]} />
                  <meshStandardMaterial
                    color="#D6CFC2"
                    transparent
                    opacity={0.86}
                    roughness={0.92}
                  />
                </mesh>
                <mesh
                  position={[trackW / 2 - panelW / 2, -dropH / 2, 0]}
                  castShadow
                >
                  <boxGeometry args={[panelW, dropH, 0.048]} />
                  <meshStandardMaterial
                    color="#D6CFC2"
                    transparent
                    opacity={0.86}
                    roughness={0.92}
                  />
                </mesh>
              </group>
            );
          })()
        ))}

      {/* === 7. 智能墙壁开关 === */}
      {device.category === 'smart_switch' && (
        <group>
          <mesh>
            <boxGeometry args={[0.09, 0.09, 0.024]} />
            <meshStandardMaterial color="#FFFFFF" roughness={0.2} />
          </mesh>
          <mesh position={[0, 0, 0.014]}>
            <boxGeometry args={[0.048, 0.008, 0.004]} />
            <meshBasicMaterial color="#2563EB" />
          </mesh>
        </group>
      )}

      {/* === 8. 安全 / 环境传感（门窗磁/水浸/烟雾/燃气） === */}
      {device.category === 'env_sensor' && (
        <group>
          <mesh castShadow>
            <cylinderGeometry args={[0.065, 0.065, 0.032, 20]} />
            <meshStandardMaterial color="#F8FAFC" roughness={0.28} />
          </mesh>
          <mesh position={[0, 0.018, 0]}>
            <cylinderGeometry args={[0.022, 0.022, 0.006, 16]} />
            <meshBasicMaterial color="#0D9488" />
          </mesh>
        </group>
      )}

      {/* === 9. 智能门锁 === */}
      {device.category === 'smart_lock' && (
        <group>
          <mesh castShadow>
            <boxGeometry args={[0.08, 0.38, 0.055]} />
            <meshStandardMaterial color="#1E293B" roughness={0.25} metalness={0.55} />
          </mesh>
          <mesh position={[0, 0.09, 0.03]}>
            <boxGeometry args={[0.045, 0.08, 0.008]} />
            <meshBasicMaterial color="#38BDF8" />
          </mesh>
        </group>
      )}

      {/* === 10. 智能中控墙屏 === */}
      {device.category === 'control_panel' && (
        <group>
          <mesh castShadow>
            <boxGeometry args={[0.19, 0.11, 0.024]} />
            <meshStandardMaterial color="#0F172A" roughness={0.18} metalness={0.3} />
          </mesh>
          <mesh position={[0, 0, 0.014]}>
            <boxGeometry args={[0.165, 0.088, 0.004]} />
            <meshBasicMaterial color="#3B82F6" />
          </mesh>
        </group>
      )}

      {/* === 11. 智能语音音箱 === */}
      {device.category === 'smart_speaker' && (
        <group>
          <mesh castShadow>
            <cylinderGeometry args={[0.072, 0.078, 0.17, 24]} />
            <meshStandardMaterial color="#334155" roughness={0.45} />
          </mesh>
          <mesh position={[0, 0.088, 0]}>
            <cylinderGeometry args={[0.062, 0.062, 0.008, 24]} />
            <meshBasicMaterial color="#A855F7" />
          </mesh>
        </group>
      )}

      {/* === 12. 暖通与环境控制（空调/地暖/温湿度） === */}
      {device.category === 'hvac_climate' && (
        <group>
          <mesh castShadow>
            <boxGeometry args={[0.12, 0.12, 0.036]} />
            <meshStandardMaterial color="#FFFFFF" roughness={0.25} />
          </mesh>
          <mesh position={[0, 0.015, 0.02]}>
            <boxGeometry args={[0.08, 0.045, 0.004]} />
            <meshBasicMaterial color="#0891B2" />
          </mesh>
        </group>
      )}

      {/* === 13. 智能厨卫与清洁家电（扫地机基站/智能马桶/浴霸/净水器） === */}
      {device.category === 'smart_appliance' &&
        (device.specs.mountType === 'ceiling' ? (
          /* 风暖浴霸吊顶主机 */
          <group>
            <mesh>
              <boxGeometry args={[0.58, 0.06, 0.32]} />
              <meshStandardMaterial color="#FFFFFF" roughness={0.25} />
            </mesh>
            <mesh position={[0, -0.032, 0]}>
              <boxGeometry args={[0.42, 0.008, 0.18]} />
              <meshBasicMaterial color="#FEF3C7" />
            </mesh>
          </group>
        ) : device.catalogId.includes('toilet') ? (
          /* 智能马桶 */
          <group>
            <mesh position={[0, 0.02, 0]} castShadow>
              <boxGeometry args={[0.38, 0.42, 0.64]} />
              <meshStandardMaterial color="#FFFFFF" roughness={0.18} />
            </mesh>
            <mesh position={[0, 0.25, -0.22]} castShadow>
              <boxGeometry args={[0.36, 0.14, 0.18]} />
              <meshStandardMaterial color="#F1F5F9" roughness={0.2} />
            </mesh>
          </group>
        ) : device.catalogId.includes('purifier') ? (
          /* 厨下净水器 */
          <group>
            <mesh castShadow>
              <boxGeometry args={[0.16, 0.42, 0.42]} />
              <meshStandardMaterial color="#F8FAFC" roughness={0.22} />
            </mesh>
          </group>
        ) : (
          /* 扫拖机器人上下水基站 */
          <group>
            <mesh position={[0, 0.14, -0.06]} castShadow>
              <boxGeometry args={[0.38, 0.48, 0.34]} />
              <meshStandardMaterial color="#F8FAFC" roughness={0.28} />
            </mesh>
            <mesh position={[0, -0.1, 0.14]} castShadow>
              <cylinderGeometry args={[0.17, 0.17, 0.095, 24]} />
              <meshStandardMaterial color="#E2E8F0" roughness={0.3} />
            </mesh>
          </group>
        ))}

      {/* 选中或触发悬浮标注 */}
      {(selected || triggered) && (
        <Html position={[0, 0.36, 0]} center style={{ pointerEvents: 'none' }}>
          <div
            className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap shadow-md border ${
              triggered
                ? 'bg-blue-600 border-blue-700 text-white'
                : 'bg-white border-blue-500/70 text-slate-900'
            }`}
          >
            {triggered ? '触发联动 · ' : ''}
            {device.name}
          </div>
        </Html>
      )}
    </group>
  );
};

/** 虚拟测试人员 */
const VirtualAvatar3D: React.FC<{ position: [number, number] }> = ({
  position,
}) => {
  const ringRef = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (ringRef.current) {
      const s = 1 + Math.sin(clock.getElapsedTime() * 4) * 0.1;
      ringRef.current.scale.set(s, s, 1);
    }
  });

  return (
    <group position={[position[0] * S, 0, position[1] * S]}>
      <mesh position={[0, 0.72, 0]} castShadow>
        <capsuleGeometry args={[0.18, 0.78, 8, 16]} />
        <meshStandardMaterial color="#2563EB" roughness={0.35} />
      </mesh>
      <mesh position={[0, 1.48, 0]} castShadow>
        <sphereGeometry args={[0.17, 16, 16]} />
        <meshStandardMaterial color="#F8FAFC" roughness={0.4} />
      </mesh>
      <mesh
        ref={ringRef}
        position={[0, 0.04, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <ringGeometry args={[0.28, 0.36, 32]} />
        <meshBasicMaterial color="#2563EB" side={THREE.DoubleSide} />
      </mesh>
      <Html position={[0, 1.88, 0]} center style={{ pointerEvents: 'none' }}>
        <div className="px-2.5 py-0.5 rounded-full bg-blue-600 text-white text-[11px] font-medium whitespace-nowrap shadow-md">
          测试人员（WASD / 点击地面移动）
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

  useEffect(() => {
    if (!avatarEnabled) return;
    const step = 280;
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
  }, [
    avatarEnabled,
    project.totalWidthMm,
    project.totalDepthMm,
    setAvatarPosition,
  ]);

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

  const isDarkScene = scenePreset === 'cinema' || scenePreset === 'night_walk';

  const bgColor =
    scenePreset === 'day'
      ? '#EEF1F6'
      : scenePreset === 'home'
      ? '#E4E9F0'
      : scenePreset === 'cinema'
      ? '#1E293B'
      : '#172033';

  const hemiIntensity =
    scenePreset === 'day'
      ? 1.15
      : scenePreset === 'home'
      ? 0.78
      : scenePreset === 'cinema'
      ? 0.25
      : 0.18;

  const dirLightIntensity =
    scenePreset === 'day' ? 1.15 : scenePreset === 'home' ? 0.65 : 0.14;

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
    const xMm = Math.max(
      0,
      Math.min(project.totalWidthMm, Math.round(e.point.x / S))
    );
    const yMm = Math.max(
      0,
      Math.min(project.totalDepthMm, Math.round(e.point.z / S))
    );
    updateDevice(draggingDeviceId, {
      position: [xMm, yMm, dev.position[2]],
    });
  };

  return (
    <div
      className="relative w-full h-full bg-[#EEF1F6]"
      onPointerUp={() => setDraggingDeviceId(null)}
    >
      <Canvas
        shadows
        camera={{
          position: [centerX + 5.6, 11.4, centerZ + 9.0],
          fov: 40,
          near: 0.1,
          far: 100,
        }}
      >
        <color attach="background" args={[bgColor]} />

        {/* 半球工作室柔光 + 主太阳光 */}
        <hemisphereLight
          args={['#FFFFFF', isDarkScene ? '#1E293B' : '#CBD5E1', hemiIntensity]}
        />
        <directionalLight
          position={[centerX + 7, 15, centerZ - 5]}
          intensity={dirLightIntensity}
          castShadow
          shadow-mapSize={[1024, 1024]}
          shadow-bias={-0.0005}
        />

        {/* 建筑沙盘网格底板 */}
        <Grid
          position={[centerX, -0.01, centerZ]}
          args={[32, 32]}
          cellSize={0.5}
          cellThickness={0.5}
          cellColor={isDarkScene ? '#334155' : '#DCE3EC'}
          sectionSize={2}
          sectionThickness={0.9}
          sectionColor={isDarkScene ? '#475569' : '#CBD5E1'}
          fadeDistance={28}
        />

        {/* 交互拾取平面 */}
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

        {project.rooms.map((room) => (
          <RoomFloorMesh
            key={room.id}
            room={room}
            showLabel={showRoomLabels}
            isDarkScene={isDarkScene}
          />
        ))}

        {showWifiHeatmap && <WifiHeatmapPlane wifiResult={wifiResult} />}

        {showSensorFov &&
          project.devices.filter(isSensorDevice).map((dev) => {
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

        {avatarEnabled && <VirtualAvatar3D position={avatarPosition} />}

        <ContactShadows
          position={[centerX, 0.001, centerZ]}
          opacity={isDarkScene ? 0.45 : 0.25}
          scale={18}
          blur={2.2}
          far={4.5}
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

      {/* 左上角轻量交互引导（不与底部悬浮控制岛重叠） */}
      <div className="pointer-events-none absolute top-3.5 left-3.5 z-10">
        {activeTool === 'place_device' && placingCatalogItem ? (
          <div className="px-3 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-medium shadow-md">
            点击空间地板放置「{placingCatalogItem.name}」（按 ESC 取消）
          </div>
        ) : avatarEnabled ? (
          <div className="px-3 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-medium shadow-md">
            走动演练中：点击地板或按 WASD 移动，实时触发雷达与灯光联动
          </div>
        ) : (
          <div className="px-3 py-1.5 rounded-xl bg-white/85 backdrop-blur-md border border-slate-200/80 shadow-[0_2px_10px_rgba(15,23,42,0.05)] text-[11px] text-slate-600">
            左键旋转 · 右键平移 · 滚轮缩放 ·{' '}
            <span className="font-medium text-slate-900">按住设备可直接拖动</span>
          </div>
        )}
      </div>
    </div>
  );
};
