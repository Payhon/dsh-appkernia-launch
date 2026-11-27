# AppKernia Launch (`dsh-appkernia-launch`) 架构与实施设计文档

> 基于 DeepSeek Harness (`>=0.2.2-rc.5 <0.3.0`) 构建的通用移动端 App 全渠道上架工作台插件。

## 1. 核心定位与产品边界

- **品牌与包名**：UI 品牌名 **AppKernia Launch**，npm 包名与目录名均为 `dsh-appkernia-launch`。
- **开发框架解耦**：不绑定任何特定移动开发框架，原生支持 iOS (`.ipa`)、Android (`.aab` / `.apk`)、HarmonyOS NEXT (`.app` / `.hap`) 安装包导入解包，以及通用代码仓库 `README.md` / `Git` 变更记录读取。
- **双端协同形态**：
  - **Host 半片**：提供 `node:sqlite` 存储服务、包体解析、AI 文案与权限合规引擎、图片与海报处理、三层商店发布引擎、`/appkernia-launch/*` 鉴权路由及 Agent Tools。
  - **Client 半片**：注入 DSH `sidebar.panellist` 与 `main` 槽位，提供明暗主题自适应（`--dsw-alias-*`）的全功能可视化上架工作台。
- **目标商店矩阵（8 大渠道）**：
  1. Apple App Store (`app_store`)
  2. Google Play (`google_play`)
  3. 华为应用市场 AppGallery (`huawei`)
  4. 小米应用商店 (`xiaomi`)
  5. OPPO 软件商店 (`oppo`)
  6. vivo 应用商店 (`vivo`)
  7. 荣耀应用市场 (`honor`)
  8. 腾讯应用宝 (`myapp`)

## 2. 三层递进发布架构

1. **Tier 1 · 官方开放平台 API 直连**：覆盖 App Store Connect、Google Play Developer API、华为 AGC、小米、OPPO、vivo、荣耀 7 大商店，支持草稿上传、正式提审、定时发布、分阶段灰度（Staged Rollout）及审核状态轮询。
2. **Tier 2 · `ctx.browserUse` 网页半自动填报**：覆盖腾讯应用宝及未申请开放平台 API 密钥的场景；人工扫码登录后自动填入文案、备案号并挂载各尺寸截图，停在最终提交按钮前由人工确认。
3. **Tier 3 · 标准规格物料包一键导出**：按 8 大商店各自的字数限制与精确像素尺寸（含自动去除 Alpha 透明通道）批量生成目录化物料包与速填核对清单 `Preflight-Report.md`。

## 3. 存储与安全架构

- **SQLite 数据库**：`$DSH_HOME/appkernia-launch/launch.sqlite`（基于 Node 24 原生 `node:sqlite`，WAL 模式，零原生 C++ 编译依赖）。涵盖 `apps`、`app_qualifications`、`store_profiles`、`releases`、`release_binaries`、`master_copywriting`、`store_listings`、`poster_projects`、`store_visuals`、`store_submissions`、`media_blobs` 核心表。
- **内容寻址资产目录**：`$DSH_HOME/appkernia-launch/blobs/`，按 SHA256 存储图标、原始截图、合成海报与软著资质；大体积安装包默认采用路径引用 + SHA256 校验（可配置切换为拷贝归档）。
- **敏感凭据脱敏隔离**：各商店 API 私钥与外接生图 API Key 经 `ctx.credentials` 或本地 `AES-256-GCM` 密文仓隔离保存，严禁进入大模型可见工具返回值。
- **Agent 提审安全门禁**：「草稿自由、提审必审」——`launch_push_store` 在执行 `submit_review` 或 `rollout_production` 时通过 `tools/pre-execute` 返回 `{ kind: 'ask' }` 强制触发 DSH 原生人工审批。

## 4. 分阶段实施路线图

- **M1（核心底座与本地闭环 MVP）**：插件双端工程骨架 + `node:sqlite` 存储与 Vault + 四格式安装包解包器 + AI 母版/8 店多语言文案派生（含广告法违禁词检测与字段锁）+ AI 权限隐私合规助手 + 真机截图带壳海报合成工坊与外接生图接口 + Tier 3 标准物料包一键导出 + Agent 工具集与审批门禁。
- **M2（7 家官方开放 API 直连与审核闭环）**：App Store、Google Play、华为、小米、OPPO、vivo、荣耀官方 API 适配器（大文件上传挂载 `ctx.jobs`）+ 定时/灰度发布参数 + 审核状态同步看板 + 拒审 AI 诊断与申诉整改闭环。
- **M3（`ctx.browserUse` 浏览器半自动上架引擎）**：应用宝及无密钥商店后台半自动填表传图剧本。
