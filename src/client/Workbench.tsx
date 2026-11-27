import * as React from 'react'
import type {
  DeliveryMode,
  ListingFieldKey,
  PosterSlide,
  RemoteReviewStatus,
  RolloutMode,
  StoreId,
} from '../shared/types.js'
import {
  blobUrl,
  fetchSnapshot,
  postApi,
  renderSlideOnCanvas,
  uploadRawFile,
  type WorkspaceSnapshot,
} from './api.js'
import stylesText from './styles.css'

type ViewTab = 'overview' | 'binaries' | 'copywriting' | 'posters' | 'delivery' | 'settings'

const ALL_STORES: StoreId[] = [
  'app_store',
  'google_play',
  'huawei',
  'xiaomi',
  'oppo',
  'vivo',
  'honor',
  'myapp',
]

const STATUS_LABELS: Record<RemoteReviewStatus, { text: string; cls: string }> = {
  not_submitted: { text: '待提交', cls: '' },
  draft_uploaded: { text: '已传草稿', cls: 'is-warn' },
  in_review: { text: '审核中', cls: 'is-warn' },
  rejected: { text: '审核驳回', cls: 'is-err' },
  approved: { text: '审核通过', cls: 'is-ok' },
  live: { text: '已上架', cls: 'is-ok' },
}

export function AppKerniaLaunchWorkbench(): React.ReactElement {
  const [snap, setSnap] = React.useState<WorkspaceSnapshot | null>(null)
  const [tab, setTab] = React.useState<ViewTab>('overview')
  const [busy, setBusy] = React.useState<string | null>(null)
  const [toast, setToast] = React.useState<{ text: string; isErr?: boolean } | null>(null)

  // Local interactive states
  const [showNewApp, setShowNewApp] = React.useState(false)
  const [newAppName, setNewAppName] = React.useState('')
  const [newBundleId, setNewBundleId] = React.useState('')
  const [newPkgName, setNewPkgName] = React.useState('')
  const [newRepoPath, setNewRepoPath] = React.useState('')

  const [newVersionName, setNewVersionName] = React.useState('1.0.0')
  const [newBuildNum, setNewBuildNum] = React.useState('1')
  const [binaryPathInput, setBinaryPathInput] = React.useState('')
  const [binaryStoreOverride, setBinaryStoreOverride] = React.useState<string>('')

  const [selectedLocale, setSelectedLocale] = React.useState('zh-CN')
  const [selectedStore, setSelectedStore] = React.useState<StoreId>('app_store')
  const [productBrief, setProductBrief] = React.useState('')

  const [selectedSlideIdx, setSelectedSlideIdx] = React.useState(0)
  const [previewUrl, setPreviewUrl] = React.useState<string>('')
  const [aiImagePrompt, setAiImagePrompt] = React.useState('')
  const [diagnoseStore, setDiagnoseStore] = React.useState<StoreId | null>(null)
  const [rejectionInput, setRejectionInput] = React.useState('')

  const notify = React.useCallback((text: string, isErr = false) => {
    setToast({ text, isErr })
    setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev))
    }, 4500)
  }, [])

  const reload = React.useCallback(
    async (appId?: string, releaseId?: string) => {
      try {
        const data = await fetchSnapshot(appId, releaseId)
        setSnap(data)
      } catch (err) {
        notify(err instanceof Error ? err.message : String(err), true)
      }
    },
    [notify],
  )

  React.useEffect(() => {
    void reload()
  }, [reload])

  const activeApp = snap?.activeApp ?? null
  const activeRelease = snap?.activeRelease ?? null
  const activePoster =
    snap?.posterProjects.find((p) => p.locale === selectedLocale) ??
    snap?.posterProjects[0] ??
    null
  const currentSlide: PosterSlide | null =
    activePoster?.slides[selectedSlideIdx] ?? activePoster?.slides[0] ?? null

  // Live Canvas preview effect when in Posters tab
  React.useEffect(() => {
    if (tab !== 'posters' || !currentSlide) {
      setPreviewUrl('')
      return
    }
    let cancelled = false
    void renderSlideOnCanvas({ slide: currentSlide, width: 540, height: 960 })
      .then((url) => {
        if (!cancelled) setPreviewUrl(url)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [tab, currentSlide])

  async function runAction(label: string, fn: () => Promise<void>) {
    setBusy(label)
    try {
      await fn()
    } catch (err) {
      notify(err instanceof Error ? err.message : String(err), true)
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="akl-root">
      <style>{stylesText}</style>

      <header className="akl-topbar" data-window-drag="">
        <div className="akl-brand">
          <span className="akl-brand-badge">A</span>
          <span>AppKernia Launch</span>
        </div>

        {snap && snap.apps.length > 0 && (
          <select
            className="akl-select"
            value={activeApp?.id ?? ''}
            onChange={(e) => void reload(e.target.value)}
            aria-label="选择应用"
          >
            {snap.apps.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        )}

        {snap && snap.releases.length > 0 && (
          <select
            className="akl-select"
            value={activeRelease?.id ?? ''}
            onChange={(e) => void reload(activeApp?.id, e.target.value)}
            aria-label="选择版本"
          >
            {snap.releases.map((r) => (
              <option key={r.id} value={r.id}>
                v{r.versionName} ({r.buildNumber})
              </option>
            ))}
          </select>
        )}

        <button
          type="button"
          className="akl-btn"
          onClick={() => setShowNewApp((v) => !v)}
        >
          + 新建应用
        </button>

        <nav className="akl-nav" aria-label="上架工作台模块">
          {(
            [
              ['overview', '总览与预检'],
              ['binaries', '包体与资质'],
              ['copywriting', '母版与8店文案'],
              ['posters', '海报与视觉工坊'],
              ['delivery', '8店发布与拒审诊断'],
              ['settings', '设置'],
            ] as Array<[ViewTab, string]>
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={tab === id ? 'is-active' : ''}
              onClick={() => setTab(id)}
            >
              {label}
            </button>
          ))}
        </nav>

        <div className="akl-spacer" />

        <span className={`akl-pill ${snap?.model ? 'is-ok' : 'is-warn'}`}>
          {snap?.model ? `AI: ${snap.model.model}` : '本地规则模式'}
        </span>
      </header>

      <main className="akl-body">
        <div className="akl-container">
          {showNewApp && (
            <div className="akl-card">
              <div className="akl-card-head">
                <h3>创建新移动应用档案</h3>
                <button type="button" className="akl-btn" onClick={() => setShowNewApp(false)}>
                  收起
                </button>
              </div>
              <div className="akl-grid-2">
                <label className="akl-field">
                  <span className="akl-field-label">应用名称 *</span>
                  <input
                    className="akl-input"
                    value={newAppName}
                    onChange={(e) => setNewAppName(e.target.value)}
                    placeholder="例如：轻记账 / FokusNote"
                  />
                </label>
                <label className="akl-field">
                  <span className="akl-field-label">本地代码仓路径（可选，自动读取 README 与 Git 记录）</span>
                  <input
                    className="akl-input"
                    value={newRepoPath}
                    onChange={(e) => setNewRepoPath(e.target.value)}
                    placeholder="/Users/.../my-mobile-app"
                  />
                </label>
                <label className="akl-field">
                  <span className="akl-field-label">iOS Bundle ID（导入 .ipa 亦可自动识别）</span>
                  <input
                    className="akl-input"
                    value={newBundleId}
                    onChange={(e) => setNewBundleId(e.target.value)}
                    placeholder="com.company.app"
                  />
                </label>
                <label className="akl-field">
                  <span className="akl-field-label">Android / 鸿蒙包名（导入 .apk/.aab/.app 自动识别）</span>
                  <input
                    className="akl-input"
                    value={newPkgName}
                    onChange={(e) => setNewPkgName(e.target.value)}
                    placeholder="com.company.app"
                  />
                </label>
              </div>
              <div className="akl-row">
                <button
                  type="button"
                  className="akl-btn is-primary"
                  disabled={!newAppName.trim() || Boolean(busy)}
                  onClick={() =>
                    void runAction('创建应用', async () => {
                      const created = await postApi<{
                        app: { id: string }
                        snapshot: WorkspaceSnapshot
                      }>('apps/upsert', {
                        name: newAppName.trim(),
                        primaryBundleId: newBundleId.trim(),
                        primaryPackageName: newPkgName.trim(),
                        repoPath: newRepoPath.trim(),
                      })
                      const withRel = await postApi<{ snapshot: WorkspaceSnapshot }>(
                        'releases/create',
                        {
                          appId: created.app.id,
                          versionName: '1.0.0',
                          buildNumber: 1,
                        },
                      )
                      setSnap(withRel.snapshot)
                      setNewAppName('')
                      setShowNewApp(false)
                      notify('应用与初始 v1.0.0 版本已创建')
                    })
                  }
                >
                  创建应用并初始化 v1.0.0
                </button>
              </div>
            </div>
          )}

          {!snap ? (
            <div className="akl-empty">正在连接本地 SQLite 资产库…</div>
          ) : !activeApp && tab !== 'settings' ? (
            <div className="akl-empty">
              <h3>欢迎使用 AppKernia Launch 全渠道上架工作台</h3>
              <p className="akl-muted">
                一站式管理 App Store、Google Play 及华为、小米、OPPO、vivo、荣耀、应用宝的上架包体、AI 本地化文案、带壳截图与审核闭环。
              </p>
              <button
                type="button"
                className="akl-btn is-primary"
                onClick={() => setShowNewApp(true)}
              >
                + 创建第一个应用
              </button>
            </div>
          ) : (
            <>
              {tab === 'overview' && activeApp && (
                <OverviewView
                  snap={snap}
                  busy={busy}
                  newVersionName={newVersionName}
                  setNewVersionName={setNewVersionName}
                  newBuildNum={newBuildNum}
                  setNewBuildNum={setNewBuildNum}
                  onSwitchTab={setTab}
                  runAction={runAction}
                  setSnap={setSnap}
                  notify={notify}
                />
              )}

              {tab === 'binaries' && activeApp && (
                <BinariesAndQualificationsView
                  snap={snap}
                  busy={busy}
                  binaryPathInput={binaryPathInput}
                  setBinaryPathInput={setBinaryPathInput}
                  binaryStoreOverride={binaryStoreOverride}
                  setBinaryStoreOverride={setBinaryStoreOverride}
                  runAction={runAction}
                  setSnap={setSnap}
                  notify={notify}
                />
              )}

              {tab === 'copywriting' && activeApp && activeRelease && (
                <CopywritingView
                  snap={snap}
                  busy={busy}
                  selectedLocale={selectedLocale}
                  setSelectedLocale={setSelectedLocale}
                  selectedStore={selectedStore}
                  setSelectedStore={setSelectedStore}
                  productBrief={productBrief}
                  setProductBrief={setProductBrief}
                  runAction={runAction}
                  setSnap={setSnap}
                  notify={notify}
                />
              )}

              {tab === 'posters' && activeApp && activeRelease && (
                <PosterStudioView
                  snap={snap}
                  busy={busy}
                  selectedLocale={selectedLocale}
                  setSelectedLocale={setSelectedLocale}
                  selectedSlideIdx={selectedSlideIdx}
                  setSelectedSlideIdx={setSelectedSlideIdx}
                  previewUrl={previewUrl}
                  aiImagePrompt={aiImagePrompt}
                  setAiImagePrompt={setAiImagePrompt}
                  runAction={runAction}
                  setSnap={setSnap}
                  notify={notify}
                />
              )}

              {tab === 'delivery' && activeApp && activeRelease && (
                <DeliveryMatrixView
                  snap={snap}
                  busy={busy}
                  diagnoseStore={diagnoseStore}
                  setDiagnoseStore={setDiagnoseStore}
                  rejectionInput={rejectionInput}
                  setRejectionInput={setRejectionInput}
                  runAction={runAction}
                  setSnap={setSnap}
                  notify={notify}
                />
              )}

              {tab === 'settings' && (
                <SettingsView
                  snap={snap}
                  busy={busy}
                  runAction={runAction}
                  reload={reload}
                  notify={notify}
                />
              )}
            </>
          )}
        </div>
      </main>

      {busy && <div className="akl-toast">正在执行：{busy}…</div>}
      {!busy && toast && (
        <div className={`akl-toast ${toast.isErr ? 'is-err' : ''}`}>{toast.text}</div>
      )}
    </div>
  )
}

function OverviewView(props: {
  snap: WorkspaceSnapshot
  busy: string | null
  newVersionName: string
  setNewVersionName: (v: string) => void
  newBuildNum: string
  setNewBuildNum: (v: string) => void
  onSwitchTab: (t: ViewTab) => void
  runAction: (label: string, fn: () => Promise<void>) => Promise<void>
  setSnap: (s: WorkspaceSnapshot) => void
  notify: (msg: string, err?: boolean) => void
}) {
  const { snap, busy } = props
  const app = snap.activeApp!
  const rel = snap.activeRelease

  return (
    <>
      <div className="akl-card">
        <div className="akl-card-head">
          <div className="akl-row">
            {app.iconBlobId ? (
              <img
                src={blobUrl(app.iconBlobId)}
                alt=""
                style={{ width: 48, height: 48, borderRadius: 12, objectFit: 'cover' }}
              />
            ) : (
              <div className="akl-brand-badge" style={{ width: 48, height: 48, fontSize: 20 }}>
                {app.name.slice(0, 1)}
              </div>
            )}
            <div>
              <h3>{app.name}</h3>
              <div className="akl-muted">
                iOS: {app.primaryBundleId || '未绑定'} · Android/Harmony:{' '}
                {app.primaryPackageName || '未绑定'}
              </div>
            </div>
          </div>

          <div className="akl-row">
            {rel && (
              <button
                type="button"
                className="akl-btn is-primary"
                disabled={Boolean(busy)}
                onClick={() =>
                  void props.runAction('导出全渠道标准物料包', async () => {
                    const res = await postApi<{
                      exportResult: { exportRoot: string }
                      snapshot: WorkspaceSnapshot
                    }>('delivery/export', { releaseId: rel.id })
                    props.setSnap(res.snapshot)
                    props.notify(`已导出 8 大商店标准物料包至 ${res.exportResult.exportRoot}`)
                  })
                }
              >
                一键导出 8 店标准物料包
              </button>
            )}
          </div>
        </div>

        <div className="akl-row" style={{ borderTop: '1px solid var(--line)', paddingTop: 12 }}>
          <span className="akl-muted">新建迭代版本：</span>
          <input
            className="akl-input"
            style={{ width: 120 }}
            value={props.newVersionName}
            onChange={(e) => props.setNewVersionName(e.target.value)}
            placeholder="版本号 1.1.0"
          />
          <input
            className="akl-input"
            style={{ width: 95 }}
            value={props.newBuildNum}
            onChange={(e) => props.setNewBuildNum(e.target.value)}
            placeholder="Build 号"
          />
          <button
            type="button"
            className="akl-btn"
            disabled={Boolean(busy)}
            onClick={() =>
              void props.runAction('新建版本', async () => {
                const out = await postApi<{ snapshot: WorkspaceSnapshot }>('releases/create', {
                  appId: app.id,
                  versionName: props.newVersionName,
                  buildNumber: Number(props.newBuildNum) || 1,
                })
                props.setSnap(out.snapshot)
                props.notify(`已切换到新版本 v${props.newVersionName}`)
              })
            }
          >
            + 创建新版本
          </button>
        </div>
      </div>

      {snap.preflight && (
        <div className="akl-card">
          <div className="akl-card-head">
            <h3>
              8 大应用商店提审前合规预检（v{rel?.versionName}）
            </h3>
            <span className={`akl-pill ${snap.preflight.overallReady ? 'is-ok' : 'is-warn'}`}>
              {snap.preflight.overallReady
                ? '全部商店物料已就绪'
                : `${snap.preflight.stores.filter((s) => s.ready).length} / ${snap.preflight.stores.length} 家已就绪`}
            </span>
          </div>

          <div className="akl-grid-3">
            {snap.preflight.stores.map((st) => (
              <div key={st.storeId} className="akl-card" style={{ padding: 13 }}>
                <div className="akl-card-head">
                  <strong>{st.storeName}</strong>
                  <span className={`akl-pill ${st.ready ? 'is-ok' : 'is-err'}`}>
                    {st.ready ? '可提审' : `${st.blockers.length} 项待补齐`}
                  </span>
                </div>
                <div className="akl-row">
                  <span className={`akl-pill ${st.binaryReady ? 'is-ok' : 'is-err'}`}>
                    包体 {st.binaryReady ? '✓' : '✗'}
                  </span>
                  <span className={`akl-pill ${st.qualificationReady ? 'is-ok' : 'is-err'}`}>
                    资质 {st.qualificationReady ? '✓' : '✗'}
                  </span>
                  <span className={`akl-pill ${st.visualsReady ? 'is-ok' : 'is-warn'}`}>
                    视觉 {st.visualsReady ? '✓' : '待合成'}
                  </span>
                </div>
                {st.blockers.slice(0, 3).map((b, idx) => (
                  <div key={idx} className="akl-muted" style={{ color: 'var(--danger)' }}>
                    • {b}
                  </div>
                ))}
                {st.warnings.slice(0, 2).map((w, idx) => (
                  <div key={idx} className="akl-muted">
                    △ {w}
                  </div>
                ))}
              </div>
            ))}
          </div>

          <div className="akl-row">
            <button type="button" className="akl-btn" onClick={() => props.onSwitchTab('binaries')}>
              1. 导入安装包与备案资质 →
            </button>
            <button
              type="button"
              className="akl-btn"
              onClick={() => props.onSwitchTab('copywriting')}
            >
              2. AI 生成母版与 8 店文案 →
            </button>
            <button type="button" className="akl-btn" onClick={() => props.onSwitchTab('posters')}>
              3. 合成带壳截图与置顶图 →
            </button>
            <button type="button" className="akl-btn" onClick={() => props.onSwitchTab('delivery')}>
              4. 推送上架与审核追踪 →
            </button>
          </div>
        </div>
      )}
    </>
  )
}

function BinariesAndQualificationsView(props: {
  snap: WorkspaceSnapshot
  busy: string | null
  binaryPathInput: string
  setBinaryPathInput: (v: string) => void
  binaryStoreOverride: string
  setBinaryStoreOverride: (v: string) => void
  runAction: (label: string, fn: () => Promise<void>) => Promise<void>
  setSnap: (s: WorkspaceSnapshot) => void
  notify: (msg: string, err?: boolean) => void
}) {
  const { snap } = props
  const app = snap.activeApp!
  const rel = snap.activeRelease
  const qual = snap.qualifications!

  const [icp, setIcp] = React.useState(qual.icpFilingNo)
  const [privacyUrl, setPrivacyUrl] = React.useState(qual.privacyPolicyUrl)
  const [supportUrl, setSupportUrl] = React.useState(qual.supportUrl)
  const [testAccount, setTestAccount] = React.useState(qual.testAccount)
  const [testPassword, setTestPassword] = React.useState('')
  const [extraNotes, setExtraNotes] = React.useState(qual.extraNotes)
  const [repoPath, setRepoPath] = React.useState(app.repoPath)

  React.useEffect(() => {
    setIcp(qual.icpFilingNo)
    setPrivacyUrl(qual.privacyPolicyUrl)
    setSupportUrl(qual.supportUrl)
    setTestAccount(qual.testAccount)
    setTestPassword('')
    setExtraNotes(qual.extraNotes)
    setRepoPath(app.repoPath)
  }, [app.id, qual.updatedAt, app.repoPath])

  return (
    <div className="akl-grid-2">
      <div className="akl-card">
        <div className="akl-card-head">
          <h3>安装包导入与自动解包（v{rel?.versionName ?? '-'}）</h3>
          <span className="akl-muted">支持 .ipa / .aab / .apk / 鸿蒙 .app</span>
        </div>

        {rel ? (
          <>
            <label className="akl-field">
              <span className="akl-field-label">本地安装包绝对路径</span>
              <input
                className="akl-input"
                value={props.binaryPathInput}
                onChange={(e) => props.setBinaryPathInput(e.target.value)}
                placeholder="/Users/.../build/Release/MyApp.ipa 或 app-release.apk"
              />
            </label>
            <div className="akl-row">
              <select
                className="akl-select"
                value={props.binaryStoreOverride}
                onChange={(e) => props.setBinaryStoreOverride(e.target.value)}
              >
                <option value="">作为该平台通用默认包</option>
                {ALL_STORES.map((sid) => (
                  <option key={sid} value={sid}>
                    仅覆盖渠道：{snap.storeSpecs[sid].name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="akl-btn is-primary"
                disabled={!props.binaryPathInput.trim() || Boolean(props.busy)}
                onClick={() =>
                  void props.runAction('解包并关联安装包', async () => {
                    const out = await postApi<{ snapshot: WorkspaceSnapshot }>(
                      'binaries/attach-path',
                      {
                        releaseId: rel.id,
                        filePath: props.binaryPathInput.trim(),
                        storeOverride: props.binaryStoreOverride || null,
                      },
                    )
                    props.setSnap(out.snapshot)
                    props.setBinaryPathInput('')
                    props.notify('安装包解包成功，已提取包名、版本、权限与图标')
                  })
                }
              >
                导入并自动解包
              </button>
            </div>

            {snap.binaries.length === 0 ? (
              <div className="akl-muted">当前版本尚未关联安装包文件。</div>
            ) : (
              snap.binaries.map((b) => (
                <div key={b.id} className="akl-card" style={{ padding: 12, background: 'var(--bg)' }}>
                  <div className="akl-card-head">
                    <strong>
                      {b.platform.toUpperCase()}{' '}
                      {b.storeOverride ? `(${snap.storeSpecs[b.storeOverride].name} 专属包)` : '(平台默认包)'}
                    </strong>
                    <button
                      type="button"
                      className="akl-btn is-danger"
                      onClick={() =>
                        void props.runAction('移除安装包', async () => {
                          const out = await postApi<{ snapshot: WorkspaceSnapshot }>(
                            'binaries/delete',
                            { binaryId: b.id, releaseId: rel.id },
                          )
                          props.setSnap(out.snapshot)
                        })
                      }
                    >
                      移除
                    </button>
                  </div>
                  <div className="akl-muted">
                    包名: <code>{b.packageIdentifier || '-'}</code> · 版本: {b.versionName} (
                    {b.versionCode}) · 权限数: {b.metadata.permissions.length}
                  </div>
                </div>
              ))
            )}

            <div style={{ borderTop: '1px solid var(--line)', paddingTop: 12 }}>
              <div className="akl-card-head">
                <strong>敏感权限与隐私审核助手</strong>
                <button
                  type="button"
                  className="akl-btn"
                  disabled={Boolean(props.busy)}
                  onClick={() =>
                    void props.runAction('生成 AI 权限隐私说明', async () => {
                      const out = await postApi<{ snapshot: WorkspaceSnapshot }>('ai/compliance', {
                        releaseId: rel.id,
                      })
                      props.setSnap(out.snapshot)
                      props.notify('已根据包体权限生成合规摘要与审核备注')
                    })
                  }
                >
                  AI 生成权限说明与审核备注
                </button>
              </div>
              {rel.complianceSummary && (
                <div className="akl-muted" style={{ marginTop: 8, whiteSpace: 'pre-wrap' }}>
                  {rel.complianceSummary.reviewerNotesDraft}
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="akl-muted">请先在总览页创建发布版本。</div>
        )}
      </div>

      <div className="akl-card">
        <div className="akl-card-head">
          <h3>公共合规资质与审核测试档案</h3>
          <span className="akl-muted">跨版本与全商店自动复用</span>
        </div>

        <label className="akl-field">
          <span className="akl-field-label">关联代码仓目录（用于提取 README 与 Git 提交）</span>
          <input
            className="akl-input"
            value={repoPath}
            onChange={(e) => setRepoPath(e.target.value)}
            placeholder="/Users/.../project"
          />
        </label>

        <label className="akl-field">
          <span className="akl-field-label">App ICP 备案号（华米 OV 荣与应用宝必填）</span>
          <input
            className="akl-input"
            value={icp}
            onChange={(e) => setIcp(e.target.value)}
            placeholder="例如：粤ICP备2026000000号-1A"
          />
        </label>

        <label className="akl-field">
          <span className="akl-field-label">《隐私政策》公网 URL *</span>
          <input
            className="akl-input"
            value={privacyUrl}
            onChange={(e) => setPrivacyUrl(e.target.value)}
            placeholder="https://example.com/privacy"
          />
        </label>

        <label className="akl-field">
          <span className="akl-field-label">官网 / 技术支持 URL</span>
          <input
            className="akl-input"
            value={supportUrl}
            onChange={(e) => setSupportUrl(e.target.value)}
            placeholder="https://example.com/support"
          />
        </label>

        <div className="akl-grid-2">
          <label className="akl-field">
            <span className="akl-field-label">审核测试账号</span>
            <input
              className="akl-input"
              value={testAccount}
              onChange={(e) => setTestAccount(e.target.value)}
              placeholder="demo@example.com / 13800138000"
            />
          </label>
          <label className="akl-field">
            <span className="akl-field-label">
              测试密码 {qual.hasTestPassword ? '(已加密保存，留空保持不变)' : '(AES-256 独立加密)'}
            </span>
            <input
              type="password"
              className="akl-input"
              value={testPassword}
              onChange={(e) => setTestPassword(e.target.value)}
              placeholder="输入新测试密码"
            />
          </label>
        </div>

        <div className="akl-field">
          <span className="akl-field-label">
            软著证书与应用图标上传{' '}
            {qual.copyrightBlobId ? '（软著已归档 ✓）' : '（建议上传软著扫描件 PDF/PNG）'}
          </span>
          <div className="akl-row">
            <label className="akl-btn">
              上传软著证书
              <input
                type="file"
                hidden
                accept="image/*,application/pdf"
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  if (!file) return
                  void props.runAction('上传软著证书', async () => {
                    const blob = await uploadRawFile(file)
                    const out = await postApi<{ snapshot: WorkspaceSnapshot }>('apps/upsert', {
                      id: app.id,
                      name: app.name,
                      qualifications: { copyrightBlobId: blob.id },
                    })
                    props.setSnap(out.snapshot)
                    props.notify('软著证书已存入内容寻址资产仓')
                  })
                }}
              />
            </label>
            <label className="akl-btn">
              上传高清应用图标 (1024×1024)
              <input
                type="file"
                hidden
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  if (!file) return
                  void props.runAction('上传应用图标', async () => {
                    const blob = await uploadRawFile(file)
                    const out = await postApi<{ snapshot: WorkspaceSnapshot }>('apps/upsert', {
                      id: app.id,
                      name: app.name,
                      iconBlobId: blob.id,
                    })
                    props.setSnap(out.snapshot)
                    props.notify('应用图标已更新')
                  })
                }}
              />
            </label>
          </div>
        </div>

        <label className="akl-field">
          <span className="akl-field-label">长期审核说明补充</span>
          <textarea
            className="akl-textarea"
            value={extraNotes}
            onChange={(e) => setExtraNotes(e.target.value)}
            placeholder="例如：本应用支持免登录体验核心功能；验证码固定为 888888"
          />
        </label>

        <button
          type="button"
          className="akl-btn is-primary"
          disabled={Boolean(props.busy)}
          onClick={() =>
            void props.runAction('保存资质档案', async () => {
              const out = await postApi<{ snapshot: WorkspaceSnapshot }>('apps/upsert', {
                id: app.id,
                name: app.name,
                repoPath,
                qualifications: {
                  icpFilingNo: icp,
                  privacyPolicyUrl: privacyUrl,
                  supportUrl,
                  testAccount,
                  ...(testPassword ? { testPassword } : {}),
                  extraNotes,
                },
              })
              props.setSnap(out.snapshot)
              setTestPassword('')
              props.notify('应用公共资质档案已保存')
            })
          }
        >
          保存合规资质档案
        </button>
      </div>
    </div>
  )
}

function CopywritingView(props: {
  snap: WorkspaceSnapshot
  busy: string | null
  selectedLocale: string
  setSelectedLocale: (v: string) => void
  selectedStore: StoreId
  setSelectedStore: (v: StoreId) => void
  productBrief: string
  setProductBrief: (v: string) => void
  runAction: (label: string, fn: () => Promise<void>) => Promise<void>
  setSnap: (s: WorkspaceSnapshot) => void
  notify: (msg: string, err?: boolean) => void
}) {
  const { snap, selectedLocale, selectedStore } = props
  const rel = snap.activeRelease!
  const spec = snap.storeSpecs[selectedStore]
  const master = snap.masterCopy.find((m) => m.locale === selectedLocale)
  const listing = snap.listings.find(
    (l) => l.storeId === selectedStore && l.locale === selectedLocale,
  )

  const [mTitle, setMTitle] = React.useState(master?.appTitle ?? snap.activeApp?.name ?? '')
  const [mSub, setMSub] = React.useState(master?.subtitle ?? '')
  const [mHook, setMHook] = React.useState(master?.shortHook ?? '')
  const [mDesc, setMDesc] = React.useState(master?.fullDescription ?? '')
  const [mNotes, setMNotes] = React.useState(master?.releaseNotes ?? '')
  const [mKeywords, setMKeywords] = React.useState(master?.keywords.join(', ') ?? '')

  React.useEffect(() => {
    setMTitle(master?.appTitle ?? snap.activeApp?.name ?? '')
    setMSub(master?.subtitle ?? '')
    setMHook(master?.shortHook ?? '')
    setMDesc(master?.fullDescription ?? '')
    setMNotes(master?.releaseNotes ?? '')
    setMKeywords(master?.keywords.join(', ') ?? '')
  }, [master?.updatedAt, selectedLocale, snap.activeApp?.name])

  const updateStoreField = (field: ListingFieldKey, val: string) => {
    void postApi<{ snapshot: WorkspaceSnapshot }>('copy/update-listing', {
      releaseId: rel.id,
      storeId: selectedStore,
      locale: selectedLocale,
      patch: { [field]: val },
      autoLockEditedFields: true,
    }).then((out) => props.setSnap(out.snapshot))
  }

  const toggleLock = (field: ListingFieldKey) => {
    void postApi<{ snapshot: WorkspaceSnapshot }>('copy/update-listing', {
      releaseId: rel.id,
      storeId: selectedStore,
      locale: selectedLocale,
      patch: {},
      toggleLockField: field,
      autoLockEditedFields: false,
    }).then((out) => props.setSnap(out.snapshot))
  }

  return (
    <>
      <div className="akl-card">
        <div className="akl-card-head">
          <h3>AI 母版文案生成与多语言派生</h3>
          <div className="akl-row">
            <span className="akl-muted">当前语言：</span>
            {['zh-CN', 'en-US', 'zh-Hant', 'ja-JP'].map((loc) => (
              <button
                key={loc}
                type="button"
                className={`akl-store-tab ${selectedLocale === loc ? 'is-active' : ''}`}
                onClick={() => props.setSelectedLocale(loc)}
              >
                {loc}
              </button>
            ))}
          </div>
        </div>

        <div className="akl-row">
          <input
            className="akl-input"
            style={{ flex: 1 }}
            value={props.productBrief}
            onChange={(e) => props.setProductBrief(e.target.value)}
            placeholder="一句话描述你的 App 核心功能、目标人群与本次更新重点（若已关联代码仓将自动结合 README 与 Git log）"
          />
          <button
            type="button"
            className="akl-btn is-primary"
            disabled={Boolean(props.busy)}
            onClick={() =>
              void props.runAction('AI 生成母版并派生 8 店文案', async () => {
                const out = await postApi<{ engine: string; snapshot: WorkspaceSnapshot }>(
                  'ai/generate-copy',
                  {
                    releaseId: rel.id,
                    locales: [selectedLocale],
                    productBrief: props.productBrief,
                  },
                )
                props.setSnap(out.snapshot)
                props.notify(`已完成 ${selectedLocale} 母版及 8 店差异化派生（引擎: ${out.engine}）`)
              })
            }
          >
            AI 生成当前语言并同步 8 店
          </button>
          <button
            type="button"
            className="akl-btn"
            disabled={Boolean(props.busy)}
            onClick={() =>
              void props.runAction('一键生成中英双语文案', async () => {
                const out = await postApi<{ snapshot: WorkspaceSnapshot }>('ai/generate-copy', {
                  releaseId: rel.id,
                  locales: ['zh-CN', 'en-US'],
                  productBrief: props.productBrief,
                })
                props.setSnap(out.snapshot)
                props.notify('已同时生成 zh-CN 与 en-US 全套商店文案')
              })
            }
          >
            一键生成中英双语
          </button>
        </div>
      </div>

      <div className="akl-grid-2">
        <div className="akl-card">
          <div className="akl-card-head">
            <h3>母版文案 ({selectedLocale})</h3>
            <button
              type="button"
              className="akl-btn"
              disabled={Boolean(props.busy)}
              onClick={() =>
                void props.runAction('保存母版并重算未锁定渠道', async () => {
                  const out = await postApi<{ snapshot: WorkspaceSnapshot }>('copy/save-master', {
                    releaseId: rel.id,
                    locale: selectedLocale,
                    appTitle: mTitle,
                    subtitle: mSub,
                    shortHook: mHook,
                    fullDescription: mDesc,
                    releaseNotes: mNotes,
                    keywords: mKeywords,
                  })
                  props.setSnap(out.snapshot)
                  props.notify('母版已保存，并已同步至所有未锁定字段')
                })
              }
            >
              保存母版并派生至未锁字段
            </button>
          </div>

          <label className="akl-field">
            <span className="akl-field-label">母版应用名称</span>
            <input className="akl-input" value={mTitle} onChange={(e) => setMTitle(e.target.value)} />
          </label>
          <label className="akl-field">
            <span className="akl-field-label">副标题（App Store / Google Play 简短描述基底）</span>
            <input className="akl-input" value={mSub} onChange={(e) => setMSub(e.target.value)} />
          </label>
          <label className="akl-field">
            <span className="akl-field-label">16 字精炼短句（兼顾小米 17 字严苛简介上限）</span>
            <input className="akl-input" value={mHook} onChange={(e) => setMHook(e.target.value)} />
          </label>
          <label className="akl-field">
            <span className="akl-field-label">核心关键词池（逗号分隔）</span>
            <input
              className="akl-input"
              value={mKeywords}
              onChange={(e) => setMKeywords(e.target.value)}
            />
          </label>
          <label className="akl-field">
            <span className="akl-field-label">母版完整应用介绍</span>
            <textarea
              className="akl-textarea"
              rows={6}
              value={mDesc}
              onChange={(e) => setMDesc(e.target.value)}
            />
          </label>
          <label className="akl-field">
            <span className="akl-field-label">本次版本更新日志 (What&apos;s New)</span>
            <textarea
              className="akl-textarea"
              rows={4}
              value={mNotes}
              onChange={(e) => setMNotes(e.target.value)}
            />
          </label>
        </div>

        <div className="akl-card">
          <div className="akl-store-tabs">
            {ALL_STORES.map((sid) => {
              const sl = snap.listings.find(
                (l) => l.storeId === sid && l.locale === selectedLocale,
              )
              const hasErr = sl?.validationWarnings.some((w) => w.severity === 'error')
              return (
                <button
                  key={sid}
                  type="button"
                  className={`akl-store-tab ${selectedStore === sid ? 'is-active' : ''}`}
                  onClick={() => props.setSelectedStore(sid)}
                >
                  {snap.storeSpecs[sid].name.split(' ')[0]} {hasErr ? '!' : ''}
                </button>
              )
            })}
          </div>

          <div className="akl-card-head">
            <h3>
              {spec.name} · 专属文案 ({selectedLocale})
            </h3>
            <span className="akl-muted">手改任意框将自动加锁保护</span>
          </div>

          {listing?.validationWarnings.map((w, idx) => (
            <div key={idx} className={`akl-alert ${w.severity === 'error' ? 'is-err' : ''}`}>
              [{w.severity === 'error' ? '阻断' : '合规建议'}] {w.message}
            </div>
          ))}

          {listing ? (
            <>
              <StoreFieldEditor
                label="应用名称"
                value={listing.appTitle}
                maxLen={spec.titleMaxLen}
                locked={listing.lockedFields.includes('appTitle')}
                onToggleLock={() => toggleLock('appTitle')}
                onSave={(v) => updateStoreField('appTitle', v)}
              />
              <StoreFieldEditor
                label={spec.subtitleLabel}
                value={listing.subtitleOrShortDesc}
                maxLen={spec.subtitleMaxLen}
                locked={listing.lockedFields.includes('subtitleOrShortDesc')}
                onToggleLock={() => toggleLock('subtitleOrShortDesc')}
                onSave={(v) => updateStoreField('subtitleOrShortDesc', v)}
              />
              {spec.hasPromotionalText && (
                <StoreFieldEditor
                  label="宣传文本 (Promotional Text)"
                  value={listing.promotionalText}
                  maxLen={spec.promoMaxLen}
                  locked={listing.lockedFields.includes('promotionalText')}
                  onToggleLock={() => toggleLock('promotionalText')}
                  onSave={(v) => updateStoreField('promotionalText', v)}
                />
              )}
              {spec.keywordsRule.supported && (
                <StoreFieldEditor
                  label={`搜索关键词 (${spec.keywordsRule.hint})`}
                  value={listing.keywords}
                  maxLen={spec.keywordsRule.maxChars}
                  locked={listing.lockedFields.includes('keywords')}
                  onToggleLock={() => toggleLock('keywords')}
                  onSave={(v) => updateStoreField('keywords', v)}
                />
              )}
              <StoreFieldEditor
                label={`完整应用描述 (要求 ${spec.descMinLen}~${spec.descMaxLen} 字)`}
                value={listing.fullDescription}
                maxLen={spec.descMaxLen}
                multiline
                rows={6}
                locked={listing.lockedFields.includes('fullDescription')}
                onToggleLock={() => toggleLock('fullDescription')}
                onSave={(v) => updateStoreField('fullDescription', v)}
              />
              <StoreFieldEditor
                label="版本更新说明"
                value={listing.releaseNotes}
                maxLen={spec.releaseNotesMaxLen}
                multiline
                rows={3}
                locked={listing.lockedFields.includes('releaseNotes')}
                onToggleLock={() => toggleLock('releaseNotes')}
                onSave={(v) => updateStoreField('releaseNotes', v)}
              />
              <StoreFieldEditor
                label="提交给审核员的备注"
                value={listing.reviewNotes}
                maxLen={2000}
                multiline
                rows={3}
                locked={listing.lockedFields.includes('reviewNotes')}
                onToggleLock={() => toggleLock('reviewNotes')}
                onSave={(v) => updateStoreField('reviewNotes', v)}
              />
            </>
          ) : (
            <div className="akl-muted">点击上方「AI 生成」或「保存母版」自动派生该商店文案。</div>
          )}
        </div>
      </div>
    </>
  )
}

function StoreFieldEditor(props: {
  label: string
  value: string
  maxLen: number
  multiline?: boolean
  rows?: number
  locked: boolean
  onToggleLock: () => void
  onSave: (val: string) => void
}) {
  const [draft, setDraft] = React.useState(props.value)
  React.useEffect(() => {
    setDraft(props.value)
  }, [props.value])

  const len = [...draft].length
  const over = props.maxLen > 0 && len > props.maxLen

  return (
    <div className="akl-field">
      <div className="akl-field-label">
        <span>{props.label}</span>
        <div className="akl-row">
          <span style={{ color: over ? 'var(--danger)' : 'var(--ink3)' }}>
            {len}/{props.maxLen}
          </span>
          <button
            type="button"
            className={`akl-lock-btn ${props.locked ? 'is-locked' : ''}`}
            onClick={props.onToggleLock}
          >
            {props.locked ? '已锁定' : '未锁定'}
          </button>
        </div>
      </div>
      {props.multiline ? (
        <textarea
          className="akl-textarea"
          rows={props.rows ?? 4}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={() => {
            if (draft !== props.value) props.onSave(draft)
          }}
        />
      ) : (
        <input
          className="akl-input"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={() => {
            if (draft !== props.value) props.onSave(draft)
          }}
        />
      )}
    </div>
  )
}

function PosterStudioView(props: {
  snap: WorkspaceSnapshot
  busy: string | null
  selectedLocale: string
  setSelectedLocale: (v: string) => void
  selectedSlideIdx: number
  setSelectedSlideIdx: (idx: number) => void
  previewUrl: string
  aiImagePrompt: string
  setAiImagePrompt: (v: string) => void
  runAction: (label: string, fn: () => Promise<void>) => Promise<void>
  setSnap: (s: WorkspaceSnapshot) => void
  notify: (msg: string, err?: boolean) => void
}) {
  const { snap, selectedLocale, selectedSlideIdx } = props
  const rel = snap.activeRelease!
  const proj = snap.posterProjects.find((p) => p.locale === selectedLocale)
  const slides = proj?.slides ?? []
  const current = slides[selectedSlideIdx] ?? slides[0] ?? null

  const saveSlidesAndRenderCanvas = async (nextSlides: PosterSlide[], autoSuggestCopy = false) => {
    const composed = await postApi<{ snapshot: WorkspaceSnapshot }>('posters/compose', {
      releaseId: rel.id,
      locale: selectedLocale,
      slides: nextSlides,
      autoSuggestCopy,
    })
    const updatedProj = composed.snapshot.posterProjects.find((p) => p.locale === selectedLocale)
    if (updatedProj && updatedProj.slides.length > 0) {
      const renderedItems: Array<{
        slotKind: 'iphone_69' | 'phone_1080x1920'
        slideOrder: number
        width: number
        height: number
        dataUrl: string
      }> = []
      for (let i = 0; i < updatedProj.slides.length; i++) {
        const s = updatedProj.slides[i]
        const iosUrl = await renderSlideOnCanvas({ slide: s, width: 1320, height: 2868 })
        renderedItems.push({
          slotKind: 'iphone_69',
          slideOrder: i,
          width: 1320,
          height: 2868,
          dataUrl: iosUrl,
        })
        const andUrl = await renderSlideOnCanvas({
          slide: { ...s, deviceFrame: s.deviceFrame === 'iphone' ? 'android' : s.deviceFrame },
          width: 1080,
          height: 1920,
        })
        renderedItems.push({
          slotKind: 'phone_1080x1920',
          slideOrder: i,
          width: 1080,
          height: 1920,
          dataUrl: andUrl,
        })
      }
      const saved = await postApi<{ snapshot: WorkspaceSnapshot }>('posters/save-rendered', {
        releaseId: rel.id,
        locale: selectedLocale,
        items: renderedItems,
      })
      props.setSnap(saved.snapshot)
    } else {
      props.setSnap(composed.snapshot)
    }
  }

  return (
    <>
      <div className="akl-card">
        <div className="akl-card-head">
          <h3>真机截图带壳海报工坊 ({selectedLocale})</h3>
          <div className="akl-row">
            <label className="akl-btn is-primary">
              + 批量上传原始手机截图
              <input
                type="file"
                hidden
                multiple
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => {
                  const files = Array.from(e.target.files ?? [])
                  if (!files.length) return
                  void props.runAction('上传截图并 AI 合成海报', async () => {
                    const blobIds: string[] = []
                    for (const f of files) {
                      const b = await uploadRawFile(f)
                      blobIds.push(b.id)
                    }
                    const composed = await postApi<{ snapshot: WorkspaceSnapshot }>(
                      'posters/compose',
                      {
                        releaseId: rel.id,
                        locale: selectedLocale,
                        rawScreenshotBlobIds: blobIds,
                        autoSuggestCopy: true,
                      },
                    )
                    const nextProj = composed.snapshot.posterProjects.find(
                      (p) => p.locale === selectedLocale,
                    )
                    if (nextProj) {
                      await saveSlidesAndRenderCanvas(nextProj.slides, false)
                    }
                    props.notify(`已导入 ${files.length} 张真机截图并生成全套无透明通道宣传海报`)
                  })
                }}
              />
            </label>
            <button
              type="button"
              className="akl-btn"
              disabled={Boolean(props.busy)}
              onClick={() =>
                void props.runAction('AI 重新生成海报卖点大字', async () => {
                  await saveSlidesAndRenderCanvas(slides, true)
                  props.notify('已更新海报卖点文案并重绘全部尺寸')
                })
              }
            >
              AI 生成卖点标题并渲染全尺寸
            </button>
          </div>
        </div>

        {slides.length > 0 && (
          <div className="akl-poster-strip">
            {slides.map((s, idx) => {
              const renderedVis = snap.visuals.find(
                (v) =>
                  v.locale === selectedLocale &&
                  v.slotKind === 'phone_1080x1920' &&
                  v.slideOrder === idx,
              )
              return (
                <div
                  key={s.id}
                  className={`akl-poster-preview ${selectedSlideIdx === idx ? 'is-selected' : ''}`}
                  onClick={() => props.setSelectedSlideIdx(idx)}
                >
                  {renderedVis ? (
                    <img src={blobUrl(renderedVis.blobId)} alt={s.headline} />
                  ) : (
                    <div style={{ padding: 24, textAlign: 'center' }}>第 {idx + 1} 张</div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>

      {current && (
        <div className="akl-grid-2">
          <div className="akl-card" style={{ alignItems: 'center' }}>
            <div className="akl-card-head" style={{ width: '100%' }}>
              <h3>第 {selectedSlideIdx + 1} 张实时预览</h3>
              <span className="akl-muted">自动输出 1320×2868 与 1080×1920 无透明 PNG</span>
            </div>
            {props.previewUrl && (
              <img
                src={props.previewUrl}
                alt="Poster preview"
                style={{ maxHeight: 520, borderRadius: 14, border: '1px solid var(--line)' }}
              />
            )}
          </div>

          <div className="akl-card">
            <div className="akl-card-head">
              <h3>海报文案与机型壳样式微调</h3>
              <button
                type="button"
                className="akl-btn is-primary"
                disabled={Boolean(props.busy)}
                onClick={() =>
                  void props.runAction('保存并渲染高清海报', async () => {
                    await saveSlidesAndRenderCanvas(slides, false)
                    props.notify('高清无透明通道商店截图已更新入库')
                  })
                }
              >
                保存并重绘入库
              </button>
            </div>

            <label className="akl-field">
              <span className="akl-field-label">顶部胶囊角标</span>
              <input
                className="akl-input"
                value={current.badgeText}
                onChange={(e) => {
                  const next = slides.map((s, i) =>
                    i === selectedSlideIdx ? { ...s, badgeText: e.target.value } : s,
                  )
                  props.setSnap({
                    ...snap,
                    posterProjects: snap.posterProjects.map((p) =>
                      p.locale === selectedLocale ? { ...p, slides: next } : p,
                    ),
                  })
                }}
              />
            </label>

            <label className="akl-field">
              <span className="akl-field-label">主卖点大标题</span>
              <input
                className="akl-input"
                value={current.headline}
                onChange={(e) => {
                  const next = slides.map((s, i) =>
                    i === selectedSlideIdx ? { ...s, headline: e.target.value } : s,
                  )
                  props.setSnap({
                    ...snap,
                    posterProjects: snap.posterProjects.map((p) =>
                      p.locale === selectedLocale ? { ...p, slides: next } : p,
                    ),
                  })
                }}
              />
            </label>

            <label className="akl-field">
              <span className="akl-field-label">副标题说明</span>
              <input
                className="akl-input"
                value={current.subheadline}
                onChange={(e) => {
                  const next = slides.map((s, i) =>
                    i === selectedSlideIdx ? { ...s, subheadline: e.target.value } : s,
                  )
                  props.setSnap({
                    ...snap,
                    posterProjects: snap.posterProjects.map((p) =>
                      p.locale === selectedLocale ? { ...p, slides: next } : p,
                    ),
                  })
                }}
              />
            </label>

            <div className="akl-grid-2">
              <label className="akl-field">
                <span className="akl-field-label">设备套壳样式</span>
                <select
                  className="akl-select"
                  value={current.deviceFrame}
                  onChange={(e) => {
                    const next = slides.map((s, i) =>
                      i === selectedSlideIdx
                        ? { ...s, deviceFrame: e.target.value as PosterSlide['deviceFrame'] }
                        : s,
                    )
                    props.setSnap({
                      ...snap,
                      posterProjects: snap.posterProjects.map((p) =>
                        p.locale === selectedLocale ? { ...p, slides: next } : p,
                      ),
                    })
                  }}
                >
                  <option value="iphone">iPhone 灵动岛套壳</option>
                  <option value="android">Android 极窄直屏壳</option>
                  <option value="frameless">纯净圆角无外壳</option>
                </select>
              </label>

              <div className="akl-field">
                <span className="akl-field-label">渐变主色调</span>
                <div className="akl-row">
                  <input
                    type="color"
                    value={current.bgStartColor}
                    onChange={(e) => {
                      const next = slides.map((s, i) =>
                        i === selectedSlideIdx ? { ...s, bgStartColor: e.target.value } : s,
                      )
                      props.setSnap({
                        ...snap,
                        posterProjects: snap.posterProjects.map((p) =>
                          p.locale === selectedLocale ? { ...p, slides: next } : p,
                        ),
                      })
                    }}
                  />
                  <input
                    type="color"
                    value={current.bgEndColor}
                    onChange={(e) => {
                      const next = slides.map((s, i) =>
                        i === selectedSlideIdx ? { ...s, bgEndColor: e.target.value } : s,
                      )
                      props.setSnap({
                        ...snap,
                        posterProjects: snap.posterProjects.map((p) =>
                          p.locale === selectedLocale ? { ...p, slides: next } : p,
                        ),
                      })
                    }}
                  />
                </div>
              </div>
            </div>

            <div style={{ borderTop: '1px solid var(--line)', paddingTop: 12 }}>
              <span className="akl-field-label">
                外接 AI 文生图（置顶大图 1024×500 / 候选图标 / 海报艺术背景）
              </span>
              <div className="akl-row" style={{ marginTop: 6 }}>
                <input
                  className="akl-input"
                  style={{ flex: 1 }}
                  value={props.aiImagePrompt}
                  onChange={(e) => props.setAiImagePrompt(e.target.value)}
                  placeholder="描述你想要的艺术背景或图标风格（需在设置页配置文生图接口）"
                />
              </div>
              <div className="akl-row" style={{ marginTop: 8 }}>
                {(
                  [
                    ['feature_graphic', '生成 Google Play 置顶大图'],
                    ['poster_bg', '生成当前页艺术底图'],
                    ['icon', '生成候选 App 图标'],
                  ] as const
                ).map(([kind, label]) => (
                  <button
                    key={kind}
                    type="button"
                    className="akl-btn"
                    disabled={Boolean(props.busy)}
                    onClick={() =>
                      void props.runAction(label, async () => {
                        const out = await postApi<{ snapshot: WorkspaceSnapshot }>(
                          'ai/generate-image',
                          {
                            prompt: props.aiImagePrompt || snap.activeApp!.name,
                            targetKind: kind,
                            releaseId: rel.id,
                            locale: selectedLocale,
                            slideIndex: selectedSlideIdx,
                          },
                        )
                        props.setSnap(out.snapshot)
                        props.notify(`${label} 已生成并做去透明通道处理`)
                      })
                    }
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

function DeliveryMatrixView(props: {
  snap: WorkspaceSnapshot
  busy: string | null
  diagnoseStore: StoreId | null
  setDiagnoseStore: (s: StoreId | null) => void
  rejectionInput: string
  setRejectionInput: (v: string) => void
  runAction: (label: string, fn: () => Promise<void>) => Promise<void>
  setSnap: (s: WorkspaceSnapshot) => void
  notify: (msg: string, err?: boolean) => void
}) {
  const { snap } = props
  const app = snap.activeApp!
  const rel = snap.activeRelease!
  const [browserAssistInfo, setBrowserAssistInfo] = React.useState<{
    storeName: string
    status: string
    playwrightScriptPath: string
    agentRelayPrompt: string
    message: string
  } | null>(null)

  return (
    <>
      <div className="akl-card">
        <div className="akl-card-head">
          <h3>8 大应用商店三层递进发布看板（v{rel.versionName}）</h3>
          <div className="akl-row">
            <button
              type="button"
              className="akl-btn"
              disabled={Boolean(props.busy)}
              onClick={() =>
                void props.runAction('轮询全店远端审核状态', async () => {
                  const out = await postApi<{ snapshot: WorkspaceSnapshot }>('delivery/push', {
                    releaseId: rel.id,
                    action: 'sync_status',
                  })
                  props.setSnap(out.snapshot)
                  props.notify('已完成全渠道审核状态同步')
                })
              }
            >
              一键同步 8 店审核状态
            </button>
            <button
              type="button"
              className="akl-btn"
              disabled={Boolean(props.busy)}
              onClick={() =>
                void props.runAction('导出全店标准物料包', async () => {
                  const res = await postApi<{
                    exportResult: { exportRoot: string }
                    snapshot: WorkspaceSnapshot
                  }>('delivery/export', { releaseId: rel.id })
                  props.setSnap(res.snapshot)
                  props.notify(`已导出至 ${res.exportResult.exportRoot}`)
                })
              }
            >
              导出全部 8 店物料包
            </button>
            <button
              type="button"
              className="akl-btn"
              onClick={() =>
                void postApi('delivery/reveal', { releaseId: rel.id }).catch((e) =>
                  props.notify(e.message, true),
                )
              }
            >
              在访达/文件管理器中打开导出目录
            </button>
          </div>
        </div>
      </div>

      {browserAssistInfo && (
        <div className="akl-card" style={{ borderColor: 'var(--primary)' }}>
          <div className="akl-card-head">
            <h3>
              M3 网页半自动填表引擎 · {browserAssistInfo.storeName}（{browserAssistInfo.status}）
            </h3>
            <button
              type="button"
              className="akl-btn"
              onClick={() => setBrowserAssistInfo(null)}
            >
              收起
            </button>
          </div>
          <div className="akl-muted">{browserAssistInfo.message}</div>
          <div className="akl-field">
            <span className="akl-field-label">本地独立 Playwright 半自动填表脚本命令</span>
            <input
              className="akl-input"
              readOnly
              value={`node "${browserAssistInfo.playwrightScriptPath}"`}
              onClick={(e) => (e.target as HTMLInputElement).select()}
            />
          </div>
          <div className="akl-field">
            <span className="akl-field-label">可复制粘贴给 DSH 浏览器代理的半自动上架指令</span>
            <textarea
              className="akl-textarea"
              rows={5}
              readOnly
              value={browserAssistInfo.agentRelayPrompt}
            />
          </div>
        </div>
      )}

      {props.diagnoseStore && (
        <div className="akl-card" style={{ borderColor: 'var(--danger)' }}>
          <div className="akl-card-head">
            <h3>
              拒审 AI 诊断与整改申诉助手 · {snap.storeSpecs[props.diagnoseStore].name}
            </h3>
            <button
              type="button"
              className="akl-btn"
              onClick={() => props.setDiagnoseStore(null)}
            >
              关闭
            </button>
          </div>
          <textarea
            className="akl-textarea"
            rows={4}
            value={props.rejectionInput}
            onChange={(e) => props.setRejectionInput(e.target.value)}
            placeholder="粘贴商店审核中心发来的驳回邮件或拒审原因原文（如 Guideline 2.3.3 / 隐私弹窗初始化前读取 OAID / 测试账号无法登录等）"
          />
          <div className="akl-row">
            <button
              type="button"
              className="akl-btn is-primary"
              disabled={!props.rejectionInput.trim() || Boolean(props.busy)}
              onClick={() =>
                void props.runAction('AI 诊断驳回原因', async () => {
                  const out = await postApi<{ snapshot: WorkspaceSnapshot }>(
                    'delivery/diagnose-rejection',
                    {
                      releaseId: rel.id,
                      storeId: props.diagnoseStore,
                      rejectionReason: props.rejectionInput.trim(),
                      applySuggestedPatch: true,
                    },
                  )
                  props.setSnap(out.snapshot)
                  props.notify('已完成拒审原因定位并生成整改步骤与申诉回复草稿')
                })
              }
            >
              AI 诊断定位并生成申诉草稿
            </button>
          </div>
        </div>
      )}

      <div className="akl-grid-2">
        {ALL_STORES.map((storeId) => (
          <StoreDeliveryCard
            key={storeId}
            storeId={storeId}
            snap={snap}
            appId={app.id}
            releaseId={rel.id}
            busy={props.busy}
            onOpenDiagnose={(existingReason) => {
              props.setDiagnoseStore(storeId)
              props.setRejectionInput(existingReason)
            }}
            onBrowserAssistResult={(info) => setBrowserAssistInfo(info)}
            runAction={props.runAction}
            setSnap={props.setSnap}
            notify={props.notify}
          />
        ))}
      </div>
    </>
  )
}

const CREDENTIAL_TEMPLATES: Partial<Record<StoreId, string>> = {
  app_store: '{\n  "issuerId": "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx",\n  "keyId": "AB12CD34EF",\n  "privateKey": "-----BEGIN PRIVATE KEY-----\\n...\\n-----END PRIVATE KEY-----"\n}',
  google_play: '{\n  "client_email": "play-publisher@project.iam.gserviceaccount.com",\n  "private_key": "-----BEGIN PRIVATE KEY-----\\n...\\n-----END PRIVATE KEY-----"\n}',
  huawei: '{\n  "clientId": "10xxxxxxxx",\n  "clientSecret": "your_agc_client_secret",\n  "appId": "10xxxxxxxx"\n}',
  honor: '{\n  "clientId": "honor_client_id",\n  "clientSecret": "honor_client_secret",\n  "appId": "honor_app_id"\n}',
  xiaomi: '{\n  "userName": "dev@company.com",\n  "secret": "xiaomi_open_api_secret"\n}',
  oppo: '{\n  "clientId": "oppo_client_id",\n  "clientSecret": "oppo_client_secret"\n}',
  vivo: '{\n  "accessKey": "vivo_access_key",\n  "accessSecret": "vivo_access_secret"\n}',
}

function StoreDeliveryCard(props: {
  storeId: StoreId
  snap: WorkspaceSnapshot
  appId: string
  releaseId: string
  busy: string | null
  onOpenDiagnose: (reason: string) => void
  onBrowserAssistResult: (info: {
    storeName: string
    status: string
    playwrightScriptPath: string
    agentRelayPrompt: string
    message: string
  }) => void
  runAction: (label: string, fn: () => Promise<void>) => Promise<void>
  setSnap: (s: WorkspaceSnapshot) => void
  notify: (msg: string, err?: boolean) => void
}) {
  const { storeId, snap } = props
  const spec = snap.storeSpecs[storeId]
  const profile = snap.storeProfiles.find((p) => p.storeId === storeId)
  const sub = snap.submissions.find((s) => s.storeId === storeId)
  const preflight = snap.preflight?.stores.find((s) => s.storeId === storeId)

  const [mode, setMode] = React.useState<DeliveryMode>(
    profile?.preferredMode ?? sub?.deliveryMode ?? 'export',
  )
  const [rolloutMode, setRolloutMode] = React.useState<RolloutMode>(
    sub?.rolloutStrategy.mode ?? 'immediate',
  )
  const [rolloutPct, setRolloutPct] = React.useState<number>(
    sub?.rolloutStrategy.rolloutPercent ?? 100,
  )
  const [remoteAppId, setRemoteAppId] = React.useState(profile?.remoteAppId ?? '')
  const [credInput, setCredInput] = React.useState('')
  const [showCred, setShowCred] = React.useState(false)

  const statusMeta = STATUS_LABELS[sub?.remoteStatus ?? 'not_submitted']

  return (
    <div className="akl-card">
      <div className="akl-card-head">
        <div>
          <h3>{spec.name}</h3>
          <div className="akl-muted">
            预检: {preflight?.ready ? '就绪 ✓' : `${preflight?.blockers.length ?? 0} 项阻塞`} · 凭据:{' '}
            {profile?.credentialMasked || '未配置 API 密钥'}
          </div>
        </div>
        <span className={`akl-pill ${statusMeta.cls}`}>{statusMeta.text}</span>
      </div>

      <div className="akl-row">
        <select
          className="akl-select"
          value={mode}
          onChange={(e) => {
            const nextMode = e.target.value as DeliveryMode
            setMode(nextMode)
            void postApi<{ snapshot: WorkspaceSnapshot }>('stores/profile', {
              appId: props.appId,
              releaseId: props.releaseId,
              storeId,
              preferredMode: nextMode,
            }).then((r) => props.setSnap(r.snapshot))
          }}
        >
          {spec.supportedModes.includes('api') && <option value="api">Tier 1 · 官方 API 直连</option>}
          {spec.supportedModes.includes('browser') && (
            <option value="browser">Tier 2 · 网页半自动填表</option>
          )}
          <option value="export">Tier 3 · 标准物料包导出</option>
        </select>

        <select
          className="akl-select"
          value={rolloutMode}
          onChange={(e) => setRolloutMode(e.target.value as RolloutMode)}
        >
          <option value="immediate">过审立即发布</option>
          <option value="manual">过审手动发布</option>
          <option value="scheduled">定时上架</option>
        </select>

        <label className="akl-muted" style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          灰度 {rolloutPct}%
          <input
            type="range"
            min={5}
            max={100}
            step={5}
            value={rolloutPct}
            onChange={(e) => setRolloutPct(Number(e.target.value))}
          />
        </label>
      </div>

      {showCred && (
        <div className="akl-card" style={{ padding: 12, background: 'var(--bg)' }}>
          <label className="akl-field">
            <span className="akl-field-label">远端商店 App ID / 包名（华为/荣耀/App Store 可填）</span>
            <input
              className="akl-input"
              value={remoteAppId}
              onChange={(e) => setRemoteAppId(e.target.value)}
              placeholder="如 108239120 或 com.company.app"
            />
          </label>
          <label className="akl-field">
            <div className="akl-field-label">
              <span>开放平台 API 密钥 JSON（独立 AES-256 加密存储）</span>
              {CREDENTIAL_TEMPLATES[storeId] && (
                <button
                  type="button"
                  className="akl-lock-btn is-locked"
                  onClick={() => setCredInput(CREDENTIAL_TEMPLATES[storeId]!)}
                >
                  填入 JSON 模板
                </button>
              )}
            </div>
            <textarea
              className="akl-textarea"
              rows={4}
              value={credInput}
              onChange={(e) => setCredInput(e.target.value)}
              placeholder={CREDENTIAL_TEMPLATES[storeId] || '{"apiKey":"..."}'}
            />
          </label>
          <div className="akl-row">
            <button
              type="button"
              className="akl-btn is-primary"
              onClick={() =>
                void props.runAction('加密保存商店 API 凭据', async () => {
                  const out = await postApi<{ snapshot: WorkspaceSnapshot }>('stores/profile', {
                    appId: props.appId,
                    releaseId: props.releaseId,
                    storeId,
                    remoteAppId: remoteAppId.trim(),
                    ...(credInput.trim() ? { credentialSecret: credInput.trim() } : {}),
                  })
                  props.setSnap(out.snapshot)
                  setCredInput('')
                  setShowCred(false)
                  props.notify(`${spec.name} 凭据与远端配置已加密保存`)
                })
              }
            >
              保存密钥配置
            </button>
          </div>
        </div>
      )}

      <div className="akl-row">
        <button
          type="button"
          className="akl-btn"
          disabled={Boolean(props.busy)}
          onClick={() =>
            void props.runAction(`推送 ${spec.name} 草稿`, async () => {
              const out = await postApi<{ snapshot: WorkspaceSnapshot }>('delivery/push', {
                releaseId: props.releaseId,
                stores: [storeId],
                action: 'upload_draft',
                deliveryMode: mode,
                rolloutStrategy: { mode: rolloutMode, rolloutPercent: rolloutPct },
              })
              props.setSnap(out.snapshot)
              props.notify(`${spec.name} 草稿同步流程已完成`)
            })
          }
        >
          同步草稿 / 导出包
        </button>

        <button
          type="button"
          className="akl-btn"
          disabled={Boolean(props.busy)}
          onClick={() =>
            void props.runAction(`启动 ${spec.name} 网页半自动填报`, async () => {
              const out = await postApi<{
                automation: {
                  status: string
                  playwrightScriptPath: string
                  agentRelayPrompt: string
                  message: string
                }
                snapshot: WorkspaceSnapshot
              }>('delivery/browser-assist', {
                releaseId: props.releaseId,
                storeId,
              })
              props.setSnap(out.snapshot)
              props.onBrowserAssistResult({
                storeName: spec.name,
                ...out.automation,
              })
              props.notify(out.automation.message)
            })
          }
        >
          网页半自动填表
        </button>

        <button
          type="button"
          className="akl-btn is-primary"
          disabled={Boolean(props.busy)}
          onClick={() => {
            if (!window.confirm(`确认将当前版本向「${spec.name}」正式提交审核吗？`)) return
            void props.runAction(`提审 ${spec.name}`, async () => {
              const out = await postApi<{ snapshot: WorkspaceSnapshot }>('delivery/push', {
                releaseId: props.releaseId,
                stores: [storeId],
                action: 'submit_review',
                deliveryMode: mode,
                rolloutStrategy: { mode: rolloutMode, rolloutPercent: rolloutPct },
              })
              props.setSnap(out.snapshot)
              props.notify(`${spec.name} 已执行提审流水线`)
            })
          }}
        >
          正式提审
        </button>

        {spec.supportedModes.includes('api') && (
          <button type="button" className="akl-btn" onClick={() => setShowCred((v) => !v)}>
            API 密钥
          </button>
        )}

        <button
          type="button"
          className="akl-btn is-danger"
          onClick={() => props.onOpenDiagnose(sub?.rejectionReason ?? '')}
        >
          拒审诊断
        </button>

        <select
          className="akl-select"
          value={sub?.remoteStatus ?? 'not_submitted'}
          onChange={(e) => {
            const st = e.target.value as RemoteReviewStatus
            void postApi<{ snapshot: WorkspaceSnapshot }>('delivery/update-status', {
              releaseId: props.releaseId,
              storeId,
              remoteStatus: st,
            }).then((r) => props.setSnap(r.snapshot))
          }}
        >
          {Object.entries(STATUS_LABELS).map(([k, v]) => (
            <option key={k} value={k}>
              状态: {v.text}
            </option>
          ))}
        </select>
      </div>

      {sub?.logs && sub.logs.length > 0 && (
        <div className="akl-muted">
          最近日志：{sub.logs[sub.logs.length - 1].message}
        </div>
      )}

      {sub?.aiDiagnosis && (
        <div className="akl-card" style={{ padding: 12, background: 'var(--bg)' }}>
          <strong>AI 诊断结论：{sub.aiDiagnosis.summary}</strong>
          {sub.aiDiagnosis.remediationSteps.map((step, idx) => (
            <div key={idx} className="akl-muted">
              {idx + 1}. {step}
            </div>
          ))}
          <div className="akl-muted" style={{ whiteSpace: 'pre-wrap', marginTop: 4 }}>
            <strong>申诉/回复草稿：</strong>
            {sub.aiDiagnosis.appealDraft}
          </div>
        </div>
      )}
    </div>
  )
}

function SettingsView(props: {
  snap: WorkspaceSnapshot
  busy: string | null
  runAction: (label: string, fn: () => Promise<void>) => Promise<void>
  reload: () => Promise<void>
  notify: (msg: string, err?: boolean) => void
}) {
  const s = props.snap.settings
  const [baseUrl, setBaseUrl] = React.useState(s.imageGen.baseUrl)
  const [model, setModel] = React.useState(s.imageGen.model)
  const [apiKey, setApiKey] = React.useState('')
  const [exportDir, setExportDir] = React.useState(s.exportRootDir)
  const [storageMode, setStorageMode] = React.useState<'reference' | 'archive'>(s.binaryStorageMode)

  return (
    <div className="akl-card" style={{ maxWidth: 720 }}>
      <div className="akl-card-head">
        <h3>AppKernia Launch 工作台全局设置</h3>
      </div>

      <label className="akl-field">
        <span className="akl-field-label">
          外接文生图服务地址（兼容 OpenAI /v1/images/generations 或 Google Gemini API）
        </span>
        <input
          className="akl-input"
          value={baseUrl}
          onChange={(e) => setBaseUrl(e.target.value)}
          placeholder="例如 https://api.openai.com/v1 或 https://api.siliconflow.cn/v1"
        />
      </label>

      <label className="akl-field">
        <span className="akl-field-label">生图模型名称</span>
        <input
          className="akl-input"
          value={model}
          onChange={(e) => setModel(e.target.value)}
          placeholder="例如 gpt-image-1 / Kwai-Kolors/Kolors / gemini-2.5-flash-image-preview"
        />
      </label>

      <label className="akl-field">
        <span className="akl-field-label">
          生图 API Key {s.imageGen.hasApiKey ? `（当前已保存: ${s.imageGen.apiKeyMasked}）` : ''}
        </span>
        <input
          type="password"
          className="akl-input"
          value={apiKey}
          onChange={(e) => setApiKey(e.target.value)}
          placeholder="留空则保持现有加密密钥不变"
        />
      </label>

      <label className="akl-field">
        <span className="akl-field-label">标准物料包默认导出目录</span>
        <input
          className="akl-input"
          value={exportDir}
          onChange={(e) => setExportDir(e.target.value)}
        />
      </label>

      <label className="akl-field">
        <span className="akl-field-label">大体积安装包 (.ipa/.aab/.apk/.app) 存储策略</span>
        <select
          className="akl-select"
          value={storageMode}
          onChange={(e) => setStorageMode(e.target.value as 'reference' | 'archive')}
        >
          <option value="reference">仅记录原路径并校验 SHA-256（推荐，节省磁盘空间）</option>
          <option value="archive">完整拷贝归档至 $DSH_HOME/appkernia-launch/blobs/</option>
        </select>
      </label>

      <div className="akl-row">
        <button
          type="button"
          className="akl-btn is-primary"
          disabled={Boolean(props.busy)}
          onClick={() =>
            void props.runAction('保存设置', async () => {
              await postApi('settings/update', {
                imageGenBaseUrl: baseUrl,
                imageGenModel: model,
                ...(apiKey.trim() ? { imageGenApiKey: apiKey.trim() } : {}),
                exportRootDir: exportDir,
                binaryStorageMode: storageMode,
              })
              setApiKey('')
              await props.reload()
              props.notify('设置已保存')
            })
          }
        >
          保存全局设置
        </button>
      </div>
    </div>
  )
}
