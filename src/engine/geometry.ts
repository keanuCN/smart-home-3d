import { Opening, Wall } from '../types/floorplan';

export interface WallSegment3D {
  /** Center position along wall axis (mm from wall.start) */
  centerOffset: number;
  /** Length along wall axis (mm) */
  length: number;
  /** Bottom elevation (mm) */
  bottomY: number;
  /** Segment height (mm) */
  height: number;
}

export function wallLength(wall: Wall): number {
  const dx = wall.end[0] - wall.start[0];
  const dy = wall.end[1] - wall.start[1];
  return Math.hypot(dx, dy);
}

/**
 * 将带门窗开口的墙体精确拆分为无重叠的矩形墙段（左侧、右侧、窗下墙、门窗上过梁）
 */
export function decomposeWallWithOpenings(
  wall: Wall,
  openings: Opening[]
): WallSegment3D[] {
  const totalLen = wallLength(wall);
  if (totalLen < 1) return [];

  const relevant = openings
    .filter((o) => o.wallId === wall.id)
    .map((o) => ({
      ...o,
      minX: Math.max(0, o.offsetAlongWall - o.width / 2),
      maxX: Math.min(totalLen, o.offsetAlongWall + o.width / 2),
    }))
    .filter((o) => o.maxX > o.minX + 10)
    .sort((a, b) => a.minX - b.minX);

  if (relevant.length === 0) {
    return [
      {
        centerOffset: totalLen / 2,
        length: totalLen,
        bottomY: 0,
        height: wall.height,
      },
    ];
  }

  const segments: WallSegment3D[] = [];
  let cursor = 0;

  for (const op of relevant) {
    // 1. 开口前的全高墙段
    if (op.minX > cursor + 5) {
      const len = op.minX - cursor;
      segments.push({
        centerOffset: cursor + len / 2,
        length: len,
        bottomY: 0,
        height: wall.height,
      });
    }

    const opLen = op.maxX - op.minX;
    const opCenter = op.minX + opLen / 2;

    // 2. 窗下矮墙
    if (op.sillHeight > 10) {
      segments.push({
        centerOffset: opCenter,
        length: opLen,
        bottomY: 0,
        height: Math.min(op.sillHeight, wall.height),
      });
    }

    // 3. 门窗上过梁
    const topOfOp = op.sillHeight + op.height;
    if (topOfOp < wall.height - 10) {
      segments.push({
        centerOffset: opCenter,
        length: opLen,
        bottomY: topOfOp,
        height: wall.height - topOfOp,
      });
    }

    cursor = Math.max(cursor, op.maxX);
  }

  // 4. 最后剩余的全高墙段
  if (totalLen > cursor + 5) {
    const len = totalLen - cursor;
    segments.push({
      centerOffset: cursor + len / 2,
      length: len,
      bottomY: 0,
      height: wall.height,
    });
  }

  return segments;
}

/**
 * 2D 线段相交检测，返回交点在射线 (p1->p2) 上的参数 t ∈ [0, 1] 与墙体上的参数 u ∈ [0, 1]
 */
export function intersectSegments2D(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  x3: number,
  y3: number,
  x4: number,
  y4: number
): { t: number; u: number; x: number; y: number } | null {
  const denom = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4);
  if (Math.abs(denom) < 1e-8) return null;

  const t = ((x1 - x3) * (y3 - y4) - (y1 - y3) * (x3 - x4)) / denom;
  const u = -((x1 - x2) * (y1 - y3) - (y1 - y2) * (x1 - x3)) / denom;

  if (t >= 0 && t <= 1 && u >= 0 && u <= 1) {
    return {
      t,
      u,
      x: x1 + t * (x2 - x1),
      y: y1 + t * (y2 - y1),
    };
  }
  return null;
}

export function pointInPolygon(
  x: number,
  y: number,
  polygon: [number, number][]
): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i][0],
      yi = polygon[i][1];
    const xj = polygon[j][0],
      yj = polygon[j][1];
    const intersect =
      yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * 近似色温 (2700K - 6500K) 转 RGB Hex 颜色，用于真实灯光氛围模拟
 */
export function kelvinToHex(kelvin: number): string {
  const temp = Math.max(2000, Math.min(7000, kelvin)) / 100;
  let r: number, g: number, b: number;

  if (temp <= 66) {
    r = 255;
    g = 99.4708025861 * Math.log(temp) - 161.1195681661;
    b = temp <= 19 ? 0 : 138.5177312231 * Math.log(temp - 10) - 305.0447927307;
  } else {
    r = 329.698727446 * Math.pow(temp - 60, -0.1332047592);
    g = 288.1221695283 * Math.pow(temp - 60, -0.0755148492);
    b = 255;
  }

  const clamp = (v: number) =>
    Math.max(0, Math.min(255, Math.round(v)))
      .toString(16)
      .padStart(2, '0');
  return `#${clamp(r)}${clamp(g)}${clamp(b)}`;
}
