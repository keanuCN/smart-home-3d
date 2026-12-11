import { create } from 'zustand';
import {
  FloorplanProject,
  ScenePreset,
  SignalBand,
  SmartDevice,
  ViewMode,
  Wall,
  WallMaterial,
  WALL_MATERIALS,
} from '../types/floorplan';
import { createCompact89Preset, createJinmao101Preset } from '../data/presets';
import { CatalogItem } from '../data/deviceCatalog';

export type ActiveTool = 'select' | 'draw_wall' | 'place_device' | 'calibrate_scale';

interface ProjectStore {
  project: FloorplanProject;
  viewMode: ViewMode;
  activeTool: ActiveTool;
  placingCatalogItem: CatalogItem | null;
  drawingWallMaterial: WallMaterial;

  selectedDeviceId: string | null;
  selectedWallId: string | null;

  // 仿真图层开关
  showWifiHeatmap: boolean;
  signalBand: SignalBand;
  showSensorFov: boolean;
  showRoomLabels: boolean;
  showWallCutaway: boolean;
  scenePreset: ScenePreset;

  // 虚拟人走动联动测试
  avatarEnabled: boolean;
  avatarPosition: [number, number]; // [x, y_2d] mm

  // 右侧抽屉模式
  rightTab: 'inspector' | 'wiring' | 'bom';

  // 轻量交互反馈 Toast
  toast: { id: number; text: string } | null;
  showToast: (text: string) => void;

  // Actions
  loadPreset: (presetId: 'jinmao-101' | 'compact-89' | 'blank') => void;
  setViewMode: (mode: ViewMode) => void;
  setActiveTool: (tool: ActiveTool) => void;
  startPlacingDevice: (item: CatalogItem) => void;
  setDrawingWallMaterial: (mat: WallMaterial) => void;

  selectDevice: (id: string | null) => void;
  selectWall: (id: string | null) => void;

  addDeviceAt: (item: CatalogItem, xMm: number, yMm: number) => void;
  updateDevice: (id: string, patch: Partial<SmartDevice>) => void;
  updateDeviceSpecs: (id: string, specPatch: Partial<SmartDevice['specs']>) => void;
  deleteDevice: (id: string) => void;

  addWall: (start: [number, number], end: [number, number], material?: WallMaterial) => void;
  updateWall: (id: string, patch: Partial<Wall>) => void;
  deleteWall: (id: string) => void;

  setUnderlayImage: (imageUrl: string, widthMm?: number, heightMm?: number) => void;
  updateUnderlay: (patch: Partial<FloorplanProject['underlay']>) => void;

  setShowWifiHeatmap: (v: boolean) => void;
  setSignalBand: (band: SignalBand) => void;
  setShowSensorFov: (v: boolean) => void;
  setShowRoomLabels: (v: boolean) => void;
  setShowWallCutaway: (v: boolean) => void;
  applyScenePreset: (preset: ScenePreset) => void;

  setAvatarEnabled: (v: boolean) => void;
  setAvatarPosition: (pos: [number, number]) => void;
  setRightTab: (tab: 'inspector' | 'wiring' | 'bom') => void;
  importProjectJson: (json: FloorplanProject) => void;
  mirrorHorizontal: () => void;
  mirrorVertical: () => void;
  rotateProject90: () => void;
}

function findRoomNameForPoint(project: FloorplanProject, x: number, y: number): string {
  for (const room of project.rooms) {
    let inside = false;
    const poly = room.polygon;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const xi = poly[i][0], yi = poly[i][1];
      const xj = poly[j][0], yj = poly[j][1];
      const intersect = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-9) + xi;
      if (intersect) inside = !inside;
    }
    if (inside) return room.name;
  }
  return '全屋空间';
}

export const useProjectStore = create<ProjectStore>((set, get) => ({
  project: createJinmao101Preset(),
  viewMode: '3d',
  activeTool: 'select',
  placingCatalogItem: null,
  drawingWallMaterial: 'concrete_bearing',

  selectedDeviceId: 'dev-router-main',
  selectedWallId: null,

  showWifiHeatmap: true,
  signalBand: '5G',
  showSensorFov: true,
  showRoomLabels: true,
  showWallCutaway: false,
  scenePreset: 'day',

  avatarEnabled: false,
  avatarPosition: [2600, 7400],

  rightTab: 'inspector',

  toast: null,
  showToast: (text) => {
    const id = Date.now();
    set({ toast: { id, text } });
    window.setTimeout(() => {
      if (get().toast?.id === id) {
        set({ toast: null });
      }
    }, 2400);
  },

  loadPreset: (presetId) => {
    if (presetId === 'jinmao-101') {
      set({
        project: createJinmao101Preset(),
        selectedDeviceId: 'dev-router-main',
        selectedWallId: null,
        avatarPosition: [2600, 7400],
      });
    } else if (presetId === 'compact-89') {
      set({
        project: createCompact89Preset(),
        selectedDeviceId: 'cd1',
        selectedWallId: null,
        avatarPosition: [1800, 7200],
      });
    } else {
      set({
        project: {
          id: 'custom-' + Date.now(),
          name: '自定义新户型',
          areaSqm: 100,
          totalWidthMm: 10000,
          totalDepthMm: 10000,
          defaultCeilingMm: 2800,
          walls: [],
          openings: [],
          rooms: [],
          devices: [],
          underlay: {
            imageUrl: null,
            visible: true,
            opacity: 0.45,
            offsetXMm: 0,
            offsetYMm: 0,
            widthMm: 10000,
            heightMm: 10000,
          },
        },
        viewMode: '2d',
        activeTool: 'draw_wall',
        selectedDeviceId: null,
        selectedWallId: null,
      });
    }
  },

  setViewMode: (mode) => set({ viewMode: mode }),
  setActiveTool: (tool) =>
    set({
      activeTool: tool,
      placingCatalogItem: tool === 'place_device' ? get().placingCatalogItem : null,
    }),

  startPlacingDevice: (item) =>
    set({
      activeTool: 'place_device',
      placingCatalogItem: item,
      selectedWallId: null,
    }),

  setDrawingWallMaterial: (mat) => set({ drawingWallMaterial: mat }),

  selectDevice: (id) =>
    set({
      selectedDeviceId: id,
      selectedWallId: null,
      rightTab: id ? 'inspector' : get().rightTab,
    }),

  selectWall: (id) =>
    set({
      selectedWallId: id,
      selectedDeviceId: null,
      rightTab: id ? 'inspector' : get().rightTab,
    }),

  addDeviceAt: (item, xMm, yMm) => {
    const project = get().project;
    const newId = 'dev-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 5);
    const roomName = findRoomNameForPoint(project, xMm, yMm);
    const newDevice: SmartDevice = {
      id: newId,
      catalogId: item.catalogId,
      name: `${roomName} · ${item.name.slice(0, 8)}`,
      category: item.category,
      roomName,
      position: [Math.round(xMm), Math.round(yMm), item.defaultHeightMm],
      rotationDeg: 0,
      specs: { ...item.specs },
    };
    set({
      project: {
        ...project,
        devices: [...project.devices, newDevice],
      },
      selectedDeviceId: newId,
      selectedWallId: null,
      activeTool: 'select',
      placingCatalogItem: null,
      rightTab: 'inspector',
    });
    get().showToast(`已布置「${item.name}」到 ${roomName}`);
  },

  updateDevice: (id, patch) => {
    const project = get().project;
    set({
      project: {
        ...project,
        devices: project.devices.map((d) => {
          if (d.id !== id) return d;
          const updated = { ...d, ...patch };
          if (patch.position) {
            updated.roomName = findRoomNameForPoint(project, patch.position[0], patch.position[1]);
          }
          return updated;
        }),
      },
    });
  },

  updateDeviceSpecs: (id, specPatch) => {
    const project = get().project;
    set({
      project: {
        ...project,
        devices: project.devices.map((d) =>
          d.id === id ? { ...d, specs: { ...d.specs, ...specPatch } } : d
        ),
      },
    });
  },

  deleteDevice: (id) => {
    const project = get().project;
    set({
      project: {
        ...project,
        devices: project.devices.filter((d) => d.id !== id),
      },
      selectedDeviceId: get().selectedDeviceId === id ? null : get().selectedDeviceId,
    });
  },

  addWall: (start, end, material) => {
    const project = get().project;
    const mat = material ?? get().drawingWallMaterial;
    const newWall: Wall = {
      id: 'w-' + Date.now().toString(36),
      start: [Math.round(start[0]), Math.round(start[1])],
      end: [Math.round(end[0]), Math.round(end[1])],
      thickness: WALL_MATERIALS[mat].defaultThickness,
      height: project.defaultCeilingMm,
      material: mat,
    };
    set({
      project: {
        ...project,
        walls: [...project.walls, newWall],
      },
      selectedWallId: newWall.id,
      selectedDeviceId: null,
    });
  },

  updateWall: (id, patch) => {
    const project = get().project;
    set({
      project: {
        ...project,
        walls: project.walls.map((w) => (w.id === id ? { ...w, ...patch } : w)),
      },
    });
  },

  deleteWall: (id) => {
    const project = get().project;
    set({
      project: {
        ...project,
        walls: project.walls.filter((w) => w.id !== id),
        openings: project.openings.filter((o) => o.wallId !== id),
      },
      selectedWallId: get().selectedWallId === id ? null : get().selectedWallId,
    });
  },

  setUnderlayImage: (imageUrl, widthMm, heightMm) => {
    const project = get().project;
    set({
      project: {
        ...project,
        underlay: {
          ...project.underlay,
          imageUrl,
          visible: true,
          offsetXMm: 0,
          offsetYMm: 0,
          widthMm: widthMm ?? project.totalWidthMm,
          heightMm: heightMm ?? project.totalDepthMm,
        },
      },
      viewMode: '2d',
    });
  },

  updateUnderlay: (patch) => {
    const project = get().project;
    set({
      project: {
        ...project,
        underlay: { ...project.underlay, ...patch },
      },
    });
  },

  setShowWifiHeatmap: (v) => set({ showWifiHeatmap: v }),
  setSignalBand: (band) => set({ signalBand: band }),
  setShowSensorFov: (v) => set({ showSensorFov: v }),
  setShowRoomLabels: (v) => set({ showRoomLabels: v }),
  setShowWallCutaway: (v) => set({ showWallCutaway: v }),

  applyScenePreset: (preset) => {
    const project = get().project;
    const devices = project.devices.map((d) => {
      if (d.category === 'smart_light') {
        if (preset === 'day') {
          return { ...d, specs: { ...d.specs, isOn: false, brightness: 0 } };
        }
        if (preset === 'home') {
          return { ...d, specs: { ...d.specs, isOn: true, brightness: 85, colorTempK: 4000 } };
        }
        if (preset === 'cinema') {
          const isLiving = d.name.includes('客厅') || d.name.includes('玄关');
          return {
            ...d,
            specs: {
              ...d.specs,
              isOn: isLiving,
              brightness: isLiving ? 22 : 0,
              colorTempK: 2700,
            },
          };
        }
        if (preset === 'night_walk') {
          const isHall = d.name.includes('玄关') || d.name.includes('射灯');
          return {
            ...d,
            specs: {
              ...d.specs,
              isOn: isHall,
              brightness: isHall ? 30 : 0,
              colorTempK: 2700,
            },
          };
        }
        if (preset === 'away') {
          return { ...d, specs: { ...d.specs, isOn: false, brightness: 0 } };
        }
      }
      if (d.category === 'smart_curtain') {
        const ratio =
          preset === 'day' ? 1.0 : preset === 'home' ? 0.72 : preset === 'cinema' ? 0.05 : 0.0;
        return { ...d, specs: { ...d.specs, curtainOpenRatio: ratio } };
      }
      return d;
    });
    set({
      scenePreset: preset,
      project: { ...project, devices },
    });
    const labels: Record<ScenePreset, string> = {
      day: '日光模式',
      home: '回家模式',
      cinema: '观影模式',
      night_walk: '起夜微光模式',
      away: '离家模式',
    };
    get().showToast(`已切换至「${labels[preset]}」`);
  },

  setAvatarEnabled: (v) => set({ avatarEnabled: v }),
  setAvatarPosition: (pos) => set({ avatarPosition: pos }),
  setRightTab: (tab) => set({ rightTab: tab }),
  importProjectJson: (json) =>
    set({
      project: json,
      selectedDeviceId: null,
      selectedWallId: null,
    }),

  mirrorHorizontal: () => {
    const { project, avatarPosition } = get();
    const W = project.totalWidthMm;
    const normDeg = (d: number) => ((d % 360) + 360) % 360;
    const nextMirrored = !project.mirroredX;

    set({
      project: {
        ...project,
        mirroredX: nextMirrored,
        walls: project.walls.map((w) => ({
          ...w,
          start: [W - w.start[0], w.start[1]],
          end: [W - w.end[0], w.end[1]],
        })),
        rooms: project.rooms.map((r) => ({
          ...r,
          polygon: r.polygon
            .map(([x, y]) => [W - x, y] as [number, number])
            .reverse(),
        })),
        devices: project.devices.map((d) => ({
          ...d,
          position: [W - d.position[0], d.position[1], d.position[2]],
          rotationDeg: normDeg(180 - d.rotationDeg),
        })),
        underlay: {
          ...project.underlay,
          offsetXMm: W - (project.underlay.offsetXMm + project.underlay.widthMm),
          flipX: !project.underlay.flipX,
        },
      },
      avatarPosition: [W - avatarPosition[0], avatarPosition[1]],
    });
    get().showToast(
      nextMirrored ? '已左右镜像为「东户」朝向' : '已还原为「西户」原向'
    );
  },

  mirrorVertical: () => {
    const { project, avatarPosition } = get();
    const D = project.totalDepthMm;
    const normDeg = (d: number) => ((d % 360) + 360) % 360;

    set({
      project: {
        ...project,
        mirroredY: !project.mirroredY,
        walls: project.walls.map((w) => ({
          ...w,
          start: [w.start[0], D - w.start[1]],
          end: [w.end[0], D - w.end[1]],
        })),
        rooms: project.rooms.map((r) => ({
          ...r,
          polygon: r.polygon
            .map(([x, y]) => [x, D - y] as [number, number])
            .reverse(),
        })),
        devices: project.devices.map((d) => ({
          ...d,
          position: [d.position[0], D - d.position[1], d.position[2]],
          rotationDeg: normDeg(-d.rotationDeg),
        })),
        underlay: {
          ...project.underlay,
          offsetYMm: D - (project.underlay.offsetYMm + project.underlay.heightMm),
          flipY: !project.underlay.flipY,
        },
      },
      avatarPosition: [avatarPosition[0], D - avatarPosition[1]],
    });
    get().showToast('已执行南北上下镜像');
  },

  rotateProject90: () => {
    const { project, avatarPosition } = get();
    const W = project.totalWidthMm;
    const D = project.totalDepthMm;
    const normDeg = (d: number) => ((d % 360) + 360) % 360;

    set({
      project: {
        ...project,
        totalWidthMm: D,
        totalDepthMm: W,
        rotationDeg: normDeg((project.rotationDeg ?? 0) + 90),
        walls: project.walls.map((w) => ({
          ...w,
          start: [D - w.start[1], w.start[0]],
          end: [D - w.end[1], w.end[0]],
        })),
        rooms: project.rooms.map((r) => ({
          ...r,
          polygon: r.polygon.map(([x, y]) => [D - y, x] as [number, number]),
        })),
        devices: project.devices.map((d) => ({
          ...d,
          position: [D - d.position[1], d.position[0], d.position[2]],
          rotationDeg: normDeg(d.rotationDeg + 90),
        })),
      },
      avatarPosition: [D - avatarPosition[1], avatarPosition[0]],
    });
    get().showToast('已顺时针旋转整屋 90°');
  },
}));
