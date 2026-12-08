# omada-licenses · 排练记录

起点：上游 `skills/stageshow/examples/subscriptions`（MIT）。改写：Omada Central 许可证激活，两个场景（Harbor View 酒店、Maple Court 公寓），数字为演示用途。

## 门禁（2026-11-04，沙盒 Chromium）

| 宽度 | 结果 | 说明 |
|---|---|---|
| 桌面 720×440 | rehearsal passed | 采样间隔超过 40 ms，film 标记 inconclusive；已逐帧看联系表 |
| 窄屏 390 | rehearsal passed | 同上 |

本次修掉的问题（改写引入）：

- 卡片标题与「devices · 1 year」左缘相差 6–8 px：单位改到数字下方，与图标左缘对齐。
- 完成态勾选图标 13 px 落在半像素：改为 14 px，外框改为 76×18 的偶数盒。
- 徽标与卡片只差 1 px：徽标设最小宽度 40 px。
- 窄屏窗口可见区窄于高度（上游同样报 framing 失败）：窄屏舞台高度改为 320，窗口向下出血。

与上游基线 `upstream:subscriptions` 一致、保留的提示：spinner 尺寸跳变、飞行徽标落位时的交接（chip 换成行内徽标，属于 Fly 的设计）、`sb-main` 底部内边距 −3 px、滚动数字条带的 settle 提示、图表内容替换需人工看。

## 已知局限

- 窄屏时结账卡片会盖住大部分列表，只露出右侧徽标列；需要完整列表的场合用桌面尺寸。
