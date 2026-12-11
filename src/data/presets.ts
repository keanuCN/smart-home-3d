import { FloorplanProject } from '../types/floorplan';

/**
 * 101㎡ 金茂锦棠 真实户型数据（按用户上传 CAD 图毫米级精确还原）
 * 总宽: 9690 mm (X: 0 -> 9690)
 * 总深: 10850 mm (Y: 0 -> 10850, 顶部为南/阳台，底部为北/厨房与北次卧)
 */
export function createJinmao101Preset(): FloorplanProject {
  const H = 2800; // 默认层高 2.8m

  return {
    id: 'jinmao-101',
    name: '金茂锦棠 101㎡ 三室两厅两卫',
    areaSqm: 101,
    totalWidthMm: 9690,
    totalDepthMm: 10850,
    defaultCeilingMm: H,
    underlay: {
      imageUrl: '/sample-floorplan.jpg',
      visible: false,
      opacity: 0.32,
      offsetXMm: -1380,
      offsetYMm: -3800,
      widthMm: 12450,
      heightMm: 26800,
    },
    rooms: [
      {
        id: 'room-balcony',
        name: '南向大阳台',
        floorColor: '#E5E9EE',
        polygon: [
          [220, 400],
          [6280, 400],
          [6280, 1580],
          [220, 1580],
        ],
      },
      {
        id: 'room-south-bed',
        name: '南次卧',
        floorColor: '#EFE8DC',
        polygon: [
          [220, 1580],
          [2950, 1580],
          [2950, 4880],
          [220, 4880],
        ],
      },
      {
        id: 'room-living',
        name: '客餐厅',
        floorColor: '#F3EFE8',
        polygon: [
          [2950, 1580],
          [6360, 1580],
          [6360, 7140],
          [6080, 7140],
          [6080, 8380],
          [1350, 8380],
          [1350, 6600],
          [1900, 6600],
          [1900, 4880],
          [2950, 4880],
        ],
      },
      {
        id: 'room-master-bed',
        name: '主卧',
        floorColor: '#EDE4D5',
        polygon: [
          [6360, 930],
          [9580, 930],
          [9580, 5090],
          [6360, 5090],
        ],
      },
      {
        id: 'room-master-bath',
        name: '主卫',
        floorColor: '#E1ECEF',
        ceilingHeight: 2450,
        polygon: [
          [6360, 5090],
          [9580, 5090],
          [9580, 7140],
          [6360, 7140],
        ],
      },
      {
        id: 'room-north-bed',
        name: '北次卧',
        floorColor: '#EFE8DC',
        polygon: [
          [6080, 7140],
          [8900, 7140],
          [8900, 10360],
          [6080, 10360],
        ],
      },
      {
        id: 'room-kitchen',
        name: '厨房',
        floorColor: '#E6EBEE',
        ceilingHeight: 2450,
        polygon: [
          [3220, 8380],
          [6080, 8380],
          [6080, 10360],
          [3220, 10360],
        ],
      },
      {
        id: 'room-guest-bath',
        name: '客卫',
        floorColor: '#E1ECEF',
        ceilingHeight: 2450,
        polygon: [
          [1350, 8380],
          [3220, 8380],
          [3220, 10750],
          [1350, 10750],
        ],
      },
    ],
    walls: [
      // === 阳台外围与隔墙 ===
      { id: 'w-bal-top', start: [220, 400], end: [6280, 400], thickness: 200, height: H, material: 'glass' },
      { id: 'w-bal-left', start: [220, 400], end: [220, 1580], thickness: 240, height: H, material: 'concrete_bearing' },
      { id: 'w-bal-right', start: [6280, 400], end: [6280, 1580], thickness: 240, height: H, material: 'concrete_bearing' },
      // 阳台与南次卧/客厅交界
      { id: 'w-bal-div', start: [220, 1580], end: [6360, 1580], thickness: 220, height: H, material: 'brick' },

      // === 南次卧墙体 ===
      { id: 'w-sbed-left', start: [220, 1580], end: [220, 4880], thickness: 240, height: H, material: 'concrete_bearing' },
      { id: 'w-sbed-right', start: [2950, 1580], end: [2950, 4880], thickness: 120, height: H, material: 'drywall' },
      { id: 'w-sbed-bottom', start: [220, 4880], end: [2950, 4880], thickness: 240, height: H, material: 'concrete_bearing' },

      // === 入户玄关左侧阶梯外墙 ===
      { id: 'w-entry-top', start: [1900, 4880], end: [1900, 6600], thickness: 240, height: H, material: 'concrete_bearing' },
      { id: 'w-entry-step', start: [1350, 6600], end: [1900, 6600], thickness: 240, height: H, material: 'concrete_bearing' },
      // 入户门所在外墙（红箭头位置）
      { id: 'w-entry-door-wall', start: [1350, 6600], end: [1350, 8380], thickness: 240, height: H, material: 'concrete_bearing' },

      // === 客卫墙体（左下） ===
      { id: 'w-gbath-top', start: [1350, 8380], end: [3220, 8380], thickness: 120, height: H, material: 'drywall' },
      { id: 'w-gbath-left', start: [1350, 8380], end: [1350, 10750], thickness: 240, height: H, material: 'concrete_bearing' },
      { id: 'w-gbath-bottom', start: [1350, 10750], end: [3220, 10750], thickness: 240, height: H, material: 'concrete_bearing' },
      { id: 'w-gbath-right', start: [3220, 8380], end: [3220, 10750], thickness: 160, height: H, material: 'brick' },

      // === 厨房墙体（下中） ===
      { id: 'w-kit-top', start: [3220, 8380], end: [6080, 8380], thickness: 120, height: H, material: 'drywall' },
      { id: 'w-kit-bottom', start: [3220, 10360], end: [6080, 10360], thickness: 240, height: H, material: 'concrete_bearing' },
      { id: 'w-kit-right', start: [6080, 8380], end: [6080, 10360], thickness: 200, height: H, material: 'brick' },

      // === 客厅与主卧中轴承重墙 ===
      { id: 'w-center-axis', start: [6360, 930], end: [6360, 7140], thickness: 240, height: H, material: 'concrete_bearing' },

      // === 主卧外墙（右上，带飘窗） ===
      { id: 'w-mbed-top', start: [6360, 930], end: [9580, 930], thickness: 240, height: H, material: 'concrete_bearing' },
      { id: 'w-mbed-right', start: [9580, 930], end: [9580, 5090], thickness: 240, height: H, material: 'concrete_bearing' },
      { id: 'w-mbed-bottom', start: [6360, 5090], end: [9580, 5090], thickness: 120, height: H, material: 'drywall' },

      // === 主卫墙体（右中） ===
      { id: 'w-mbath-right', start: [9580, 5090], end: [9580, 7140], thickness: 240, height: H, material: 'concrete_bearing' },
      // 原图最醒目的纯黑实心剪力墙（主卫与北次卧之间）
      { id: 'w-shear-core', start: [6080, 7140], end: [9580, 7140], thickness: 260, height: H, material: 'concrete_bearing' },

      // === 北次卧墙体（右下） ===
      { id: 'w-nbed-left', start: [6080, 7140], end: [6080, 8380], thickness: 120, height: H, material: 'drywall' },
      { id: 'w-nbed-right', start: [8900, 7140], end: [8900, 10360], thickness: 240, height: H, material: 'concrete_bearing' },
      { id: 'w-nbed-bottom', start: [6080, 10360], end: [8900, 10360], thickness: 240, height: H, material: 'concrete_bearing' },
    ],
    openings: [
      // 入户大门（红箭头）
      { id: 'op-entry', wallId: 'w-entry-door-wall', type: 'door', offsetAlongWall: 890, width: 1050, height: 2150, sillHeight: 0 },
      // 阳台大推拉门（客厅段）
      { id: 'op-bal-living', wallId: 'w-bal-div', type: 'sliding_door', offsetAlongWall: 4480, width: 2900, height: 2300, sillHeight: 0 },
      // 南次卧采光窗/门连通阳台
      { id: 'op-bal-sbed', wallId: 'w-bal-div', type: 'window', offsetAlongWall: 1400, width: 1700, height: 1650, sillHeight: 650 },
      // 南次卧房门
      { id: 'op-sbed-door', wallId: 'w-sbed-bottom', type: 'door', offsetAlongWall: 2250, width: 880, height: 2100, sillHeight: 0 },
      // 主卧入口门（中轴墙偏下进入主卧）
      { id: 'op-mbed-door', wallId: 'w-center-axis', type: 'door', offsetAlongWall: 4650, width: 920, height: 2100, sillHeight: 0 },
      // 主卧飘窗
      { id: 'op-mbed-bay', wallId: 'w-mbed-top', type: 'bay_window', offsetAlongWall: 1610, width: 2400, height: 1750, sillHeight: 500 },
      // 主卫门（主卧内进入）
      { id: 'op-mbath-door', wallId: 'w-mbed-bottom', type: 'door', offsetAlongWall: 1100, width: 780, height: 2100, sillHeight: 0 },
      // 主卫小窗
      { id: 'op-mbath-win', wallId: 'w-mbath-right', type: 'window', offsetAlongWall: 1020, width: 800, height: 1100, sillHeight: 1100 },
      // 北次卧房门
      { id: 'op-nbed-door', wallId: 'w-nbed-left', type: 'door', offsetAlongWall: 620, width: 880, height: 2100, sillHeight: 0 },
      // 北次卧窗
      { id: 'op-nbed-win', wallId: 'w-nbed-bottom', type: 'window', offsetAlongWall: 1410, width: 1650, height: 1550, sillHeight: 850 },
      // 厨房推拉门
      { id: 'op-kit-door', wallId: 'w-kit-top', type: 'sliding_door', offsetAlongWall: 1430, width: 1650, height: 2150, sillHeight: 0 },
      // 厨房窗
      { id: 'op-kit-win', wallId: 'w-kit-bottom', type: 'window', offsetAlongWall: 1430, width: 1400, height: 1300, sillHeight: 1000 },
      // 客卫门
      { id: 'op-gbath-door', wallId: 'w-gbath-top', type: 'door', offsetAlongWall: 960, width: 780, height: 2100, sillHeight: 0 },
      // 客卫窗
      { id: 'op-gbath-win', wallId: 'w-gbath-bottom', type: 'window', offsetAlongWall: 900, width: 700, height: 1100, sillHeight: 1100 },
    ],
    devices: [
      {
        id: 'dev-router-main',
        catalogId: 'xiaomi_be6500_pro',
        name: '客厅主路由 BE6500',
        category: 'wifi_router',
        roomName: '客餐厅',
        position: [5900, 3200, 900],
        rotationDeg: 180,
        specs: {
          txPowerDbm: 23,
          frequencyGhz: 5,
          requiresPowerSocket: true,
          mountType: 'desk',
          ecosystems: ['mijia', 'ha'],
          priceCny: 699,
          brand: '小米',
          modelName: 'BE6500 Pro',
        },
      },
      {
        id: 'dev-hub-m3',
        catalogId: 'aqara_m3_hub',
        name: '客厅方舟中枢 M3',
        category: 'hub_gateway',
        roomName: '客餐厅',
        position: [5900, 3900, 900],
        rotationDeg: 180,
        specs: {
          txPowerDbm: 14,
          frequencyGhz: 2.4,
          requiresPowerSocket: true,
          requiresPoeCable: true,
          mountType: 'desk',
          ecosystems: ['aqara', 'homekit', 'ha'],
          priceCny: 999,
          brand: 'Aqara',
          modelName: 'Hub M3',
        },
      },
      {
        id: 'dev-fp2-living',
        catalogId: 'aqara_fp2',
        name: '客厅存在传感器 FP2',
        category: 'presence_sensor',
        roomName: '客餐厅',
        position: [6000, 2250, 1850],
        rotationDeg: 145,
        specs: {
          fovHorizontalDeg: 120,
          fovVerticalDeg: 40,
          maxRangeMm: 5800,
          requiresPowerSocket: true,
          mountType: 'wall',
          ecosystems: ['aqara', 'homekit', 'ha'],
          priceCny: 499,
          brand: 'Aqara',
          modelName: 'FP2 毫米波',
        },
      },
      {
        id: 'dev-es3-entry',
        catalogId: 'linp_es3_ceiling',
        name: '玄关过道吸顶雷达',
        category: 'presence_sensor',
        roomName: '客餐厅',
        position: [3050, 7750, 2720],
        rotationDeg: 0,
        specs: {
          fovHorizontalDeg: 360,
          fovVerticalDeg: 90,
          maxRangeMm: 2600,
          requiresPowerSocket: true,
          mountType: 'ceiling',
          ecosystems: ['mijia', 'ha'],
          priceCny: 169,
          brand: '领普',
          modelName: 'ES3 吸顶版',
        },
      },
      {
        id: 'dev-light-living',
        catalogId: 'yeelight_ceiling_pro',
        name: '客厅智能主灯',
        category: 'smart_light',
        roomName: '客餐厅',
        position: [4650, 3550, 2740],
        rotationDeg: 0,
        specs: {
          lumens: 3600,
          colorTempK: 4200,
          brightness: 85,
          isOn: true,
          mountType: 'ceiling',
          ecosystems: ['mijia', 'homekit', 'ha'],
          priceCny: 599,
          brand: 'Yeelight',
          modelName: '易来纤玉 Pro',
        },
      },
      {
        id: 'dev-light-dining',
        catalogId: 'yeelight_ceiling_pro',
        name: '餐厅智能吊灯',
        category: 'smart_light',
        roomName: '客餐厅',
        position: [4650, 6750, 2550],
        rotationDeg: 0,
        specs: {
          lumens: 2200,
          colorTempK: 3400,
          brightness: 75,
          isOn: true,
          mountType: 'ceiling',
          ecosystems: ['mijia', 'homekit', 'ha'],
          priceCny: 399,
          brand: 'Yeelight',
          modelName: '餐厅极简吊灯',
        },
      },
      {
        id: 'dev-light-entry',
        catalogId: 'aqara_downlight_t2',
        name: '玄关感应射灯',
        category: 'smart_light',
        roomName: '客餐厅',
        position: [2050, 7120, 2740],
        rotationDeg: 0,
        specs: {
          lumens: 1100,
          colorTempK: 3200,
          brightness: 70,
          isOn: true,
          mountType: 'ceiling',
          ecosystems: ['aqara', 'homekit', 'ha'],
          priceCny: 189,
          brand: 'Aqara',
          modelName: 'T2 射灯',
        },
      },
      {
        id: 'dev-light-master',
        catalogId: 'yeelight_ceiling_pro',
        name: '主卧智能吸顶灯',
        category: 'smart_light',
        roomName: '主卧',
        position: [7950, 2500, 2740],
        rotationDeg: 0,
        specs: {
          lumens: 2800,
          colorTempK: 3500,
          brightness: 65,
          isOn: true,
          mountType: 'ceiling',
          ecosystems: ['mijia', 'homekit', 'ha'],
          priceCny: 459,
          brand: 'Yeelight',
          modelName: '纤玉卧室版',
        },
      },
      {
        id: 'dev-curtain-balcony',
        catalogId: 'aqara_curtain_c3',
        name: '客厅阳台电动窗帘',
        category: 'smart_curtain',
        roomName: '客餐厅',
        position: [4650, 1780, 2680],
        rotationDeg: 0,
        specs: {
          curtainOpenRatio: 0.72,
          curtainWidthMm: 3100,
          requiresPowerSocket: true,
          mountType: 'track',
          ecosystems: ['aqara', 'mijia', 'homekit', 'ha'],
          priceCny: 799,
          brand: 'Aqara',
          modelName: 'C3 静音电机',
        },
      },
      {
        id: 'dev-switch-entry',
        catalogId: 'aqara_switch_z1',
        name: '玄关零火三键开关',
        category: 'smart_switch',
        roomName: '客餐厅',
        position: [2060, 6500, 1300],
        rotationDeg: 90,
        specs: {
          requiresNeutralWire: true,
          mountType: 'wall',
          ecosystems: ['aqara', 'mijia', 'homekit', 'ha'],
          priceCny: 219,
          brand: 'Aqara',
          modelName: '妙控开关 Z1 Pro',
        },
      },
    ],
  };
}

/**
 * 89㎡ 紧凑两室两厅一卫（用于快速切换体验）
 */
export function createCompact89Preset(): FloorplanProject {
  const H = 2800;
  return {
    id: 'compact-89',
    name: '经典 89㎡ 南北通透两居',
    areaSqm: 89,
    totalWidthMm: 8600,
    totalDepthMm: 9400,
    defaultCeilingMm: H,
    underlay: {
      imageUrl: null,
      visible: false,
      opacity: 0.35,
      offsetXMm: 0,
      offsetYMm: 0,
      widthMm: 8600,
      heightMm: 9400,
    },
    rooms: [
      { id: 'r1', name: '客厅', floorColor: '#F3EFE8', polygon: [[200, 200], [4400, 200], [4400, 5600], [200, 5600]] },
      { id: 'r2', name: '主卧', floorColor: '#EDE4D5', polygon: [[4400, 200], [8400, 200], [8400, 4400], [4400, 4400]] },
      { id: 'r3', name: '次卧', floorColor: '#EFE8DC', polygon: [[4400, 4400], [8400, 4400], [8400, 9200], [4400, 9200]] },
      { id: 'r4', name: '餐厅玄关', floorColor: '#F3EFE8', polygon: [[200, 5600], [4400, 5600], [4400, 9200], [200, 9200]] },
    ],
    walls: [
      { id: 'c-top', start: [200, 200], end: [8400, 200], thickness: 240, height: H, material: 'concrete_bearing' },
      { id: 'c-right', start: [8400, 200], end: [8400, 9200], thickness: 240, height: H, material: 'concrete_bearing' },
      { id: 'c-bottom', start: [200, 9200], end: [8400, 9200], thickness: 240, height: H, material: 'concrete_bearing' },
      { id: 'c-left', start: [200, 200], end: [200, 9200], thickness: 240, height: H, material: 'concrete_bearing' },
      { id: 'c-mid-v', start: [4400, 200], end: [4400, 9200], thickness: 220, height: H, material: 'concrete_bearing' },
      { id: 'c-mid-h', start: [4400, 4400], end: [8400, 4400], thickness: 120, height: H, material: 'drywall' },
    ],
    openings: [
      { id: 'co1', wallId: 'c-top', type: 'sliding_door', offsetAlongWall: 2100, width: 2600, height: 2250, sillHeight: 0 },
      { id: 'co2', wallId: 'c-top', type: 'bay_window', offsetAlongWall: 6200, width: 2200, height: 1700, sillHeight: 500 },
      { id: 'co3', wallId: 'c-left', type: 'door', offsetAlongWall: 7600, width: 1000, height: 2150, sillHeight: 0 },
      { id: 'co4', wallId: 'c-mid-v', type: 'door', offsetAlongWall: 3600, width: 900, height: 2100, sillHeight: 0 },
      { id: 'co5', wallId: 'c-mid-v', type: 'door', offsetAlongWall: 5200, width: 900, height: 2100, sillHeight: 0 },
      { id: 'co6', wallId: 'c-bottom', type: 'window', offsetAlongWall: 6200, width: 1800, height: 1500, sillHeight: 900 },
    ],
    devices: [
      {
        id: 'cd1',
        catalogId: 'xiaomi_be6500_pro',
        name: '客厅主路由',
        category: 'wifi_router',
        roomName: '客厅',
        position: [4000, 2800, 900],
        rotationDeg: 180,
        specs: {
          txPowerDbm: 23,
          frequencyGhz: 5,
          requiresPowerSocket: true,
          mountType: 'desk',
          ecosystems: ['mijia', 'ha'],
          priceCny: 699,
          brand: '小米',
          modelName: 'BE6500 Pro',
        },
      },
      {
        id: 'cd2',
        catalogId: 'aqara_fp2',
        name: '客厅存在雷达',
        category: 'presence_sensor',
        roomName: '客厅',
        position: [500, 600, 1850],
        rotationDeg: 45,
        specs: {
          fovHorizontalDeg: 120,
          fovVerticalDeg: 40,
          maxRangeMm: 5500,
          requiresPowerSocket: true,
          mountType: 'wall',
          ecosystems: ['aqara', 'homekit', 'ha'],
          priceCny: 499,
          brand: 'Aqara',
          modelName: 'FP2 毫米波',
        },
      },
      {
        id: 'cd3',
        catalogId: 'yeelight_ceiling_pro',
        name: '客厅智能主灯',
        category: 'smart_light',
        roomName: '客厅',
        position: [2300, 2900, 2740],
        rotationDeg: 0,
        specs: {
          lumens: 3200,
          colorTempK: 4000,
          brightness: 80,
          isOn: true,
          mountType: 'ceiling',
          ecosystems: ['mijia', 'homekit', 'ha'],
          priceCny: 499,
          brand: 'Yeelight',
          modelName: '易来纤玉 Pro',
        },
      },
    ],
  };
}
