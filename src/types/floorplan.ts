export type WallMaterial =
  | 'concrete_bearing' // 混凝土承重/剪力墙 (对应 CAD 纯黑实心墙)
  | 'brick'            // 实心砖墙
  | 'drywall'          // 轻体隔断/石膏板
  | 'glass';           // 玻璃隔断

export interface WallMaterialSpec {
  id: WallMaterial;
  label: string;
  shortLabel: string;
  defaultThickness: number; // mm
  attenuation24G: number;   // dB @ 2.4GHz / Zigbee
  attenuation5G: number;    // dB @ 5GHz
  attenuation6G: number;    // dB @ 6GHz
  color3D: string;
  color2D: string;
  opacity?: number;
}

export const WALL_MATERIALS: Record<WallMaterial, WallMaterialSpec> = {
  concrete_bearing: {
    id: 'concrete_bearing',
    label: '混凝土承重/剪力墙',
    shortLabel: '承重墙',
    defaultThickness: 240,
    attenuation24G: 10.5,
    attenuation5G: 14.5,
    attenuation6G: 18.0,
    color3D: '#94A3B8',
    color2D: '#1E293B',
  },
  brick: {
    id: 'brick',
    label: '实心砖墙',
    shortLabel: '砖墙',
    defaultThickness: 180,
    attenuation24G: 6.5,
    attenuation5G: 9.5,
    attenuation6G: 12.5,
    color3D: '#CBD5E1',
    color2D: '#475569',
  },
  drywall: {
    id: 'drywall',
    label: '轻体隔断墙',
    shortLabel: '隔断墙',
    defaultThickness: 120,
    attenuation24G: 2.5,
    attenuation5G: 3.8,
    attenuation6G: 5.0,
    color3D: '#E8ECF1',
    color2D: '#64748B',
  },
  glass: {
    id: 'glass',
    label: '玻璃隔断',
    shortLabel: '玻璃',
    defaultThickness: 60,
    attenuation24G: 2.0,
    attenuation5G: 2.8,
    attenuation6G: 3.8,
    color3D: '#7DD3FC',
    color2D: '#0284C7',
    opacity: 0.38,
  },
};

export interface Wall {
  id: string;
  start: [number, number]; // [x, y] mm
  end: [number, number];   // [x, y] mm
  thickness: number;       // mm
  height: number;          // mm
  material: WallMaterial;
}

export type OpeningType = 'door' | 'sliding_door' | 'window' | 'bay_window';

export interface Opening {
  id: string;
  wallId: string;
  type: OpeningType;
  offsetAlongWall: number; // mm from wall.start to opening center
  width: number;           // mm
  height: number;          // mm
  sillHeight: number;      // mm from floor
}

export interface Room {
  id: string;
  name: string;
  polygon: [number, number][]; // [x, y] mm clockwise
  floorColor?: string;
  ceilingHeight?: number;
}

export type DeviceCategory =
  | 'wifi_router'
  | 'hub_gateway'
  | 'presence_sensor'
  | 'pir_sensor'
  | 'env_sensor'
  | 'camera'
  | 'smart_lock'
  | 'smart_light'
  | 'smart_curtain'
  | 'smart_switch'
  | 'control_panel'
  | 'smart_speaker'
  | 'hvac_climate'
  | 'smart_appliance';

export type Ecosystem = 'mijia' | 'aqara' | 'homekit' | 'ha' | 'huawei';

export interface DeviceSpecs {
  txPowerDbm?: number;          // Wi-Fi / Zigbee tx power
  frequencyGhz?: 2.4 | 5 | 6;
  fovHorizontalDeg?: number;    // Horizontal field of view
  fovVerticalDeg?: number;      // Vertical field of view
  maxRangeMm?: number;          // Sensor detection radius mm
  lumens?: number;              // Light output
  colorTempK?: number;          // Current color temperature (2700-6500)
  brightness?: number;          // 0-100
  isOn?: boolean;
  curtainOpenRatio?: number;    // 0 (closed) to 1 (open)
  curtainWidthMm?: number;
  requiresNeutralWire?: boolean;     // 开关/中控屏底盒预留零线
  requiresPowerSocket?: boolean;     // 需预留 220V 电源/插座
  requiresSplashSocket?: boolean;    // 厨卫需防溅盒 220V 插座
  requiresPoeCable?: boolean;        // 需预埋超六类 PoE 网线
  requiresWaterDrain?: boolean;      // 扫地机/净水器需进水角阀+排水地漏
  requires485Bus?: boolean;          // 中央空调/新风需 485 总线预留
  requiresCeilingPower?: boolean;    // 晾衣架/浴霸需吊顶独立电源线
  mountType: 'ceiling' | 'wall' | 'desk' | 'track' | 'floor';
  ecosystems: Ecosystem[];
  priceCny: number;
  brand: string;
  modelName: string;
}

export interface SmartDevice {
  id: string;
  catalogId: string;
  name: string;
  category: DeviceCategory;
  roomName?: string;
  position: [number, number, number]; // [x, y_2d, z_height] in mm
  rotationDeg: number;                // 0 = +X (East), 90 = +Y (South/Down in 2D), clockwise
  specs: DeviceSpecs;
}

export interface UnderlayConfig {
  imageUrl: string | null;
  visible: boolean;
  opacity: number;
  offsetXMm: number;
  offsetYMm: number;
  widthMm: number;
  heightMm: number;
  flipX?: boolean;
  flipY?: boolean;
}

export interface FloorplanProject {
  id: string;
  name: string;
  areaSqm: number;
  totalWidthMm: number;
  totalDepthMm: number;
  defaultCeilingMm: number;
  mirroredX?: boolean;
  mirroredY?: boolean;
  /** 0 = 顶部朝南/底部朝北（默认户型图习惯）, 每次顺时针旋转 +90° */
  rotationDeg?: number;
  walls: Wall[];
  openings: Opening[];
  rooms: Room[];
  devices: SmartDevice[];
  underlay: UnderlayConfig;
}

export type ViewMode = '3d' | '2d';
export type SignalBand = '5G' | '2.4G' | 'zigbee';
export type ScenePreset = 'day' | 'home' | 'cinema' | 'night_walk' | 'away';

export interface WiringCheckItem {
  id: string;
  severity: 'warning' | 'info' | 'critical';
  deviceId: string;
  deviceName: string;
  title: string;
  detail: string;
}
