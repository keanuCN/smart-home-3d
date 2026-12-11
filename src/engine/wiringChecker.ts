import { FloorplanProject, WiringCheckItem } from '../types/floorplan';
import { WifiGridResult } from './wifiSimulation';
import { SensorFovResult } from './sensorSimulation';

/**
 * 水电改造避坑与智能家居方案自动诊断引擎
 */
export function runWiringAndDesignChecks(
  project: FloorplanProject,
  wifiResult: WifiGridResult,
  sensorResults: Record<string, SensorFovResult>
): WiringCheckItem[] {
  const items: WiringCheckItem[] = [];

  // 1. 信号死角诊断
  if (wifiResult.stats.emitterCount === 0) {
    items.push({
      id: 'chk-no-router',
      severity: 'critical',
      deviceId: '',
      deviceName: '全屋网络',
      title: '尚未布置无线路由器 / AP',
      detail: '请在左侧设备库添加主路由或吸顶 AP，以仿真承重墙后的 5GHz 信号覆盖情况。',
    });
  } else if (wifiResult.stats.weakPct > 15 && wifiResult.stats.worstRoom) {
    items.push({
      id: 'chk-wifi-deadzone',
      severity: 'warning',
      deviceId: '',
      deviceName: wifiResult.stats.worstRoom,
      title: `「${wifiResult.stats.worstRoom}」存在 5GHz 弱信号区 (${wifiResult.stats.worstRoomAvg} dBm)`,
      detail: `全屋弱信号占比 ${wifiResult.stats.weakPct}%。建议在过道或「${wifiResult.stats.worstRoom}」增设 1 台 PoE 吸顶/面板 AP 并预埋超六类网线。`,
    });
  }

  // 2. 传感器跨区误触预警
  for (const [devId, fov] of Object.entries(sensorResults)) {
    if (fov.bleedRooms.length > 0) {
      const dev = project.devices.find((d) => d.id === devId);
      if (dev) {
        items.push({
          id: `chk-bleed-${dev.id}`,
          severity: 'warning',
          deviceId: dev.id,
          deviceName: dev.name,
          title: `探测区域跨入「${fov.bleedRooms.join('、')}」`,
          detail: '雷达/红外波束穿过门洞或开放区域，可能导致人员经过邻屋时误触发灯光。建议调整安装角度或缩短探测距离。',
        });
      }
    }
  }

  // 3. 逐设备水电预留规则校验
  for (const dev of project.devices) {
    if (dev.specs.requiresNeutralWire) {
      items.push({
        id: `chk-neutral-${dev.id}`,
        severity: 'critical',
        deviceId: dev.id,
        deviceName: dev.name,
        title: '底盒必须预留零线 (N)',
        detail: `「${dev.name}」为零火智能开关，水电交底时请嘱咐电工在开关底盒拉入零线，并使用深度 ≥50mm 的 86 底盒。`,
      });
    }

    if (dev.category === 'smart_curtain') {
      items.push({
        id: `chk-curtain-${dev.id}`,
        severity: 'critical',
        deviceId: dev.id,
        deviceName: dev.name,
        title: '窗帘盒尺寸与 220V 插座预留',
        detail: `「${dev.name}」需在窗帘盒内侧距顶 30cm 处预留三孔插座；双轨电动窗帘盒净宽建议 ≥22cm（单轨 ≥15cm）。`,
      });
    }

    if (dev.specs.requiresPoeCable) {
      items.push({
        id: `chk-poe-${dev.id}`,
        severity: 'info',
        deviceId: dev.id,
        deviceName: dev.name,
        title: '预埋超六类 (Cat6A) PoE 网线',
        detail: `「${dev.name}」支持 PoE 供电，请从弱电箱拉一条独立非屏蔽超六类网线至点位（高度 ${Math.round(dev.position[2] / 10)}cm）。`,
      });
    }

    if (
      dev.specs.requiresPowerSocket &&
      dev.category === 'presence_sensor'
    ) {
      items.push({
        id: `chk-power-${dev.id}`,
        severity: 'info',
        deviceId: dev.id,
        deviceName: dev.name,
        title: '毫米波雷达需常电供电',
        detail: `「${dev.name}」安装高度 ${Math.round(dev.position[2] / 10)}cm，需在吊顶内留 220V 电源线或墙面预留 USB/Type-C 暗盒供电。`,
      });
    }
  }

  return items;
}
