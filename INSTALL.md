# dsh-solicit v2.0.0 · 安装说明

**适用版本**：DeepSeek Harness `0.3.0-rc.2`（`engines.dsh` 已锁定 `^0.3.0-rc.2`）。
**安装方式**：标准 bundle，通过 DSH 插件管理安装，勿手工改 profile。

## 目录内容

```
dsh-solicit/
├── package.json          dsh.bundle.patch + dsh.client + engines.dsh
├── cordis.patch.yml      insert 插件行（id: ui-solicit, name: dsh-solicit）
├── lib/index.js          宿主半体（空）
├── lib/client.js         浏览器 bundle（请示面板本体）
├── lib/assets/           内置字体（仿宋_GB2312、方正小标宋简）
├── locale/zh.json        插件页标题/说明
├── locale/en.json        Plugins page title/description
├── icon.svg              插件图标
├── LICENSE               MIT 许可证
└── README.md             功能、行为与配置说明
```

## 通过 GitHub 安装（推荐）

1. 打开 DSH 的 **Plugins** 页，点击 **Add plugin**。
2. 粘贴本仓库地址 `https://github.com/edano-design/dsh-solicit`
   （也可用 `github:edano-design/dsh-solicit`）。
3. 安装完成后点 **Enable now**；需要本机有 Git，无 npm 依赖或构建脚本。
4. 触发一次审批或提问，应显示白纸红头的请示文书；在“插件”页关闭开关后，
   应恢复 DSH 原生审批/提问窗口。

## 通过本地目录安装（开发）

在 DSH 的 **Plugins** 页添加本地目录，或用 `plugin_manager install_bundle` 指向本目录的绝对路径。
同样不需要构建。

> DSH 会自动按 `engines.dsh` 检查兼容性。若将来版本不在支持范围内，安装/激活会
> 明确报 `incompatible-version`，而不是带着坏插件启动。

## 注意

- **不要**沿用 v1 的手工安装方式（复制到 `profiles/web/plugins`、建 junction、
  手工改 `cordis.patch.yml`）；v1 随 DSH 升级打不开应用的问题即源于此。
- 插件不注册宿主服务、不写 profile、不调用模型；禁用/卸载后对 DSH 无残留影响。
- 首次安装后若页面仍是原生窗口，先确认插件开关已开，再刷新页面。

## 开发自检（可选）

```powershell
$env:ELECTRON_RUN_AS_NODE = '1'
& $env:DSH_NODE_EXECUTABLE --check .\lib\client.js
& $env:DSH_NODE_EXECUTABLE --check .\lib\index.js
```
