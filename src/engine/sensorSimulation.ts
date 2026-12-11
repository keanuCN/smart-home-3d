import { FloorplanProject, SmartDevice } from '../types/floorplan';
import { intersectSegments2D, pointInPolygon, wallLength } from './geometry';

export interface SensorFovResult {
  deviceId: string;
  /** Polygon vertices in 2D mm coordinates (including origin if < 360 deg) */
  polygon: [number, number][];
  /** Rooms outside the sensor's own room that get accidentally triggered */
  bleedRooms: string[];
  /** Whether virtual avatar is currently detected */
  avatarDetected: boolean;
}

export function isSensorDevice(device: SmartDevice): boolean {
  return (
    device.category === 'presence_sensor' ||
    device.category === 'pir_sensor' ||
    device.category === 'camera'
  );
}

/**
 * 基于射线投射（遇墙截断，玻璃与门洞可穿透）计算毫米波雷达/人体传感器/摄像头的真实探测视场
 */
export function computeSensorFov(
  project: FloorplanProject,
  device: SmartDevice,
  avatarPos?: [number, number] | null
): SensorFovResult {
  const [ox, oy] = device.position;
  const fovDeg = device.specs.fovHorizontalDeg ?? 120;
  const maxRange = device.specs.maxRangeMm ?? 5000;
  const centerDeg = device.rotationDeg;

  const isFullCircle = fovDeg >= 359;
  const steps = isFullCircle ? 72 : Math.max(24, Math.round(fovDeg / 2.5));
  const startDeg = isFullCircle ? 0 : centerDeg - fovDeg / 2;
  const spanDeg = isFullCircle ? 360 : fovDeg;

  // Build wall blockers (exclude glass walls for cameras/mmWave if appropriate; solid walls always block)
  const blockers = project.walls
    .filter((w) => w.material !== 'glass')
    .map((w) => {
      const len = Math.max(1, wallLength(w));
      const doors = project.openings
        .filter((o) => o.wallId === w.id && (o.type === 'door' || o.type === 'sliding_door'))
        .map((o) => ({
          uMin: Math.max(0, (o.offsetAlongWall - o.width / 2) / len),
          uMax: Math.min(1, (o.offsetAlongWall + o.width / 2) / len),
        }));
      return { w, doors };
    });

  const points: [number, number][] = [];
  if (!isFullCircle) {
    points.push([ox, oy]);
  }

  for (let i = 0; i <= steps; i++) {
    const angleRad = ((startDeg + (spanDeg * i) / steps) * Math.PI) / 180;
    const tx = ox + Math.cos(angleRad) * maxRange;
    const ty = oy + Math.sin(angleRad) * maxRange;

    let minT = 1.0;
    for (const { w, doors } of blockers) {
      const hit = intersectSegments2D(ox, oy, tx, ty, w.start[0], w.start[1], w.end[0], w.end[1]);
      if (hit && hit.t < minT) {
        // 门洞敞开时，允许雷达/红外穿过门洞检测跨区误触！
        const inDoor = doors.some((d) => hit.u >= d.uMin && hit.u <= d.uMax);
        if (!inDoor) {
          minT = hit.t;
        }
      }
    }

    points.push([ox + (tx - ox) * minT, oy + (ty - oy) * minT]);
  }

  // 检测跨房间误触（抽样探测多边形内部中点）
  const ownRoom = device.roomName ?? '';
  const bleedSet = new Set<string>();
  if (ownRoom && project.rooms.length > 0) {
    for (let i = 0; i < points.length; i += 3) {
      const [px, py] = points[i];
      // 向内缩 150mm 避免贴墙边缘误判
      const sx = ox + (px - ox) * 0.85;
      const sy = oy + (py - oy) * 0.85;
      for (const room of project.rooms) {
        if (room.name !== ownRoom && pointInPolygon(sx, sy, room.polygon)) {
          bleedSet.add(room.name);
        }
      }
    }
  }

  // 检测虚拟人是否落入真实视野内
  let avatarDetected = false;
  if (avatarPos) {
    avatarDetected = pointInPolygon(avatarPos[0], avatarPos[1], points);
  }

  return {
    deviceId: device.id,
    polygon: points,
    bleedRooms: Array.from(bleedSet),
    avatarDetected,
  };
}
