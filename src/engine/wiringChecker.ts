import { FloorplanProject, WiringCheckItem } from '../types/floorplan';
import { WifiGridResult } from './wifiSimulation';
import { SensorFovResult } from './sensorSimulation';

/**
 * 水电改造避坑与全屋智能前装自动诊断引擎
 * 涵盖网络覆盖、雷达防误触、零火开关/中控屏、电动窗帘、扫地机上下水、智能马桶、中央空调 485 与燃气安防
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

  // 3. 逐设备水电前装规则校验
  for (const dev of project.devices) {
    if (dev.specs.requiresNeutralWire) {
      const isPanel = dev.category === 'control_panel';
      items.push({
        id: `chk-neutral-${dev.id}`,
        severity: 'critical',
        deviceId: dev.id,
        deviceName: dev.name,
        title: isPanel
          ? `「${dev.name}」必须预留零线 + 深 86 底盒`
          : '底盒必须预留零线 (N)',
        detail: isPanel
          ? `智能中控墙屏负载与功耗较高，水电阶段务必引入零火线，并使用深度 ≥60mm 的标准 86 底盒（注意避开瓷砖/护墙板开孔误差）。`
          : `「${dev.name}」为零火设备，水电交底时请嘱咐电工在开关底盒拉入零线，并使用深度 ≥50mm 的 86 底盒。`,
      });
    }

    if (dev.category === 'smart_curtain' && dev.specs.mountType === 'track') {
      items.push({
        id: `chk-curtain-${dev.id}`,
        severity: 'critical',
        deviceId: dev.id,
        deviceName: dev.name,
        title: '窗帘盒尺寸与 220V 插座预留',
        detail: `「${dev.name}」需在窗帘盒内侧距顶 30cm 处预留三孔插座；双轨电动窗帘盒净宽建议 ≥22cm（单轨 ≥15cm）。`,
      });
    }

    if (dev.specs.requiresWaterDrain) {
      const isRobot = dev.catalogId.includes('roborock') || dev.catalogId.includes('dreame');
      items.push({
        id: `chk-water-${dev.id}`,
        severity: 'critical',
        deviceId: dev.id,
        deviceName: dev.name,
        title: isRobot
          ? `「${dev.name}」预留上下水与柜底空间`
          : `「${dev.name}」预留厨下水电空间`,
        detail: isRobot
          ? '扫地机上下水基站需提前预留：四分冷水上水角阀 + Φ40mm 防臭下水地漏 + 220V 五孔插座；如内嵌柜底建议预留宽≥45cm、深≥48cm、高≥60cm 净空。'
          : '厨下净水器需预留冷水三通角阀、排水口接入以及带防水罩的 220V 五孔插座。',
      });
    }

    if (dev.specs.requiresSplashSocket) {
      items.push({
        id: `chk-splash-${dev.id}`,
        severity: 'critical',
        deviceId: dev.id,
        deviceName: dev.name,
        title: `「${dev.name}」预留带防溅盒 220V 插座`,
        detail: '厨卫潮湿区域须在坑距旁/厨下离地 30–40cm 处安装带防溅盒的 10A 三孔插座（建议配漏保回路），并提前确认进水角阀位置。',
      });
    }

    if (dev.specs.requires485Bus) {
      items.push({
        id: `chk-485-${dev.id}`,
        severity: 'critical',
        deviceId: dev.id,
        deviceName: dev.name,
        title: '中央空调检修口预留 485 信号线与电源',
        detail: `「${dev.name}」需从空调内机或外机引出 RS485 通讯线至检修口，并预留 220V 常电电源线（勿与照明开关串联）。`,
      });
    }

    if (dev.specs.requiresCeilingPower) {
      items.push({
        id: `chk-ceil-${dev.id}`,
        severity: 'warning',
        deviceId: dev.id,
        deviceName: dev.name,
        title: `「${dev.name}」吊顶居中留电源线与加固`,
        detail:
          dev.catalogId.includes('drying')
            ? '电动晾衣机需在阳台顶面居中引出零火电源线（可从阳台顶灯分线），若做石膏板吊顶须提前做木工板/轻钢龙骨承重加固并留出隐藏槽。'
            : '智能风暖浴霸功率较高（约 2400W），建议卫生间吊顶预留 4 平方零火地三线（2.5 平方专线亦可）及 Φ110mm 独立排风口止逆阀。',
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
      (dev.category === 'presence_sensor' || dev.catalogId === 'mijia_gas_guard')
    ) {
      items.push({
        id: `chk-power-${dev.id}`,
        severity: 'info',
        deviceId: dev.id,
        deviceName: dev.name,
        title:
          dev.catalogId === 'mijia_gas_guard'
            ? '天然气卫士装距顶 30cm 内并留电源'
            : '毫米波雷达需常电供电',
        detail:
          dev.catalogId === 'mijia_gas_guard'
            ? '天然气比空气轻会向上聚集，需安装在距吊顶 30cm 内、距燃气表/灶具水平 1–4m 处（避开正上方油烟口），附近需留 220V 插座。'
            : `「${dev.name}」安装高度 ${Math.round(dev.position[2] / 10)}cm，需在吊顶内留 220V 电源线或墙面预留 USB/Type-C 暗盒供电。`,
      });
    }
  }

  return items;
}
