import { randomUUID } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import type {
  AiDiagnosis,
  AppQualifications,
  AppRecord,
  ComplianceSummary,
  DeliveryMode,
  ListingFieldKey,
  MasterCopywriting,
  MediaBlob,
  ParsedPermissionItem,
  PosterProject,
  PosterSlide,
  ReleaseBinary,
  ReleaseRecord,
  ReleaseStatus,
  RemoteReviewStatus,
  RolloutStrategy,
  StoreId,
  StoreListing,
  StoreProfile,
  StoreSubmission,
  StoreVisual,
  ValidationWarning,
  VisualSlotKind,
} from '../../shared/types.js'
import type { IngestedBlobInput } from './blobs.js'

function parseJson<T>(raw: unknown, fallback: T): T {
  if (typeof raw !== 'string' || !raw) return fallback
  try {
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

export class LaunchDatabase {
  readonly db: DatabaseSync

  constructor(dbPath: string) {
    mkdirSync(dirname(dbPath), { recursive: true })
    this.db = new DatabaseSync(dbPath)
    this.db.exec('PRAGMA journal_mode = WAL;')
    this.db.exec('PRAGMA synchronous = NORMAL;')
    this.db.exec('PRAGMA foreign_keys = ON;')
    this.migrate()
  }

  close(): void {
    try {
      this.db.close()
    } catch {
      // Already closed
    }
  }

  private migrate(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS media_blobs (
        id TEXT PRIMARY KEY,
        sha256 TEXT NOT NULL,
        mime_type TEXT NOT NULL,
        ext TEXT NOT NULL,
        byte_size INTEGER NOT NULL,
        width INTEGER,
        height INTEGER,
        has_alpha INTEGER,
        storage_kind TEXT NOT NULL,
        file_path TEXT NOT NULL,
        original_name TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS apps (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        primary_bundle_id TEXT NOT NULL DEFAULT '',
        primary_package_name TEXT NOT NULL DEFAULT '',
        repo_path TEXT NOT NULL DEFAULT '',
        category TEXT NOT NULL DEFAULT 'Productivity',
        icon_blob_id TEXT REFERENCES media_blobs(id) ON DELETE SET NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS app_qualifications (
        app_id TEXT PRIMARY KEY REFERENCES apps(id) ON DELETE CASCADE,
        icp_filing_no TEXT NOT NULL DEFAULT '',
        copyright_blob_id TEXT REFERENCES media_blobs(id) ON DELETE SET NULL,
        license_blob_ids_json TEXT NOT NULL DEFAULT '[]',
        privacy_policy_url TEXT NOT NULL DEFAULT '',
        support_url TEXT NOT NULL DEFAULT '',
        marketing_url TEXT NOT NULL DEFAULT '',
        test_account TEXT NOT NULL DEFAULT '',
        test_password_ref TEXT,
        extra_notes TEXT NOT NULL DEFAULT '',
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS store_profiles (
        id TEXT PRIMARY KEY,
        app_id TEXT NOT NULL REFERENCES apps(id) ON DELETE CASCADE,
        store_id TEXT NOT NULL,
        enabled INTEGER NOT NULL DEFAULT 1,
        preferred_mode TEXT NOT NULL DEFAULT 'export',
        remote_app_id TEXT NOT NULL DEFAULT '',
        credential_ref TEXT,
        credential_masked TEXT NOT NULL DEFAULT '',
        console_url TEXT NOT NULL DEFAULT '',
        updated_at TEXT NOT NULL,
        UNIQUE(app_id, store_id)
      );

      CREATE TABLE IF NOT EXISTS releases (
        id TEXT PRIMARY KEY,
        app_id TEXT NOT NULL REFERENCES apps(id) ON DELETE CASCADE,
        version_name TEXT NOT NULL,
        build_number INTEGER NOT NULL DEFAULT 1,
        git_range TEXT NOT NULL DEFAULT '',
        parsed_permissions_json TEXT NOT NULL DEFAULT '[]',
        compliance_summary_json TEXT,
        status TEXT NOT NULL DEFAULT 'draft',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS release_binaries (
        id TEXT PRIMARY KEY,
        release_id TEXT NOT NULL REFERENCES releases(id) ON DELETE CASCADE,
        platform TEXT NOT NULL,
        store_override TEXT,
        blob_id TEXT NOT NULL REFERENCES media_blobs(id) ON DELETE RESTRICT,
        package_identifier TEXT NOT NULL DEFAULT '',
        version_name TEXT NOT NULL DEFAULT '',
        version_code TEXT NOT NULL DEFAULT '',
        min_sdk TEXT NOT NULL DEFAULT '',
        icon_blob_id TEXT REFERENCES media_blobs(id) ON DELETE SET NULL,
        metadata_json TEXT NOT NULL DEFAULT '{}',
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS master_copywriting (
        id TEXT PRIMARY KEY,
        release_id TEXT NOT NULL REFERENCES releases(id) ON DELETE CASCADE,
        locale TEXT NOT NULL,
        app_title TEXT NOT NULL DEFAULT '',
        subtitle TEXT NOT NULL DEFAULT '',
        short_hook TEXT NOT NULL DEFAULT '',
        full_description TEXT NOT NULL DEFAULT '',
        release_notes TEXT NOT NULL DEFAULT '',
        keywords_json TEXT NOT NULL DEFAULT '[]',
        source_summary TEXT NOT NULL DEFAULT '',
        updated_at TEXT NOT NULL,
        UNIQUE(release_id, locale)
      );

      CREATE TABLE IF NOT EXISTS store_listings (
        id TEXT PRIMARY KEY,
        release_id TEXT NOT NULL REFERENCES releases(id) ON DELETE CASCADE,
        store_id TEXT NOT NULL,
        locale TEXT NOT NULL,
        app_title TEXT NOT NULL DEFAULT '',
        subtitle_or_short_desc TEXT NOT NULL DEFAULT '',
        promotional_text TEXT NOT NULL DEFAULT '',
        full_description TEXT NOT NULL DEFAULT '',
        release_notes TEXT NOT NULL DEFAULT '',
        keywords TEXT NOT NULL DEFAULT '',
        review_notes TEXT NOT NULL DEFAULT '',
        locked_fields_json TEXT NOT NULL DEFAULT '[]',
        validation_warnings_json TEXT NOT NULL DEFAULT '[]',
        updated_at TEXT NOT NULL,
        UNIQUE(release_id, store_id, locale)
      );

      CREATE TABLE IF NOT EXISTS poster_projects (
        id TEXT PRIMARY KEY,
        release_id TEXT NOT NULL REFERENCES releases(id) ON DELETE CASCADE,
        locale TEXT NOT NULL,
        slides_json TEXT NOT NULL DEFAULT '[]',
        feature_graphic_prompt TEXT NOT NULL DEFAULT '',
        feature_graphic_title TEXT NOT NULL DEFAULT '',
        feature_graphic_subtitle TEXT NOT NULL DEFAULT '',
        feature_graphic_bg_blob_id TEXT REFERENCES media_blobs(id) ON DELETE SET NULL,
        updated_at TEXT NOT NULL,
        UNIQUE(release_id, locale)
      );

      CREATE TABLE IF NOT EXISTS store_visuals (
        id TEXT PRIMARY KEY,
        release_id TEXT NOT NULL REFERENCES releases(id) ON DELETE CASCADE,
        store_id TEXT NOT NULL DEFAULT 'shared',
        locale TEXT NOT NULL,
        slot_kind TEXT NOT NULL,
        slide_order INTEGER NOT NULL DEFAULT 0,
        blob_id TEXT NOT NULL REFERENCES media_blobs(id) ON DELETE CASCADE,
        width INTEGER NOT NULL,
        height INTEGER NOT NULL,
        created_at TEXT NOT NULL,
        UNIQUE(release_id, store_id, locale, slot_kind, slide_order)
      );

      CREATE TABLE IF NOT EXISTS store_submissions (
        id TEXT PRIMARY KEY,
        release_id TEXT NOT NULL REFERENCES releases(id) ON DELETE CASCADE,
        store_id TEXT NOT NULL,
        delivery_mode TEXT NOT NULL DEFAULT 'export',
        rollout_strategy_json TEXT NOT NULL DEFAULT '{"mode":"immediate","rolloutPercent":100}',
        remote_status TEXT NOT NULL DEFAULT 'not_submitted',
        remote_submission_id TEXT NOT NULL DEFAULT '',
        rejection_reason TEXT NOT NULL DEFAULT '',
        ai_diagnosis_json TEXT,
        export_path TEXT NOT NULL DEFAULT '',
        logs_json TEXT NOT NULL DEFAULT '[]',
        last_synced_at TEXT,
        updated_at TEXT NOT NULL,
        UNIQUE(release_id, store_id)
      );

      CREATE TABLE IF NOT EXISTS plugin_kv (
        key TEXT PRIMARY KEY,
        value_json TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
    `)
  }

  // --- KV settings ---
  getKv<T>(key: string, fallback: T): T {
    const row = this.db.prepare('SELECT value_json FROM plugin_kv WHERE key = ?').get(key) as
      | { value_json: string }
      | undefined
    if (!row) return fallback
    return parseJson<T>(row.value_json, fallback)
  }

  setKv(key: string, value: unknown): void {
    const now = new Date().toISOString()
    this.db
      .prepare(
        `INSERT INTO plugin_kv (key, value_json, updated_at)
         VALUES (?, ?, ?)
         ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at`,
      )
      .run(key, JSON.stringify(value), now)
  }

  // --- Blobs ---
  upsertBlob(input: IngestedBlobInput): MediaBlob {
    const now = new Date().toISOString()
    this.db
      .prepare(
        `INSERT INTO media_blobs (
          id, sha256, mime_type, ext, byte_size, width, height, has_alpha,
          storage_kind, file_path, original_name, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          file_path = excluded.file_path,
          original_name = excluded.original_name`,
      )
      .run(
        input.id,
        input.sha256,
        input.mimeType,
        input.ext,
        input.byteSize,
        input.width,
        input.height,
        input.hasAlpha === null ? null : input.hasAlpha ? 1 : 0,
        input.storageKind,
        input.filePath,
        input.originalName,
        now,
      )
    return this.getBlob(input.id)!
  }

  getBlob(id: string | null | undefined): MediaBlob | null {
    if (!id) return null
    const row = this.db.prepare('SELECT * FROM media_blobs WHERE id = ?').get(id) as
      | Record<string, unknown>
      | undefined
    if (!row) return null
    return {
      id: String(row.id),
      sha256: String(row.sha256),
      mimeType: String(row.mime_type),
      ext: String(row.ext),
      byteSize: Number(row.byte_size),
      width: row.width === null ? null : Number(row.width),
      height: row.height === null ? null : Number(row.height),
      hasAlpha: row.has_alpha === null ? null : Number(row.has_alpha) === 1,
      storageKind: row.storage_kind as 'managed' | 'reference',
      filePath: String(row.file_path),
      originalName: String(row.original_name),
      createdAt: String(row.created_at),
    }
  }

  listBlobsForRelease(releaseId: string): MediaBlob[] {
    const rows = this.db
      .prepare(
        `SELECT DISTINCT b.* FROM media_blobs b
         WHERE b.id IN (
           SELECT blob_id FROM release_binaries WHERE release_id = ?
           UNION
           SELECT icon_blob_id FROM release_binaries WHERE release_id = ? AND icon_blob_id IS NOT NULL
           UNION
           SELECT blob_id FROM store_visuals WHERE release_id = ?
           UNION
           SELECT feature_graphic_bg_blob_id FROM poster_projects WHERE release_id = ? AND feature_graphic_bg_blob_id IS NOT NULL
         )`,
      )
      .all(releaseId, releaseId, releaseId, releaseId) as Array<Record<string, unknown>>
    return rows.map((r) => this.getBlob(String(r.id))!).filter(Boolean)
  }

  // --- Apps & Qualifications ---
  listApps(): AppRecord[] {
    const rows = this.db
      .prepare('SELECT * FROM apps ORDER BY updated_at DESC')
      .all() as Array<Record<string, unknown>>
    return rows.map((r) => this.mapApp(r))
  }

  getApp(id: string): AppRecord | null {
    const row = this.db.prepare('SELECT * FROM apps WHERE id = ?').get(id) as
      | Record<string, unknown>
      | undefined
    return row ? this.mapApp(row) : null
  }

  private mapApp(row: Record<string, unknown>): AppRecord {
    return {
      id: String(row.id),
      name: String(row.name),
      primaryBundleId: String(row.primary_bundle_id ?? ''),
      primaryPackageName: String(row.primary_package_name ?? ''),
      repoPath: String(row.repo_path ?? ''),
      category: String(row.category ?? 'Productivity'),
      iconBlobId: row.icon_blob_id ? String(row.icon_blob_id) : null,
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
    }
  }

  upsertApp(input: {
    id?: string
    name: string
    primaryBundleId?: string
    primaryPackageName?: string
    repoPath?: string
    category?: string
    iconBlobId?: string | null
  }): AppRecord {
    const now = new Date().toISOString()
    const existing = input.id ? this.getApp(input.id) : null
    const id = existing?.id ?? input.id ?? `app_${randomUUID().slice(0, 8)}`
    if (existing) {
      this.db
        .prepare(
          `UPDATE apps SET
            name = ?,
            primary_bundle_id = ?,
            primary_package_name = ?,
            repo_path = ?,
            category = ?,
            icon_blob_id = ?,
            updated_at = ?
           WHERE id = ?`,
        )
        .run(
          input.name.trim() || existing.name,
          input.primaryBundleId ?? existing.primaryBundleId,
          input.primaryPackageName ?? existing.primaryPackageName,
          input.repoPath ?? existing.repoPath,
          input.category ?? existing.category,
          input.iconBlobId !== undefined ? input.iconBlobId : existing.iconBlobId,
          now,
          id,
        )
    } else {
      this.db
        .prepare(
          `INSERT INTO apps (
            id, name, primary_bundle_id, primary_package_name, repo_path, category, icon_blob_id, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(
          id,
          input.name.trim(),
          input.primaryBundleId ?? '',
          input.primaryPackageName ?? '',
          input.repoPath ?? '',
          input.category ?? 'Productivity',
          input.iconBlobId ?? null,
          now,
          now,
        )
      // Ensure qualification row exists
      this.db
        .prepare(
          `INSERT OR IGNORE INTO app_qualifications (app_id, updated_at) VALUES (?, ?)`,
        )
        .run(id, now)
    }
    return this.getApp(id)!
  }

  deleteApp(appId: string): void {
    this.db.prepare('DELETE FROM apps WHERE id = ?').run(appId)
  }

  getQualifications(appId: string): AppQualifications {
    const row = this.db
      .prepare('SELECT * FROM app_qualifications WHERE app_id = ?')
      .get(appId) as Record<string, unknown> | undefined
    if (!row) {
      return {
        appId,
        icpFilingNo: '',
        copyrightBlobId: null,
        licenseBlobIds: [],
        privacyPolicyUrl: '',
        supportUrl: '',
        marketingUrl: '',
        testAccount: '',
        hasTestPassword: false,
        extraNotes: '',
        updatedAt: new Date().toISOString(),
      }
    }
    return {
      appId,
      icpFilingNo: String(row.icp_filing_no ?? ''),
      copyrightBlobId: row.copyright_blob_id ? String(row.copyright_blob_id) : null,
      licenseBlobIds: parseJson<string[]>(row.license_blob_ids_json, []),
      privacyPolicyUrl: String(row.privacy_policy_url ?? ''),
      supportUrl: String(row.support_url ?? ''),
      marketingUrl: String(row.marketing_url ?? ''),
      testAccount: String(row.test_account ?? ''),
      hasTestPassword: Boolean(row.test_password_ref),
      extraNotes: String(row.extra_notes ?? ''),
      updatedAt: String(row.updated_at),
    }
  }

  getQualificationPasswordRef(appId: string): string | null {
    const row = this.db
      .prepare('SELECT test_password_ref FROM app_qualifications WHERE app_id = ?')
      .get(appId) as { test_password_ref: string | null } | undefined
    return row?.test_password_ref ?? null
  }

  upsertQualifications(
    appId: string,
    patch: Partial<{
      icpFilingNo: string
      copyrightBlobId: string | null
      licenseBlobIds: string[]
      privacyPolicyUrl: string
      supportUrl: string
      marketingUrl: string
      testAccount: string
      testPasswordRef: string | null
      extraNotes: string
    }>,
  ): AppQualifications {
    const current = this.getQualifications(appId)
    const currentRef = this.getQualificationPasswordRef(appId)
    const now = new Date().toISOString()
    this.db
      .prepare(
        `INSERT INTO app_qualifications (
          app_id, icp_filing_no, copyright_blob_id, license_blob_ids_json,
          privacy_policy_url, support_url, marketing_url, test_account, test_password_ref, extra_notes, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(app_id) DO UPDATE SET
          icp_filing_no = excluded.icp_filing_no,
          copyright_blob_id = excluded.copyright_blob_id,
          license_blob_ids_json = excluded.license_blob_ids_json,
          privacy_policy_url = excluded.privacy_policy_url,
          support_url = excluded.support_url,
          marketing_url = excluded.marketing_url,
          test_account = excluded.test_account,
          test_password_ref = excluded.test_password_ref,
          extra_notes = excluded.extra_notes,
          updated_at = excluded.updated_at`,
      )
      .run(
        appId,
        patch.icpFilingNo ?? current.icpFilingNo,
        patch.copyrightBlobId !== undefined ? patch.copyrightBlobId : current.copyrightBlobId,
        JSON.stringify(patch.licenseBlobIds ?? current.licenseBlobIds),
        patch.privacyPolicyUrl ?? current.privacyPolicyUrl,
        patch.supportUrl ?? current.supportUrl,
        patch.marketingUrl ?? current.marketingUrl,
        patch.testAccount ?? current.testAccount,
        patch.testPasswordRef !== undefined ? patch.testPasswordRef : currentRef,
        patch.extraNotes ?? current.extraNotes,
        now,
      )
    return this.getQualifications(appId)
  }

  // --- Store Profiles ---
  listStoreProfiles(appId: string): StoreProfile[] {
    const rows = this.db
      .prepare('SELECT * FROM store_profiles WHERE app_id = ? ORDER BY store_id ASC')
      .all(appId) as Array<Record<string, unknown>>
    return rows.map((r) => ({
      id: String(r.id),
      appId: String(r.app_id),
      storeId: r.store_id as StoreId,
      enabled: Number(r.enabled) === 1,
      preferredMode: r.preferred_mode as DeliveryMode,
      remoteAppId: String(r.remote_app_id ?? ''),
      credentialRef: r.credential_ref ? String(r.credential_ref) : null,
      credentialMasked: String(r.credential_masked ?? ''),
      consoleUrl: String(r.console_url ?? ''),
      updatedAt: String(r.updated_at),
    }))
  }

  upsertStoreProfile(input: {
    appId: string
    storeId: StoreId
    enabled?: boolean
    preferredMode?: DeliveryMode
    remoteAppId?: string
    credentialRef?: string | null
    credentialMasked?: string
    consoleUrl?: string
  }): StoreProfile {
    const existing = this.listStoreProfiles(input.appId).find((p) => p.storeId === input.storeId)
    const id = existing?.id ?? `sp_${randomUUID().slice(0, 8)}`
    const now = new Date().toISOString()
    this.db
      .prepare(
        `INSERT INTO store_profiles (
          id, app_id, store_id, enabled, preferred_mode, remote_app_id,
          credential_ref, credential_masked, console_url, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(app_id, store_id) DO UPDATE SET
          enabled = excluded.enabled,
          preferred_mode = excluded.preferred_mode,
          remote_app_id = excluded.remote_app_id,
          credential_ref = excluded.credential_ref,
          credential_masked = excluded.credential_masked,
          console_url = excluded.console_url,
          updated_at = excluded.updated_at`,
      )
      .run(
        id,
        input.appId,
        input.storeId,
        (input.enabled ?? existing?.enabled ?? true) ? 1 : 0,
        input.preferredMode ?? existing?.preferredMode ?? 'export',
        input.remoteAppId ?? existing?.remoteAppId ?? '',
        input.credentialRef !== undefined ? input.credentialRef : (existing?.credentialRef ?? null),
        input.credentialMasked !== undefined ? input.credentialMasked : (existing?.credentialMasked ?? ''),
        input.consoleUrl ?? existing?.consoleUrl ?? '',
        now,
      )
    return this.listStoreProfiles(input.appId).find((p) => p.storeId === input.storeId)!
  }

  // --- Releases & Binaries ---
  listReleases(appId: string): ReleaseRecord[] {
    const rows = this.db
      .prepare('SELECT * FROM releases WHERE app_id = ? ORDER BY created_at DESC')
      .all(appId) as Array<Record<string, unknown>>
    return rows.map((r) => this.mapRelease(r))
  }

  getRelease(releaseId: string): ReleaseRecord | null {
    const row = this.db.prepare('SELECT * FROM releases WHERE id = ?').get(releaseId) as
      | Record<string, unknown>
      | undefined
    return row ? this.mapRelease(row) : null
  }

  private mapRelease(row: Record<string, unknown>): ReleaseRecord {
    return {
      id: String(row.id),
      appId: String(row.app_id),
      versionName: String(row.version_name),
      buildNumber: Number(row.build_number),
      gitRange: String(row.git_range ?? ''),
      parsedPermissions: parseJson<ParsedPermissionItem[]>(row.parsed_permissions_json, []),
      complianceSummary: parseJson<ComplianceSummary | null>(row.compliance_summary_json, null),
      status: row.status as ReleaseStatus,
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
    }
  }

  createRelease(input: {
    appId: string
    versionName: string
    buildNumber?: number
    gitRange?: string
  }): ReleaseRecord {
    const id = `rel_${randomUUID().slice(0, 8)}`
    const now = new Date().toISOString()
    this.db
      .prepare(
        `INSERT INTO releases (
          id, app_id, version_name, build_number, git_range, parsed_permissions_json, compliance_summary_json, status, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, '[]', NULL, 'draft', ?, ?)`,
      )
      .run(id, input.appId, input.versionName.trim(), input.buildNumber ?? 1, input.gitRange ?? '', now, now)
    this.db.prepare('UPDATE apps SET updated_at = ? WHERE id = ?').run(now, input.appId)
    return this.getRelease(id)!
  }

  updateRelease(
    releaseId: string,
    patch: Partial<{
      versionName: string
      buildNumber: number
      gitRange: string
      parsedPermissions: ParsedPermissionItem[]
      complianceSummary: ComplianceSummary | null
      status: ReleaseStatus
    }>,
  ): ReleaseRecord {
    const cur = this.getRelease(releaseId)
    if (!cur) throw new Error(`发布版本不存在: ${releaseId}`)
    const now = new Date().toISOString()
    this.db
      .prepare(
        `UPDATE releases SET
          version_name = ?,
          build_number = ?,
          git_range = ?,
          parsed_permissions_json = ?,
          compliance_summary_json = ?,
          status = ?,
          updated_at = ?
         WHERE id = ?`,
      )
      .run(
        patch.versionName ?? cur.versionName,
        patch.buildNumber ?? cur.buildNumber,
        patch.gitRange ?? cur.gitRange,
        JSON.stringify(patch.parsedPermissions ?? cur.parsedPermissions),
        patch.complianceSummary !== undefined
          ? patch.complianceSummary
            ? JSON.stringify(patch.complianceSummary)
            : null
          : cur.complianceSummary
            ? JSON.stringify(cur.complianceSummary)
            : null,
        patch.status ?? cur.status,
        now,
        releaseId,
      )
    return this.getRelease(releaseId)!
  }

  listReleaseBinaries(releaseId: string): ReleaseBinary[] {
    const rows = this.db
      .prepare('SELECT * FROM release_binaries WHERE release_id = ? ORDER BY created_at ASC')
      .all(releaseId) as Array<Record<string, unknown>>
    return rows.map((r) => ({
      id: String(r.id),
      releaseId: String(r.release_id),
      platform: r.platform as ReleaseBinary['platform'],
      storeOverride: r.store_override ? (String(r.store_override) as StoreId) : null,
      blobId: String(r.blob_id),
      packageIdentifier: String(r.package_identifier ?? ''),
      versionName: String(r.version_name ?? ''),
      versionCode: String(r.version_code ?? ''),
      minSdk: String(r.min_sdk ?? ''),
      iconBlobId: r.icon_blob_id ? String(r.icon_blob_id) : null,
      metadata: parseJson<ReleaseBinary['metadata']>(r.metadata_json, { permissions: [] }),
      createdAt: String(r.created_at),
    }))
  }

  upsertReleaseBinary(input: Omit<ReleaseBinary, 'id' | 'createdAt'>): ReleaseBinary {
    const existing = this.listReleaseBinaries(input.releaseId).find(
      (b) => b.platform === input.platform && b.storeOverride === input.storeOverride,
    )
    const id = existing?.id ?? `bin_${randomUUID().slice(0, 8)}`
    const now = new Date().toISOString()
    if (existing) {
      this.db.prepare('DELETE FROM release_binaries WHERE id = ?').run(existing.id)
    }
    this.db
      .prepare(
        `INSERT INTO release_binaries (
          id, release_id, platform, store_override, blob_id, package_identifier,
          version_name, version_code, min_sdk, icon_blob_id, metadata_json, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        id,
        input.releaseId,
        input.platform,
        input.storeOverride,
        input.blobId,
        input.packageIdentifier,
        input.versionName,
        input.versionCode,
        input.minSdk,
        input.iconBlobId,
        JSON.stringify(input.metadata),
        now,
      )
    return this.listReleaseBinaries(input.releaseId).find((b) => b.id === id)!
  }

  deleteReleaseBinary(binaryId: string): void {
    this.db.prepare('DELETE FROM release_binaries WHERE id = ?').run(binaryId)
  }

  // --- Master Copywriting & Store Listings ---
  listMasterCopywriting(releaseId: string): MasterCopywriting[] {
    const rows = this.db
      .prepare('SELECT * FROM master_copywriting WHERE release_id = ? ORDER BY locale ASC')
      .all(releaseId) as Array<Record<string, unknown>>
    return rows.map((r) => ({
      id: String(r.id),
      releaseId: String(r.release_id),
      locale: String(r.locale),
      appTitle: String(r.app_title ?? ''),
      subtitle: String(r.subtitle ?? ''),
      shortHook: String(r.short_hook ?? ''),
      fullDescription: String(r.full_description ?? ''),
      releaseNotes: String(r.release_notes ?? ''),
      keywords: parseJson<string[]>(r.keywords_json, []),
      sourceSummary: String(r.source_summary ?? ''),
      updatedAt: String(r.updated_at),
    }))
  }

  upsertMasterCopywriting(input: Omit<MasterCopywriting, 'id' | 'updatedAt'>): MasterCopywriting {
    const existing = this.listMasterCopywriting(input.releaseId).find((m) => m.locale === input.locale)
    const id = existing?.id ?? `mc_${randomUUID().slice(0, 8)}`
    const now = new Date().toISOString()
    this.db
      .prepare(
        `INSERT INTO master_copywriting (
          id, release_id, locale, app_title, subtitle, short_hook,
          full_description, release_notes, keywords_json, source_summary, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(release_id, locale) DO UPDATE SET
          app_title = excluded.app_title,
          subtitle = excluded.subtitle,
          short_hook = excluded.short_hook,
          full_description = excluded.full_description,
          release_notes = excluded.release_notes,
          keywords_json = excluded.keywords_json,
          source_summary = excluded.source_summary,
          updated_at = excluded.updated_at`,
      )
      .run(
        id,
        input.releaseId,
        input.locale,
        input.appTitle,
        input.subtitle,
        input.shortHook,
        input.fullDescription,
        input.releaseNotes,
        JSON.stringify(input.keywords),
        input.sourceSummary,
        now,
      )
    return this.listMasterCopywriting(input.releaseId).find((m) => m.locale === input.locale)!
  }

  listStoreListings(releaseId: string): StoreListing[] {
    const rows = this.db
      .prepare('SELECT * FROM store_listings WHERE release_id = ? ORDER BY store_id ASC, locale ASC')
      .all(releaseId) as Array<Record<string, unknown>>
    return rows.map((r) => ({
      id: String(r.id),
      releaseId: String(r.release_id),
      storeId: r.store_id as StoreId,
      locale: String(r.locale),
      appTitle: String(r.app_title ?? ''),
      subtitleOrShortDesc: String(r.subtitle_or_short_desc ?? ''),
      promotionalText: String(r.promotional_text ?? ''),
      fullDescription: String(r.full_description ?? ''),
      releaseNotes: String(r.release_notes ?? ''),
      keywords: String(r.keywords ?? ''),
      reviewNotes: String(r.review_notes ?? ''),
      lockedFields: parseJson<ListingFieldKey[]>(r.locked_fields_json, []),
      validationWarnings: parseJson<ValidationWarning[]>(r.validation_warnings_json, []),
      updatedAt: String(r.updated_at),
    }))
  }

  upsertStoreListing(input: Omit<StoreListing, 'id' | 'updatedAt'>): StoreListing {
    const existing = this.listStoreListings(input.releaseId).find(
      (l) => l.storeId === input.storeId && l.locale === input.locale,
    )
    const id = existing?.id ?? `sl_${randomUUID().slice(0, 8)}`
    const now = new Date().toISOString()
    this.db
      .prepare(
        `INSERT INTO store_listings (
          id, release_id, store_id, locale, app_title, subtitle_or_short_desc, promotional_text,
          full_description, release_notes, keywords, review_notes, locked_fields_json, validation_warnings_json, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(release_id, store_id, locale) DO UPDATE SET
          app_title = excluded.app_title,
          subtitle_or_short_desc = excluded.subtitle_or_short_desc,
          promotional_text = excluded.promotional_text,
          full_description = excluded.full_description,
          release_notes = excluded.release_notes,
          keywords = excluded.keywords,
          review_notes = excluded.review_notes,
          locked_fields_json = excluded.locked_fields_json,
          validation_warnings_json = excluded.validation_warnings_json,
          updated_at = excluded.updated_at`,
      )
      .run(
        id,
        input.releaseId,
        input.storeId,
        input.locale,
        input.appTitle,
        input.subtitleOrShortDesc,
        input.promotionalText,
        input.fullDescription,
        input.releaseNotes,
        input.keywords,
        input.reviewNotes,
        JSON.stringify(input.lockedFields),
        JSON.stringify(input.validationWarnings),
        now,
      )
    return this.listStoreListings(input.releaseId).find(
      (l) => l.storeId === input.storeId && l.locale === input.locale,
    )!
  }

  // --- Poster Projects & Store Visuals ---
  listPosterProjects(releaseId: string): PosterProject[] {
    const rows = this.db
      .prepare('SELECT * FROM poster_projects WHERE release_id = ? ORDER BY locale ASC')
      .all(releaseId) as Array<Record<string, unknown>>
    return rows.map((r) => ({
      id: String(r.id),
      releaseId: String(r.release_id),
      locale: String(r.locale),
      slides: parseJson<PosterSlide[]>(r.slides_json, []),
      featureGraphicPrompt: String(r.feature_graphic_prompt ?? ''),
      featureGraphicTitle: String(r.feature_graphic_title ?? ''),
      featureGraphicSubtitle: String(r.feature_graphic_subtitle ?? ''),
      featureGraphicBgBlobId: r.feature_graphic_bg_blob_id
        ? String(r.feature_graphic_bg_blob_id)
        : null,
      updatedAt: String(r.updated_at),
    }))
  }

  upsertPosterProject(input: Omit<PosterProject, 'id' | 'updatedAt'>): PosterProject {
    const existing = this.listPosterProjects(input.releaseId).find((p) => p.locale === input.locale)
    const id = existing?.id ?? `pp_${randomUUID().slice(0, 8)}`
    const now = new Date().toISOString()
    this.db
      .prepare(
        `INSERT INTO poster_projects (
          id, release_id, locale, slides_json, feature_graphic_prompt,
          feature_graphic_title, feature_graphic_subtitle, feature_graphic_bg_blob_id, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(release_id, locale) DO UPDATE SET
          slides_json = excluded.slides_json,
          feature_graphic_prompt = excluded.feature_graphic_prompt,
          feature_graphic_title = excluded.feature_graphic_title,
          feature_graphic_subtitle = excluded.feature_graphic_subtitle,
          feature_graphic_bg_blob_id = excluded.feature_graphic_bg_blob_id,
          updated_at = excluded.updated_at`,
      )
      .run(
        id,
        input.releaseId,
        input.locale,
        JSON.stringify(input.slides),
        input.featureGraphicPrompt,
        input.featureGraphicTitle,
        input.featureGraphicSubtitle,
        input.featureGraphicBgBlobId,
        now,
      )
    return this.listPosterProjects(input.releaseId).find((p) => p.locale === input.locale)!
  }

  listStoreVisuals(releaseId: string): StoreVisual[] {
    const rows = this.db
      .prepare(
        'SELECT * FROM store_visuals WHERE release_id = ? ORDER BY locale ASC, slot_kind ASC, slide_order ASC',
      )
      .all(releaseId) as Array<Record<string, unknown>>
    return rows.map((r) => ({
      id: String(r.id),
      releaseId: String(r.release_id),
      storeId: r.store_id as StoreId | 'shared',
      locale: String(r.locale),
      slotKind: r.slot_kind as VisualSlotKind,
      slideOrder: Number(r.slide_order),
      blobId: String(r.blob_id),
      width: Number(r.width),
      height: Number(r.height),
      createdAt: String(r.created_at),
    }))
  }

  upsertStoreVisual(input: Omit<StoreVisual, 'id' | 'createdAt'>): StoreVisual {
    const existing = this.listStoreVisuals(input.releaseId).find(
      (v) =>
        v.storeId === input.storeId &&
        v.locale === input.locale &&
        v.slotKind === input.slotKind &&
        v.slideOrder === input.slideOrder,
    )
    const id = existing?.id ?? `vis_${randomUUID().slice(0, 8)}`
    const now = new Date().toISOString()
    this.db
      .prepare(
        `INSERT INTO store_visuals (
          id, release_id, store_id, locale, slot_kind, slide_order, blob_id, width, height, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(release_id, store_id, locale, slot_kind, slide_order) DO UPDATE SET
          blob_id = excluded.blob_id,
          width = excluded.width,
          height = excluded.height,
          created_at = excluded.created_at`,
      )
      .run(
        id,
        input.releaseId,
        input.storeId,
        input.locale,
        input.slotKind,
        input.slideOrder,
        input.blobId,
        input.width,
        input.height,
        now,
      )
    return this.listStoreVisuals(input.releaseId).find(
      (v) =>
        v.storeId === input.storeId &&
        v.locale === input.locale &&
        v.slotKind === input.slotKind &&
        v.slideOrder === input.slideOrder,
    )!
  }

  deleteStoreVisualsBySlot(releaseId: string, locale: string, slotKind: VisualSlotKind): void {
    this.db
      .prepare('DELETE FROM store_visuals WHERE release_id = ? AND locale = ? AND slot_kind = ?')
      .run(releaseId, locale, slotKind)
  }

  // --- Submissions ---
  listStoreSubmissions(releaseId: string): StoreSubmission[] {
    const rows = this.db
      .prepare('SELECT * FROM store_submissions WHERE release_id = ? ORDER BY store_id ASC')
      .all(releaseId) as Array<Record<string, unknown>>
    return rows.map((r) => ({
      id: String(r.id),
      releaseId: String(r.release_id),
      storeId: r.store_id as StoreId,
      deliveryMode: r.delivery_mode as DeliveryMode,
      rolloutStrategy: parseJson<RolloutStrategy>(r.rollout_strategy_json, {
        mode: 'immediate',
        rolloutPercent: 100,
      }),
      remoteStatus: r.remote_status as RemoteReviewStatus,
      remoteSubmissionId: String(r.remote_submission_id ?? ''),
      rejectionReason: String(r.rejection_reason ?? ''),
      aiDiagnosis: parseJson<AiDiagnosis | null>(r.ai_diagnosis_json, null),
      exportPath: String(r.export_path ?? ''),
      logs: parseJson<StoreSubmission['logs']>(r.logs_json, []),
      lastSyncedAt: r.last_synced_at ? String(r.last_synced_at) : null,
      updatedAt: String(r.updated_at),
    }))
  }

  upsertStoreSubmission(input: {
    releaseId: string
    storeId: StoreId
    deliveryMode?: DeliveryMode
    rolloutStrategy?: RolloutStrategy
    remoteStatus?: RemoteReviewStatus
    remoteSubmissionId?: string
    rejectionReason?: string
    aiDiagnosis?: AiDiagnosis | null
    exportPath?: string
    appendLog?: { level: 'info' | 'warn' | 'error'; message: string }
    syncedNow?: boolean
  }): StoreSubmission {
    const existing = this.listStoreSubmissions(input.releaseId).find(
      (s) => s.storeId === input.storeId,
    )
    const id = existing?.id ?? `sub_${randomUUID().slice(0, 8)}`
    const now = new Date().toISOString()
    const logs = [...(existing?.logs ?? [])]
    if (input.appendLog) {
      logs.push({ at: now, ...input.appendLog })
    }
    const trimmedLogs = logs.slice(-80)
    const diagnosis =
      input.aiDiagnosis !== undefined ? input.aiDiagnosis : (existing?.aiDiagnosis ?? null)

    this.db
      .prepare(
        `INSERT INTO store_submissions (
          id, release_id, store_id, delivery_mode, rollout_strategy_json, remote_status,
          remote_submission_id, rejection_reason, ai_diagnosis_json, export_path, logs_json, last_synced_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(release_id, store_id) DO UPDATE SET
          delivery_mode = excluded.delivery_mode,
          rollout_strategy_json = excluded.rollout_strategy_json,
          remote_status = excluded.remote_status,
          remote_submission_id = excluded.remote_submission_id,
          rejection_reason = excluded.rejection_reason,
          ai_diagnosis_json = excluded.ai_diagnosis_json,
          export_path = excluded.export_path,
          logs_json = excluded.logs_json,
          last_synced_at = excluded.last_synced_at,
          updated_at = excluded.updated_at`,
      )
      .run(
        id,
        input.releaseId,
        input.storeId,
        input.deliveryMode ?? existing?.deliveryMode ?? 'export',
        JSON.stringify(
          input.rolloutStrategy ??
            existing?.rolloutStrategy ?? { mode: 'immediate', rolloutPercent: 100 },
        ),
        input.remoteStatus ?? existing?.remoteStatus ?? 'not_submitted',
        input.remoteSubmissionId ?? existing?.remoteSubmissionId ?? '',
        input.rejectionReason ?? existing?.rejectionReason ?? '',
        diagnosis ? JSON.stringify(diagnosis) : null,
        input.exportPath ?? existing?.exportPath ?? '',
        JSON.stringify(trimmedLogs),
        input.syncedNow ? now : (existing?.lastSyncedAt ?? null),
        now,
      )
    return this.listStoreSubmissions(input.releaseId).find((s) => s.storeId === input.storeId)!
  }
}
