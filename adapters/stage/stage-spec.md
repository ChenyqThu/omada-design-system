# Omada Stage Adapter (`v4.2.1`)

把 Stageshow 的舞台动效工艺接进 Omada：产品官网与发布页上的 faux UI 动画、hero 动画、功能卡片、bento 格、光标演示、系统故事。工艺规范、kit 与全部范例来自 `skills/stageshow/`（MIT，未修改快照）；Omada 只提供外观层（`look-omada.css`）、预览器、拍摄与单文件构建脚本，以及 Omada 金样例。

静态图表仍走 `adapters/diagram/`，可编辑流程仍走 `adapters/flow/`，成片视频已统一归口至外部独立视频工厂 `omada-reel`（不在本仓库或本 MCP 范围内）。

## 规则归属

| 范围 | 遵循 |
|---|---|
| 动效、构图、阴影、玻璃、窗口与设备外观、节奏、过场 | Stageshow：`skills/stageshow/SKILL.md` 与 `references/` |
| 颜色、字体、品牌标志 | Omada token（经 `look-omada.css` 映射） |
| `core/rules.md` 的视觉禁则（无阴影、无玻璃等） | **不适用于舞台**。2026-11-04 由 Lucien Chen 决定：舞台按 Stageshow 原样保留阴影、玻璃与窗口质感 |
| 真实性 | 沿用 Omada：不编造业务数据；样例数字明确为演示 |

两套规则冲突时，舞台内部以 Stageshow 为准；舞台以外的页面框架（标题、版式、弹窗等）仍按 `core/rules.md`。

## 外观层 look-omada

`look-omada.css` 引入 `core/fonts.css` 与 `core/tokens.css`，把 Stageshow kit 的 `--ss-*` token 映射到 Omada：

- 品牌色 `--ss-accent` → Omada 绿；`--ss-accent-soft` → 浅绿底。
- 字体 `--ss-font` → Manrope + Noto Sans SC（PingFang 优先走系统）。
- 纸面、文字、分隔线 → Omada 语义 token，亮色与暗色各一套（`<Stage theme="light|dark">`）。
- 阴影、圆角、玻璃保持 Stageshow 默认值。
- `.omd-stage-mark`：舞台内用的 Omada 标志（mask 上色，跟随 `currentColor`）。

用法：`<Stage className="look-omada">…</Stage>`，或在外层容器加 `class="look-omada"`。上游范例都可以套这层外观预览：`?capture=upstream:<id>&look=omada`。

## 按需加载

`stage-map.json` 是范例索引，**不要整包读取 `skills/stageshow/examples/`**。

1. 先读 `alwaysRead`（本文件、`skills/omada-stage/SKILL.md`、上游 `SKILL.md`）。
2. 动手前读 `readBeforeBuilding`（craft、framing、motion）。
3. 在 `stage-map.json` 里按 `omadaUse` 与 `note` 选 1–3 个范例，只打开该条目 `files` 与 `refs` 列出的文件。
4. 交付前读 `readBeforeHandover`（rehearse、verify、review）。

范例分四类（`route`）：

| route | 数量 | 用法 |
|---|---|---|
| gold | Omada 1 + 上游 30 | 可以整体复制作为起点 |
| reference | 27 | 借一个交互，不借对方产品的身份与界面 |
| specimen | 14 | 查某个部件的写法，不照搬构图 |
| teaching | 1 | 坏例 / 好例对照，用于诊断；坏例永远不作起点 |

Omada 题材优先从 Omada 金样例起步。上游范例里出现的第三方产品名、应用图标、品牌图形只作参考，交付前全部换成 Omada 自有内容。

## 工作流

```bash
cd adapters/stage && npm install          # 一次
npm run dev                               # http://127.0.0.1:4410/  预览器：Omada 金样例 + 全部上游范例
npm run film -- omada-licenses --gate     # 拍摄 + 排练门禁（rehearse）
npm run film -- omada-licenses --gate --width 390   # 窄屏
npm run build:one -- omada-licenses       # 单文件 HTML → dist/stage/omada-licenses.html
```

1. **立主张**：一句话说清这段动效要让人记住什么，再定场景、节拍与循环方式（参照上游 `references/choreography.md`）。
2. **选起点**：Omada 金样例或 `stage-map.json` 里的 gold 条目；新建目录 `adapters/stage/examples/<id>/index.tsx`，默认导出一个组件。
3. **换内容**：Omada 产品名、界面文案、设备与数字；数字写明演示用途。
4. **拍摄**：`film_stage.mjs` 调用上游 `film.mjs`（不修改），输出联系表 PNG；`--gate` 跑排练门禁。
5. **修问题**：门禁里标成 never-intentional 的问题必须修；其余逐条判断，并与上游同名范例的基线对照，区分「继承自上游」与「本次引入」。
6. **构建**：`build_stage.mjs` 把 JS、CSS、字体全部内联成一个 HTML，零外部请求；Noto Sans SC 自动子集化到范例实际用到的字符。
7. **交付**：单文件 HTML（可嵌网页、Notion、邮件预览）+ 联系表 PNG。需要成片时，用 `adapters/video/scripts/capture_pages.cjs` 采集该 HTML 作为视频镜头素材。

## 门禁口径

- `rehearsal passed` 是必要条件，不是充分条件；上游 `verify.md` 与 `review.md` 的人工复核仍然要做。
- 沙盒或低配机器上采样间隔会超过 40 ms，门禁会标记 `inconclusive`，这时以联系表与实际观看为准。
- `--width 390` 的窄屏门禁与桌面门禁分开记录。

## 目录

| 路径 | 内容 |
|---|---|
| `look-omada.css` | Omada 外观层 |
| `stage-map.json` | 范例索引（`scripts/build_stage_map.py` 生成，`--check` 校验） |
| `examples/omada-licenses/` | Omada 金样例：Omada Central 许可证激活（由上游 `subscriptions` 改写） |
| `viewer/` | Vite 预览器与拍摄路由 |
| `scripts/film_stage.mjs` | 拍摄 / 门禁包装 |
| `scripts/build_stage.mjs` | 单文件 HTML 构建 |
