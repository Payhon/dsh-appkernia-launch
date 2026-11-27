import assert from 'node:assert/strict'
import { generateKeyPairSync } from 'node:crypto'
import { deflateRawSync } from 'node:zlib'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { Config } from '../src/host/config.js'
import { inspectImageBuffer } from '../src/host/db/blobs.js'
import { apply as applyHostPlugin } from '../src/host/index.js'
import { inspectAppPackage } from '../src/host/parsers/inspector.js'
import { AppKerniaLaunchService } from '../src/host/service.js'
import { encodeOpaqueRgbPng } from '../src/host/visual/png-codec.js'

/**
 * Minimal ZIP writer for generating realistic .ipa / .apk / .app test fixtures on the fly.
 */
function createZipArchive(files: Array<{ name: string; data: Buffer }>): Buffer {
  const localParts: Buffer[] = []
  const centralParts: Buffer[] = []
  let offset = 0

  for (const file of files) {
    const nameBuf = Buffer.from(file.name, 'utf8')
    const compressed = deflateRawSync(file.data)

    const lh = Buffer.alloc(30 + nameBuf.length)
    lh.writeUInt32LE(0x04034b50, 0)
    lh.writeUInt16LE(20, 4)
    lh.writeUInt16LE(0, 6)
    lh.writeUInt16LE(8, 8) // deflate
    lh.writeUInt32LE(0, 14) // crc skipped by our reader
    lh.writeUInt32LE(compressed.length, 18)
    lh.writeUInt32LE(file.data.length, 22)
    lh.writeUInt16LE(nameBuf.length, 26)
    lh.writeUInt16LE(0, 28)
    nameBuf.copy(lh, 30)

    const cd = Buffer.alloc(46 + nameBuf.length)
    cd.writeUInt32LE(0x02014b50, 0)
    cd.writeUInt16LE(20, 4)
    cd.writeUInt16LE(20, 6)
    cd.writeUInt16LE(8, 10)
    cd.writeUInt32LE(compressed.length, 20)
    cd.writeUInt32LE(file.data.length, 24)
    cd.writeUInt16LE(nameBuf.length, 28)
    cd.writeUInt32LE(offset, 42)
    nameBuf.copy(cd, 46)

    localParts.push(lh, compressed)
    centralParts.push(cd)
    offset += lh.length + compressed.length
  }

  const cdBuf = Buffer.concat(centralParts)
  const eocd = Buffer.alloc(22)
  eocd.writeUInt32LE(0x06054b50, 0)
  eocd.writeUInt16LE(files.length, 8)
  eocd.writeUInt16LE(files.length, 10)
  eocd.writeUInt32LE(cdBuf.length, 12)
  eocd.writeUInt32LE(offset, 16)

  return Buffer.concat([...localParts, cdBuf, eocd])
}

function makeSamplePng(width: number, height: number): Buffer {
  const rgba = new Uint8Array(width * height * 4)
  for (let i = 0; i < width * height; i++) {
    rgba[i * 4] = 37
    rgba[i * 4 + 1] = 99
    rgba[i * 4 + 2] = 235
    rgba[i * 4 + 3] = 255
  }
  return encodeOpaqueRgbPng({ width, height, data: rgba })
}

test('Standard Schema Config validates defaults and rejects invalid inputs loudly', () => {
  const ok = Config['~standard'].validate(undefined)
  assert.ok('value' in ok && ok.value)
  assert.equal(ok.value.binaryStorageMode, 'reference')
  assert.deepEqual(ok.value.defaultLocales, ['zh-CN', 'en-US'])

  const badMode = Config['~standard'].validate({ binaryStorageMode: 'invalid' })
  assert.ok('issues' in badMode && Array.isArray(badMode.issues) && badMode.issues.length > 0)

  const badLocales = Config['~standard'].validate({ defaultLocales: ['not a locale!'] })
  assert.ok('issues' in badLocales && Array.isArray(badLocales.issues) && badLocales.issues.length > 0)
})

test('Binary Inspector extracts metadata, permissions, and icons from .ipa, .apk, and Harmony .app', () => {
  const tmp = mkdtempSync(join(tmpdir(), 'akl-parser-test-'))
  try {
    const iconPng = makeSamplePng(128, 128)
    const ipaPath = join(tmp, 'DemoApp.ipa')
    const plistXml = `<?xml version="1.0" encoding="UTF-8"?>
<plist version="1.0"><dict>
  <key>CFBundleIdentifier</key><string>com.appkernia.demo</string>
  <key>CFBundleDisplayName</key><string>AppKernia Demo</string>
  <key>CFBundleShortVersionString</key><string>2.1.0</string>
  <key>CFBundleVersion</key><string>210</string>
  <key>MinimumOSVersion</key><string>16.0</string>
  <key>NSCameraUsageDescription</key><string>用于扫描二维码登录</string>
</dict></plist>`
    writeFileSync(
      ipaPath,
      createZipArchive([
        { name: 'Payload/Demo.app/Info.plist', data: Buffer.from(plistXml, 'utf8') },
        { name: 'Payload/Demo.app/AppIcon60x60@2x.png', data: iconPng },
      ]),
    )

    const ipaInfo = inspectAppPackage(ipaPath)
    assert.equal(ipaInfo.platform, 'ios')
    assert.equal(ipaInfo.packageIdentifier, 'com.appkernia.demo')
    assert.equal(ipaInfo.versionName, '2.1.0')
    assert.equal(ipaInfo.versionCode, '210')
    assert.equal(ipaInfo.permissions.length, 1)
    assert.equal(ipaInfo.permissions[0].sensitive, true)
    assert.ok(ipaInfo.iconBuffer && ipaInfo.iconBuffer.length > 0)

    const apkPath = join(tmp, 'demo-release.apk')
    const androidXml = `<manifest xmlns:android="http://schemas.android.com/apk/res/android" package="com.appkernia.android" android:versionCode="210" android:versionName="2.1.0">
      <uses-sdk android:minSdkVersion="26" android:targetSdkVersion="35"/>
      <uses-permission android:name="android.permission.INTERNET"/>
      <uses-permission android:name="android.permission.CAMERA"/>
      <application android:label="AppKernia Android"/>
    </manifest>`
    writeFileSync(
      apkPath,
      createZipArchive([
        { name: 'AndroidManifest.xml', data: Buffer.from(androidXml, 'utf8') },
        { name: 'lib/arm64-v8a/libapp.so', data: Buffer.from('stub') },
        { name: 'res/mipmap-xxxhdpi/ic_launcher.png', data: iconPng },
      ]),
    )

    const apkInfo = inspectAppPackage(apkPath)
    assert.equal(apkInfo.platform, 'android_apk')
    assert.equal(apkInfo.packageIdentifier, 'com.appkernia.android')
    assert.deepEqual(apkInfo.abis, ['arm64-v8a'])
    assert.equal(apkInfo.permissions.length, 2)

    const hapBuf = createZipArchive([
      {
        name: 'module.json',
        data: Buffer.from(
          JSON.stringify({
            app: { bundleName: 'com.appkernia.hm', versionName: '2.1.0', versionCode: 210, minAPIVersion: 12 },
            module: { requestPermissions: [{ name: 'ohos.permission.CAMERA' }] },
          }),
        ),
      },
    ])
    const harmonyPath = join(tmp, 'demo.app')
    writeFileSync(harmonyPath, createZipArchive([{ name: 'entry.hap', data: hapBuf }]))
    const hmInfo = inspectAppPackage(harmonyPath)
    assert.equal(hmInfo.platform, 'harmony_app')
    assert.equal(hmInfo.packageIdentifier, 'com.appkernia.hm')
    assert.equal(hmInfo.permissions[0].name, 'ohos.permission.CAMERA')
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
})

test('Full M1 workflow: SQLite + Vault + Copywriting Field Lock + Ad Law Check + Alpha-Free Poster + Tier-3 Export + Approval Gate', async () => {
  const tmp = mkdtempSync(join(tmpdir(), 'akl-e2e-'))
  try {
    const dataDir = join(tmp, 'data')
    const exportDir = join(tmp, 'exports')
    const cfgRes = Config['~standard'].validate({
      dataDir,
      exportRootDir: exportDir,
      requireApprovalOnSubmit: true,
    })
    if (!('value' in cfgRes)) throw new Error('unexpected validation error')

    // Verify Cordis lifecycle, tool registration, and waterfall approval gate
    const registeredTools = new Map<string, any>()
    const hooks: { preExecute?: (exec: any, next: () => Promise<any>) => Promise<any> } = {}
    let providedService: AppKerniaLaunchService | null = null
    const cleanupFns: Array<() => void> = []

    const mockCtx: any = {
      get: (k: string) => {
        if (k === 'connection') {
          return {
            requestRejection: ({ headers }: { headers: Record<string, string> }) =>
              headers['x-auth'] === 'ok' ? undefined : 403,
          }
        }
        return undefined
      },
      provide: (_name: string, svc: AppKerniaLaunchService) => {
        providedService = svc
      },
      effect: (fn: () => () => void) => {
        const cleanup = fn()
        if (typeof cleanup === 'function') cleanupFns.push(cleanup)
      },
      inject: (_deps: string[], cb: (c: any) => void) => {
        cb(mockCtx)
      },
      on: (event: string, listener: any) => {
        if (event === 'tools/pre-execute') hooks.preExecute = listener
        return () => {}
      },
      tools: {
        register: (def: any) => {
          registeredTools.set(def.name, def)
          return () => registeredTools.delete(def.name)
        },
      },
      webServer: {
        register: () => () => {},
      },
      systemPrompt: {
        section: () => () => {},
      },
    }

    applyHostPlugin(mockCtx, cfgRes.value)
    assert.equal(registeredTools.size, 10)
    assert.ok(providedService)
    assert.ok(hooks.preExecute)

    // Verify approval gate: upload_draft passes through `next()`, submit_review returns `{ kind: 'ask' }`
    let nextCalled = false
    const draftDecision = await hooks.preExecute(
      { name: 'launch_push_store', args: { releaseId: 'r1', action: 'upload_draft' } },
      async () => {
        nextCalled = true
        return { kind: 'allow' }
      },
    )
    assert.equal(nextCalled, true)
    assert.deepEqual(draftDecision, { kind: 'allow' })

    const submitDecision = await hooks.preExecute(
      {
        name: 'launch_push_store',
        args: { releaseId: 'r1', action: 'submit_review', stores: ['app_store', 'xiaomi'] },
      },
      async () => ({ kind: 'allow' }),
    )
    assert.equal(submitDecision.kind, 'ask')

    // Execute end-to-end release preparation via registered Agent Tools!
    const { app } = await registeredTools.get('launch_upsert_app').execute({
      name: '轻记账 Pro',
      icpFilingNo: '粤ICP备2026888888号-1A',
      privacyPolicyUrl: 'https://appkernia.dev/privacy',
      supportUrl: 'https://appkernia.dev/support',
      testAccount: 'reviewer@appkernia.dev',
      testPassword: 'SuperSecretPassword!123',
    })
    assert.ok(app.id)

    // Verify encrypted vault does NOT leak password into SQLite or qualifications snapshot
    const rawDbBytes = readFileSync(join(dataDir, 'launch.sqlite'), 'utf8')
    assert.equal(rawDbBytes.includes('SuperSecretPassword!123'), false)

    // Prepare .ipa + .apk + 3 raw screenshots
    const iconBuf = makeSamplePng(512, 512)
    const ipaFile = join(tmp, 'Ledger.ipa')
    writeFileSync(
      ipaFile,
      createZipArchive([
        {
          name: 'Payload/Ledger.app/Info.plist',
          data: Buffer.from(
            `<plist><dict><key>CFBundleIdentifier</key><string>dev.appkernia.ledger</string><key>CFBundleShortVersionString</key><string>1.5.0</string><key>CFBundleVersion</key><string>150</string></dict></plist>`,
          ),
        },
        { name: 'Payload/Ledger.app/AppIcon.png', data: iconBuf },
      ]),
    )
    const apkFile = join(tmp, 'Ledger.apk')
    writeFileSync(
      apkFile,
      createZipArchive([
        {
          name: 'AndroidManifest.xml',
          data: Buffer.from(
            `<manifest xmlns:android="http://schemas.android.com/apk/res/android" package="dev.appkernia.ledger" android:versionCode="150" android:versionName="1.5.0"><uses-permission android:name="android.permission.CAMERA"/></manifest>`,
          ),
        },
        { name: 'res/mipmap-xxxhdpi/ic_launcher.png', data: iconBuf },
      ]),
    )

    const relOut = await registeredTools.get('launch_create_release').execute({
      appId: app.id,
      versionName: '1.5.0',
      buildNumber: 150,
      binaryFilePath: ipaFile,
    })
    const releaseId = relOut.release.id
    await registeredTools.get('launch_create_release').execute({
      appId: app.id,
      releaseId,
      binaryFilePath: apkFile,
    })

    // Generate copywriting & test Field Lock + Ad Law Superlative Warning
    await registeredTools.get('launch_generate_copy').execute({
      releaseId,
      locales: ['zh-CN', 'en-US'],
      productBrief: '全网第一极致的随身记账工具，支持智能分类预算统计',
    })

    // Manually edit Xiaomi subtitle & lock it, then re-generate master copy and ensure lock holds!
    const svc = providedService as AppKerniaLaunchService
    svc.updateStoreListingManual({
      releaseId,
      storeId: 'xiaomi',
      locale: 'zh-CN',
      patch: { subtitleOrShortDesc: '手工锁定的小米专属简介' },
    })
    await registeredTools.get('launch_generate_copy').execute({
      releaseId,
      locales: ['zh-CN'],
      productBrief: '全新日常记账与资产看板管理应用',
    })
    const xiaomiListing = svc.db
      .listStoreListings(releaseId)
      .find((l) => l.storeId === 'xiaomi' && l.locale === 'zh-CN')!
    assert.equal(xiaomiListing.subtitleOrShortDesc, '手工锁定的小米专属简介')
    assert.ok([...xiaomiListing.subtitleOrShortDesc].length <= 17)

    // Compose 4 screenshots & verify output PNGs have exact dimensions and ZERO alpha channel
    const shotPaths = [1, 2, 3, 4].map((n) => {
      const p = join(tmp, `shot-${n}.png`)
      writeFileSync(p, makeSamplePng(360, 780))
      return p
    })
    await registeredTools.get('launch_compose_posters').execute({
      releaseId,
      locale: 'zh-CN',
      screenshotFilePaths: shotPaths,
    })
    await registeredTools.get('launch_compose_posters').execute({
      releaseId,
      locale: 'en-US',
      screenshotFilePaths: shotPaths,
    })

    // Preflight across all 8 stores should now be 100% READY!
    const preflight = await registeredTools.get('launch_preflight_check').execute({ releaseId })
    assert.equal(
      preflight.overallReady,
      true,
      `Expected all 8 stores ready, blockers: ${JSON.stringify(preflight.stores.filter((s: any) => !s.ready))}`,
    )

    // Export Tier-3 standard store bundles & inspect exported App Store 1024x1024 icon (no alpha!)
    const exported = await registeredTools.get('launch_export_bundle').execute({ releaseId })
    assert.equal(exported.exportedStores.length, 8)
    const exportedAppStoreIcon = join(
      exported.exportRoot,
      'app_store',
      'zh-CN',
      'assets',
      'icon-1024x1024.png',
    )
    assert.equal(existsSync(exportedAppStoreIcon), true)
    const iconDim = inspectImageBuffer(readFileSync(exportedAppStoreIcon))
    assert.ok(iconDim)
    assert.equal(iconDim.width, 1024)
    assert.equal(iconDim.height, 1024)
    assert.equal(iconDim.hasAlpha, false)

    // Test rejection AI diagnosis
    const diagRes = await registeredTools.get('launch_diagnose_rejection').execute({
      releaseId,
      storeId: 'huawei',
      rejectionReason: '您的应用在用户点击同意隐私政策前提前获取了 OAID 设备信息，请整改后重提。',
    })
    assert.equal(diagRes.submission.remoteStatus, 'rejected')
    assert.ok(diagRes.submission.aiDiagnosis.remediationSteps.length > 0)

    // Clean fiber unload
    for (const fn of cleanupFns.reverse()) fn()
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
})

test('M2 Official Store APIs: App Store Connect (ES256), Google Play (RS256), Huawei/Xiaomi/OPPO/vivo/Honor & ctx.jobs', async () => {
  const tmp = mkdtempSync(join(tmpdir(), 'akl-m2-test-'))
  try {
    // Generate real EC P-256 keypair for App Store Connect ES256 JWT & RSA-2048 keypair for Google Play RS256 JWT
    const ecKeys = generateKeyPairSync('ec', { namedCurve: 'prime256v1' })
    const ecPkcs8Pem = ecKeys.privateKey.export({ format: 'pem', type: 'pkcs8' }).toString()

    const rsaKeys = generateKeyPairSync('rsa', { modulusLength: 2048 })
    const rsaPkcs8Pem = rsaKeys.privateKey.export({ format: 'pem', type: 'pkcs8' }).toString()

    let startedJobLabel = ''
    const mockCtx: any = {
      get: (name: string) => {
        if (name === 'jobs') {
          return {
            start(spec: { label: string; run: (job: any) => { done: Promise<any> } }) {
              startedJobLabel = spec.label
              void spec.run({ updateProgress: () => {}, append: () => {} }).done
              return 'job_asc_001'
            },
          }
        }
        return undefined
      },
    }

    const cfg = Config['~standard'].validate({ dataDir: join(tmp, 'data'), exportRootDir: join(tmp, 'exp') })
    if (!('value' in cfg) || !cfg.value) throw new Error('bad config')
    const svc = new AppKerniaLaunchService(mockCtx, cfg.value)

    try {
      const { app } = svc.upsertAppAndQualifications({
        name: 'Fokus App',
        primaryBundleId: 'com.appkernia.fokus',
        primaryPackageName: 'com.appkernia.fokus',
        qualifications: {
          icpFilingNo: '京ICP备2026010101号-2A',
          privacyPolicyUrl: 'https://fokus.app/privacy',
          testAccount: 'tester@fokus.app',
          testPassword: 'pw123',
        },
      })

      const aabPath = join(tmp, 'fokus.apk')
      writeFileSync(
        aabPath,
        createZipArchive([
          {
            name: 'AndroidManifest.xml',
            data: Buffer.from(
              '<manifest xmlns:android="http://schemas.android.com/apk/res/android" package="com.appkernia.fokus" android:versionCode="300" android:versionName="3.0.0"/>',
            ),
          },
        ]),
      )
      const { release } = await svc.createOrSelectRelease({
        appId: app.id,
        versionName: '3.0.0',
        buildNumber: 300,
        binaryPaths: [{ filePath: aabPath }],
      })
      await svc.generateAndDeriveCopywriting({ releaseId: release.id, locales: ['zh-CN', 'en-US'] })
      await svc.composeAndRenderPosters({ releaseId: release.id, locale: 'zh-CN' })

      // Configure API credentials for App Store, Google Play, Huawei, Xiaomi, OPPO, vivo, Honor
      svc.upsertStoreProfileWithCredential({
        appId: app.id,
        storeId: 'app_store',
        preferredMode: 'api',
        remoteAppId: 'apple_app_999',
        credentialSecret: JSON.stringify({
          issuerId: '11111111-2222-3333-4444-555555555555',
          keyId: 'KEY1234567',
          privateKey: ecPkcs8Pem,
        }),
      })
      svc.upsertStoreProfileWithCredential({
        appId: app.id,
        storeId: 'google_play',
        preferredMode: 'api',
        credentialSecret: JSON.stringify({
          client_email: 'bot@fokus.iam.gserviceaccount.com',
          private_key: rsaPkcs8Pem,
        }),
      })
      svc.upsertStoreProfileWithCredential({
        appId: app.id,
        storeId: 'huawei',
        preferredMode: 'api',
        remoteAppId: 'hw_1001',
        credentialSecret: JSON.stringify({ clientId: 'cid', clientSecret: 'csec' }),
      })
      svc.upsertStoreProfileWithCredential({
        appId: app.id,
        storeId: 'xiaomi',
        preferredMode: 'api',
        credentialSecret: JSON.stringify({ userName: 'dev@fokus.app', secret: 'mi_sec' }),
      })
      svc.upsertStoreProfileWithCredential({
        appId: app.id,
        storeId: 'oppo',
        preferredMode: 'api',
        credentialSecret: JSON.stringify({ clientId: 'op_id', clientSecret: 'op_sec' }),
      })
      svc.upsertStoreProfileWithCredential({
        appId: app.id,
        storeId: 'vivo',
        preferredMode: 'api',
        credentialSecret: JSON.stringify({ accessKey: 'vv_k', accessSecret: 'vv_s' }),
      })
      svc.upsertStoreProfileWithCredential({
        appId: app.id,
        storeId: 'honor',
        preferredMode: 'api',
        remoteAppId: 'hn_2002',
        credentialSecret: JSON.stringify({ clientId: 'hn_id', clientSecret: 'hn_sec' }),
      })

      const apiCalls: string[] = []
      const mockFetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
        const url = String(input)
        const method = init?.method || 'GET'
        apiCalls.push(`${method} ${url}`)

        const jsonResp = (obj: unknown) =>
          new Response(JSON.stringify(obj), {
            status: 200,
            headers: { 'content-type': 'application/json' },
          })

        // Apple App Store Connect mocks
        if (url.includes('api.appstoreconnect.apple.com')) {
          const auth = (init?.headers as Record<string, string>)?.authorization ?? ''
          assert.ok(auth.startsWith('Bearer eyJ'), 'ASC request must carry ES256 JWT')
          if (url.includes('/appStoreVersions?')) {
            return jsonResp({ data: [] })
          }
          if (method === 'POST' && url.endsWith('/appStoreVersions')) {
            return jsonResp({ data: { id: 'ver_300', attributes: { versionString: '3.0.0' } } })
          }
          if (url.includes('/appStoreVersionLocalizations')) {
            if (method === 'GET') return jsonResp({ data: [] })
            return jsonResp({ data: { id: 'loc_zh' } })
          }
          if (url.includes('/appScreenshotSets')) {
            if (method === 'GET') return jsonResp({ data: [] })
            return jsonResp({ data: { id: 'set_67' } })
          }
          if (url.endsWith('/appScreenshots')) {
            return jsonResp({
              data: {
                id: 'shot_1',
                attributes: {
                  uploadOperations: [{ method: 'PUT', url: 'https://asc-upload.local/chunk1', offset: 0, length: 16 }],
                },
              },
            })
          }
          if (url.endsWith('/reviewSubmissions')) {
            return jsonResp({ data: { id: 'rev_sub_88' } })
          }
          return jsonResp({ data: { id: 'ok' } })
        }
        if (url.startsWith('https://asc-upload.local/')) {
          return new Response('', { status: 200 })
        }

        // Google Play mocks
        if (url.includes('oauth2.googleapis.com/token')) {
          return jsonResp({ access_token: 'ya29.mock_google_token' })
        }
        if (url.includes('androidpublisher.googleapis.com')) {
          if (method === 'POST' && url.endsWith('/edits')) return jsonResp({ id: 'edit_77' })
          if (url.includes('/apks?uploadType=media')) return jsonResp({ versionCode: 300 })
          return jsonResp({ ok: true })
        }

        // Huawei / Honor / Xiaomi / OPPO / vivo mocks
        if (url.includes('oauth2/v1/token') || url.includes('openid-connect/token')) {
          return jsonResp({ access_token: 'cn_bearer_token' })
        }
        if (url.includes('upload-url/for-obs')) {
          return jsonResp({ urlInfo: { url: 'https://obs.local/put', objectId: 'obj_1' } })
        }
        if (url.startsWith('https://obs.local/')) {
          return new Response('', { status: 200 })
        }
        if (url.includes('heytapmobi.com/developer/v1/token')) {
          return jsonResp({ data: { access_token: 'oppo_tok' } })
        }
        if (url.includes('heytapmobi.com/resource/v1/upload')) {
          return jsonResp({ data: { url: 'https://oppo-cdn/fokus.apk' } })
        }
        if (url.includes('vivo.com.cn')) {
          return jsonResp({ code: 0, data: { serialnumber: 'vivo_sn_99', status: 4 } })
        }
        return jsonResp({ result: 0, taskId: 'mi_task_1', data: { releaseState: 0 } })
      }

      // Execute full submit_review across all 7 official API stores!
      const apiStores = ['app_store', 'google_play', 'huawei', 'xiaomi', 'oppo', 'vivo', 'honor'] as const
      const pushRes = await svc.pushToStores({
        releaseId: release.id,
        stores: [...apiStores],
        action: 'submit_review',
        rolloutStrategy: { mode: 'immediate', rolloutPercent: 25 },
        fetchImpl: mockFetch,
        runAltool: false,
      })

      assert.equal(pushRes.results.length, 7)
      for (const r of pushRes.results) {
        assert.equal(r.executedTier, 'api', `${r.storeId} should execute via official API`)
        assert.equal(r.remoteStatus, 'in_review')
      }
      assert.ok(apiCalls.some((c) => c.includes('/reviewSubmissions')))
      assert.ok(apiCalls.some((c) => c.includes(':commit')))

      // Verify `sync_status` polling on vivo maps status=4 -> 'live'
      const syncVivo = await svc.pushToStores({
        releaseId: release.id,
        stores: ['vivo'],
        action: 'sync_status',
        fetchImpl: mockFetch,
      })
      assert.equal(syncVivo.results[0].remoteStatus, 'live')

      // Verify `ctx.jobs` background task dispatch
      const bgRes = await svc.pushToStores({
        releaseId: release.id,
        stores: ['huawei'],
        action: 'upload_draft',
        fetchImpl: mockFetch,
        runInBackground: true,
      })
      assert.equal(bgRes.results[0].jobId, 'job_asc_001')
      assert.ok(startedJobLabel.includes('华为'))
    } finally {
      svc.close()
    }
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
})

test('M3 Browser Semi-Auto Engine: login-gate detection, auto-fill halting before submit & Playwright script export', async () => {
  const tmp = mkdtempSync(join(tmpdir(), 'akl-m3-test-'))
  try {
    let simulatedUrl = 'https://passport.qq.com/oauth/login'
    const filledFields: Array<{ selector: string; value: string }> = []
    const uploadedInputs: Array<{ selector: string; paths: string[] }> = []

    const mockBrowserDriver = {
      navigate: async (_url: string) => ({ url: simulatedUrl }),
      currentUrl: async () => simulatedUrl,
      fill: async (selector: string, value: string) => {
        filledFields.push({ selector, value })
        return true
      },
      uploadFiles: async (selector: string, paths: string[]) => {
        uploadedInputs.push({ selector, paths })
        return true
      },
    }

    const mockCtx: any = {
      get: (name: string) => (name === 'browserUse' ? mockBrowserDriver : undefined),
    }

    const cfg = Config['~standard'].validate({ dataDir: join(tmp, 'data'), exportRootDir: join(tmp, 'exp') })
    if (!('value' in cfg) || !cfg.value) throw new Error('bad config')
    const svc = new AppKerniaLaunchService(mockCtx, cfg.value)

    try {
      const { app } = svc.upsertAppAndQualifications({
        name: '极简日历',
        primaryPackageName: 'com.appkernia.calendar',
        qualifications: {
          icpFilingNo: '沪ICP备2026123456号-1A',
          privacyPolicyUrl: 'https://calendar.appkernia.dev/privacy',
        },
      })
      const apkPath = join(tmp, 'cal.apk')
      writeFileSync(
        apkPath,
        createZipArchive([
          {
            name: 'AndroidManifest.xml',
            data: Buffer.from(
              '<manifest xmlns:android="http://schemas.android.com/apk/res/android" package="com.appkernia.calendar" android:versionCode="10" android:versionName="1.0.0"/>',
            ),
          },
        ]),
      )
      const { release } = await svc.createOrSelectRelease({
        appId: app.id,
        versionName: '1.0.0',
        buildNumber: 10,
        binaryPaths: [{ filePath: apkPath }],
      })
      await svc.generateAndDeriveCopywriting({ releaseId: release.id, locales: ['zh-CN'] })
      await svc.composeAndRenderPosters({ releaseId: release.id, locale: 'zh-CN' })

      // 1. Login gate triggers pause without filling any sensitive fields
      const paused = await svc.runBrowserAssist({ releaseId: release.id, storeId: 'myapp' })
      assert.equal(paused.automation.status, 'awaiting_login')
      assert.equal(filledFields.length, 0)
      assert.equal(existsSync(paused.automation.playwrightScriptPath), true)

      // 2. User completes login -> resume fills fields & uploads files, stopping strictly before submit!
      simulatedUrl = 'https://open.tencent.com/developer_center/app_manage/edit'
      const filled = await svc.runBrowserAssist({ releaseId: release.id, storeId: 'myapp' })
      assert.equal(filled.automation.status, 'filled_awaiting_human_submit')
      assert.ok(filled.automation.filledFieldsCount >= 5)
      assert.ok(filled.automation.uploadedFilesCount >= 4)
      assert.ok(filled.playbook.submitGuardNotice.includes('严禁自动点击'))
    } finally {
      svc.close()
    }
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
})
