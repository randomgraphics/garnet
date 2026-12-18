# Task: 太虚 Prototype 0.1 · Single Room

---
## Goals

以一个固定房间验证从参考图和描述到可检查三维场景的流程。M1 验收自动生成的完整白模及多视角空间输出。M2 验收受白模约束的视图，并定位跨视角漂移。

---
## Design

[技术设计 v0.2](../../../src/taixu/AI-World-Design-v0.2.md) 定义里程碑、任务依赖和验收标准。本文件记录执行顺序和证据。首轮先用命令行保存各阶段产物，便于区分解析、布局和渲染问题。

Scene IR 保存可编辑的对象身份、布局和约束。导入时验证坐标和单位，再映射到运行时。现有 GNtaixu 使用微米尺度的 E2 Form 和 PrimeView，保留为显示与交互参考。运行时快照不能替代 Scene IR。

---
--- PROGRESS (resume from "Last completed" / "In progress") ---
Last completed: Phase 0.1 — 已整理文档和旧原型记录，待用户签收。
  Phase 0.1: 对齐 v0.2 里程碑与现有 GNtaixu 能力。
In progress: 当前无实施任务。下一步为 Phase 1.1（T1 基准输入），尚未开始。
--- END PROGRESS ---

--- REFERENCE ---

- [产品方向](../../../src/taixu/README.md) · [现有程序](../../../src/taixu/prototype/README.md) · [旧原型记录](../../TAIXU_FIRST_MILESTONE.txt)
- [文档整理记录](assignments/01-direction.md)

--- BUILD / CI ---

文档变更核对相对链接、任务依赖、源码和提交记录。现有程序按原型 README 构建。新工具的命令和样例在实现后记录，设计中的 CLI 仅为提案。

--- WORKFLOW / CONVENTIONS ---

每次执行记录输入版本、命令、输出位置和未通过项。C1–C3 仅用于追溯旧原型。存档和 Python 绑定暂缓，不阻塞 T1。保留工作记录至用户明确签收。

--- TASK BREAKDOWN ---

Phase 0: 对齐方向

  Task 0.1: 统一文档入口和里程碑命名，核对旧原型状态。
    Verify: 从产品 README 可到达设计、运行说明和工作记录，现有命令与 main.cpp 一致。
    Commit: "docs(taixu): align prototype records with Single Room (Phase 0.1)"

Phase 1: M1 白模

  Task 1.1: T1 固定房间输入。
    Verify: 1–3 张参考图、描述、带单位的已知尺度和预期对象清单能逐项对应。
    Commit: "docs(taixu): define the room benchmark (Phase 1.1)"

  Task 1.2: T2 根据 T1 定义 Scene IR 并手写样例。
    Verify: 用 schema 核对样例，确认坐标、单位、ID、包围盒、版本和证据可解释。
    Commit: "feat(taixu): define Scene IR and room fixture (Phase 1.2)"

  Task 1.3: T3 用 T2 样例搭建白模查看器。
    Verify: 漫游并导出相机、深度、法线和对象 ID。用样例核对对象位置及 ID。
    Commit: "feat(taixu): render and inspect room fixtures (Phase 1.3)"

  Task 1.4: T4 根据 T1 和 T2 生成布局候选，可与 T3 并行。
    Verify: 追溯候选到原始响应、置信度和实例掩码。
    Commit: "feat(taixu): capture room layout candidates (Phase 1.4)"

  Task 1.5: T5 结合 T3 和 T4 验证空间约束。
    Verify: 从 T1 自动生成白模，核对多视角投影、支撑、穿插、门窗和边界，留存空间检查结果。
    Commit: "feat(taixu): validate generated room layouts (Phase 1.5)"

Phase 2: M2 多视角

  Task 2.1: T6 用通过 T5 的白模生成受控视图。
    Verify: 每个候选均可追溯到相同相机组、G-buffer 和生成参数。
    Commit: "feat(taixu): generate constrained room views (Phase 2.1)"

  Task 2.2: T7 对比 T6 和无条件基线并反馈修正。
    Verify: 用同组视角定位结构漂移，保留修正前后的证据和耗时。
    Commit: "feat(taixu): evaluate cross-view drift (Phase 2.2)"

--- SUMMARY OF FILES TO TOUCH ---

Phase 0: `src/taixu/` 下的文档、`agent/TAIXU_FIRST_MILESTONE.txt` 和本工作目录。
Phase 1–2: 基准输入、IR、查看器、适配器和评估工具的路径在各任务启动时确定。
