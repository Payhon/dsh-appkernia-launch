import type {
  StoreId,
  StoreListing,
  StoreSpec,
  ValidationWarning,
} from '../../shared/types.js'

export const ALL_STORE_IDS: StoreId[] = [
  'app_store',
  'google_play',
  'huawei',
  'xiaomi',
  'oppo',
  'vivo',
  'honor',
  'myapp',
]

export const STORE_SPECS: Record<StoreId, StoreSpec> = {
  app_store: {
    id: 'app_store',
    name: 'Apple App Store',
    region: 'global',
    supportedPlatforms: ['ios'],
    supportedModes: ['api', 'browser', 'export'],
    consoleUrl: 'https://appstoreconnect.apple.com/apps',
    titleMaxLen: 30,
    subtitleLabel: '副标题 (Subtitle)',
    subtitleMaxLen: 30,
    hasPromotionalText: true,
    promoMaxLen: 170,
    descMinLen: 10,
    descMaxLen: 4000,
    releaseNotesMaxLen: 4000,
    keywordsRule: {
      supported: true,
      maxChars: 100,
      maxCount: 30,
      separator: ',',
      hint: '英文逗号分隔、不加空格，总计不超过 100 字符',
    },
    strictAdLawCheck: false,
    requiresIcpFiling: false,
    requiresCopyright: false,
    imageSpecs: [
      {
        slotKind: 'icon',
        label: 'App Store 图标 (1024×1024 无透明)',
        width: 1024,
        height: 1024,
        minCount: 1,
        maxCount: 1,
        disallowAlpha: true,
        formats: ['png', 'jpg'],
      },
      {
        slotKind: 'iphone_69',
        label: 'iPhone 6.9" 宣传截图 (1320×2868)',
        width: 1320,
        height: 2868,
        minCount: 3,
        maxCount: 10,
        disallowAlpha: true,
        formats: ['png', 'jpg'],
      },
      {
        slotKind: 'iphone_65',
        label: 'iPhone 6.5" 兼容截图 (1284×2778)',
        width: 1284,
        height: 2778,
        minCount: 0,
        maxCount: 10,
        disallowAlpha: true,
        formats: ['png', 'jpg'],
      },
    ],
  },
  google_play: {
    id: 'google_play',
    name: 'Google Play',
    region: 'global',
    supportedPlatforms: ['android_aab', 'android_apk'],
    supportedModes: ['api', 'browser', 'export'],
    consoleUrl: 'https://play.google.com/console',
    titleMaxLen: 30,
    subtitleLabel: '简短描述 (Short Description)',
    subtitleMaxLen: 80,
    hasPromotionalText: false,
    promoMaxLen: 0,
    descMinLen: 10,
    descMaxLen: 4000,
    releaseNotesMaxLen: 500,
    keywordsRule: {
      supported: false,
      maxChars: 0,
      maxCount: 0,
      separator: ',',
      hint: 'Google Play 无独立关键词栏，ASO 权重来自标题、简短描述与正文自然分布',
    },
    strictAdLawCheck: false,
    requiresIcpFiling: false,
    requiresCopyright: false,
    imageSpecs: [
      {
        slotKind: 'icon',
        label: '高分辨率图标 (512×512)',
        width: 512,
        height: 512,
        minCount: 1,
        maxCount: 1,
        disallowAlpha: false,
        formats: ['png'],
      },
      {
        slotKind: 'feature_graphic',
        label: '置顶大图 Feature Graphic (1024×500)',
        width: 1024,
        height: 500,
        minCount: 1,
        maxCount: 1,
        disallowAlpha: true,
        formats: ['png', 'jpg'],
      },
      {
        slotKind: 'phone_1080x1920',
        label: '手机宣传截图 (1080×1920)',
        width: 1080,
        height: 1920,
        minCount: 2,
        maxCount: 8,
        disallowAlpha: true,
        formats: ['png', 'jpg'],
      },
    ],
  },
  huawei: {
    id: 'huawei',
    name: '华为应用市场 (AppGallery)',
    region: 'cn',
    supportedPlatforms: ['harmony_app', 'android_apk', 'android_aab'],
    supportedModes: ['api', 'browser', 'export'],
    consoleUrl: 'https://developer.huawei.com/consumer/cn/service/josp/agc/index.html',
    titleMaxLen: 64,
    subtitleLabel: '一句话简介',
    subtitleMaxLen: 64,
    hasPromotionalText: false,
    promoMaxLen: 0,
    descMinLen: 100,
    descMaxLen: 8000,
    releaseNotesMaxLen: 1000,
    keywordsRule: {
      supported: true,
      maxChars: 100,
      maxCount: 10,
      separator: ' ',
      hint: '空格分隔搜索关键词，总长不超过 100 字符',
    },
    strictAdLawCheck: true,
    requiresIcpFiling: true,
    requiresCopyright: true,
    imageSpecs: [
      {
        slotKind: 'icon',
        label: '应用图标 (512×512)',
        width: 512,
        height: 512,
        minCount: 1,
        maxCount: 1,
        disallowAlpha: false,
        formats: ['png'],
      },
      {
        slotKind: 'phone_1080x1920',
        label: '竖屏介绍截图 (1080×1920)',
        width: 1080,
        height: 1920,
        minCount: 3,
        maxCount: 5,
        disallowAlpha: true,
        formats: ['png', 'jpg'],
      },
    ],
  },
  xiaomi: {
    id: 'xiaomi',
    name: '小米应用商店',
    region: 'cn',
    supportedPlatforms: ['android_apk'],
    supportedModes: ['api', 'browser', 'export'],
    consoleUrl: 'https://dev.mi.com/console/appservice/',
    titleMaxLen: 30,
    subtitleLabel: '一句话简介 (严限 17 字)',
    subtitleMaxLen: 17,
    hasPromotionalText: false,
    promoMaxLen: 0,
    descMinLen: 100,
    descMaxLen: 2000,
    releaseNotesMaxLen: 500,
    keywordsRule: {
      supported: true,
      maxChars: 50,
      maxCount: 5,
      separator: ' ',
      hint: '最多 5 个关键词，空格分隔',
    },
    strictAdLawCheck: true,
    requiresIcpFiling: true,
    requiresCopyright: true,
    imageSpecs: [
      {
        slotKind: 'icon',
        label: '应用图标 (512×512)',
        width: 512,
        height: 512,
        minCount: 1,
        maxCount: 1,
        disallowAlpha: false,
        formats: ['png'],
      },
      {
        slotKind: 'phone_1080x1920',
        label: '竖屏应用截图 (1080×1920)',
        width: 1080,
        height: 1920,
        minCount: 4,
        maxCount: 8,
        disallowAlpha: true,
        formats: ['png', 'jpg'],
      },
    ],
  },
  oppo: {
    id: 'oppo',
    name: 'OPPO 软件商店',
    region: 'cn',
    supportedPlatforms: ['android_apk'],
    supportedModes: ['api', 'browser', 'export'],
    consoleUrl: 'https://open.oppomobile.com/',
    titleMaxLen: 30,
    subtitleLabel: '一句话简介',
    subtitleMaxLen: 30,
    hasPromotionalText: false,
    promoMaxLen: 0,
    descMinLen: 50,
    descMaxLen: 1500,
    releaseNotesMaxLen: 500,
    keywordsRule: {
      supported: true,
      maxChars: 50,
      maxCount: 5,
      separator: ',',
      hint: '最多 5 个搜索词，每个不超过 10 个字',
    },
    strictAdLawCheck: true,
    requiresIcpFiling: true,
    requiresCopyright: true,
    imageSpecs: [
      {
        slotKind: 'icon',
        label: '应用图标 (512×512)',
        width: 512,
        height: 512,
        minCount: 1,
        maxCount: 1,
        disallowAlpha: false,
        formats: ['png'],
      },
      {
        slotKind: 'phone_1080x1920',
        label: '竖屏应用截图 (1080×1920)',
        width: 1080,
        height: 1920,
        minCount: 3,
        maxCount: 5,
        disallowAlpha: true,
        formats: ['png', 'jpg'],
      },
    ],
  },
  vivo: {
    id: 'vivo',
    name: 'vivo 应用商店',
    region: 'cn',
    supportedPlatforms: ['android_apk'],
    supportedModes: ['api', 'browser', 'export'],
    consoleUrl: 'https://dev.vivo.com.cn/',
    titleMaxLen: 30,
    subtitleLabel: '一句话简介',
    subtitleMaxLen: 25,
    hasPromotionalText: false,
    promoMaxLen: 0,
    descMinLen: 50,
    descMaxLen: 1500,
    releaseNotesMaxLen: 500,
    keywordsRule: {
      supported: true,
      maxChars: 50,
      maxCount: 5,
      separator: ',',
      hint: '最多 5 个搜索关键词',
    },
    strictAdLawCheck: true,
    requiresIcpFiling: true,
    requiresCopyright: true,
    imageSpecs: [
      {
        slotKind: 'icon',
        label: '应用图标 (512×512)',
        width: 512,
        height: 512,
        minCount: 1,
        maxCount: 1,
        disallowAlpha: false,
        formats: ['png'],
      },
      {
        slotKind: 'phone_1080x1920',
        label: '竖屏应用截图 (1080×1920)',
        width: 1080,
        height: 1920,
        minCount: 3,
        maxCount: 5,
        disallowAlpha: true,
        formats: ['png', 'jpg'],
      },
    ],
  },
  honor: {
    id: 'honor',
    name: '荣耀应用市场',
    region: 'cn',
    supportedPlatforms: ['android_apk', 'android_aab'],
    supportedModes: ['api', 'browser', 'export'],
    consoleUrl: 'https://developer.honor.com/cn/',
    titleMaxLen: 64,
    subtitleLabel: '一句话简介',
    subtitleMaxLen: 64,
    hasPromotionalText: false,
    promoMaxLen: 0,
    descMinLen: 100,
    descMaxLen: 8000,
    releaseNotesMaxLen: 1000,
    keywordsRule: {
      supported: true,
      maxChars: 60,
      maxCount: 5,
      separator: ',',
      hint: '最多 5 个应用标签',
    },
    strictAdLawCheck: true,
    requiresIcpFiling: true,
    requiresCopyright: true,
    imageSpecs: [
      {
        slotKind: 'icon',
        label: '应用图标 (512×512)',
        width: 512,
        height: 512,
        minCount: 1,
        maxCount: 1,
        disallowAlpha: false,
        formats: ['png'],
      },
      {
        slotKind: 'phone_1080x1920',
        label: '竖屏应用截图 (1080×1920)',
        width: 1080,
        height: 1920,
        minCount: 3,
        maxCount: 5,
        disallowAlpha: true,
        formats: ['png', 'jpg'],
      },
    ],
  },
  myapp: {
    id: 'myapp',
    name: '腾讯应用宝',
    region: 'cn',
    supportedPlatforms: ['android_apk'],
    supportedModes: ['browser', 'export'],
    consoleUrl: 'https://wikinew.open.qq.com/',
    titleMaxLen: 30,
    subtitleLabel: '一句话简介',
    subtitleMaxLen: 30,
    hasPromotionalText: false,
    promoMaxLen: 0,
    descMinLen: 60,
    descMaxLen: 2000,
    releaseNotesMaxLen: 500,
    keywordsRule: {
      supported: true,
      maxChars: 50,
      maxCount: 5,
      separator: ',',
      hint: '3~5 个搜索关键词',
    },
    strictAdLawCheck: true,
    requiresIcpFiling: true,
    requiresCopyright: true,
    imageSpecs: [
      {
        slotKind: 'icon',
        label: '应用图标 (512×512)',
        width: 512,
        height: 512,
        minCount: 1,
        maxCount: 1,
        disallowAlpha: false,
        formats: ['png'],
      },
      {
        slotKind: 'phone_1080x1920',
        label: '竖屏应用截图 (1080×1920)',
        width: 1080,
        height: 1920,
        minCount: 4,
        maxCount: 5,
        disallowAlpha: true,
        formats: ['png', 'jpg'],
      },
    ],
  },
}

/**
 * High-frequency rejection words under China's Advertising Law Article 9 across Huawei/Xiaomi/OPPO/vivo/Honor/MyApp.
 */
export const PROHIBITED_AD_WORDS: Array<{ word: string; suggestion: string }> = [
  { word: '国家级', suggestion: '专业级' },
  { word: '世界级', suggestion: '高水准' },
  { word: '最高级', suggestion: '高品质' },
  { word: '全网第一', suggestion: '广受好评' },
  { word: '行业第一', suggestion: '行业领先水平' },
  { word: '排名第一', suggestion: '热门优选' },
  { word: '最佳', suggestion: '优选' },
  { word: '最优', suggestion: '优质' },
  { word: '最强', suggestion: '强劲' },
  { word: '最全', suggestion: '全面丰富' },
  { word: '最快', suggestion: '高速流畅' },
  { word: '极致', suggestion: '出色细腻' },
  { word: '顶级', suggestion: '旗舰水准' },
  { word: '顶尖', suggestion: '前沿' },
  { word: '绝对', suggestion: '可靠' },
  { word: '唯一', suggestion: '特色专享' },
  { word: '独家', suggestion: '自研特色' },
  { word: '永久免费', suggestion: '免费畅享核心功能' },
  { word: '100%安全', suggestion: '多重加密保障' },
  { word: '零风险', suggestion: '安全可控' },
  { word: '史无前例', suggestion: '焕新升级' },
  { word: '无与伦比', suggestion: '顺滑流畅' },
  { word: '秒杀', suggestion: '高效胜任' },
]

export const PERMISSION_HUMAN_LABELS: Record<string, { label: string; defaultReason: string }> = {
  'android.permission.CAMERA': {
    label: '相机权限',
    defaultReason: '用于扫码识别、拍摄头像或上传图片素材，仅在用户主动触发拍照功能时申请。',
  },
  NSCameraUsageDescription: {
    label: '相机访问权限 (iOS)',
    defaultReason: '用于扫码、拍照上传内容，仅在您点击拍照或扫码功能时开启。',
  },
  'ohos.permission.CAMERA': {
    label: '相机权限 (HarmonyOS)',
    defaultReason: '用于扫码与拍照上传功能，仅在用户主动使用时调用。',
  },
  'android.permission.ACCESS_FINE_LOCATION': {
    label: '精确位置权限',
    defaultReason: '用于提供基于当前城市/位置的本地化推荐与周边服务。',
  },
  'android.permission.ACCESS_COARSE_LOCATION': {
    label: '大致位置权限',
    defaultReason: '用于匹配所在地区服务节点与区域内容展示。',
  },
  NSLocationWhenInUseUsageDescription: {
    label: '使用期间位置权限 (iOS)',
    defaultReason: '用于在使用应用期间展示附近服务与本地化内容。',
  },
  'android.permission.RECORD_AUDIO': {
    label: '麦克风录音权限',
    defaultReason: '用于语音输入、语音消息录制或音视频通话功能。',
  },
  NSMicrophoneUsageDescription: {
    label: '麦克风权限 (iOS)',
    defaultReason: '用于语音输入与音频录制，仅在您点击语音按钮时采集。',
  },
  NSPhotoLibraryUsageDescription: {
    label: '相册读取权限 (iOS)',
    defaultReason: '用于从系统相册选择图片导入编辑或设置为个人头像。',
  },
  NSPhotoLibraryAddUsageDescription: {
    label: '相册保存权限 (iOS)',
    defaultReason: '用于将生成的图片或海报保存到您的系统相册。',
  },
  'android.permission.READ_MEDIA_IMAGES': {
    label: '图片媒体读取权限',
    defaultReason: '用于从本地相册挑选图片进行上传或编辑处理。',
  },
  'android.permission.POST_NOTIFICATIONS': {
    label: '通知推送权限',
    defaultReason: '用于及时向您推送重要进度提醒与服务状态更新。',
  },
  NSUserTrackingUsageDescription: {
    label: '跨应用追踪权限 (ATT)',
    defaultReason: '用于评估推广活动效果并减少无关推荐，拒绝不影响核心功能使用。',
  },
}

export function validateListingAgainstSpec(
  listing: Pick<
    StoreListing,
    | 'storeId'
    | 'appTitle'
    | 'subtitleOrShortDesc'
    | 'promotionalText'
    | 'fullDescription'
    | 'releaseNotes'
    | 'keywords'
  >,
): ValidationWarning[] {
  const spec = STORE_SPECS[listing.storeId]
  if (!spec) return []
  const warnings: ValidationWarning[] = []

  const titleLen = [...listing.appTitle.trim()].length
  if (titleLen === 0) {
    warnings.push({
      field: 'appTitle',
      severity: 'error',
      code: 'MISSING_REQUIRED',
      message: `${spec.name} 应用名称不能为空`,
    })
  } else if (titleLen > spec.titleMaxLen) {
    warnings.push({
      field: 'appTitle',
      severity: 'error',
      code: 'TOO_LONG',
      message: `${spec.name} 应用名称超出上限（${titleLen}/${spec.titleMaxLen} 字）`,
    })
  }

  const subLen = [...listing.subtitleOrShortDesc.trim()].length
  if (subLen === 0) {
    warnings.push({
      field: 'subtitleOrShortDesc',
      severity: 'warning',
      code: 'MISSING_REQUIRED',
      message: `建议填写 ${spec.subtitleLabel}`,
    })
  } else if (subLen > spec.subtitleMaxLen) {
    warnings.push({
      field: 'subtitleOrShortDesc',
      severity: 'error',
      code: 'TOO_LONG',
      message: `${spec.subtitleLabel} 超出上限（${subLen}/${spec.subtitleMaxLen} 字）`,
    })
  }

  if (spec.hasPromotionalText) {
    const promoLen = [...listing.promotionalText.trim()].length
    if (promoLen > spec.promoMaxLen) {
      warnings.push({
        field: 'promotionalText',
        severity: 'error',
        code: 'TOO_LONG',
        message: `宣传文本超出上限（${promoLen}/${spec.promoMaxLen} 字）`,
      })
    }
  }

  const descLen = [...listing.fullDescription.trim()].length
  if (descLen === 0) {
    warnings.push({
      field: 'fullDescription',
      severity: 'error',
      code: 'MISSING_REQUIRED',
      message: `${spec.name} 应用详情描述不能为空`,
    })
  } else if (descLen < spec.descMinLen) {
    warnings.push({
      field: 'fullDescription',
      severity: 'error',
      code: 'TOO_SHORT',
      message: `${spec.name} 应用详情描述不足最低字数要求（${descLen}/${spec.descMinLen} 字）`,
    })
  } else if (descLen > spec.descMaxLen) {
    warnings.push({
      field: 'fullDescription',
      severity: 'error',
      code: 'TOO_LONG',
      message: `${spec.name} 应用详情描述超出上限（${descLen}/${spec.descMaxLen} 字）`,
    })
  }

  const notesLen = [...listing.releaseNotes.trim()].length
  if (notesLen > spec.releaseNotesMaxLen) {
    warnings.push({
      field: 'releaseNotes',
      severity: 'error',
      code: 'TOO_LONG',
      message: `新版特性超出上限（${notesLen}/${spec.releaseNotesMaxLen} 字）`,
    })
  }

  if (spec.keywordsRule.supported && listing.keywords.trim()) {
    const kwLen = [...listing.keywords.trim()].length
    if (kwLen > spec.keywordsRule.maxChars) {
      warnings.push({
        field: 'keywords',
        severity: 'error',
        code: 'TOO_LONG',
        message: `搜索关键词超出长度限制（${kwLen}/${spec.keywordsRule.maxChars} 字）`,
      })
    }
    const items = listing.keywords
      .split(/[,，\s]+/)
      .map((s) => s.trim())
      .filter(Boolean)
    if (spec.keywordsRule.maxCount > 0 && items.length > spec.keywordsRule.maxCount) {
      warnings.push({
        field: 'keywords',
        severity: 'warning',
        code: 'TOO_LONG',
        message: `${spec.name} 关键词个数超出上限（${items.length}/${spec.keywordsRule.maxCount} 个）`,
      })
    }
  }

  if (spec.strictAdLawCheck) {
    const checkFields: Array<{ key: string; text: string }> = [
      { key: 'appTitle', text: listing.appTitle },
      { key: 'subtitleOrShortDesc', text: listing.subtitleOrShortDesc },
      { key: 'fullDescription', text: listing.fullDescription },
      { key: 'releaseNotes', text: listing.releaseNotes },
    ]
    for (const f of checkFields) {
      for (const rule of PROHIBITED_AD_WORDS) {
        if (f.text.includes(rule.word)) {
          warnings.push({
            field: f.key,
            severity: 'warning',
            code: 'PROHIBITED_WORD',
            message: `命中新广告法敏感极限词「${rule.word}」，国内应用市场极易驳回，建议改为「${rule.suggestion}」`,
            matchedWord: rule.word,
            suggestion: rule.suggestion,
          })
        }
      }
    }
  }

  return warnings
}
