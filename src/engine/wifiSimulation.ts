import {
  FloorplanProject,
  Opening,
  SignalBand,
  SmartDevice,
  WALL_MATERIALS,
} from '../types/floorplan';
import { intersectSegments2D, pointInPolygon, wallLength } from './geometry';

export interface WifiGridResult {
  cols: number;
  rows: number;
  minX: number;
  minY: number;
  widthMm: number;
  depthMm: number;
  /** RGBA byte array for Three.js DataTexture & 2D Canvas */
  rgba: Uint8Array<ArrayBuffer>;
  /** Raw dBm per cell */
  rssiGrid: Float32Array;
  stats: {
    excellentPct: number; // >= -55 dBm
    goodPct: number;      // -55 to -68 dBm
    weakPct: number;      // < -68 dBm
    avgRssi: number;
    worstRoom: string | null;
    worstRoomAvg: number;
    emitterCount: number;
  };
}

interface WallAttenuationCache {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  len: number;
  lossDb: number;
  openings: { uMin: number; uMax: number; lossDb: number }[];
}

function rssiToRgba(rssi: number, alphaScale = 195): [number, number, number, number] {
  // Clamp [-90, -32]
  if (rssi <= -88) return [220, 38, 38, Math.round(alphaScale * 0.85)];
  // Normalize 0 (-88dBm) -> 1 (-35dBm)
  const t = Math.max(0, Math.min(1, (rssi + 88) / 53));

  let r = 0,
    g = 0,
    b = 0;
  if (t < 0.35) {
    // Deep Red -> Orange
    const k = t / 0.35;
    r = 239;
    g = Math.round(68 + k * 90);
    b = Math.round(68 - k * 45);
  } else if (t < 0.65) {
    // Orange -> Yellow-Green
    const k = (t - 0.35) / 0.3;
    r = Math.round(239 - k * 140);
    g = Math.round(158 + k * 70);
    b = Math.round(23 + k * 55);
  } else {
    // Green -> Emerald/Cyan
    const k = (t - 0.65) / 0.35;
    r = Math.round(99 - k * 75);
    g = Math.round(228 - k * 15);
    b = Math.round(78 + k * 115);
  }

  // Subtle contour lines every 6 dBm for engineering aesthetics
  const contour = Math.abs(((rssi % 6) + 6) % 6);
  if (contour < 0.35) {
    r = Math.min(255, r + 35);
    g = Math.min(255, g + 35);
    b = Math.min(255, b + 35);
  }

  return [r, g, b, alphaScale];
}

/**
 * 基于 ITU-R P.1238 Multi-Wall Log-Distance 模型计算全屋 Wi-Fi / Zigbee 热力图
 * 自动考虑承重剪力墙 vs 轻体墙衰减，以及门洞/推拉门开口的衰减折减
 */
export function computeWifiHeatmap(
  project: FloorplanProject,
  band: SignalBand,
  resolutionMm = 140
): WifiGridResult {
  const minX = 0;
  const minY = 0;
  const widthMm = Math.max(2000, project.totalWidthMm);
  const depthMm = Math.max(2000, project.totalDepthMm);

  const cols = Math.max(20, Math.min(110, Math.ceil(widthMm / resolutionMm)));
  const rows = Math.max(20, Math.min(110, Math.ceil(depthMm / resolutionMm)));
  const cellW = widthMm / cols;
  const cellH = depthMm / rows;

  const emitters: SmartDevice[] = project.devices.filter((d) => {
    if (band === 'zigbee') {
      return d.category === 'hub_gateway' || d.catalogId === 'xiaomi_be6500_pro';
    }
    return d.category === 'wifi_router';
  });

  const rgba = new Uint8Array(new ArrayBuffer(cols * rows * 4));
  const rssiGrid = new Float32Array(cols * rows);

  if (emitters.length === 0) {
    rssiGrid.fill(-95);
    return {
      cols,
      rows,
      minX,
      minY,
      widthMm,
      depthMm,
      rgba,
      rssiGrid,
      stats: {
        excellentPct: 0,
        goodPct: 0,
        weakPct: 100,
        avgRssi: -95,
        worstRoom: null,
        worstRoomAvg: -95,
        emitterCount: 0,
      },
    };
  }

  // Pre-build wall attenuation cache with opening cutouts
  const wallCaches: WallAttenuationCache[] = project.walls.map((w) => {
    const mat = WALL_MATERIALS[w.material];
    const lossDb =
      band === '5G' ? mat.attenuation5G : mat.attenuation24G;
    const len = Math.max(1, wallLength(w));
    const ops: Opening[] = project.openings.filter((o) => o.wallId === w.id);
    return {
      x1: w.start[0],
      y1: w.start[1],
      x2: w.end[0],
      y2: w.end[1],
      len,
      lossDb,
      openings: ops.map((o) => ({
        uMin: Math.max(0, (o.offsetAlongWall - o.width / 2) / len),
        uMax: Math.min(1, (o.offsetAlongWall + o.width / 2) / len),
        lossDb: o.type === 'door' ? 2.2 : o.type === 'sliding_door' ? 1.8 : 2.8,
      })),
    };
  });

  // Free space reference loss at 1m (d0 = 1m) & path loss exponent
  const pl0 = band === '5G' ? 46.4 : 40.0;
  const pathLossExp = band === '5G' ? 2.15 : 2.0;

  let insideCount = 0;
  let excellentCount = 0;
  let goodCount = 0;
  let weakCount = 0;
  let rssiSum = 0;

  const roomAccum: Record<string, { sum: number; count: number }> = {};

  for (let r = 0; r < rows; r++) {
    const py = minY + (r + 0.5) * cellH;
    for (let c = 0; c < cols; c++) {
      const px = minX + (c + 0.5) * cellW;
      const idx = r * cols + c;

      // Determine whether this cell is inside any room
      let matchedRoom: string | null = null;
      for (const room of project.rooms) {
        if (pointInPolygon(px, py, room.polygon)) {
          matchedRoom = room.name;
          break;
        }
      }

      // If rooms exist, mask out exterior space cleanly
      if (project.rooms.length > 0 && !matchedRoom) {
        rssiGrid[idx] = -99;
        rgba[idx * 4 + 3] = 0;
        continue;
      }

      let bestRssi = -99;
      for (const ap of emitters) {
        const ax = ap.position[0];
        const ay = ap.position[1];
        const distMeters = Math.max(0.35, Math.hypot(px - ax, py - ay) / 1000);
        const txPower =
          band === 'zigbee'
            ? ap.category === 'hub_gateway'
              ? ap.specs.txPowerDbm ?? 14
              : 13
            : ap.specs.txPowerDbm ?? 22;

        let wallLoss = 0;
        for (const wc of wallCaches) {
          const hit = intersectSegments2D(ax, ay, px, py, wc.x1, wc.y1, wc.x2, wc.y2);
          if (hit) {
            let openingLoss: number | null = null;
            for (const op of wc.openings) {
              if (hit.u >= op.uMin && hit.u <= op.uMax) {
                openingLoss = op.lossDb;
                break;
              }
            }
            wallLoss += openingLoss !== null ? openingLoss : wc.lossDb;
          }
        }

        const rssi = txPower - pl0 - 10 * pathLossExp * Math.log10(distMeters) - wallLoss;
        if (rssi > bestRssi) bestRssi = rssi;
      }

      rssiGrid[idx] = bestRssi;
      const [cr, cg, cb, ca] = rssiToRgba(bestRssi, 195);
      rgba[idx * 4 + 0] = cr;
      rgba[idx * 4 + 1] = cg;
      rgba[idx * 4 + 2] = cb;
      rgba[idx * 4 + 3] = ca;

      insideCount++;
      rssiSum += bestRssi;
      if (bestRssi >= -55) excellentCount++;
      else if (bestRssi >= -68) goodCount++;
      else weakCount++;

      if (matchedRoom) {
        if (!roomAccum[matchedRoom]) roomAccum[matchedRoom] = { sum: 0, count: 0 };
        roomAccum[matchedRoom].sum += bestRssi;
        roomAccum[matchedRoom].count += 1;
      }
    }
  }

  let worstRoom: string | null = null;
  let worstRoomAvg = 0;
  for (const [rName, acc] of Object.entries(roomAccum)) {
    if (acc.count < 4) continue;
    const avg = acc.sum / acc.count;
    if (worstRoom === null || avg < worstRoomAvg) {
      worstRoom = rName;
      worstRoomAvg = avg;
    }
  }

  const total = Math.max(1, insideCount);
  return {
    cols,
    rows,
    minX,
    minY,
    widthMm,
    depthMm,
    rgba,
    rssiGrid,
    stats: {
      excellentPct: Math.round((excellentCount / total) * 100),
      goodPct: Math.round((goodCount / total) * 100),
      weakPct: Math.round((weakCount / total) * 100),
      avgRssi: Math.round(rssiSum / total),
      worstRoom,
      worstRoomAvg: Math.round(worstRoomAvg),
      emitterCount: emitters.length,
    },
  };
}
