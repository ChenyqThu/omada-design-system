# Omada Design System v4.2.1 · Core Rules（禁则 + Token 契约 + 生态边界）

> 本仓库采用**统一单一版本号（v4.2.1）**管理 CLI、Remote MCP 与全部 6 个子 Skill；下文各章节标题中的 `v3.2.1` / `v3.4.0` / `v4.0.0` 仅标注该条规则边界引入的历史里程碑。
>
> 本仓库的共享设计真源。适用于 **Deck (PPT)、Flyer / Datasheet (A4)、Editorial Diagram (27 类静态图)、Dynamic Flow (AntV X6 业务流程图)、Benchmark (多级雷达图 + 智能断轴时间轴)、Narrative Brief (方案简报页)** 与 **Stage (Stageshow 官网动效)**。
>
> **生态边界（五柱矩阵分工）**：
> - **Controller 产品 UI 原型 / PRD 控制台 Demo** → 使用 `omada-ui-kit`（`@chenyqthu/omada-ui-kit`；*本地独立仓库/Skill，当前尚未接入 Remote MCP；MCP 的 `omada_query_assets` 仅提供桥接的静态 SVG/PNG 图形资产，不等同于完整 React UI Kit*）
> - **成片宣传视频 / 语音配乐卡拍 / Remotion 电影运镜** → 使用 `omada-reel`（`omada-promo-director`；*本地独立视频工厂仓库，当前尚未接入 Remote MCP；本 MCP 无法直接生成 MP4 视频*）
> - **真实产品规格 / 硬件参数 / FAQ / 版本特性** → 优先查询 `jarvis-kos`（`source_id: "omada"`），禁止凭空编造数据

## 三条使用铁律
1. **按 token 引用，不抄死值** —— 写 `var(--brand)` / `var(--type-body)`，不写 `#00A870` / `26px`。
2. **需加载的字体与资源全部自托管；系统字体只引用、不打包** —— 禁止外链 CDN / 远程图片 / 远程图标；离线必须正确渲染。
3. **单一真源** —— 改版只改 `core/`；format 适配层不得私自定义色值/字体。

## 禁则（视觉锁定，务必遵守）
1. 无渐变 / 无玻璃拟态（backdrop-filter）/ 无 emoji / 无感叹号。
2. 分层只靠：发丝边 `var(--line)` + 底色差（paper / paper-alt / ink）；**卡片、内容块不用阴影**，仅浮层（tooltip / popover / 下钻 / 轮播箭头）用 `--shadow-*`。
3. 视觉强调用 `var(--brand)`；可操作填色用 `--action-*`，小字号链接用 `--link`；红 / 橙仅作语义状态；**数据序列只用 `var(--chart-*)`**，不写裸 hex。
4. 圆角克制：按钮 3px、输入/标签 4px、卡片 8px、面板 12、抽屉/模态 16。
5. 字重阶梯：大字轻（300），小字重（500–600）；正文最小 `--type-small`。
6. 所有颜色 / 字号 / 间距走 `var()`（版面常量、SVG 内联坐标除外）。
7. kicker 在标题上方；标题左对齐（宣言 / 封面除外）。
8. **无真实数据不用数据版式**（stat / kpi / databar / 图表禁止编造数字）。

## 两层 Token 架构
- **Foundation**（`--omada-green-*`、`--grey-*`、原始图表色）：只定义色值，不带语义。
- **Semantic**（`--brand` / `--text-1` / `--paper` / `--chart-*` / `--ok` …）：按主题映射。组件只引 Semantic。

## 渐进式加载（v2 核心）
同一组件 = 同一份 `core/components.css`，在不同 **scale 副本**下自动适配。
format 只提供 `<html data-format>`（deck / web / print / ui / video）与薄薄的骨架层。
加载顺序见 `manifest.json` 与 `README.md`。video 不走 DOM 加载：`adapters/video/` 经 `tokens.video.json`（由 CSS 生成）读取同一真源，规则见 `adapters/video/video-spec.md`。

## 字体与图标替代实现
TP-Link Aktiv → Manrope；产品图标 → 线性家族（Lucide 风）；品牌 O 标为真实 SVG（`core/assets/`）。
有明确再分发许可的官方字体才可放进 `core/fonts/` 并在 `core/fonts.css` 加 `@font-face`、排到 `--font-sans` 首位即可。

---

## v3 新增硬规则

### 品牌 logo
- 顶部 / 页脚 logo **一律品牌绿**（`var(--brand-logo)`），深底页可明确反白。
- 不要用 `<img src="omada-logo.svg">` 直接上头：`<img>` 不继承 `currentColor`，会渲染成黑色。用 `.brand-logo`（mask 上色）或内联 SVG。

### 章节标题组
- 标题满宽左对齐；**副标题不得全宽**，一律走 `.sec-sub`（`--measure-sub`，默认 62ch；hero 收窄到 46ch）。
- kicker 仍在标题之上。

### 翻转卡片矩阵
- 正面放结论，背面放依据 / 数据来源；`--flip-h` 是最小高度，两面按内容共同撑高，不允许溢出。
- 卡片必须可键盘达到（用 `<button class="flipcard">`）；降动效偏好下改渐隐，打印时正反面平铺。
- 翻转只用于「结论 ↔ 依据」这类双层信息，不用作装饰动效。

### 弹窗
- 三段结构 `.omd-head / .omd-body / .omd-foot`；必须支持 ESC 与背景关闭，焦点归还触发元。
- 弹窗是唯一允许用阴影的层（浮层）；卡片 / 按钮仍然无阴影。
- 每个弹窗底部最多一个主绿按钮。

### X6 流程图
- 图形只用 `--brand` 与 `--chart-*`；语义色仅表状态。
- 渲染器必须保持离线自包含（内联 X6，零外部请求）。
- 弹窗内的流程图一律延迟挂载，不拖累首屏。
- 真实交付不编造业务流程；样例允许明确标示 DEMO，不得冒充业务实况。

---

## v3.1 新增硬规则

### 快捷键
- 一个页面只能有**一张**快捷键表：全部走 `Omada.keys.add()`。面板与实际行为共用同一份数据，不允许另写一份「快捷键说明」静态表——说明与行为会漂移。
- 必须可发现：页面上至少一处 `[data-keys]` 入口或 `.omd-keyhint` 提示行；`?` 始终可开关面板。
- 不抢用户：输入框 / textarea / 可编辑区内不响应；带 ⌘ / Ctrl / Alt 的组合键一律放行；焦点在按钮 / 链接上时，空格与回车归该按钮。
- 单键优先给高频动作；破坏性动作（删除）只绑 `Delete` / `Backspace`，不绑字母键。
- 快捷键失效要有反馈：比如未选中对象就按编辑键，必须 toast 提示，不允许静默失败。
- iframe 里的画布必须把按键 `postMessage` 回宿主（`type:'hostkey'`）；「点一下画布快捷键全死」是缺陷，不是限制。

### 画布优先
- 画布类页面空间不够时，**先压缩 chrome（标题 / 规则 / 工具条），不压画布**。
- 长文本用 `.omd-clamp` 夹行 + `.omd-more` 展开，不允许直接截断或隐藏；打印时自动全展开。
- 控制条用 `.omd-subbar`，场景切换用带数字 `kbd` 的 `.omd-tab`；缩放用 `.omd-seg` 三档，不另造按钮。

### 步骤器
- 只用于**有先后顺序**的内容；平行关系用 tab 或卡片矩阵。
- 步骤条、圆点、页码三者同步；首 / 末步的方向键按钮必须 `disabled`，不循环。
- 每屏只讲一件事，标题区用 `.omd-slide-head`（kicker + 标题 + 一句话）。

### 母子折叠表
- 母行是人看的汇总，子行是系统对账的明细；子行必须带类型 chip（如 DEVICE / SERVICE）。
- 数字列统一右对齐用 `.is-num`（tabular-nums）；列宽走 `--tree-cols`，不在行上写死宽度。
- 同上：无真实数据不做订单表。演示数据必须标 demo。


---

## v3.2 新增硬规则：Editorial Diagrams

- 先写清图要表达的结论，再选类型；类型路由只认 `adapters/diagram/type-map.json` 的 27 种。
- 默认静态、完整、自包含；只有「顺序解释」才可选 reveal / step / loop，降动效时必须回到完整静态帧。
- 目标密度 4/10；优先删除节点，不用装饰填空。品牌绿只给 1–2 个焦点。
- Mermaid / draw.io 只保留语义与关系，必须重绘，不复用原坐标、填色或截图。
- 静态编辑型图走 `adapters/diagram/`；需要拖拽、重连、自动布局、场景或 JSON 回写才走 `adapters/flow/`。
- 内容型 SVG 必须有 `role=img`、唯一 title/desc ID 与 `aria-labelledby`；连接线不可穿过标签。

## v3.2.1 交付边界
- CSS 是当前 token 真源；`tokens.snapshot.json` 从 CSS 生成。本文是使用规则，不是可执行校验器。
- Logo 恒定品牌绿；不要再把品牌展示色同时当作白字按钮背景。正文对比度按当前字号/背景验证，不以颜色名字代替测试。
- 所有闭合弹窗须 hidden/inert；打开后只允许最上层响应 Esc、恢复焦点。关闭状态不预挂流程 iframe。
- 同键可在不同 scope 使用；同 scope 的冲突须修复或通过明确条件区分。
- 源码开发使用 HTTP，离线交付使用 `dist/`。不得把相对路径源码当成自包含 HTML。
- 字体：系统 PingFang / Cascadia 只引用、不随包分发。自托管 Manrope + Noto Sans SC；字体许可证与版权说明随包。
- 回归覆盖以 `QA-REPORT.md` 为准，不用「27 类型」「离线」或一次自动扫描暗示全面认证。

- 纯装饰图标 SVG 使用 `aria-hidden="true"` 与 `focusable="false"`，不强行加入重复的 title/desc。

## v4.0.0 生态与主题升级
- **多子品牌语义开关**：`<html data-brand="omada | omada-pro | vigi | festa">` 与 `data-theme="light | dark"` 正交组合；所有组合的主按钮与链接均须满足 WCAG AA `>= 4.5:1`（`pnpm check:tokens` 自动校验）。
- **视频能力收敛**：v3.3 的 Remotion 视频适配层已统一归口至 `omada-reel`；原 `earshot` 音效角色映射留档于 `docs/sfx-omada-kit.json`。
- **资产与令牌桥**：架构图、PPT、Datasheet 需引用官方硬件外观或网络图标时，使用 `node scripts/query-assets.mjs` 从 `omada-ui-kit` 桥接目录选取已验证资产，不手画粗糙设备方块。

## v3.4.0 舞台边界（Stage Adapter）
- 舞台（`adapters/stage/`，Stageshow kit 渲染的产品动效）内部按 Stageshow 工艺规范执行，**本文禁则不适用**：阴影、玻璃、窗口质感保持 Stageshow 原样（Lucien Chen，2026-11-04 决定）。
- 舞台的颜色、字体与标志仍取 Omada token：一律经 `adapters/stage/look-omada.css`。
- 舞台以外的页面框架（标题组、版式、弹窗等）仍按本文执行；不编造业务数据的要求同样适用于舞台。
- 交付不得出现上游范例中的第三方产品身份（应用图标、品牌图形、产品名）。
