# AppKernia Launch (`dsh-appkernia-launch`)

面向 **DeepSeek Harness (DSH `>=0.2.2-rc.1 <0.3.0`)** 的通用移动端 App 全渠道上架工作台插件。不绑定特定开发框架，一站式支持 **Apple App Store、Google Play、华为 AppGallery、小米应用商店、OPPO 软件商店、vivo 应用商店、荣耀应用市场、腾讯应用宝** 8 大主流应用市场。

## 核心特性（M1 + M2 + M3 全量内置）

1. **双端协同架构（Host + Web UI + Agent Tools）**
   - 在 DSH 侧边栏与主工作区提供自适应明暗主题（`--dsw-alias-*`）的六视图可视化上架工作台。
   - 同时注册 10 个规范化 `launch_*` Agent 工具，对话流与图形工作台实时共享同一份本地数据库。
2. **零 C++ 编译依赖的本地存储与凭据加密**
   - 基于 Node 原生 `node:sqlite`（`$DSH_HOME/appkernia-launch/launch.sqlite`，WAL 模式）与 SHA-256 内容寻址仓 `blobs/`。
   - 7 大应用商店开放平台私钥、测试账号密码及外接生图密钥均经独立 `AES-256-GCM` 密文仓存储，对大模型上下文严格脱敏。
3. **四格式安装包流式解包器**
   - 支持 `.ipa`（Binary/XML `Info.plist` + `CgBI` PNG 图标还原）、`.apk`（AXML 二进制清单）、`.aab`（Protobuf 清单）、鸿蒙 `.app/.hap`。
   - 支持「平台通用基础包 + 单商店专属渠道包覆盖」，自动提取包名、版本号、Build 号、敏感权限列表与应用图标。
4. **AI 母版文案本地化、违禁词检测与隐私合规助手**
   - 零额外配置复用 DSH 当前模型（`ctx.llm`），支持自动读取代码仓 `README` 与 `git log` 提炼母版文案。
   - 自动按 8 大商店差异化字数上限（如小米 17 字一句话简介、App Store 100 字符逗号关键词）派生多语言版本，内置新广告法极限词检测与人工修改**字段锁（Field Lock）**。
   - 自动根据包体敏感权限生成最小必要用途说明与审核员备注。
5. **真机截图带壳海报工坊与去透明通道 PNG 编码**
   - 拖入原始手机截图即可由 AI 生成卖点大字，合成 `1320×2868`、`1080×1920`、`1024×500` 等全套尺寸 **24-bit RGB 无透明通道（Alpha-free）** PNG 海报。
   - 支持配置兼容 OpenAI `/v1/images/generations` 或 Google Gemini 的文生图接口生成置顶大图、艺术背景与候选图标。
6. **三层递进发布引擎与提审门禁**
   - **Tier 1 · 官方开放平台 API 直连（M2）**：内置 App Store Connect（ES256 JWT + 截图分片上传 + `xcrun altool`）、Google Play Developer API v3（RS256 OAuth2 + `edits` 事务流）、华为 AGC v2、荣耀开放平台、小米、OPPO、vivo 完整签名上传、定时/灰度发布与审核状态同步（支持挂载 `ctx.jobs` 后台传输）。
   - **Tier 2 · `ctx.browserUse` 网页半自动填报（M3）**：针对腾讯应用宝及未配置 API 密钥的商店，支持驱动 `browserUse` 自动检测扫码登录门禁并填入表单与截图，同时自动产出可独立运行的 `autofill-playwright.mjs` 脚本与代理接力指令，严格停在点击提交之前由人工确认。
   - **Tier 3 · 标准规格物料包一键导出（M1）**：按各商店目录与像素要求一键生成离线物料包与 `00-Preflight-Report.md`。
   - **安全审批门禁**：Agent 调用正式提审或线上放量动作时，自动经 `tools/pre-execute` 触发 DSH 原生人工确认。

## 安装方式

仓库已预构建自包含产物（`dist/host.js` 与 `dist/client.js`），无需配置 `allowBuilds`：

### 1. DeepSeek Harness 桌面客户端（`DeepSeek Harness.app`）
> 注意：桌面客户端使用的是独立的 `desktop` profile（与终端 `--profile web` 互不共用）。

- **方式 A（界面添加）**：打开左侧「**插件**」页 → 点击右上角「**+ 添加插件**」→ 输入 `github:Payhon/dsh-appkernia-launch`（或本地目录路径）→ 安装后重启一次桌面客户端即可在左侧边栏看到 **AppKernia Launch**。
- **方式 B（对话安装）**：直接在桌面端聊天框发送：`用 plugin_manager 安装插件 github:Payhon/dsh-appkernia-launch`，安装后重启客户端生效。

### 2. DSH CLI 网页版（`dsh web`）
```bash
# 安装至 CLI 的 web profile
dsh plugin --profile web add github:Payhon/dsh-appkernia-launch
dsh web
```

## Agent 工具一览

| 工具名 | 说明 |
|---|---|
| `launch_list_apps` | 查询本地应用列表、版本状态与 8 店预检概览 |
| `launch_upsert_app` | 创建/更新应用档案与公共合规资质（ICP 备案号、隐私政策 URL、测试账号密码） |
| `launch_create_release` | 创建版本并导入 `.ipa/.aab/.apk/.app` 自动解包 |
| `launch_generate_copy` | AI 生成多语言母版文案、隐私权限说明并派生 8 店专属文案 |
| `launch_compose_posters` | AI 生成卖点标题并合成多规格无透明通道带壳海报 |
| `launch_preflight_check` | 执行 8 大商店提审前全维度合规预检 |
| `launch_export_bundle` | 导出标准规格本地上架物料包 |
| `launch_push_store` | 官方 API / 浏览器 / 导出统一推送与状态轮询（正式提审受审批门禁保护） |
| `launch_browser_assist` | 生成或驱动 Tier 2 网页半自动填单剧本（应用宝等后台） |
| `launch_diagnose_rejection` | 录入驳回原因并由 AI 定位根因、输出整改步骤与申诉回复草稿 |

## License

Apache-2.0
