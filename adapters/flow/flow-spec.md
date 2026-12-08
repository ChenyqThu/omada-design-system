# Omada Flow Adapter (`v4.2.1`)

用于需要拖拽、重连、场景切换或 JSON 编辑/导出的流程图。静态关系图优先选 `adapters/diagram/`。

## 交付模式

1. 开发：先加载 core，再加载 `flow.css` 与 `omada-flow.js`；使用本地 HTTP 服务。
2. 离线或 Notion：运行 `python3 scripts/build.py`，交付 `dist/*.html`。构建器内联一份渲染器模板，所有 host 共用；关闭的弹窗不创建 iframe。
3. 直接打开带相对 fetch 的 `samples/*.html` 不是支持的离线交付方式；会显示可重试的错误，而不是假装成功。

## 可运行的最小数据

```html
<div id="businessFlow" class="flow-host" data-flow-auto
     data-flow-src="../adapters/flow/x6-flow-studio.html"
     data-flow-seed="#businessSeed"></div>
<script id="businessSeed" type="application/json">
{
  "schemaVersion": 1,
  "project": {
    "title": "业务流程",
    "activeFlowId": "business-main",
    "locale": "zh",
    "scenes": [{
      "id": "business-main",
      "title": "请求与处理",
      "graph": {"cells": [
        {"id":"request","shape":"omada-card","x":40,"y":80,"width":220,"height":90,
         "data":{"type":"external","title":"业务请求","subtitle":"输入条件"}},
        {"id":"process","shape":"omada-card","x":380,"y":80,"width":220,"height":90,
         "data":{"type":"system","title":"处理请求","subtitle":"输出结果"}},
        {"id":"request-to-process","shape":"edge",
         "source":{"cell":"request"},"target":{"cell":"process"},
         "data":{"step":1,"text":"提交"}}
      ]}
    }]
  }
}
</script>
```

- scene ID 使用字母、数字、`_` 或 `-`，不得重复；标题与 ID 分离。节点/连线 ID 必须存在且在所在 scene 唯一；连线端点必须存在。
- `omada-card` 是实际注册的节点类型。保留旧 `flow-node` 别名的正规化，但新数据不使用该别名。
- `project.scenes` 不可缺失或为空；scene 的 `graph.cells` 可为空，表示有意的空白画布。
- 脚本方式：`Omada.flow.spec([{id,title,cells}], {title,activeFlowId,locale})` 生成相同外部格式；`mount(host,{seed})` 接收 JSON 字符串或对象。
- 不把用户 JSON 直接当脚本拼接。bootstrap 会转义脚本终止字符；业务数据格式失败就显示错误，不回退到默认演示。
- 内部缓存的 `flows` 结构与外部 `project.scenes` 不同，由适配器转换；不要把 localStorage 当作导出格式。

## 生命周期

- `mount(host,opts)` 显式挂载；`mountAll(root)` 跳过关闭弹窗或 hidden 容器，监听 `omd:open` 再挂载。
- `data-flow-status` 为 `loading`、`ready`、`error`。`ready` 来自实际 renderer handshake，不是 iframe 创建成功。
- HTTP 失败、模板不兼容、超时、业务 JSON 错误都显示错误与重试按钮。
- 保留 `mount/mountAll/spec/send/keys/controls/setScene`。新增 `validate(seed)` 可在挂载前校验。
- `omada:flow-ready` 在 host 上冒泡；`omada:flow-state` 的原始 detail 保留，通过事件的 `flowHost` 确认来源。

## 编辑缓存与通信

- 命名空间包含版本、页面路径、host ID 和 seed 内容摘要。同 host 同 seed 保留编辑；不同 host、页面、seed 互不套用。
- 旧 `omada-x6-flow-studio-v2` 与 `omada-flow-state` 存储不删除、不自动迁移。
- 新页面无本地存储权限时使用内存缓存；关闭页面会丢失内存编辑，应导出 JSON。
- 消息分别包含 `hostId`（路由来源）和业务 `id`（scene ID）；两者不共用字段。
- 宿主验证发送 iframe、hostId、channel；iframe 验证 parent、hostId、channel。`file://` 与 srcdoc 的 origin 可能为 null，因此不能仅凭 origin 字符串判断来源。
- 这些校验防止意外/伪造消息串流，不是对任意恶意 HTML 的完整隔离或安全审计。

## 键盘与控制条

```js
const host = document.querySelector('#businessFlow');
Omada.flow.keys(host, {scenes:[{id:'business-main',title:'请求与处理'}]});
Omada.flow.controls(host, {scenes:[{id:'business-main',title:'请求与处理'}]});
```

点击或聚焦相应画布之后，键盘操作只作用于它。`?` 打开共享快捷键面板。Esc 先退出编辑模式，再关闭最上层模态。核心组件处理焦点和按键优先级；不要额外挂另一个全局 Esc 监听器。

## 维护边界

现有 X6/React bundle 不重写。`scripts/inject_seed_bridge.py` 记录了针对既有版本的场景注册、seed 和缓存入口补丁，重复运行无操作；更换引擎版本必须重新审查，不能假设这些入口仍然兼容。

未在本补丁内完成：整个编辑器的组件化/全部 token 化、完整第三方 SBOM、跨浏览器矩阵、全 WCAG 认证。以 `QA-REPORT.md` 的实际检查为准。
