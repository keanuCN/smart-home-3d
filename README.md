# 智居 3D · SmartHome 3D Sim

面向全屋智能前装规划的 **Web 3D 空间设计与物理仿真工具**。支持上传户型图快速构建 2D/3D 空间，实时仿真 **Wi-Fi / Zigbee 多墙衰减热力图**、**毫米波雷达 / 传感器 3D 遮挡视场与跨区误触预警**、**灯光色温与虚拟人走动联动演练**，并自动生成 **水电改造避坑诊断与 BOM 硬件清单**。

## ✨ 核心特性

- **户型快速建模与底图对照**
  - 支持上传任意户型图垫底、透明度调节、**两点比例尺校准**与 2D 正交吸附画墙。
  - 按墙体材质自动区分 **混凝土承重墙 / 实心砖墙 / 轻体隔断 / 玻璃**，支持毫米级门窗开洞 3D 实时生成与「矮墙剖切」俯视模式。
- **Wi-Fi / Zigbee 穿墙衰减热力图**
  - 基于 **ITU-R P.1238 Multi-Wall 路径损耗模型**，自动识别射线穿过的承重墙、隔断墙及门洞衰减折减。
  - 支持 `5GHz` / `2.4GHz` / `Zigbee` 频段切换；在 2D/3D 中直接拖动路由器，热力图与信号健康仪表盘实时刷新。
- **毫米波雷达 / 传感器 3D 视场遮挡与防误触**
  - 射线级墙体遮挡仿真，直观渲染真实覆盖扇区；自由调整安装高度、水平旋转角、探测距离与 FOV。
  - 自动检测波束是否穿门扫入相邻房间，给出**跨区误触预警**。
- **灯光场景与“虚拟人走动”联动演练**
  - 一键切换**白天 / 回家 / 观影 / 起夜**模式，实时模拟 2700K–6500K 色温、亮度与电动窗帘开合动画。
  - 开启**「走动演练」**后，支持 `WASD` 或点击地板移动虚拟测试人员，实时触发经过区域的雷达传感器与同房间灯光。
- **水电避坑诊断 & BOM 预算导出**
  - 自动校验零火开关预留零线、窗帘盒插座尺寸、PoE 超六类网线预埋、5GHz 弱信号死角与雷达跨区误触。
  - 按真实主流设备参数汇总预算，支持一键导出 **CSV 表格（Excel 可直接打开）** 与 **JSON 工程文件**。

## 🛠 技术栈

- **前端框架**：React 18 + TypeScript + Vite 6 + Tailwind CSS v4
- **3D 渲染**：Three.js + React Three Fiber (R3F) + Drei
- **状态管理**：Zustand
- **图标库**：Lucide React

## 🚀 本地运行

```bash
# 安装依赖
npm install

# 启动开发服务器
npm run dev

# 生产环境构建
npm run build
```

## 📁 项目结构

```text
src/
├── components/
│   ├── Scene3D.tsx          # Three.js 3D 空间、热力图平面、雷达视场、设备拖拽与虚拟人
│   ├── Canvas2D.tsx         # 2D 底图编辑、比例尺校准、正交画墙与平面仿真视图
│   ├── TopBar.tsx           # 顶部模式切换、图层开关、场景预设与导入导出
│   ├── LeftCatalog.tsx      # 信号健康仪表盘、底图工具与智能设备库
│   └── RightInspector.tsx   # 属性编辑器、水电避坑诊断与 BOM 清单导出
├── engine/
│   ├── geometry.ts          # 墙体门窗分段开洞、线段相交、点在多边形内与色温转换
│   ├── wifiSimulation.ts    # 多墙对数距离路径损耗与热力图计算引擎
│   ├── sensorSimulation.ts  # 传感器射线遮挡截断、跨区误触与虚拟人触发检测
│   └── wiringChecker.ts     # 水电前装规则校验与避坑诊断引擎
├── data/
│   ├── deviceCatalog.ts     # 智能家居主流设备参数与参考价目录
│   └── presets.ts           # 内置户型样板数据
├── store/
│   └── useProjectStore.ts   # Zustand 统一状态中心
└── types/
    └── floorplan.ts         # Canonical Floorplan & SmartDevice TypeScript 模型
```
