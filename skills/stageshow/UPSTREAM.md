# Upstream snapshot · stageshow

| 项 | 值 |
|---|---|
| 来源 | https://github.com/benjitaylor/skills/tree/main/stageshow |
| Commit | `ccb6a382ae0bd3c9bdfc010d7fdfaec23ee2be21`（2026-11-03） |
| 版本 | stageshow 包 0.1.0 · SKILL 1.1.0 |
| 许可 | MIT（本目录 `LICENSE`）；作者 Benji Taylor。第三方素材见本目录 `NOTICE.md` 与 `kit/brands/SOURCES.md` |
| 在 Omada 中的入口 | `skills/omada-stage/SKILL.md`（本目录按原样保留，作为舞台动效的工艺规范） |

## 快照范围

本目录是上游 `stageshow/` 的**完整未修改快照**：`SKILL.md`、`references/`（15 篇）、`kit/`、`examples/`（71 个范例目录）、
`teaching/`、`playground/`、`scripts/`（film / rehearse / check-craft 等）、`assets/`。全部范例随包，按 `adapters/stage/stage-map.json` 按需加载，不整包读入上下文。

Omada 的改动全部放在包外层：`adapters/stage/`（look-omada、viewer、拍摄与单文件构建脚本、Omada 金样例）与 `dist/stage/`。

未随包：`node_modules/`。本目录的依赖由 `adapters/stage/node_modules` 提供；`adapters/stage/scripts/film_stage.mjs` 首次运行时会在这里建一个指向它的符号链接（ZIP 不保留）。

## 许可提示

- 代码与文档：MIT，可修改、再分发，需保留 `LICENSE`。
- `assets/app-icons.ts` 中的应用图标、`kit/brands/` 中的品牌图形不在 MIT 范围内，商标归各自所有者。对外交付不得以这些图形冒充真实合作或背书；Omada 交付只用 Omada 自有标识。
- 上游未打包任何第三方字体。

## 刷新

```bash
git clone https://github.com/benjitaylor/skills ../benji-skills
git -C ../benji-skills checkout <commit>
rm -rf skills/stageshow && cp -R ../benji-skills/stageshow skills/stageshow && rm -rf skills/stageshow/node_modules
git -C ../benji-skills log -1 --format=%H   # 写回上表
python3 adapters/stage/scripts/build_stage_map.py && python3 adapters/stage/scripts/build_stage_map.py --check
python3 -m unittest discover -s tests -v
```

刷新后检查 `adapters/stage/look-omada.css` 是否仍覆盖 `references/looks.md` 列出的全部 `--ss-*` token，并重拍 Omada 金样例。
