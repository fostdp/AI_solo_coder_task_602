# 冰川动力学冰崩模拟系统

一个基于物理模型的交互式冰川冰崩模拟网页游戏，融合了冰川动力学、断裂力学和摩擦滑移模型。

## 📋 目录

- [系统概述](#系统概述)
- [技术架构](#技术架构)
- [物理模型](#物理模型)
- [冰川灾害预警策略](#冰川灾害预警策略)
- [快速开始](#快速开始)
- [Docker部署](#docker部署)
- [API接口](#api接口)
- [模块说明](#模块说明)

---

## 系统概述

本系统是一个教育性质的冰川冰崩模拟平台，用户可以通过调节气温和降水参数，观察冰川演化过程和冰崩触发机制。系统基于真实的冰川动力学模型，包含：

- **冰流动力学模块** - Glen's flow law 冰流计算
- **裂隙扩展模块** - 冰温相关的断裂韧性模型
- **滑移模块** - 摩擦系数和冰岩界面水压效应
- **实时可视化** - Canvas 2D 动画渲染
- **数据记录** - 完整的冰崩事件时间序列记录

---

## 技术架构

```
┌─────────────────────────────────────────────────────────┐
│                      前端 (React 18)                    │
├──────────────────┬──────────────────┬───────────────────┤
│  GlacierCanvas   │  ControlPanel    │  WarningPanel     │
│  (Canvas渲染)    │  (参数控制)      │  (预警显示)       │
├──────────────────┴──────────────────┴───────────────────┤
│                    Zustand 状态管理                      │
├─────────────────────────────────────────────────────────┤
│                   GlacierDynamics 引擎                  │
├──────────────┬───────────────┬──────────────────────────┤
│  IceFlow     │  CrackProp    │        Slip              │
│  冰流模块     │  裂隙扩展模块  │        滑移模块          │
└──────────────┴───────────────┴──────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────┐
│                    后端 (Express.js)                    │
├─────────────────────────────────────────────────────────┤
│  /api/records/*  - 冰崩记录与统计                       │
│  SQLite          - 数据持久化                           │
└─────────────────────────────────────────────────────────┘
```

### 技术栈

- **前端**: React 18 + TypeScript + Vite + TailwindCSS
- **状态管理**: Zustand
- **渲染引擎**: Canvas 2D API
- **后端**: Express.js
- **数据库**: SQLite (内存存储)
- **部署**: Docker Compose + Nginx

---

## 物理模型

### 1. 冰流动力学 (Glen's Flow Law)

```
ε̇ = A * τ^n
其中:
  - ε̇: 应变率
  - A: 温度相关的流动参数
  - τ: 剪应力
  - n: 流动指数 (n=3)
```

**温度敏感性**:
- 冰流速度随温度升高呈指数增长
- 高温冰 (-2°C) 流速 > 低温冰 (-15°C) 流速

### 2. 断裂力学模型

**断裂韧性 (冰温相关)**:
```
K_ic(T) = K_base / exp(0.15 * (T + 10))
```

**特性**:
- -15°C: 断裂韧性 ≈ 211.7 kPa·m^0.5
- -2°C: 断裂韧性 ≈ 30.1 kPa·m^0.5
- 温度升高，韧性降低约 **7倍**

**应力强度因子 (SIF)**:
```
SIF = σ * sqrt(π * a) * (1 + 1/K_factor)
```
当 SIF > K_ic 时，裂隙开始扩展。

### 3. 摩擦滑移模型

**摩擦系数 (冰温相关)**:
```
μ(T) = μ_base / (1 + 0.02 * max(0, T + 5))
```

**冰岩界面水压效应**:
- 融水速率 = 融化因子 * max(0, T + 2)
- 有效正应力 = 总应力 - 孔隙水压力
- 水压升高 → 有效应力降低 → 滑动概率增加

---

## 冰川灾害预警策略

### ⚠️ 预警等级体系

| 等级 | 风险值 | 颜色 | 状态描述 | 响应措施 |
|------|--------|------|----------|----------|
| **安全** | 0-25 | 🟢 绿色 | 冰川稳定 | 正常监测 |
| **注意** | 25-50 | 🟡 黄色 | 应力累积 | 增加观测频率 |
| **警戒** | 50-75 | 🟠 橙色 | 裂隙扩展 | 启动预警预案 |
| **危险** | 75-100 | 🔴 红色 | 即将崩塌 | 紧急疏散 |

### 📊 预警指标

#### 1. 关键阈值

| 指标 | 安全阈值 | 警戒阈值 | 危险阈值 |
|------|----------|----------|----------|
| 气温 | < -8°C | -5°C ~ -8°C | > -5°C |
| 日降水 | < 30mm | 30-50mm | > 50mm |
| 应力水平 | < 30 | 30-60 | > 60 |
| 裂隙深度 | < 20% | 20-50% | > 50% |
| 滑动概率 | < 0.3 | 0.3-0.6 | > 0.6 |

#### 2. 多指标综合评分

```
风险评分 = 0.4*气温因子 + 0.3*降水因子 + 0.3*应力因子

其中:
  气温因子 = max(0, (T + 15) / 13 * 100)  // T ∈ [-15, -2]
  降水因子 = min(100, P / 100 * 100)     // P ∈ [0, 100]
  应力因子 = min(100, σ / 80 * 100)      // σ ∈ [0, 80]
```

### 🎯 预警触发条件

#### 条件 A: 单一指标突破危险阈值
- ✅ 气温 > -3°C **持续24小时**
- ✅ 日降水 > 60mm
- ✅ 裂隙穿透冰厚 > 70%

#### 条件 B: 多指标组合触发
- ✅ 气温 > -5°C **且** 降水 > 40mm
- ✅ 滑动概率 > 0.5 **且** 应力 > 50
- ✅ 风险评分 > 70 **持续6小时**

### 🔔 预警发布流程

```
1. 实时监测
   ├── 气温/降水传感器
   ├── 冰温/应力监测
   └── 裂隙影像识别

2. 数据分析 (每15分钟)
   ├── 趋势分析 (过去24h)
   ├── 模型预测 (未来6h)
   └── 风险评估

3. 预警决策
   ├── 自动: 阈值触发 → 发布预警
   └── 人工: 专家确认 → 升级/降级

4. 信息发布
   ├── 预警中心 → 相关部门
   ├── 短信/APP推送 → 受影响群众
   └── 应急广播 → 周边区域
```

### 🚨 冰崩应急响应

#### 预警阶段 (风险值 50-75)
1. ✅ 启动24小时值班制度
2. ✅ 加密监测频次 (每30分钟一次)
3. ✅ 通知应急队伍待命
4. ✅ 发布预警通知至潜在受影响区域

#### 紧急阶段 (风险值 > 75)
1. ✅ 立即发布红色预警
2. ✅ 启动疏散预案
3. ✅ 封闭危险区域道路
4. ✅ 应急救援队伍到位
5. ✅ 实时跟踪冰崩进程

#### 灾后响应
1. ✅ 快速评估灾害损失
2. ✅ 搜救行动
3. ✅ 道路/基础设施抢修
4. ✅ 环境影响评估
5. ✅ 数据分析与模型优化

---

## 快速开始

### 开发环境

```bash
# 安装依赖
npm install

# 启动开发服务器
npm run dev

# 启动后端API
npm run server

# 类型检查
npm run check
```

### 访问地址

- 前端应用: http://localhost:5173
- 后端API: http://localhost:3000

---

## Docker部署

### 一键启动

```bash
# 构建并启动所有服务
docker-compose up -d

# 查看服务状态
docker-compose ps

# 查看日志
docker-compose logs -f

# 停止服务
docker-compose down
```

### 服务架构

```
docker-compose.yml
├── frontend (端口: 5175)
│   └── React + Vite 构建产物
├── backend (端口: 3000)
│   └── Express.js API 服务
│   └── 数据卷: backend-data (SQLite数据库)
└── nginx (端口: 80, 443)
    └── 反向代理 / 负载均衡
    └── SSL/TLS 支持
```

### 环境变量

```env
# 前端
VITE_API_URL=http://localhost:3000

# 后端
NODE_ENV=production
PORT=3000
DATABASE_URL=file:./data/glacier.db
```

---

## API接口

### 冰崩记录

#### 获取冰崩记录列表
```http
GET /api/records/avalanche?limit=50
```

#### 提交冰崩记录
```http
POST /api/records/avalanche
Content-Type: application/json

{
  "temperature": -5,
  "precipitation": 60,
  "stressLevel": 75,
  "score": 850,
  "warningTime": 120,
  "iceVolume": 2500,
  "startPosition": { "x": 200, "y": 150 },
  "slope": 30
}
```

#### 获取时间序列数据
```http
GET /api/records/avalanche/:id/timeseries
```

**响应示例**:
```json
{
  "success": true,
  "data": {
    "id": 1,
    "iceVolume": 2500,
    "severity": "medium",
    "totalTravelDistance": 85.5,
    "maxVelocity": 28.3,
    "timeSeries": [
      {
        "time": 0,
        "volume": 2500,
        "position": { "x": 200, "y": 150 },
        "velocity": 0,
        "distance": 0
      },
      {
        "time": 0.1,
        "volume": 2426,
        "position": { "x": 200.2, "y": 150.1 },
        "velocity": 2.1,
        "distance": 2.4
      }
    ]
  }
}
```

#### 获取运动轨迹
```http
GET /api/records/avalanche/:id/trajectory
```

### 统计数据

#### 获取体积统计
```http
GET /api/records/statistics
```

#### 获取距离统计
```http
GET /api/records/distance-statistics
```

#### 获取体积历史
```http
GET /api/records/volume-history?limit=50
```

### 其他接口

```http
GET    /api/records/climate          # 气候记录
POST   /api/records/climate          # 提交气候数据
GET    /api/records/highscores       # 排行榜
```

---

## 模块说明

### 核心引擎模块

| 模块 | 文件 | 功能 |
|------|------|------|
| **主引擎** | [GlacierDynamics.ts](src/engine/GlacierDynamics.ts) | 整合三个子模块，协调更新流程 |
| **冰流模块** | [IceFlowModule.ts](src/engine/modules/IceFlowModule.ts) | Glen's flow law 冰流计算 |
| **裂隙扩展** | [CrackPropagationModule.ts](src/engine/modules/CrackPropagationModule.ts) | 断裂韧性与裂隙扩展 |
| **滑移模块** | [SlipModule.ts](src/engine/modules/SlipModule.ts) | 摩擦系数与水压效应 |

### UI组件

| 组件 | 文件 | 功能 |
|------|------|------|
| **冰川画布** | [GlacierCanvas.tsx](src/components/GlacierCanvas.tsx) | Canvas动画渲染 |
| **控制面板** | [ControlPanel.tsx](src/components/ControlPanel.tsx) | 气温/降水/速度调节 |
| **预警面板** | [WarningPanel.tsx](src/components/WarningPanel.tsx) | 风险等级仪表盘 |
| **数据面板** | [DataPanel.tsx](src/components/DataPanel.tsx) | 冰崩记录与统计 |

---

## 游戏玩法

### 🎮 操作说明

1. **调节参数**
   - 🌡️ **气温滑块**: 控制冰川温度 (-15°C ~ -2°C)
   - 🌧️ **降水滑块**: 控制降水量 (0 ~ 100 mm/day)
   - ⚡ **速度滑块**: 控制模拟速度 (0.5x ~ 3x)

2. **观察指标**
   - 📊 **风险仪表盘**: 实时显示冰崩风险等级
   - 📈 **应力指示**: 冰川内部应力水平
   - 💔 **裂隙扩展**: 蓝色裂纹表示裂隙深度
   - 💧 **水压效应**: 冰下水位变化

3. **预警得分**
   - **提前预警**: 在冰崩发生前发出预警获得高分
   - **准确判断**: 避免误报（虚报扣50分）
   - **响应速度**: 预警越早，得分越高

### 🏆 得分机制

```
基础分 = 1000
预警时间奖励 = min(500, warningTime * 5)
误报惩罚 = -50 * 误报次数
最终得分 = 基础分 + 预警时间奖励 + 误报惩罚
```

---

## 测试验证

```bash
# 运行功能测试
npm run test

# 运行模块化验证测试
npm run test:modular
```

**测试覆盖率**:
- ✅ 冰流模块: 3/3 (100%)
- ✅ 断裂韧性: 3/3 (100%)
- ✅ 摩擦系数: 3/3 (100%)
- ✅ 水压效应: 3/3 (100%)
- ✅ 集成模型: 5/6 (83%)

---

## 开发指南

### 目录结构

```
src/
├── components/         # React组件
│   ├── GlacierCanvas.tsx
│   ├── ControlPanel.tsx
│   ├── WarningPanel.tsx
│   └── DataPanel.tsx
├── engine/            # 物理引擎
│   ├── GlacierDynamics.ts
│   └── modules/
│       ├── IceFlowModule.ts
│       ├── CrackPropagationModule.ts
│       └── SlipModule.ts
├── store/             # 状态管理
│   └── useSimulationStore.ts
└── types/             # 类型定义
    └── simulation.ts

api/                   # 后端代码
├── app.ts
└── routes/
    └── records.ts

tests/                # 测试文件
├── glacier-dynamics.test.ts
└── modular-validation.test.ts
```

### 扩展开发

**添加新的物理效应**:
1. 在对应模块中实现计算逻辑
2. 在 `GlacierDynamics.update()` 中调用
3. 在 `GlacierCanvas.tsx` 中添加可视化

**添加新的API端点**:
1. 在 `api/routes/records.ts` 中定义路由
2. 添加数据处理逻辑
3. 更新前端调用

---

## 📄 许可证

MIT License

## 🤝 贡献

欢迎提交 Issue 和 Pull Request！

---

## 📚 参考文献

1. Glen, J.W. (1955). The flow law of ice.
2. Paterson, W.S.B. (1994). The Physics of Glaciers.
3. Schulson, E.M. (2001). Fracture of ice and brittle compressive failure.
4. Iken, A. (1981). The effect of the subglacial water pressure.
