var __defProp = Object.defineProperty;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __esm = (fn, res) => function __init() {
  return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
};
var __export = (target, all) => {
  for (var name2 in all)
    __defProp(target, name2, { get: all[name2], enumerable: true });
};

// src/host/specs/stores.ts
function validateListingAgainstSpec(listing) {
  const spec = STORE_SPECS[listing.storeId];
  if (!spec) return [];
  const warnings = [];
  const titleLen = [...listing.appTitle.trim()].length;
  if (titleLen === 0) {
    warnings.push({
      field: "appTitle",
      severity: "error",
      code: "MISSING_REQUIRED",
      message: `${spec.name} \u5E94\u7528\u540D\u79F0\u4E0D\u80FD\u4E3A\u7A7A`
    });
  } else if (titleLen > spec.titleMaxLen) {
    warnings.push({
      field: "appTitle",
      severity: "error",
      code: "TOO_LONG",
      message: `${spec.name} \u5E94\u7528\u540D\u79F0\u8D85\u51FA\u4E0A\u9650\uFF08${titleLen}/${spec.titleMaxLen} \u5B57\uFF09`
    });
  }
  const subLen = [...listing.subtitleOrShortDesc.trim()].length;
  if (subLen === 0) {
    warnings.push({
      field: "subtitleOrShortDesc",
      severity: "warning",
      code: "MISSING_REQUIRED",
      message: `\u5EFA\u8BAE\u586B\u5199 ${spec.subtitleLabel}`
    });
  } else if (subLen > spec.subtitleMaxLen) {
    warnings.push({
      field: "subtitleOrShortDesc",
      severity: "error",
      code: "TOO_LONG",
      message: `${spec.subtitleLabel} \u8D85\u51FA\u4E0A\u9650\uFF08${subLen}/${spec.subtitleMaxLen} \u5B57\uFF09`
    });
  }
  if (spec.hasPromotionalText) {
    const promoLen = [...listing.promotionalText.trim()].length;
    if (promoLen > spec.promoMaxLen) {
      warnings.push({
        field: "promotionalText",
        severity: "error",
        code: "TOO_LONG",
        message: `\u5BA3\u4F20\u6587\u672C\u8D85\u51FA\u4E0A\u9650\uFF08${promoLen}/${spec.promoMaxLen} \u5B57\uFF09`
      });
    }
  }
  const descLen = [...listing.fullDescription.trim()].length;
  if (descLen === 0) {
    warnings.push({
      field: "fullDescription",
      severity: "error",
      code: "MISSING_REQUIRED",
      message: `${spec.name} \u5E94\u7528\u8BE6\u60C5\u63CF\u8FF0\u4E0D\u80FD\u4E3A\u7A7A`
    });
  } else if (descLen < spec.descMinLen) {
    warnings.push({
      field: "fullDescription",
      severity: "error",
      code: "TOO_SHORT",
      message: `${spec.name} \u5E94\u7528\u8BE6\u60C5\u63CF\u8FF0\u4E0D\u8DB3\u6700\u4F4E\u5B57\u6570\u8981\u6C42\uFF08${descLen}/${spec.descMinLen} \u5B57\uFF09`
    });
  } else if (descLen > spec.descMaxLen) {
    warnings.push({
      field: "fullDescription",
      severity: "error",
      code: "TOO_LONG",
      message: `${spec.name} \u5E94\u7528\u8BE6\u60C5\u63CF\u8FF0\u8D85\u51FA\u4E0A\u9650\uFF08${descLen}/${spec.descMaxLen} \u5B57\uFF09`
    });
  }
  const notesLen = [...listing.releaseNotes.trim()].length;
  if (notesLen > spec.releaseNotesMaxLen) {
    warnings.push({
      field: "releaseNotes",
      severity: "error",
      code: "TOO_LONG",
      message: `\u65B0\u7248\u7279\u6027\u8D85\u51FA\u4E0A\u9650\uFF08${notesLen}/${spec.releaseNotesMaxLen} \u5B57\uFF09`
    });
  }
  if (spec.keywordsRule.supported && listing.keywords.trim()) {
    const kwLen = [...listing.keywords.trim()].length;
    if (kwLen > spec.keywordsRule.maxChars) {
      warnings.push({
        field: "keywords",
        severity: "error",
        code: "TOO_LONG",
        message: `\u641C\u7D22\u5173\u952E\u8BCD\u8D85\u51FA\u957F\u5EA6\u9650\u5236\uFF08${kwLen}/${spec.keywordsRule.maxChars} \u5B57\uFF09`
      });
    }
    const items = listing.keywords.split(/[,，\s]+/).map((s) => s.trim()).filter(Boolean);
    if (spec.keywordsRule.maxCount > 0 && items.length > spec.keywordsRule.maxCount) {
      warnings.push({
        field: "keywords",
        severity: "warning",
        code: "TOO_LONG",
        message: `${spec.name} \u5173\u952E\u8BCD\u4E2A\u6570\u8D85\u51FA\u4E0A\u9650\uFF08${items.length}/${spec.keywordsRule.maxCount} \u4E2A\uFF09`
      });
    }
  }
  if (spec.strictAdLawCheck) {
    const checkFields = [
      { key: "appTitle", text: listing.appTitle },
      { key: "subtitleOrShortDesc", text: listing.subtitleOrShortDesc },
      { key: "fullDescription", text: listing.fullDescription },
      { key: "releaseNotes", text: listing.releaseNotes }
    ];
    for (const f of checkFields) {
      for (const rule of PROHIBITED_AD_WORDS) {
        if (f.text.includes(rule.word)) {
          warnings.push({
            field: f.key,
            severity: "warning",
            code: "PROHIBITED_WORD",
            message: `\u547D\u4E2D\u65B0\u5E7F\u544A\u6CD5\u654F\u611F\u6781\u9650\u8BCD\u300C${rule.word}\u300D\uFF0C\u56FD\u5185\u5E94\u7528\u5E02\u573A\u6781\u6613\u9A73\u56DE\uFF0C\u5EFA\u8BAE\u6539\u4E3A\u300C${rule.suggestion}\u300D`,
            matchedWord: rule.word,
            suggestion: rule.suggestion
          });
        }
      }
    }
  }
  return warnings;
}
var ALL_STORE_IDS, STORE_SPECS, PROHIBITED_AD_WORDS, PERMISSION_HUMAN_LABELS;
var init_stores = __esm({
  "src/host/specs/stores.ts"() {
    "use strict";
    ALL_STORE_IDS = [
      "app_store",
      "google_play",
      "huawei",
      "xiaomi",
      "oppo",
      "vivo",
      "honor",
      "myapp"
    ];
    STORE_SPECS = {
      app_store: {
        id: "app_store",
        name: "Apple App Store",
        region: "global",
        supportedPlatforms: ["ios"],
        supportedModes: ["api", "browser", "export"],
        consoleUrl: "https://appstoreconnect.apple.com/apps",
        titleMaxLen: 30,
        subtitleLabel: "\u526F\u6807\u9898 (Subtitle)",
        subtitleMaxLen: 30,
        hasPromotionalText: true,
        promoMaxLen: 170,
        descMinLen: 10,
        descMaxLen: 4e3,
        releaseNotesMaxLen: 4e3,
        keywordsRule: {
          supported: true,
          maxChars: 100,
          maxCount: 30,
          separator: ",",
          hint: "\u82F1\u6587\u9017\u53F7\u5206\u9694\u3001\u4E0D\u52A0\u7A7A\u683C\uFF0C\u603B\u8BA1\u4E0D\u8D85\u8FC7 100 \u5B57\u7B26"
        },
        strictAdLawCheck: false,
        requiresIcpFiling: false,
        requiresCopyright: false,
        imageSpecs: [
          {
            slotKind: "icon",
            label: "App Store \u56FE\u6807 (1024\xD71024 \u65E0\u900F\u660E)",
            width: 1024,
            height: 1024,
            minCount: 1,
            maxCount: 1,
            disallowAlpha: true,
            formats: ["png", "jpg"]
          },
          {
            slotKind: "iphone_69",
            label: 'iPhone 6.9" \u5BA3\u4F20\u622A\u56FE (1320\xD72868)',
            width: 1320,
            height: 2868,
            minCount: 3,
            maxCount: 10,
            disallowAlpha: true,
            formats: ["png", "jpg"]
          },
          {
            slotKind: "iphone_65",
            label: 'iPhone 6.5" \u517C\u5BB9\u622A\u56FE (1284\xD72778)',
            width: 1284,
            height: 2778,
            minCount: 0,
            maxCount: 10,
            disallowAlpha: true,
            formats: ["png", "jpg"]
          }
        ]
      },
      google_play: {
        id: "google_play",
        name: "Google Play",
        region: "global",
        supportedPlatforms: ["android_aab", "android_apk"],
        supportedModes: ["api", "browser", "export"],
        consoleUrl: "https://play.google.com/console",
        titleMaxLen: 30,
        subtitleLabel: "\u7B80\u77ED\u63CF\u8FF0 (Short Description)",
        subtitleMaxLen: 80,
        hasPromotionalText: false,
        promoMaxLen: 0,
        descMinLen: 10,
        descMaxLen: 4e3,
        releaseNotesMaxLen: 500,
        keywordsRule: {
          supported: false,
          maxChars: 0,
          maxCount: 0,
          separator: ",",
          hint: "Google Play \u65E0\u72EC\u7ACB\u5173\u952E\u8BCD\u680F\uFF0CASO \u6743\u91CD\u6765\u81EA\u6807\u9898\u3001\u7B80\u77ED\u63CF\u8FF0\u4E0E\u6B63\u6587\u81EA\u7136\u5206\u5E03"
        },
        strictAdLawCheck: false,
        requiresIcpFiling: false,
        requiresCopyright: false,
        imageSpecs: [
          {
            slotKind: "icon",
            label: "\u9AD8\u5206\u8FA8\u7387\u56FE\u6807 (512\xD7512)",
            width: 512,
            height: 512,
            minCount: 1,
            maxCount: 1,
            disallowAlpha: false,
            formats: ["png"]
          },
          {
            slotKind: "feature_graphic",
            label: "\u7F6E\u9876\u5927\u56FE Feature Graphic (1024\xD7500)",
            width: 1024,
            height: 500,
            minCount: 1,
            maxCount: 1,
            disallowAlpha: true,
            formats: ["png", "jpg"]
          },
          {
            slotKind: "phone_1080x1920",
            label: "\u624B\u673A\u5BA3\u4F20\u622A\u56FE (1080\xD71920)",
            width: 1080,
            height: 1920,
            minCount: 2,
            maxCount: 8,
            disallowAlpha: true,
            formats: ["png", "jpg"]
          }
        ]
      },
      huawei: {
        id: "huawei",
        name: "\u534E\u4E3A\u5E94\u7528\u5E02\u573A (AppGallery)",
        region: "cn",
        supportedPlatforms: ["harmony_app", "android_apk", "android_aab"],
        supportedModes: ["api", "browser", "export"],
        consoleUrl: "https://developer.huawei.com/consumer/cn/service/josp/agc/index.html",
        titleMaxLen: 64,
        subtitleLabel: "\u4E00\u53E5\u8BDD\u7B80\u4ECB",
        subtitleMaxLen: 64,
        hasPromotionalText: false,
        promoMaxLen: 0,
        descMinLen: 100,
        descMaxLen: 8e3,
        releaseNotesMaxLen: 1e3,
        keywordsRule: {
          supported: true,
          maxChars: 100,
          maxCount: 10,
          separator: " ",
          hint: "\u7A7A\u683C\u5206\u9694\u641C\u7D22\u5173\u952E\u8BCD\uFF0C\u603B\u957F\u4E0D\u8D85\u8FC7 100 \u5B57\u7B26"
        },
        strictAdLawCheck: true,
        requiresIcpFiling: true,
        requiresCopyright: true,
        imageSpecs: [
          {
            slotKind: "icon",
            label: "\u5E94\u7528\u56FE\u6807 (512\xD7512)",
            width: 512,
            height: 512,
            minCount: 1,
            maxCount: 1,
            disallowAlpha: false,
            formats: ["png"]
          },
          {
            slotKind: "phone_1080x1920",
            label: "\u7AD6\u5C4F\u4ECB\u7ECD\u622A\u56FE (1080\xD71920)",
            width: 1080,
            height: 1920,
            minCount: 3,
            maxCount: 5,
            disallowAlpha: true,
            formats: ["png", "jpg"]
          }
        ]
      },
      xiaomi: {
        id: "xiaomi",
        name: "\u5C0F\u7C73\u5E94\u7528\u5546\u5E97",
        region: "cn",
        supportedPlatforms: ["android_apk"],
        supportedModes: ["api", "browser", "export"],
        consoleUrl: "https://dev.mi.com/console/appservice/",
        titleMaxLen: 30,
        subtitleLabel: "\u4E00\u53E5\u8BDD\u7B80\u4ECB (\u4E25\u9650 17 \u5B57)",
        subtitleMaxLen: 17,
        hasPromotionalText: false,
        promoMaxLen: 0,
        descMinLen: 100,
        descMaxLen: 2e3,
        releaseNotesMaxLen: 500,
        keywordsRule: {
          supported: true,
          maxChars: 50,
          maxCount: 5,
          separator: " ",
          hint: "\u6700\u591A 5 \u4E2A\u5173\u952E\u8BCD\uFF0C\u7A7A\u683C\u5206\u9694"
        },
        strictAdLawCheck: true,
        requiresIcpFiling: true,
        requiresCopyright: true,
        imageSpecs: [
          {
            slotKind: "icon",
            label: "\u5E94\u7528\u56FE\u6807 (512\xD7512)",
            width: 512,
            height: 512,
            minCount: 1,
            maxCount: 1,
            disallowAlpha: false,
            formats: ["png"]
          },
          {
            slotKind: "phone_1080x1920",
            label: "\u7AD6\u5C4F\u5E94\u7528\u622A\u56FE (1080\xD71920)",
            width: 1080,
            height: 1920,
            minCount: 4,
            maxCount: 8,
            disallowAlpha: true,
            formats: ["png", "jpg"]
          }
        ]
      },
      oppo: {
        id: "oppo",
        name: "OPPO \u8F6F\u4EF6\u5546\u5E97",
        region: "cn",
        supportedPlatforms: ["android_apk"],
        supportedModes: ["api", "browser", "export"],
        consoleUrl: "https://open.oppomobile.com/",
        titleMaxLen: 30,
        subtitleLabel: "\u4E00\u53E5\u8BDD\u7B80\u4ECB",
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
          separator: ",",
          hint: "\u6700\u591A 5 \u4E2A\u641C\u7D22\u8BCD\uFF0C\u6BCF\u4E2A\u4E0D\u8D85\u8FC7 10 \u4E2A\u5B57"
        },
        strictAdLawCheck: true,
        requiresIcpFiling: true,
        requiresCopyright: true,
        imageSpecs: [
          {
            slotKind: "icon",
            label: "\u5E94\u7528\u56FE\u6807 (512\xD7512)",
            width: 512,
            height: 512,
            minCount: 1,
            maxCount: 1,
            disallowAlpha: false,
            formats: ["png"]
          },
          {
            slotKind: "phone_1080x1920",
            label: "\u7AD6\u5C4F\u5E94\u7528\u622A\u56FE (1080\xD71920)",
            width: 1080,
            height: 1920,
            minCount: 3,
            maxCount: 5,
            disallowAlpha: true,
            formats: ["png", "jpg"]
          }
        ]
      },
      vivo: {
        id: "vivo",
        name: "vivo \u5E94\u7528\u5546\u5E97",
        region: "cn",
        supportedPlatforms: ["android_apk"],
        supportedModes: ["api", "browser", "export"],
        consoleUrl: "https://dev.vivo.com.cn/",
        titleMaxLen: 30,
        subtitleLabel: "\u4E00\u53E5\u8BDD\u7B80\u4ECB",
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
          separator: ",",
          hint: "\u6700\u591A 5 \u4E2A\u641C\u7D22\u5173\u952E\u8BCD"
        },
        strictAdLawCheck: true,
        requiresIcpFiling: true,
        requiresCopyright: true,
        imageSpecs: [
          {
            slotKind: "icon",
            label: "\u5E94\u7528\u56FE\u6807 (512\xD7512)",
            width: 512,
            height: 512,
            minCount: 1,
            maxCount: 1,
            disallowAlpha: false,
            formats: ["png"]
          },
          {
            slotKind: "phone_1080x1920",
            label: "\u7AD6\u5C4F\u5E94\u7528\u622A\u56FE (1080\xD71920)",
            width: 1080,
            height: 1920,
            minCount: 3,
            maxCount: 5,
            disallowAlpha: true,
            formats: ["png", "jpg"]
          }
        ]
      },
      honor: {
        id: "honor",
        name: "\u8363\u8000\u5E94\u7528\u5E02\u573A",
        region: "cn",
        supportedPlatforms: ["android_apk", "android_aab"],
        supportedModes: ["api", "browser", "export"],
        consoleUrl: "https://developer.honor.com/cn/",
        titleMaxLen: 64,
        subtitleLabel: "\u4E00\u53E5\u8BDD\u7B80\u4ECB",
        subtitleMaxLen: 64,
        hasPromotionalText: false,
        promoMaxLen: 0,
        descMinLen: 100,
        descMaxLen: 8e3,
        releaseNotesMaxLen: 1e3,
        keywordsRule: {
          supported: true,
          maxChars: 60,
          maxCount: 5,
          separator: ",",
          hint: "\u6700\u591A 5 \u4E2A\u5E94\u7528\u6807\u7B7E"
        },
        strictAdLawCheck: true,
        requiresIcpFiling: true,
        requiresCopyright: true,
        imageSpecs: [
          {
            slotKind: "icon",
            label: "\u5E94\u7528\u56FE\u6807 (512\xD7512)",
            width: 512,
            height: 512,
            minCount: 1,
            maxCount: 1,
            disallowAlpha: false,
            formats: ["png"]
          },
          {
            slotKind: "phone_1080x1920",
            label: "\u7AD6\u5C4F\u5E94\u7528\u622A\u56FE (1080\xD71920)",
            width: 1080,
            height: 1920,
            minCount: 3,
            maxCount: 5,
            disallowAlpha: true,
            formats: ["png", "jpg"]
          }
        ]
      },
      myapp: {
        id: "myapp",
        name: "\u817E\u8BAF\u5E94\u7528\u5B9D",
        region: "cn",
        supportedPlatforms: ["android_apk"],
        supportedModes: ["browser", "export"],
        consoleUrl: "https://wikinew.open.qq.com/",
        titleMaxLen: 30,
        subtitleLabel: "\u4E00\u53E5\u8BDD\u7B80\u4ECB",
        subtitleMaxLen: 30,
        hasPromotionalText: false,
        promoMaxLen: 0,
        descMinLen: 60,
        descMaxLen: 2e3,
        releaseNotesMaxLen: 500,
        keywordsRule: {
          supported: true,
          maxChars: 50,
          maxCount: 5,
          separator: ",",
          hint: "3~5 \u4E2A\u641C\u7D22\u5173\u952E\u8BCD"
        },
        strictAdLawCheck: true,
        requiresIcpFiling: true,
        requiresCopyright: true,
        imageSpecs: [
          {
            slotKind: "icon",
            label: "\u5E94\u7528\u56FE\u6807 (512\xD7512)",
            width: 512,
            height: 512,
            minCount: 1,
            maxCount: 1,
            disallowAlpha: false,
            formats: ["png"]
          },
          {
            slotKind: "phone_1080x1920",
            label: "\u7AD6\u5C4F\u5E94\u7528\u622A\u56FE (1080\xD71920)",
            width: 1080,
            height: 1920,
            minCount: 4,
            maxCount: 5,
            disallowAlpha: true,
            formats: ["png", "jpg"]
          }
        ]
      }
    };
    PROHIBITED_AD_WORDS = [
      { word: "\u56FD\u5BB6\u7EA7", suggestion: "\u4E13\u4E1A\u7EA7" },
      { word: "\u4E16\u754C\u7EA7", suggestion: "\u9AD8\u6C34\u51C6" },
      { word: "\u6700\u9AD8\u7EA7", suggestion: "\u9AD8\u54C1\u8D28" },
      { word: "\u5168\u7F51\u7B2C\u4E00", suggestion: "\u5E7F\u53D7\u597D\u8BC4" },
      { word: "\u884C\u4E1A\u7B2C\u4E00", suggestion: "\u884C\u4E1A\u9886\u5148\u6C34\u5E73" },
      { word: "\u6392\u540D\u7B2C\u4E00", suggestion: "\u70ED\u95E8\u4F18\u9009" },
      { word: "\u6700\u4F73", suggestion: "\u4F18\u9009" },
      { word: "\u6700\u4F18", suggestion: "\u4F18\u8D28" },
      { word: "\u6700\u5F3A", suggestion: "\u5F3A\u52B2" },
      { word: "\u6700\u5168", suggestion: "\u5168\u9762\u4E30\u5BCC" },
      { word: "\u6700\u5FEB", suggestion: "\u9AD8\u901F\u6D41\u7545" },
      { word: "\u6781\u81F4", suggestion: "\u51FA\u8272\u7EC6\u817B" },
      { word: "\u9876\u7EA7", suggestion: "\u65D7\u8230\u6C34\u51C6" },
      { word: "\u9876\u5C16", suggestion: "\u524D\u6CBF" },
      { word: "\u7EDD\u5BF9", suggestion: "\u53EF\u9760" },
      { word: "\u552F\u4E00", suggestion: "\u7279\u8272\u4E13\u4EAB" },
      { word: "\u72EC\u5BB6", suggestion: "\u81EA\u7814\u7279\u8272" },
      { word: "\u6C38\u4E45\u514D\u8D39", suggestion: "\u514D\u8D39\u7545\u4EAB\u6838\u5FC3\u529F\u80FD" },
      { word: "100%\u5B89\u5168", suggestion: "\u591A\u91CD\u52A0\u5BC6\u4FDD\u969C" },
      { word: "\u96F6\u98CE\u9669", suggestion: "\u5B89\u5168\u53EF\u63A7" },
      { word: "\u53F2\u65E0\u524D\u4F8B", suggestion: "\u7115\u65B0\u5347\u7EA7" },
      { word: "\u65E0\u4E0E\u4F26\u6BD4", suggestion: "\u987A\u6ED1\u6D41\u7545" },
      { word: "\u79D2\u6740", suggestion: "\u9AD8\u6548\u80DC\u4EFB" }
    ];
    PERMISSION_HUMAN_LABELS = {
      "android.permission.CAMERA": {
        label: "\u76F8\u673A\u6743\u9650",
        defaultReason: "\u7528\u4E8E\u626B\u7801\u8BC6\u522B\u3001\u62CD\u6444\u5934\u50CF\u6216\u4E0A\u4F20\u56FE\u7247\u7D20\u6750\uFF0C\u4EC5\u5728\u7528\u6237\u4E3B\u52A8\u89E6\u53D1\u62CD\u7167\u529F\u80FD\u65F6\u7533\u8BF7\u3002"
      },
      NSCameraUsageDescription: {
        label: "\u76F8\u673A\u8BBF\u95EE\u6743\u9650 (iOS)",
        defaultReason: "\u7528\u4E8E\u626B\u7801\u3001\u62CD\u7167\u4E0A\u4F20\u5185\u5BB9\uFF0C\u4EC5\u5728\u60A8\u70B9\u51FB\u62CD\u7167\u6216\u626B\u7801\u529F\u80FD\u65F6\u5F00\u542F\u3002"
      },
      "ohos.permission.CAMERA": {
        label: "\u76F8\u673A\u6743\u9650 (HarmonyOS)",
        defaultReason: "\u7528\u4E8E\u626B\u7801\u4E0E\u62CD\u7167\u4E0A\u4F20\u529F\u80FD\uFF0C\u4EC5\u5728\u7528\u6237\u4E3B\u52A8\u4F7F\u7528\u65F6\u8C03\u7528\u3002"
      },
      "android.permission.ACCESS_FINE_LOCATION": {
        label: "\u7CBE\u786E\u4F4D\u7F6E\u6743\u9650",
        defaultReason: "\u7528\u4E8E\u63D0\u4F9B\u57FA\u4E8E\u5F53\u524D\u57CE\u5E02/\u4F4D\u7F6E\u7684\u672C\u5730\u5316\u63A8\u8350\u4E0E\u5468\u8FB9\u670D\u52A1\u3002"
      },
      "android.permission.ACCESS_COARSE_LOCATION": {
        label: "\u5927\u81F4\u4F4D\u7F6E\u6743\u9650",
        defaultReason: "\u7528\u4E8E\u5339\u914D\u6240\u5728\u5730\u533A\u670D\u52A1\u8282\u70B9\u4E0E\u533A\u57DF\u5185\u5BB9\u5C55\u793A\u3002"
      },
      NSLocationWhenInUseUsageDescription: {
        label: "\u4F7F\u7528\u671F\u95F4\u4F4D\u7F6E\u6743\u9650 (iOS)",
        defaultReason: "\u7528\u4E8E\u5728\u4F7F\u7528\u5E94\u7528\u671F\u95F4\u5C55\u793A\u9644\u8FD1\u670D\u52A1\u4E0E\u672C\u5730\u5316\u5185\u5BB9\u3002"
      },
      "android.permission.RECORD_AUDIO": {
        label: "\u9EA6\u514B\u98CE\u5F55\u97F3\u6743\u9650",
        defaultReason: "\u7528\u4E8E\u8BED\u97F3\u8F93\u5165\u3001\u8BED\u97F3\u6D88\u606F\u5F55\u5236\u6216\u97F3\u89C6\u9891\u901A\u8BDD\u529F\u80FD\u3002"
      },
      NSMicrophoneUsageDescription: {
        label: "\u9EA6\u514B\u98CE\u6743\u9650 (iOS)",
        defaultReason: "\u7528\u4E8E\u8BED\u97F3\u8F93\u5165\u4E0E\u97F3\u9891\u5F55\u5236\uFF0C\u4EC5\u5728\u60A8\u70B9\u51FB\u8BED\u97F3\u6309\u94AE\u65F6\u91C7\u96C6\u3002"
      },
      NSPhotoLibraryUsageDescription: {
        label: "\u76F8\u518C\u8BFB\u53D6\u6743\u9650 (iOS)",
        defaultReason: "\u7528\u4E8E\u4ECE\u7CFB\u7EDF\u76F8\u518C\u9009\u62E9\u56FE\u7247\u5BFC\u5165\u7F16\u8F91\u6216\u8BBE\u7F6E\u4E3A\u4E2A\u4EBA\u5934\u50CF\u3002"
      },
      NSPhotoLibraryAddUsageDescription: {
        label: "\u76F8\u518C\u4FDD\u5B58\u6743\u9650 (iOS)",
        defaultReason: "\u7528\u4E8E\u5C06\u751F\u6210\u7684\u56FE\u7247\u6216\u6D77\u62A5\u4FDD\u5B58\u5230\u60A8\u7684\u7CFB\u7EDF\u76F8\u518C\u3002"
      },
      "android.permission.READ_MEDIA_IMAGES": {
        label: "\u56FE\u7247\u5A92\u4F53\u8BFB\u53D6\u6743\u9650",
        defaultReason: "\u7528\u4E8E\u4ECE\u672C\u5730\u76F8\u518C\u6311\u9009\u56FE\u7247\u8FDB\u884C\u4E0A\u4F20\u6216\u7F16\u8F91\u5904\u7406\u3002"
      },
      "android.permission.POST_NOTIFICATIONS": {
        label: "\u901A\u77E5\u63A8\u9001\u6743\u9650",
        defaultReason: "\u7528\u4E8E\u53CA\u65F6\u5411\u60A8\u63A8\u9001\u91CD\u8981\u8FDB\u5EA6\u63D0\u9192\u4E0E\u670D\u52A1\u72B6\u6001\u66F4\u65B0\u3002"
      },
      NSUserTrackingUsageDescription: {
        label: "\u8DE8\u5E94\u7528\u8FFD\u8E2A\u6743\u9650 (ATT)",
        defaultReason: "\u7528\u4E8E\u8BC4\u4F30\u63A8\u5E7F\u6D3B\u52A8\u6548\u679C\u5E76\u51CF\u5C11\u65E0\u5173\u63A8\u8350\uFF0C\u62D2\u7EDD\u4E0D\u5F71\u54CD\u6838\u5FC3\u529F\u80FD\u4F7F\u7528\u3002"
      }
    };
  }
});

// src/host/ai/llm.ts
function resolveActiveModel(ctx) {
  if (!ctx) return null;
  try {
    const defaultModelSvc = ctx.get("agentDefaultModel");
    const llmSvc = ctx.get("llm");
    const sel = defaultModelSvc?.currentSelection?.();
    if (!llmSvc?.prepareCall || !sel?.provider || !sel?.model) return null;
    return {
      provider: sel.provider,
      model: sel.model,
      label: `${sel.provider}/${sel.model}`
    };
  } catch {
    return null;
  }
}
async function callDshModel(ctx, options) {
  const info = resolveActiveModel(ctx);
  if (!info || !ctx) {
    throw new Error("DSH \u5F53\u524D\u672A\u914D\u7F6E\u53EF\u7528\u8BED\u8A00\u6A21\u578B\uFF0C\u5DF2\u81EA\u52A8\u5207\u6362\u81F3\u672C\u5730\u786E\u5B9A\u6027\u89C4\u5219\u751F\u6210");
  }
  const llm = ctx.get("llm");
  const timeoutSignal = AbortSignal.timeout(12e4);
  const signal = options.signal ? AbortSignal.any([options.signal, timeoutSignal]) : timeoutSignal;
  const call = await llm.prepareCall(
    {
      provider: info.provider,
      model: info.model,
      maxTokens: options.maxTokens ?? 4096
    },
    signal
  );
  let text = "";
  for await (const chunk of call.stream({
    ...call.config,
    system: options.system,
    messages: [
      {
        role: "user",
        content: [{ type: "text", text: options.user }],
        source: { kind: "dsh-appkernia-launch" }
      }
    ],
    signal
  })) {
    if (chunk.type === "text-delta" && typeof chunk.text === "string") {
      text += chunk.text;
      options.onDelta?.(chunk.text);
    } else if (chunk.type === "finish" && ["error", "aborted"].includes(chunk.reason?.kind ?? "")) {
      throw new Error(chunk.reason?.failure?.message || "\u6A21\u578B\u6D41\u5F0F\u751F\u6210\u5F02\u5E38\u4E2D\u65AD");
    }
  }
  return { text, model: info.model };
}
function extractJsonObject(rawText) {
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(rawText);
  const candidate = fenced ? fenced[1] : rawText;
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start < 0 || end <= start) {
    throw new Error("\u6A21\u578B\u8F93\u51FA\u4E2D\u672A\u627E\u5230\u6709\u6548 JSON \u5BF9\u8C61");
  }
  return JSON.parse(candidate.slice(start, end + 1));
}
var init_llm = __esm({
  "src/host/ai/llm.ts"() {
    "use strict";
  }
});

// src/host/ai/repo-context.ts
import { execFileSync as execFileSync2 } from "node:child_process";
import { existsSync, readFileSync as readFileSync2, statSync } from "node:fs";
import { join as join2, resolve } from "node:path";
function harvestRepoContext(repoPath, gitRange) {
  const trimmed = repoPath.trim();
  if (!trimmed) return null;
  const abs = resolve(trimmed);
  if (!existsSync(abs) || !statSync(abs).isDirectory()) {
    return null;
  }
  let readmeExcerpt = "";
  for (const name2 of README_CANDIDATES) {
    const p = join2(abs, name2);
    if (existsSync(p) && statSync(p).isFile()) {
      try {
        readmeExcerpt = readFileSync2(p, "utf8").slice(0, 5e3).trim();
        if (readmeExcerpt) break;
      } catch {
      }
    }
  }
  let gitCommits = [];
  try {
    const args = gitRange?.trim() ? ["log", "--oneline", "--no-decorate", "-n", "40", gitRange.trim()] : ["log", "--oneline", "--no-decorate", "-n", "25"];
    const out = execFileSync2("git", args, {
      cwd: abs,
      encoding: "utf8",
      timeout: 4e3,
      stdio: ["ignore", "pipe", "ignore"]
    });
    gitCommits = out.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  } catch {
  }
  return {
    repoPath: abs,
    readmeExcerpt,
    gitCommits
  };
}
var README_CANDIDATES;
var init_repo_context = __esm({
  "src/host/ai/repo-context.ts"() {
    "use strict";
    README_CANDIDATES = ["README.zh-CN.md", "README_zh.md", "README.md", "readme.md"];
  }
});

// src/host/ai/copywriting.ts
var copywriting_exports = {};
__export(copywriting_exports, {
  adaptMasterToStoreListings: () => adaptMasterToStoreListings,
  diagnoseStoreRejection: () => diagnoseStoreRejection,
  generateComplianceSummary: () => generateComplianceSummary,
  generateMasterCopy: () => generateMasterCopy,
  generatePosterCopySuggestions: () => generatePosterCopySuggestions,
  sanitizeChineseSuperlatives: () => sanitizeChineseSuperlatives
});
function clampChars(text, maxChars) {
  const chars = [...text.trim()];
  if (maxChars <= 0 || chars.length <= maxChars) return chars.join("");
  return chars.slice(0, maxChars).join("");
}
function sanitizeChineseSuperlatives(text) {
  let out = text;
  for (const item of PROHIBITED_AD_WORDS) {
    if (out.includes(item.word)) {
      out = out.split(item.word).join(item.suggestion);
    }
  }
  return out;
}
async function generateMasterCopy(ctx, params) {
  const repo = harvestRepoContext(params.app.repoPath, params.release.gitRange);
  const isEnglish = params.locale.toLowerCase().startsWith("en");
  const sourceSummary = [
    params.productBrief ? `\u7528\u6237\u7B80\u4ECB: ${params.productBrief.slice(0, 200)}` : "",
    repo?.readmeExcerpt ? `\u8BFB\u53D6\u4E86\u4EE3\u7801\u4ED3 README (${repo.readmeExcerpt.length} \u5B57)` : "",
    repo?.gitCommits?.length ? `\u63D0\u53D6\u4E86 ${repo.gitCommits.length} \u6761 Git \u63D0\u4EA4\u8BB0\u5F55` : ""
  ].filter(Boolean).join(" \xB7 ");
  const system = `\u4F60\u662F\u8D44\u6DF1\u79FB\u52A8\u5E94\u7528\u51FA\u6D77\u4E0E\u56FD\u5185\u5E94\u7528\u5E02\u573A ASO \u4E0A\u67B6\u4E13\u5BB6\u3002
\u8BF7\u6839\u636E\u63D0\u4F9B\u7684\u5E94\u7528\u4FE1\u606F\u3001\u529F\u80FD\u4EAE\u70B9\u3001README \u6458\u8981\u4E0E Git \u53D8\u66F4\u8BB0\u5F55\uFF0C\u4E3A\u76EE\u6807\u8BED\u8A00 "${params.locale}" \u64B0\u5199\u9AD8\u8D28\u91CF\u7684\u300C\u6BCD\u7248\u4E0A\u67B6\u6587\u6848\u300D\u3002
\u4E25\u683C\u9075\u5B88\u4EE5\u4E0B\u539F\u5219\uFF1A
1. \u7EDD\u4E0D\u4F7F\u7528\u4E2D\u56FD\u65B0\u5E7F\u544A\u6CD5\u8FDD\u7981\u6781\u9650\u8BCD\uFF08\u5982\u201C\u7B2C\u4E00\u201D\u3001\u201C\u6700\u201D\u3001\u201C\u56FD\u5BB6\u7EA7\u201D\u3001\u201C\u6781\u81F4\u201D\u3001\u201C\u9876\u7EA7\u201D\u3001\u201C\u6C38\u4E45\u514D\u8D39\u201D\u3001\u201C\u72EC\u5BB6\u201D\u7B49\uFF09\u3002
2. \u8BED\u8A00\u81EA\u7136\u771F\u8BDA\u3001\u6761\u7406\u6E05\u6670\uFF0C\u7A81\u51FA\u5BF9\u7528\u6237\u7684\u5B9E\u9645\u4EF7\u503C\u4E0E\u4F7F\u7528\u573A\u666F\u3002
3. \u53EA\u8F93\u51FA\u4E00\u4E2A\u5408\u6CD5 JSON \u5BF9\u8C61\uFF0C\u5B57\u6BB5\u5982\u4E0B\uFF1A
{
  "appTitle": "\u5E94\u7528\u6807\u9898\uFF08\u4E0D\u8D85\u8FC7 24 \u5B57\u7B26\uFF09",
  "subtitle": "\u526F\u6807\u9898\uFF0815~28 \u5B57\u7B26\uFF09",
  "shortHook": "\u7CBE\u70BC\u4E00\u53E5\u8BDD\u7B80\u4ECB\uFF08\u4E0D\u8D85\u8FC7 16 \u4E2A\u6C49\u5B57\u6216 45 \u82F1\u6587\u5B57\u7B26\uFF0C\u517C\u987E\u5C0F\u7C73\u7B49\u4E25\u82DB\u6E20\u9053\uFF09",
  "fullDescription": "\u5B8C\u6574\u5E94\u7528\u8BE6\u60C5\uFF08\u5206\u6BB5\u6E05\u6670\uFF0C\u542B\u6838\u5FC3\u7279\u6027\u5217\u8868\u4E0E\u9002\u7528\u4EBA\u7FA4\uFF0C180~900 \u5B57\uFF09",
  "releaseNotes": "\u672C\u6B21 v${params.release.versionName} \u7248\u672C\u66F4\u65B0\u8BF4\u660E\uFF083~5 \u6761\u8981\u70B9\uFF0C\u4E0D\u8D85\u8FC7 350 \u5B57\uFF09",
  "keywords": ["\u5173\u952E\u8BCD1", "\u5173\u952E\u8BCD2", "\u5173\u952E\u8BCD3", "\u5173\u952E\u8BCD4", "\u5173\u952E\u8BCD5", "\u5173\u952E\u8BCD6", "\u5173\u952E\u8BCD7", "\u5173\u952E\u8BCD8"]
}`;
  const userPayload = JSON.stringify({
    appName: params.app.name,
    bundleId: params.app.primaryBundleId || params.app.primaryPackageName,
    category: params.app.category,
    version: params.release.versionName,
    locale: params.locale,
    brief: params.productBrief ?? "",
    features: params.highlightFeatures ?? [],
    readmeExcerpt: repo?.readmeExcerpt ?? "",
    recentCommits: repo?.gitCommits?.slice(0, 20) ?? []
  });
  try {
    const { text, model } = await callDshModel(ctx, {
      system,
      user: `<app_context>${userPayload}</app_context>`,
      maxTokens: 3200,
      signal: params.signal
    });
    const parsed = extractJsonObject(text);
    return {
      engine: model,
      copy: {
        releaseId: params.release.id,
        locale: params.locale,
        appTitle: (parsed.appTitle || params.app.name).trim(),
        subtitle: (parsed.subtitle || "").trim(),
        shortHook: (parsed.shortHook || parsed.subtitle || "").trim(),
        fullDescription: (parsed.fullDescription || "").trim(),
        releaseNotes: (parsed.releaseNotes || "").trim(),
        keywords: Array.isArray(parsed.keywords) ? parsed.keywords.map((k) => String(k).trim()).filter(Boolean) : [],
        sourceSummary: sourceSummary || "AI \u6A21\u578B\u751F\u6210"
      }
    };
  } catch {
    const features = params.highlightFeatures && params.highlightFeatures.length > 0 ? params.highlightFeatures : isEnglish ? [
      "Clean, intuitive workflow designed for mobile efficiency",
      "Fast local response with reliable data protection",
      "Thoughtful dark & light appearance adaptation"
    ] : [
      "\u6E05\u723D\u76F4\u89C2\u7684\u4EA4\u4E92\u4F53\u9A8C\uFF0C\u6838\u5FC3\u529F\u80FD\u4E00\u6B65\u76F4\u8FBE",
      "\u54CD\u5E94\u8FC5\u901F\u7A33\u5B9A\uFF0C\u6CE8\u91CD\u7528\u6237\u6570\u636E\u5B89\u5168\u4E0E\u9690\u79C1\u4FDD\u62A4",
      "\u7CBE\u5FC3\u6253\u78E8\u7EC6\u8282\uFF0C\u9002\u914D\u65E5\u5E38\u9AD8\u9891\u4F7F\u7528\u573A\u666F"
    ];
    const commitBullets = repo?.gitCommits && repo.gitCommits.length > 0 ? repo.gitCommits.slice(0, 4).map((line) => `- ${line.replace(/^[0-9a-f]+\s+/i, "")}`).join("\n") : isEnglish ? `- New features and interaction refinements in v${params.release.versionName}
- Performance optimization and stability improvements` : `- v${params.release.versionName} \u529F\u80FD\u4F53\u9A8C\u7115\u65B0\u5347\u7EA7
- \u4F18\u5316\u542F\u52A8\u4E0E\u4EA4\u4E92\u6D41\u7545\u5EA6\uFF0C\u4FEE\u590D\u5DF2\u77E5\u7EC6\u8282\u95EE\u9898`;
    const briefClean = sanitizeChineseSuperlatives(params.productBrief?.trim() || "");
    return {
      engine: "local-template",
      copy: {
        releaseId: params.release.id,
        locale: params.locale,
        appTitle: clampChars(params.app.name, 28),
        subtitle: isEnglish ? clampChars(briefClean || `${params.app.name} - Smart Mobile Companion`, 30) : clampChars(briefClean || `${params.app.name} \xB7 \u9AD8\u6548\u7701\u5FC3\u7684\u968F\u8EAB\u52A9\u624B`, 28),
        shortHook: isEnglish ? clampChars(briefClean || `Smart & reliable ${params.app.category} app`, 45) : clampChars(briefClean || `\u9AD8\u6548\u5B9E\u7528\u7684${params.app.name}\u79FB\u52A8\u52A9\u624B`, 16),
        fullDescription: isEnglish ? `${briefClean || `${params.app.name} helps you accomplish tasks effortlessly on mobile.`}

Key Highlights:
${features.map((f) => `\u2022 ${f}`).join("\n")}

Designed with clarity, speed, and privacy in mind so you can stay focused anywhere.` : `${briefClean || `\u300C${params.app.name}\u300D\u662F\u4E00\u6B3E\u4E13\u6CE8\u4E8E\u63D0\u5347\u65E5\u5E38\u6548\u7387\u4E0E\u4F7F\u7528\u4F53\u9A8C\u7684\u79FB\u52A8\u5E94\u7528\uFF0C\u754C\u9762\u6E05\u723D\u3001\u64CD\u4F5C\u987A\u624B\uFF0C\u4E3A\u60A8\u63D0\u4F9B\u7A33\u5B9A\u53EF\u9760\u7684\u6838\u5FC3\u670D\u52A1\u3002`}

\u3010\u6838\u5FC3\u7279\u8272\u3011
${features.map((f) => `\u2022 ${sanitizeChineseSuperlatives(f)}`).join("\n")}

\u3010\u8D34\u5FC3\u4F53\u9A8C\u3011
\u6211\u4EEC\u6301\u7EED\u503E\u542C\u7528\u6237\u53CD\u9988\uFF0C\u4E25\u683C\u9075\u5FAA\u9690\u79C1\u6700\u5C0F\u5FC5\u8981\u539F\u5219\uFF0C\u81F4\u529B\u4E8E\u6253\u9020\u5E72\u51C0\u3001\u6D41\u7545\u3001\u503C\u5F97\u4FE1\u8D56\u7684\u4EA7\u54C1\u4F53\u9A8C\u3002`,
        releaseNotes: commitBullets,
        keywords: isEnglish ? [params.app.name, params.app.category, "productivity", "utility", "assistant"] : [params.app.name, "\u6548\u7387\u5DE5\u5177", "\u5B9E\u7528\u52A9\u624B", "\u79FB\u52A8\u529E\u516C", "\u751F\u6D3B\u670D\u52A1"],
        sourceSummary: sourceSummary || "\u672C\u5730\u89C4\u5219\u6A21\u677F\u751F\u6210"
      }
    };
  }
}
function adaptMasterToStoreListings(params) {
  const targetStores = params.stores && params.stores.length > 0 ? params.stores : ALL_STORE_IDS;
  const results = [];
  for (const storeId of targetStores) {
    const spec = STORE_SPECS[storeId];
    if (!spec) continue;
    const existing = params.existingListings.find(
      (l) => l.storeId === storeId && l.locale === params.master.locale
    );
    const locked = new Set(existing?.lockedFields ?? []);
    const sanitize = spec.strictAdLawCheck ? sanitizeChineseSuperlatives : (v) => v;
    const derivedTitle = clampChars(sanitize(params.master.appTitle), spec.titleMaxLen);
    const rawSubSource = spec.subtitleMaxLen <= 20 && params.master.shortHook ? params.master.shortHook : params.master.subtitle || params.master.shortHook;
    const derivedSub = clampChars(sanitize(rawSubSource), spec.subtitleMaxLen);
    const derivedPromo = spec.hasPromotionalText ? clampChars(sanitize(params.master.shortHook || params.master.subtitle), spec.promoMaxLen) : "";
    let rawDesc = sanitize(params.master.fullDescription);
    if ([...rawDesc.trim()].length < spec.descMinLen) {
      const pad = params.master.locale.toLowerCase().startsWith("en") ? `

About ${params.master.appTitle}:
Built for smooth everyday usage with responsive support and continuous updates.` : `

\u3010\u5173\u4E8E\u6211\u4EEC\u3011
\u300C${derivedTitle}\u300D\u6301\u7EED\u6253\u78E8\u529F\u80FD\u7EC6\u8282\u4E0E\u7CFB\u7EDF\u517C\u5BB9\u6027\uFF0C\u4E25\u683C\u4FDD\u62A4\u7528\u6237\u4E2A\u4EBA\u4FE1\u606F\u5B89\u5168\u3002\u5982\u5728\u4F7F\u7528\u4E2D\u6709\u4EFB\u4F55\u5EFA\u8BAE\u6216\u53CD\u9988\uFF0C\u6B22\u8FCE\u968F\u65F6\u901A\u8FC7\u5E94\u7528\u5185\u53CD\u9988\u6E20\u9053\u4E0E\u6280\u672F\u652F\u6301\u9875\u9762\u8054\u7CFB\u6211\u4EEC\u3002`;
      rawDesc = `${rawDesc.trim()}${pad}`;
    }
    const derivedDesc = clampChars(rawDesc, spec.descMaxLen);
    const derivedNotes = clampChars(
      sanitize(params.master.releaseNotes),
      spec.releaseNotesMaxLen
    );
    let derivedKeywords = "";
    if (spec.keywordsRule.supported && params.master.keywords.length > 0) {
      const cleaned = params.master.keywords.map((k) => sanitize(k).replace(/[,，\s]+/g, "").trim()).filter(Boolean);
      const limitedCount = spec.keywordsRule.maxCount > 0 ? cleaned.slice(0, spec.keywordsRule.maxCount) : cleaned;
      let joined = "";
      for (const word of limitedCount) {
        const candidate = joined ? `${joined}${spec.keywordsRule.separator}${word}` : word;
        if ([...candidate].length <= spec.keywordsRule.maxChars) {
          joined = candidate;
        } else {
          break;
        }
      }
      derivedKeywords = joined;
    }
    const derivedReviewNotes = params.complianceReviewerNotes ?? existing?.reviewNotes ?? "";
    const draft = {
      releaseId: params.master.releaseId,
      storeId,
      locale: params.master.locale,
      appTitle: locked.has("appTitle") && existing ? existing.appTitle : derivedTitle,
      subtitleOrShortDesc: locked.has("subtitleOrShortDesc") && existing ? existing.subtitleOrShortDesc : derivedSub,
      promotionalText: locked.has("promotionalText") && existing ? existing.promotionalText : derivedPromo,
      fullDescription: locked.has("fullDescription") && existing ? existing.fullDescription : derivedDesc,
      releaseNotes: locked.has("releaseNotes") && existing ? existing.releaseNotes : derivedNotes,
      keywords: locked.has("keywords") && existing ? existing.keywords : derivedKeywords,
      reviewNotes: locked.has("reviewNotes") && existing ? existing.reviewNotes : derivedReviewNotes,
      lockedFields: [...locked]
    };
    const validationWarnings = validateListingAgainstSpec(draft);
    results.push({
      ...draft,
      validationWarnings
    });
  }
  return results;
}
async function generateComplianceSummary(ctx, params) {
  const perms = params.release.parsedPermissions;
  const baseItems = perms.map((p) => {
    const known = PERMISSION_HUMAN_LABELS[p.name];
    return {
      permission: p.name,
      label: known?.label ?? p.name.split(".").pop() ?? p.name,
      reason: p.declaredPurpose || known?.defaultReason || "\u7528\u4E8E\u4FDD\u969C\u5E94\u7528\u5BF9\u5E94\u529F\u80FD\u6A21\u5757\u7684\u6B63\u5E38\u8FD0\u884C\u3002",
      sensitive: p.sensitive
    };
  });
  const system = `\u4F60\u662F\u79FB\u52A8\u5E94\u7528\u9690\u79C1\u5408\u89C4\u4E0E\u56FD\u5185\u534E\u7C73OV\u53CA\u82F9\u679C\u5BA1\u6838\u5408\u89C4\u987E\u95EE\u3002
\u6839\u636E\u5E94\u7528\u89E3\u5305\u68C0\u6D4B\u5230\u7684\u6743\u9650\u5217\u8868\u4E0E\u8D44\u8D28\u4FE1\u606F\uFF0C\u751F\u6210\u7528\u4E8E\u63D0\u4EA4\u7ED9\u5BA1\u6838\u5458\u7684\u300C\u654F\u611F\u6743\u9650\u6700\u5C0F\u5FC5\u8981\u7528\u9014\u8BF4\u660E\u300D\u3001\u300C\u9690\u79C1\u5408\u89C4\u6458\u8981\u300D\u4E0E\u300C\u5BA1\u6838\u5907\u6CE8\u8349\u7A3F\u300D\u3002
\u53EA\u8F93\u51FA\u4E00\u4E2A JSON \u5BF9\u8C61\uFF1A
{
  "permissionJustifications": [{"permission":"\u539F\u6743\u9650\u540D","label":"\u4E2D\u6587\u540D\u79F0","reason":"\u5177\u4F53\u4E1A\u52A1\u89E6\u53D1\u65F6\u673A\u4E0E\u6700\u5C0F\u5FC5\u8981\u7528\u9014"}],
  "privacyHighlight": "\u9690\u79C1\u5F39\u7A97\u4E0ESDK\u5EF6\u8FDF\u521D\u59CB\u5316\u5408\u89C4\u8BF4\u660E\uFF08100~220\u5B57\uFF09",
  "reviewerNotesDraft": "\u7ED9\u5E94\u7528\u5546\u5E97\u5BA1\u6838\u5458\u7684\u5B8C\u6574\u8BF4\u660E\uFF08\u542B\u529F\u80FD\u5F15\u5BFC\u3001\u6743\u9650\u89E6\u53D1\u8DEF\u5F84\u3001\u6D4B\u8BD5\u8D26\u53F7\u5360\u4F4D\u8BF4\u660E\uFF09"
}`;
  try {
    const { text, model } = await callDshModel(ctx, {
      system,
      user: JSON.stringify({
        appName: params.app.name,
        version: params.release.versionName,
        icpFilingNo: params.qualifications.icpFilingNo,
        privacyPolicyUrl: params.qualifications.privacyPolicyUrl,
        hasTestAccount: Boolean(params.qualifications.testAccount),
        testAccount: params.qualifications.testAccount,
        extraNotes: params.qualifications.extraNotes,
        permissions: baseItems
      }),
      maxTokens: 2400,
      signal: params.signal
    });
    const parsed = extractJsonObject(text);
    return {
      permissionJustifications: parsed.permissionJustifications && parsed.permissionJustifications.length > 0 ? parsed.permissionJustifications : baseItems.map(({ permission, label, reason }) => ({ permission, label, reason })),
      privacyHighlight: parsed.privacyHighlight || "\u5E94\u7528\u9996\u6B21\u542F\u52A8\u5F39\u51FA\u663E\u8457\u7684\u300A\u9690\u79C1\u653F\u7B56\u300B\u786E\u8BA4\u6846\uFF0C\u5728\u7528\u6237\u660E\u786E\u70B9\u51FB\u540C\u610F\u524D\u4E0D\u521D\u59CB\u5316\u4EFB\u4F55\u7B2C\u4E09\u65B9 SDK\u3001\u4E0D\u63D0\u524D\u6536\u96C6\u8BBE\u5907\u6807\u8BC6\u7B26\uFF08IDFA/OAID\uFF09\u3002",
      reviewerNotesDraft: parsed.reviewerNotesDraft || buildFallbackReviewerNotes(params.app, params.qualifications, baseItems),
      generatedAt: (/* @__PURE__ */ new Date()).toISOString(),
      model
    };
  } catch {
    return {
      permissionJustifications: baseItems.map(({ permission, label, reason }) => ({
        permission,
        label,
        reason
      })),
      privacyHighlight: "\u5E94\u7528\u4E25\u683C\u9075\u5B88\u300A\u4E2A\u4EBA\u4FE1\u606F\u4FDD\u62A4\u6CD5\u300B\u4E0E\u5404\u5E94\u7528\u5546\u5E97\u9690\u79C1\u89C4\u8303\uFF1A\u9996\u6B21\u542F\u52A8\u5C55\u793A\u9690\u79C1\u653F\u7B56\u5F39\u7A97\uFF0C\u7528\u6237\u540C\u610F\u524D\u4E0D\u6536\u96C6\u8BBE\u5907\u4FE1\u606F\u6216\u521D\u59CB\u5316\u4E09\u65B9 SDK\uFF1B\u6240\u6709\u654F\u611F\u6743\u9650\u5747\u91C7\u7528\u8FD0\u884C\u65F6\u6309\u9700\u52A8\u6001\u7533\u8BF7\uFF0C\u62D2\u7EDD\u975E\u6838\u5FC3\u6743\u9650\u4E0D\u5F71\u54CD\u57FA\u7840\u6D4F\u89C8\u529F\u80FD\u3002",
      reviewerNotesDraft: buildFallbackReviewerNotes(params.app, params.qualifications, baseItems),
      generatedAt: (/* @__PURE__ */ new Date()).toISOString(),
      model: "local-compliance-rule"
    };
  }
}
function buildFallbackReviewerNotes(app, qual, perms) {
  const lines = [`\u60A8\u597D\uFF0C\u611F\u8C22\u5BA1\u6838\u300C${app.name}\u300D\uFF01`];
  if (qual.testAccount) {
    lines.push(
      `\u3010\u5BA1\u6838\u6D4B\u8BD5\u8D26\u53F7\u3011\u8D26\u53F7\uFF1A${qual.testAccount}${qual.hasTestPassword ? "\uFF08\u5BC6\u7801\u5DF2\u914D\u7F6E\u5728\u63D0\u5BA1\u51ED\u636E\u680F\uFF09" : ""}`
    );
  }
  if (qual.icpFilingNo) {
    lines.push(`\u3010App ICP \u5907\u6848\u53F7\u3011${qual.icpFilingNo}`);
  }
  if (qual.privacyPolicyUrl) {
    lines.push(`\u3010\u9690\u79C1\u653F\u7B56\u5730\u5740\u3011${qual.privacyPolicyUrl}`);
  }
  const sensitive = perms.filter((p) => p.sensitive);
  if (sensitive.length > 0) {
    lines.push("\u3010\u654F\u611F\u6743\u9650\u89E6\u53D1\u573A\u666F\u8BF4\u660E\u3011");
    for (const s of sensitive.slice(0, 8)) {
      lines.push(`- ${s.label} (${s.permission})\uFF1A${s.reason}`);
    }
  }
  if (qual.extraNotes) {
    lines.push(`\u3010\u8865\u5145\u8BF4\u660E\u3011${qual.extraNotes}`);
  }
  return lines.join("\n");
}
async function generatePosterCopySuggestions(ctx, params) {
  const count = Math.max(1, Math.min(10, params.slideCount));
  const isEn = params.locale.toLowerCase().startsWith("en");
  const system = `\u4F60\u662F\u9876\u7EA7\u79FB\u52A8\u5E94\u7528\u5546\u5E97\u89C6\u89C9\u4E0E\u8F6C\u5316\u7387\u4F18\u5316\u8BBE\u8BA1\u5E08\u3002
\u8BF7\u4E3A ${count} \u5F20\u5E94\u7528\u5546\u5E97\u5E26\u58F3\u5BA3\u4F20\u6D77\u62A5\u89C4\u5212\u5438\u775B\u5927\u5B57\u6807\u9898\uFF08headline\uFF09\u3001\u8865\u5145\u5356\u70B9\u526F\u6807\u9898\uFF08subheadline\uFF09\u4E0E\u9876\u90E8\u80F6\u56CA\u89D2\u6807\uFF08badgeText\uFF09\u3002
\u8981\u6C42\uFF1A\u6BCF\u5F20\u56FE\u805A\u7126\u4E00\u4E2A\u72EC\u7ACB\u6838\u5FC3\u573A\u666F\uFF0C\u6587\u5B57\u6781\u5EA6\u7CBE\u70BC\u6709\u51B2\u51FB\u529B\uFF0C\u4E14\u4E0D\u542B\u65B0\u5E7F\u544A\u6CD5\u8FDD\u7981\u8BCD\u3002
\u53EA\u8F93\u51FA JSON\uFF1A{"slides":[{"headline":"\u4E0D\u8D85\u8FC78\u4E2A\u6C49\u5B57\u62164\u4E2A\u82F1\u6587\u8BCD","subheadline":"\u4E0D\u8D85\u8FC715\u4E2A\u6C49\u5B57\u62168\u4E2A\u82F1\u6587\u8BCD","badgeText":"2~4\u5B57\u89D2\u6807"}]}`;
  try {
    const { text } = await callDshModel(ctx, {
      system,
      user: JSON.stringify({
        appName: params.app.name,
        locale: params.locale,
        slideCount: count,
        masterTitle: params.master?.appTitle,
        masterSubtitle: params.master?.subtitle,
        masterDescription: params.master?.fullDescription?.slice(0, 800)
      }),
      maxTokens: 1500,
      signal: params.signal
    });
    const parsed = extractJsonObject(text);
    if (Array.isArray(parsed.slides) && parsed.slides.length > 0) {
      return Array.from({ length: count }, (_, idx) => {
        const item = parsed.slides[idx % parsed.slides.length];
        return {
          headline: sanitizeChineseSuperlatives(String(item?.headline ?? "")).slice(0, 24),
          subheadline: sanitizeChineseSuperlatives(String(item?.subheadline ?? "")).slice(0, 40),
          badgeText: sanitizeChineseSuperlatives(String(item?.badgeText ?? "")).slice(0, 12)
        };
      });
    }
  } catch {
  }
  const zhDefaults = [
    { badgeText: "\u6838\u5FC3\u4F53\u9A8C", headline: "\u6E05\u723D\u76F4\u89C2 \u4E00\u76EE\u4E86\u7136", subheadline: "\u7CBE\u5FC3\u6253\u78E8\u4EA4\u4E92\u7EC6\u8282\uFF0C\u9AD8\u9891\u64CD\u4F5C\u4E00\u6B65\u76F4\u8FBE" },
    { badgeText: "\u667A\u80FD\u9AD8\u6548", headline: "\u9AD8\u6548\u5904\u7406 \u7701\u5FC3\u7701\u65F6", subheadline: "\u544A\u522B\u7E41\u7410\u6B65\u9AA4\uFF0C\u8F7B\u677E\u4E13\u6CE8\u91CD\u8981\u4E8B\u52A1" },
    { badgeText: "\u591A\u7AEF\u534F\u540C", headline: "\u968F\u65F6\u968F\u5730 \u987A\u6ED1\u54CD\u5E94", subheadline: "\u7A33\u5B9A\u53EF\u9760\u7684\u6570\u636E\u7BA1\u7406\u4E0E\u6D41\u7545\u4F53\u9A8C" },
    { badgeText: "\u5B89\u5168\u9690\u79C1", headline: "\u8D34\u5FC3\u5B88\u62A4 \u5B89\u5FC3\u53EF\u9760", subheadline: "\u4E25\u683C\u9075\u5FAA\u9690\u79C1\u4FDD\u62A4\u89C4\u8303\uFF0C\u6570\u636E\u6E05\u6670\u53EF\u63A7" },
    { badgeText: "\u4E2A\u6027\u5B9A\u5236", headline: "\u7EC6\u8282\u8003\u7A76 \u61C2\u4F60\u6240\u9700", subheadline: "\u6DF1\u6D45\u4E3B\u9898\u81EA\u7136\u5207\u6362\uFF0C\u8D34\u5408\u65E5\u5E38\u4E60\u60EF" }
  ];
  const enDefaults = [
    { badgeText: "INTUITIVE", headline: "Clean & Focused", subheadline: "Every essential workflow within a single tap" },
    { badgeText: "FAST", headline: "Built for Speed", subheadline: "Accomplish daily tasks without friction" },
    { badgeText: "RELIABLE", headline: "Ready Anywhere", subheadline: "Smooth experience across every moment" },
    { badgeText: "PRIVATE", headline: "Privacy First", subheadline: "Transparent controls that keep your data safe" },
    { badgeText: "REFINED", headline: "Crafted Details", subheadline: "Adaptive light and dark themes built in" }
  ];
  const bank = isEn ? enDefaults : zhDefaults;
  return Array.from({ length: count }, (_, i) => bank[i % bank.length]);
}
async function diagnoseStoreRejection(ctx, params) {
  const spec = STORE_SPECS[params.storeId];
  const system = `\u4F60\u662F\u7CBE\u901A Apple App Store\u3001Google Play \u53CA\u534E\u4E3A/\u5C0F\u7C73/OPPO/vivo/\u8363\u8000/\u5E94\u7528\u5B9D\u5BA1\u6838\u89C4\u5219\u7684\u62D2\u5BA1\u8BCA\u65AD\u4E13\u5BB6\u3002
\u8BF7\u5206\u6790\u5546\u5E97\u5BA1\u6838\u9A73\u56DE\u539F\u6587\uFF0C\u7ED3\u5408\u5F53\u524D\u5E94\u7528\u7684\u6587\u6848\u4E0E\u8D44\u8D28\u72B6\u6001\uFF0C\u5B9A\u4F4D\u6839\u672C\u539F\u56E0\u3001\u53D7\u5F71\u54CD\u5B57\u6BB5\u3001\u5177\u4F53\u6574\u6539\u6B65\u9AA4\u3001\u53EF\u76F4\u63A5\u590D\u5236\u7684\u7533\u8BC9/\u56DE\u590D\u5BA1\u6838\u5458\u6587\u6848\uFF0C\u4EE5\u53CA\u5EFA\u8BAE\u4FEE\u6539\u540E\u7684\u6587\u6848\u8865\u4E01\u3002
\u53EA\u8F93\u51FA\u5408\u6CD5 JSON\uFF1A
{
  "summary": "\u4E00\u53E5\u8BDD\u8BCA\u65AD\u7ED3\u8BBA",
  "rootCauses": ["\u6838\u5FC3\u539F\u56E01", "\u6838\u5FC3\u539F\u56E02"],
  "affectedFields": ["fullDescription / privacyPolicyUrl / binary / screenshots / reviewNotes \u7B49"],
  "remediationSteps": ["\u7B2C1\u6B65\u5177\u4F53\u600E\u4E48\u505A", "\u7B2C2\u6B65\u5177\u4F53\u600E\u4E48\u505A"],
  "appealDraft": "\u56DE\u590D\u5BA1\u6838\u56E2\u961F\u6216\u91CD\u63D0\u5907\u6CE8\u7684\u793C\u8C8C\u4E13\u4E1A\u8BF4\u660E\u6587\u6848",
  "suggestedListingPatch": {
    "subtitleOrShortDesc": "\u5982\u9700\u4FEE\u6539\u7B80\u4ECB\u5219\u63D0\u4F9B\uFF0C\u5426\u5219\u7701\u7565",
    "fullDescription": "\u5982\u9700\u4FEE\u6539\u63CF\u8FF0\u5219\u63D0\u4F9B\uFF0C\u5426\u5219\u7701\u7565",
    "reviewNotes": "\u66F4\u65B0\u540E\u7684\u63D0\u5BA1\u5907\u6CE8"
  }
}`;
  try {
    const { text, model } = await callDshModel(ctx, {
      system,
      user: JSON.stringify({
        storeName: spec.name,
        rejectionReason: params.rejectionReason,
        listing: params.listing,
        qualifications: {
          icpFilingNo: params.qualifications.icpFilingNo,
          privacyPolicyUrl: params.qualifications.privacyPolicyUrl,
          hasCopyright: Boolean(params.qualifications.copyrightBlobId),
          hasTestAccount: Boolean(params.qualifications.testAccount)
        }
      }),
      maxTokens: 2600,
      signal: params.signal
    });
    const parsed = extractJsonObject(text);
    return {
      summary: parsed.summary || "\u5DF2\u5B8C\u6210\u62D2\u5BA1\u539F\u56E0\u5B9A\u4F4D\u5206\u6790",
      rootCauses: Array.isArray(parsed.rootCauses) ? parsed.rootCauses : [params.rejectionReason],
      affectedFields: Array.isArray(parsed.affectedFields) ? parsed.affectedFields : ["reviewNotes"],
      remediationSteps: Array.isArray(parsed.remediationSteps) ? parsed.remediationSteps : ["\u8BF7\u6839\u636E\u9A73\u56DE\u6761\u6B3E\u6838\u67E5\u9690\u79C1\u653F\u7B56\u3001\u622A\u56FE\u771F\u5B9E\u6027\u4E0E\u6D4B\u8BD5\u8D26\u53F7\u53EF\u7528\u6027\u540E\u91CD\u65B0\u63D0\u5BA1\u3002"],
      appealDraft: parsed.appealDraft || `\u5BA1\u6838\u8001\u5E08\u60A8\u597D\uFF0C\u9488\u5BF9\u672C\u6B21\u9A73\u56DE\u53CD\u9988\uFF08${params.rejectionReason.slice(0, 60)}\uFF09\uFF0C\u6211\u4EEC\u5DF2\u5B8C\u6210\u9010\u9879\u6838\u67E5\u4E0E\u6574\u6539\uFF0C\u70E6\u8BF7\u91CD\u65B0\u5BA1\u9605\uFF0C\u611F\u8C22\u652F\u6301\uFF01`,
      suggestedListingPatch: parsed.suggestedListingPatch,
      diagnosedAt: (/* @__PURE__ */ new Date()).toISOString(),
      model
    };
  } catch {
    const reason = params.rejectionReason;
    const isPrivacy = /隐私|SDK|个人信息|权限|privacy|permission|tracking/i.test(reason);
    const isMetadata = /截图|元数据|违禁|极限词|描述|2\.3|metadata|screenshot/i.test(reason);
    const isLogin = /登录|账号|测试|无法进入|login|account|credential/i.test(reason);
    const rootCauses = [];
    const affectedFields = [];
    const steps = [];
    if (isPrivacy) {
      rootCauses.push("\u9690\u79C1\u5408\u89C4\u6761\u6B3E\u89E6\u53D1\uFF1A\u53EF\u80FD\u5728\u7528\u6237\u540C\u610F\u300A\u9690\u79C1\u653F\u7B56\u300B\u524D\u63D0\u524D\u521D\u59CB\u5316\u4E86\u7B2C\u4E09\u65B9 SDK \u6216\u6743\u9650\u8BF4\u660E\u4E0E\u5B9E\u9645\u8C03\u7528\u4E0D\u4E00\u81F4");
      affectedFields.push("privacyPolicyUrl", "reviewNotes", "binary");
      steps.push("\u68C0\u67E5\u51B7\u542F\u52A8\u6D41\u7A0B\uFF0C\u786E\u4FDD\u4EC5\u5728\u7528\u6237\u70B9\u51FB\u300C\u540C\u610F\u300D\u9690\u79C1\u5F39\u7A97\u540E\u624D\u521D\u59CB\u5316\u7EDF\u8BA1/\u63A8\u9001/\u5E7F\u544A SDK");
      steps.push("\u5728\u300C\u5408\u89C4\u8D44\u8D28\u300D\u9875\u91CD\u65B0\u751F\u6210\u654F\u611F\u6743\u9650\u8BF4\u660E\u5E76\u540C\u6B65\u81F3\u63D0\u5BA1\u5907\u6CE8");
    }
    if (isMetadata) {
      rootCauses.push("\u5546\u5E97\u6587\u6848\u6216\u622A\u56FE\u5143\u6570\u636E\u4E0D\u7B26\u5408\u89C4\u8303\uFF08\u53EF\u80FD\u542B\u6781\u9650\u7528\u8BED\u3001\u672A\u5C55\u793A\u771F\u5B9E App \u754C\u9762\u6216\u5C3A\u5BF8/\u900F\u660E\u901A\u9053\u8FDD\u89C4\uFF09");
      affectedFields.push("fullDescription", "subtitleOrShortDesc", "screenshots");
      steps.push("\u4F7F\u7528\u300C\u6BCD\u7248\u4E0E\u591A\u5E97\u6587\u6848\u300D\u4E2D\u7684\u5E7F\u544A\u6CD5\u8FDD\u7981\u8BCD\u6E05\u7406\u91CD\u65B0\u6D3E\u751F\u6587\u6848");
      steps.push("\u786E\u8BA4\u4E0A\u4F20\u7684\u5BA3\u4F20\u622A\u56FE\u5747\u5305\u542B\u771F\u5B9E\u5E94\u7528\u754C\u9762\uFF0C\u5E76\u4F7F\u7528\u6D77\u62A5\u5DE5\u574A\u5BFC\u51FA\u65E0 Alpha \u901A\u9053\u56FE\u7247");
    }
    if (isLogin) {
      rootCauses.push("\u5BA1\u6838\u5458\u672A\u80FD\u4F7F\u7528\u63D0\u4F9B\u7684\u6D4B\u8BD5\u8D26\u53F7\u6B63\u5E38\u767B\u5F55\u4F53\u9A8C\u6838\u5FC3\u529F\u80FD");
      affectedFields.push("testAccount", "reviewNotes");
      steps.push("\u5728\u300C\u5305\u4F53\u4E0E\u8D44\u8D28\u300D\u9875\u6838\u9A8C\u6D4B\u8BD5\u8D26\u53F7\u4E0E\u5BC6\u7801\u6709\u6548\u3001\u514D\u77ED\u4FE1\u9A8C\u8BC1\u7801\u6216\u63D0\u4F9B\u56FA\u5B9A\u767D\u540D\u5355\u9A8C\u8BC1\u7801");
    }
    if (rootCauses.length === 0) {
      rootCauses.push(`\u5BA1\u6838\u53CD\u9988\u6307\u5411\uFF1A${reason}`);
      affectedFields.push("reviewNotes");
      steps.push("\u5BF9\u7167\u5546\u5E97\u9A73\u56DE\u539F\u6587\u9010\u6761\u6838\u9A8C\u5305\u4F53\u884C\u4E3A\u4E0E\u4E0A\u67B6\u7269\u6599\u4E00\u81F4\u6027\uFF0C\u8865\u5145\u6E05\u6670\u7684\u5BA1\u6838\u6307\u5F15\u540E\u91CD\u63D0");
    }
    return {
      summary: `${spec.name} \u9A73\u56DE\u8BCA\u65AD\uFF1A\u8BC6\u522B\u5230 ${rootCauses.length} \u9879\u91CD\u70B9\u6838\u67E5\u9879`,
      rootCauses,
      affectedFields,
      remediationSteps: steps,
      appealDraft: `\u5BA1\u6838\u56E2\u961F\u60A8\u597D\uFF01\u9488\u5BF9\u4E0A\u4E00\u7248\u672C\u53CD\u9988\u7684\u95EE\u9898\uFF08${reason.slice(0, 80)}\uFF09\uFF0C\u6211\u4EEC\u5DF2\u4E25\u683C\u6392\u67E5\u5E76\u5B8C\u6210\u6574\u6539\uFF1A
${steps.map((s, i) => `${i + 1}. ${s}`).join("\n")}
\u6D4B\u8BD5\u8D26\u53F7\u5DF2\u9A8C\u8BC1\u53EF\u6B63\u5E38\u767B\u5F55\uFF0C\u70E6\u8BF7\u518D\u6B21\u5BA1\u6838\uFF0C\u975E\u5E38\u611F\u8C22\uFF01`,
      diagnosedAt: (/* @__PURE__ */ new Date()).toISOString(),
      model: "local-rule-diagnosis"
    };
  }
}
var init_copywriting = __esm({
  "src/host/ai/copywriting.ts"() {
    "use strict";
    init_stores();
    init_llm();
    init_repo_context();
  }
});

// src/host/config.ts
var PLUGIN_NAME = "dsh-appkernia-launch";
var DEFAULT_CONFIG = {
  dataDir: "",
  binaryStorageMode: "reference",
  defaultLocales: ["zh-CN", "en-US"],
  requireApprovalOnSubmit: true,
  exportRootDir: "",
  imageGenBaseUrl: "",
  imageGenModel: "",
  imageGenApiKeyEnv: "OPENAI_API_KEY"
};
var LOCALE_RE = /^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/;
function validateAndNormalizeConfig(raw) {
  if (raw === void 0 || raw === null) {
    return { ...DEFAULT_CONFIG, defaultLocales: [...DEFAULT_CONFIG.defaultLocales] };
  }
  if (typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("config must be a plain object");
  }
  const obj = raw;
  if (obj.dataDir !== void 0 && typeof obj.dataDir !== "string") {
    throw new Error("$.dataDir expected string");
  }
  if (obj.exportRootDir !== void 0 && typeof obj.exportRootDir !== "string") {
    throw new Error("$.exportRootDir expected string");
  }
  if (obj.binaryStorageMode !== void 0 && obj.binaryStorageMode !== "reference" && obj.binaryStorageMode !== "archive") {
    throw new Error('$.binaryStorageMode expected "reference" | "archive"');
  }
  if (obj.requireApprovalOnSubmit !== void 0 && typeof obj.requireApprovalOnSubmit !== "boolean") {
    throw new Error("$.requireApprovalOnSubmit expected boolean");
  }
  if (obj.imageGenBaseUrl !== void 0 && typeof obj.imageGenBaseUrl !== "string") {
    throw new Error("$.imageGenBaseUrl expected string");
  }
  if (obj.imageGenModel !== void 0 && typeof obj.imageGenModel !== "string") {
    throw new Error("$.imageGenModel expected string");
  }
  if (obj.imageGenApiKeyEnv !== void 0 && typeof obj.imageGenApiKeyEnv !== "string") {
    throw new Error("$.imageGenApiKeyEnv expected string");
  }
  let defaultLocales = [...DEFAULT_CONFIG.defaultLocales];
  if (obj.defaultLocales !== void 0) {
    if (!Array.isArray(obj.defaultLocales) || obj.defaultLocales.length === 0) {
      throw new Error("$.defaultLocales expected non-empty string array");
    }
    defaultLocales = obj.defaultLocales.map((item, idx) => {
      if (typeof item !== "string" || !LOCALE_RE.test(item.trim())) {
        throw new Error(`$.defaultLocales[${idx}] invalid locale tag: ${String(item)}`);
      }
      return item.trim();
    });
  }
  return {
    dataDir: typeof obj.dataDir === "string" ? obj.dataDir.trim() : DEFAULT_CONFIG.dataDir,
    binaryStorageMode: obj.binaryStorageMode ?? DEFAULT_CONFIG.binaryStorageMode,
    defaultLocales,
    requireApprovalOnSubmit: typeof obj.requireApprovalOnSubmit === "boolean" ? obj.requireApprovalOnSubmit : DEFAULT_CONFIG.requireApprovalOnSubmit,
    exportRootDir: typeof obj.exportRootDir === "string" ? obj.exportRootDir.trim() : DEFAULT_CONFIG.exportRootDir,
    imageGenBaseUrl: typeof obj.imageGenBaseUrl === "string" ? obj.imageGenBaseUrl.trim() : DEFAULT_CONFIG.imageGenBaseUrl,
    imageGenModel: typeof obj.imageGenModel === "string" ? obj.imageGenModel.trim() : DEFAULT_CONFIG.imageGenModel,
    imageGenApiKeyEnv: typeof obj.imageGenApiKeyEnv === "string" && obj.imageGenApiKeyEnv.trim() ? obj.imageGenApiKeyEnv.trim() : DEFAULT_CONFIG.imageGenApiKeyEnv
  };
}
var Config = {
  "~standard": {
    version: 1,
    vendor: PLUGIN_NAME,
    validate(value) {
      try {
        return { value: validateAndNormalizeConfig(value) };
      } catch (err) {
        return {
          issues: [{ message: err instanceof Error ? err.message : String(err) }]
        };
      }
    }
  }
};

// src/host/routes/http.ts
import { execFile } from "node:child_process";
import { createReadStream, existsSync as existsSync2, statSync as statSync2 } from "node:fs";

// src/host/visual/png-codec.ts
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { deflateSync as deflateSync2, inflateSync } from "node:zlib";

// src/host/parsers/bplist.ts
import { deflateSync, inflateRawSync } from "node:zlib";
function parsePlistBuffer(buf) {
  if (buf.length >= 8 && buf.toString("ascii", 0, 8) === "bplist00") {
    const val = parseBinaryPlist(buf);
    return val && typeof val === "object" && !Array.isArray(val) ? val : {};
  }
  const xml = buf.toString("utf8");
  return parseXmlPlist(xml);
}
function readUIntBE(buf, offset, byteLen) {
  let result = 0;
  for (let i = 0; i < byteLen; i++) {
    result = result * 256 + buf[offset + i];
  }
  return result;
}
function parseBinaryPlist(buf) {
  if (buf.length < 40) return {};
  const trailer = buf.subarray(buf.length - 32);
  const offsetIntSize = trailer[6];
  const objectRefSize = trailer[7];
  const numObjects = readUIntBE(trailer, 8, 8);
  const topObject = readUIntBE(trailer, 16, 8);
  const offsetTableOffset = readUIntBE(trailer, 24, 8);
  if (numObjects <= 0 || offsetTableOffset + numObjects * offsetIntSize > buf.length - 32) {
    return {};
  }
  const offsets = [];
  for (let i = 0; i < numObjects; i++) {
    offsets.push(readUIntBE(buf, offsetTableOffset + i * offsetIntSize, offsetIntSize));
  }
  const visited = /* @__PURE__ */ new Set();
  function readLength(pos, lowNibble) {
    if (lowNibble !== 15) return { len: lowNibble, nextPos: pos };
    const intMarker = buf[pos];
    const sizePow = intMarker & 15;
    const byteCount = 1 << sizePow;
    return {
      len: readUIntBE(buf, pos + 1, byteCount),
      nextPos: pos + 1 + byteCount
    };
  }
  function decodeObject(objIdx) {
    if (objIdx < 0 || objIdx >= offsets.length || visited.has(objIdx)) return null;
    visited.add(objIdx);
    try {
      const pos = offsets[objIdx];
      const marker = buf[pos];
      const high = (marker & 240) >> 4;
      const low = marker & 15;
      switch (high) {
        case 0:
          if (low === 8) return false;
          if (low === 9) return true;
          return null;
        case 1: {
          const byteCount = 1 << low;
          return readUIntBE(buf, pos + 1, byteCount);
        }
        case 2: {
          const byteCount = 1 << low;
          if (byteCount === 4) return buf.readFloatBE(pos + 1);
          if (byteCount === 8) return buf.readDoubleBE(pos + 1);
          return 0;
        }
        case 3: {
          const seconds = buf.readDoubleBE(pos + 1);
          return new Date((seconds + 978307200) * 1e3).toISOString();
        }
        case 4: {
          const { len, nextPos } = readLength(pos + 1, low);
          return buf.subarray(nextPos, nextPos + len).toString("base64");
        }
        case 5: {
          const { len, nextPos } = readLength(pos + 1, low);
          return buf.toString("latin1", nextPos, nextPos + len);
        }
        case 6: {
          const { len, nextPos } = readLength(pos + 1, low);
          const strBytes = buf.subarray(nextPos, nextPos + len * 2);
          const swapped = Buffer.alloc(strBytes.length);
          for (let i = 0; i + 1 < strBytes.length; i += 2) {
            swapped[i] = strBytes[i + 1];
            swapped[i + 1] = strBytes[i];
          }
          return swapped.toString("utf16le");
        }
        case 10: {
          const { len, nextPos } = readLength(pos + 1, low);
          const items = [];
          for (let i = 0; i < len; i++) {
            const ref = readUIntBE(buf, nextPos + i * objectRefSize, objectRefSize);
            items.push(decodeObject(ref));
          }
          return items;
        }
        case 13: {
          const { len, nextPos } = readLength(pos + 1, low);
          const dict = {};
          const valStart = nextPos + len * objectRefSize;
          for (let i = 0; i < len; i++) {
            const keyRef = readUIntBE(buf, nextPos + i * objectRefSize, objectRefSize);
            const valRef = readUIntBE(buf, valStart + i * objectRefSize, objectRefSize);
            const key = decodeObject(keyRef);
            if (typeof key === "string") {
              dict[key] = decodeObject(valRef);
            }
          }
          return dict;
        }
        default:
          return null;
      }
    } finally {
      visited.delete(objIdx);
    }
  }
  return decodeObject(topObject);
}
function unescapeXml(s) {
  return s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");
}
function parseXmlPlist(xml) {
  const dictMatch = /<plist[^>]*>\s*<dict>([\s\S]*)<\/dict>\s*<\/plist>/i.exec(xml);
  const body = dictMatch ? dictMatch[1] : xml;
  const result = {};
  const pairRegex = /<key>([\s\S]*?)<\/key>\s*(?:<string>([\s\S]*?)<\/string>|<integer>([\s\S]*?)<\/integer>|<(true|false)\s*\/>|<array>([\s\S]*?)<\/array>|<dict>([\s\S]*?)<\/dict>)/gi;
  let match;
  while ((match = pairRegex.exec(body)) !== null) {
    const key = unescapeXml(match[1].trim());
    if (match[2] !== void 0) {
      result[key] = unescapeXml(match[2].trim());
    } else if (match[3] !== void 0) {
      result[key] = Number.parseInt(match[3].trim(), 10);
    } else if (match[4] !== void 0) {
      result[key] = match[4].toLowerCase() === "true";
    } else if (match[5] !== void 0) {
      const items = [];
      const strRe = /<string>([\s\S]*?)<\/string>/gi;
      let sm;
      while ((sm = strRe.exec(match[5])) !== null) {
        items.push(unescapeXml(sm[1].trim()));
      }
      result[key] = items;
    } else if (match[6] !== void 0) {
      result[key] = parseXmlPlist(`<plist><dict>${match[6]}</dict></plist>`);
    }
  }
  return result;
}
var CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 3988292384 ^ c >>> 1 : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();
function crc32(buf) {
  let c = 4294967295;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 255] ^ c >>> 8;
  }
  return (c ^ 4294967295) >>> 0;
}
function makePngChunk(type, data) {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 4, "ascii");
  data.copy(out, 8);
  const crc = crc32(out.subarray(4, 8 + data.length));
  out.writeUInt32BE(crc, 8 + data.length);
  return out;
}
function normalizeApplePng(buf) {
  if (buf.length < 32 || buf[0] !== 137 || buf[1] !== 80 || buf.toString("ascii", 12, 16) !== "CgBI") {
    return buf;
  }
  try {
    let offset = 8;
    let ihdrData = null;
    const idatParts = [];
    while (offset + 8 <= buf.length) {
      const len = buf.readUInt32BE(offset);
      const type = buf.toString("ascii", offset + 4, offset + 8);
      const data = buf.subarray(offset + 8, offset + 8 + len);
      if (type === "IHDR") ihdrData = Buffer.from(data);
      else if (type === "IDAT") idatParts.push(data);
      else if (type === "IEND") break;
      offset += 12 + len;
    }
    if (!ihdrData || idatParts.length === 0) return buf;
    const width = ihdrData.readUInt32BE(0);
    const height = ihdrData.readUInt32BE(4);
    const bitDepth = ihdrData[8];
    const colorType = ihdrData[9];
    if (bitDepth !== 8 || colorType !== 6) return buf;
    const rawPixels = inflateRawSync(Buffer.concat(idatParts));
    const stride = 1 + width * 4;
    if (rawPixels.length < stride * height) return buf;
    const fixed = Buffer.from(rawPixels);
    for (let y = 0; y < height; y++) {
      const rowStart = y * stride + 1;
      for (let x = 0; x < width; x++) {
        const px = rowStart + x * 4;
        const b = fixed[px];
        const r = fixed[px + 2];
        fixed[px] = r;
        fixed[px + 2] = b;
      }
    }
    const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
    const compressed = deflateSync(fixed);
    return Buffer.concat([
      sig,
      makePngChunk("IHDR", ihdrData),
      makePngChunk("IDAT", compressed),
      makePngChunk("IEND", Buffer.alloc(0))
    ]);
  } catch {
    return buf;
  }
}

// src/host/visual/png-codec.ts
function paethPredictor(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}
function decodeImageToRgba(inputBuf) {
  let buf = normalizeApplePng(inputBuf);
  if (buf.length < 8 || buf[0] !== 137 || buf[1] !== 80) {
    buf = convertNonPngViaSystemIfAvailable(buf);
  }
  if (buf.length < 33 || buf[0] !== 137 || buf[1] !== 80) {
    throw new Error("\u6682\u4E0D\u652F\u6301\u76F4\u63A5\u89E3\u7801\u975E PNG \u4F4D\u56FE\uFF08\u8BF7\u4E0A\u4F20 PNG\uFF0C\u6216\u5728\u5DE5\u4F5C\u53F0\u4E2D\u81EA\u52A8\u8F6C\u6362\uFF09");
  }
  let offset = 8;
  let width = 0;
  let height = 0;
  let bitDepth = 8;
  let colorType = 6;
  let palette = null;
  let trns = null;
  const idatChunks = [];
  while (offset + 8 <= buf.length) {
    const len = buf.readUInt32BE(offset);
    const type = buf.toString("ascii", offset + 4, offset + 8);
    const chunkData = buf.subarray(offset + 8, offset + 8 + len);
    if (type === "IHDR") {
      width = chunkData.readUInt32BE(0);
      height = chunkData.readUInt32BE(4);
      bitDepth = chunkData[8];
      colorType = chunkData[9];
    } else if (type === "PLTE") {
      palette = chunkData;
    } else if (type === "tRNS") {
      trns = chunkData;
    } else if (type === "IDAT") {
      idatChunks.push(chunkData);
    } else if (type === "IEND") {
      break;
    }
    offset += 12 + len;
  }
  if (width <= 0 || height <= 0 || idatChunks.length === 0) {
    throw new Error("\u635F\u574F\u7684 PNG \u56FE\u50CF\u6570\u636E");
  }
  if (bitDepth !== 8) {
    const converted = convertNonPngViaSystemIfAvailable(buf, true);
    if (converted !== buf) return decodeImageToRgba(converted);
    throw new Error(`\u4EC5\u652F\u6301 8-bit \u901A\u9053 PNG (\u5F53\u524D bitDepth=${bitDepth})`);
  }
  const channels = colorType === 6 ? 4 : colorType === 2 ? 3 : colorType === 4 ? 2 : colorType === 0 || colorType === 3 ? 1 : 4;
  const bpp = channels;
  const rowBytes = width * bpp;
  const inflated = inflateSync(Buffer.concat(idatChunks));
  const recon = new Uint8Array(height * rowBytes);
  for (let y = 0; y < height; y++) {
    const filterType = inflated[y * (1 + rowBytes)];
    const srcStart = y * (1 + rowBytes) + 1;
    const dstStart = y * rowBytes;
    const prevStart = (y - 1) * rowBytes;
    for (let x = 0; x < rowBytes; x++) {
      const raw = inflated[srcStart + x];
      const left = x >= bpp ? recon[dstStart + x - bpp] : 0;
      const up = y > 0 ? recon[prevStart + x] : 0;
      const upLeft = y > 0 && x >= bpp ? recon[prevStart + x - bpp] : 0;
      let val = raw;
      if (filterType === 1) val = raw + left & 255;
      else if (filterType === 2) val = raw + up & 255;
      else if (filterType === 3) val = raw + (left + up >>> 1) & 255;
      else if (filterType === 4) val = raw + paethPredictor(left, up, upLeft) & 255;
      recon[dstStart + x] = val;
    }
  }
  const rgba = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    const outIdx = i * 4;
    if (colorType === 6) {
      const inIdx = i * 4;
      rgba[outIdx] = recon[inIdx];
      rgba[outIdx + 1] = recon[inIdx + 1];
      rgba[outIdx + 2] = recon[inIdx + 2];
      rgba[outIdx + 3] = recon[inIdx + 3];
    } else if (colorType === 2) {
      const inIdx = i * 3;
      rgba[outIdx] = recon[inIdx];
      rgba[outIdx + 1] = recon[inIdx + 1];
      rgba[outIdx + 2] = recon[inIdx + 2];
      rgba[outIdx + 3] = 255;
    } else if (colorType === 4) {
      const inIdx = i * 2;
      rgba[outIdx] = recon[inIdx];
      rgba[outIdx + 1] = recon[inIdx];
      rgba[outIdx + 2] = recon[inIdx];
      rgba[outIdx + 3] = recon[inIdx + 1];
    } else if (colorType === 0) {
      const v = recon[i];
      rgba[outIdx] = v;
      rgba[outIdx + 1] = v;
      rgba[outIdx + 2] = v;
      rgba[outIdx + 3] = 255;
    } else if (colorType === 3 && palette) {
      const idx = recon[i];
      rgba[outIdx] = palette[idx * 3] ?? 0;
      rgba[outIdx + 1] = palette[idx * 3 + 1] ?? 0;
      rgba[outIdx + 2] = palette[idx * 3 + 2] ?? 0;
      rgba[outIdx + 3] = trns && idx < trns.length ? trns[idx] : 255;
    }
  }
  return { width, height, data: rgba };
}
function convertNonPngViaSystemIfAvailable(buf, force = false) {
  if (process.platform !== "darwin" && !force) return buf;
  if (process.platform !== "darwin") return buf;
  const dir = mkdtempSync(join(tmpdir(), "akl-img-"));
  try {
    const inPath = join(dir, "in.img");
    const outPath = join(dir, "out.png");
    writeFileSync(inPath, buf);
    execFileSync("sips", ["-s", "format", "png", inPath, "--out", outPath], {
      stdio: "ignore",
      timeout: 8e3
    });
    return readFileSync(outPath);
  } catch {
    return buf;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
function encodeOpaqueRgbPng(bitmap, bgRgb = [255, 255, 255]) {
  const { width, height, data } = bitmap;
  const rowStride = 1 + width * 3;
  const raw = Buffer.alloc(height * rowStride);
  for (let y = 0; y < height; y++) {
    const rowOffset = y * rowStride;
    raw[rowOffset] = 0;
    for (let x = 0; x < width; x++) {
      const srcIdx = (y * width + x) * 4;
      const dstIdx = rowOffset + 1 + x * 3;
      const a = data[srcIdx + 3] / 255;
      raw[dstIdx] = Math.round(data[srcIdx] * a + bgRgb[0] * (1 - a));
      raw[dstIdx + 1] = Math.round(data[srcIdx + 1] * a + bgRgb[1] * (1 - a));
      raw[dstIdx + 2] = Math.round(data[srcIdx + 2] * a + bgRgb[2] * (1 - a));
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const compressed = deflateSync2(raw, { level: 6 });
  return Buffer.concat([
    sig,
    makePngChunk("IHDR", ihdr),
    makePngChunk("IDAT", compressed),
    makePngChunk("IEND", Buffer.alloc(0))
  ]);
}
function resizeRgba(src, targetW, targetH, mode = "cover") {
  const dst = new Uint8Array(targetW * targetH * 4);
  const scaleX = src.width / targetW;
  const scaleY = src.height / targetH;
  let cropW = src.width;
  let cropH = src.height;
  let offsetX = 0;
  let offsetY = 0;
  if (mode === "cover") {
    const srcAspect = src.width / src.height;
    const dstAspect = targetW / targetH;
    if (srcAspect > dstAspect) {
      cropW = src.height * dstAspect;
      offsetX = (src.width - cropW) / 2;
    } else {
      cropH = src.width / dstAspect;
      offsetY = (src.height - cropH) / 2;
    }
  }
  for (let y = 0; y < targetH; y++) {
    const sy = mode === "cover" ? offsetY + (y + 0.5) / targetH * cropH - 0.5 : (y + 0.5) * scaleY - 0.5;
    const y0 = Math.max(0, Math.min(src.height - 1, Math.floor(sy)));
    const y1 = Math.max(0, Math.min(src.height - 1, y0 + 1));
    const wy = Math.max(0, Math.min(1, sy - y0));
    for (let x = 0; x < targetW; x++) {
      const sx = mode === "cover" ? offsetX + (x + 0.5) / targetW * cropW - 0.5 : (x + 0.5) * scaleX - 0.5;
      const x0 = Math.max(0, Math.min(src.width - 1, Math.floor(sx)));
      const x1 = Math.max(0, Math.min(src.width - 1, x0 + 1));
      const wx = Math.max(0, Math.min(1, sx - x0));
      const i00 = (y0 * src.width + x0) * 4;
      const i10 = (y0 * src.width + x1) * 4;
      const i01 = (y1 * src.width + x0) * 4;
      const i11 = (y1 * src.width + x1) * 4;
      const outIdx = (y * targetW + x) * 4;
      for (let c = 0; c < 4; c++) {
        const top = src.data[i00 + c] * (1 - wx) + src.data[i10 + c] * wx;
        const bot = src.data[i01 + c] * (1 - wx) + src.data[i11 + c] * wx;
        dst[outIdx + c] = Math.round(top * (1 - wy) + bot * wy);
      }
    }
  }
  return { width: targetW, height: targetH, data: dst };
}
function parseHexColor(hex, fallback) {
  const clean = hex.trim().replace(/^#/, "");
  if (clean.length === 3) {
    return [
      Number.parseInt(clean[0] + clean[0], 16) || fallback[0],
      Number.parseInt(clean[1] + clean[1], 16) || fallback[1],
      Number.parseInt(clean[2] + clean[2], 16) || fallback[2]
    ];
  }
  if (clean.length === 6) {
    return [
      Number.parseInt(clean.slice(0, 2), 16) || fallback[0],
      Number.parseInt(clean.slice(2, 4), 16) || fallback[1],
      Number.parseInt(clean.slice(4, 6), 16) || fallback[2]
    ];
  }
  return fallback;
}

// src/host/visual/poster-renderer.ts
function signedDistRoundedRect(px, py, cx, cy, halfW, halfH, radius) {
  const dx = Math.abs(px - cx) - (halfW - radius);
  const dy = Math.abs(py - cy) - (halfH - radius);
  const outDist = Math.hypot(Math.max(dx, 0), Math.max(dy, 0));
  const inDist = Math.min(Math.max(dx, dy), 0);
  return outDist + inDist - radius;
}
function blendPixel(buf, idx, r, g, b, alpha) {
  if (alpha <= 0) return;
  const a = Math.min(1, alpha);
  buf[idx] = Math.round(buf[idx] * (1 - a) + r * a);
  buf[idx + 1] = Math.round(buf[idx + 1] * (1 - a) + g * a);
  buf[idx + 2] = Math.round(buf[idx + 2] * (1 - a) + b * a);
  buf[idx + 3] = 255;
}
function renderPosterSlidePng(params) {
  const { width, height, slide } = params;
  const canvas = new Uint8Array(width * height * 4);
  const startRgb = parseHexColor(slide.bgStartColor || "#1e293b", [30, 41, 59]);
  const endRgb = parseHexColor(slide.bgEndColor || "#3b82f6", [59, 130, 246]);
  const accentRgb = parseHexColor(slide.accentColor || "#60a5fa", [96, 165, 250]);
  if (params.backgroundBuf) {
    try {
      const bgDecoded = decodeImageToRgba(params.backgroundBuf);
      const bgResized = resizeRgba(bgDecoded, width, height, "cover");
      canvas.set(bgResized.data);
      for (let y = 0; y < height; y++) {
        const shade = Math.max(0, 0.42 * (1 - y / (height * 0.45)));
        if (shade <= 0) continue;
        for (let x = 0; x < width; x++) {
          blendPixel(canvas, (y * width + x) * 4, 10, 15, 28, shade);
        }
      }
    } catch {
      fillGradient(canvas, width, height, startRgb, endRgb, accentRgb);
    }
  } else {
    fillGradient(canvas, width, height, startRgb, endRgb, accentRgb);
  }
  const pillW = Math.round(width * 0.22);
  const pillH = Math.max(8, Math.round(height * 8e-3));
  const pillCx = width / 2;
  const pillCy = Math.round(height * 0.085);
  drawRoundedRect(canvas, width, height, pillCx, pillCy, pillW / 2, pillH / 2, pillH / 2, accentRgb, 0.85);
  const isFrameless = slide.deviceFrame === "frameless";
  const screenW = Math.round(width * 0.78);
  const screenH = Math.round(height * 0.68);
  const framePad = isFrameless ? 0 : Math.max(12, Math.round(width * 0.022));
  const outerHalfW = screenW / 2 + framePad;
  const outerHalfH = screenH / 2 + framePad;
  const frameCx = width / 2;
  const frameCy = Math.round(height * 0.58);
  const outerRadius = Math.round(width * 0.075);
  const innerRadius = Math.max(12, outerRadius - framePad);
  const shadowMargin = Math.round(width * 0.05);
  const sx0 = Math.max(0, Math.floor(frameCx - outerHalfW - shadowMargin));
  const sx1 = Math.min(width - 1, Math.ceil(frameCx + outerHalfW + shadowMargin));
  const sy0 = Math.max(0, Math.floor(frameCy - outerHalfH - shadowMargin));
  const sy1 = Math.min(height - 1, Math.ceil(frameCy + outerHalfH + shadowMargin * 1.4));
  for (let y = sy0; y <= sy1; y++) {
    for (let x = sx0; x <= sx1; x++) {
      const dist = signedDistRoundedRect(
        x,
        y - height * 0.012,
        frameCx,
        frameCy,
        outerHalfW,
        outerHalfH,
        outerRadius
      );
      if (dist > 0 && dist < shadowMargin) {
        const t = 1 - dist / shadowMargin;
        blendPixel(canvas, (y * width + x) * 4, 0, 0, 0, 0.36 * t * t);
      }
    }
  }
  if (!isFrameless) {
    drawRoundedRect(
      canvas,
      width,
      height,
      frameCx,
      frameCy,
      outerHalfW,
      outerHalfH,
      outerRadius,
      [18, 22, 31],
      1
    );
  }
  let screenBitmap = null;
  if (params.screenshotBuf) {
    try {
      const rawScreen = decodeImageToRgba(params.screenshotBuf);
      screenBitmap = resizeRgba(rawScreen, screenW, screenH, "cover");
    } catch {
      screenBitmap = null;
    }
  }
  const scX0 = Math.round(frameCx - screenW / 2);
  const scY0 = Math.round(frameCy - screenH / 2);
  for (let y = 0; y < screenH; y++) {
    const py = scY0 + y;
    if (py < 0 || py >= height) continue;
    for (let x = 0; x < screenW; x++) {
      const px = scX0 + x;
      if (px < 0 || px >= width) continue;
      const dist = signedDistRoundedRect(
        px,
        py,
        frameCx,
        frameCy,
        screenW / 2,
        screenH / 2,
        innerRadius
      );
      if (dist <= 1) {
        const aa = dist <= -1 ? 1 : (1 - dist) / 2;
        const dstIdx = (py * width + px) * 4;
        if (screenBitmap) {
          const sIdx = (y * screenW + x) * 4;
          blendPixel(
            canvas,
            dstIdx,
            screenBitmap.data[sIdx],
            screenBitmap.data[sIdx + 1],
            screenBitmap.data[sIdx + 2],
            aa * (screenBitmap.data[sIdx + 3] / 255)
          );
        } else {
          blendPixel(canvas, dstIdx, 241, 245, 249, aa);
        }
      }
    }
  }
  if (slide.deviceFrame === "iphone") {
    const islandW = Math.round(screenW * 0.26);
    const islandH = Math.max(12, Math.round(screenH * 0.026));
    drawRoundedRect(
      canvas,
      width,
      height,
      frameCx,
      scY0 + Math.round(islandH * 1.35),
      islandW / 2,
      islandH / 2,
      islandH / 2,
      [12, 14, 20],
      0.96
    );
  }
  return encodeOpaqueRgbPng({ width, height, data: canvas }, startRgb);
}
function renderSolidOrResizedAssetPng(params) {
  if (params.sourceBuf) {
    const decoded = decodeImageToRgba(params.sourceBuf);
    const resized = resizeRgba(decoded, params.width, params.height, "cover");
    return encodeOpaqueRgbPng(resized, [255, 255, 255]);
  }
  const canvas = new Uint8Array(params.width * params.height * 4);
  const c1 = parseHexColor(params.bgStartHex || "#1d4ed8", [29, 78, 216]);
  const c2 = parseHexColor(params.bgEndHex || "#0ea5e9", [14, 165, 233]);
  fillGradient(canvas, params.width, params.height, c1, c2, [147, 197, 253]);
  return encodeOpaqueRgbPng({ width: params.width, height: params.height, data: canvas }, c1);
}
function fillGradient(canvas, width, height, startRgb, endRgb, glowRgb) {
  const glowCx = width * 0.78;
  const glowCy = height * 0.16;
  const glowRadius = Math.max(width, height) * 0.55;
  for (let y = 0; y < height; y++) {
    const ty = y / Math.max(1, height - 1);
    for (let x = 0; x < width; x++) {
      const tx = x / Math.max(1, width - 1);
      const t = Math.min(1, Math.max(0, ty * 0.75 + tx * 0.25));
      let r = startRgb[0] * (1 - t) + endRgb[0] * t;
      let g = startRgb[1] * (1 - t) + endRgb[1] * t;
      let b = startRgb[2] * (1 - t) + endRgb[2] * t;
      const dist = Math.hypot(x - glowCx, y - glowCy);
      if (dist < glowRadius) {
        const w = (1 - dist / glowRadius) ** 2 * 0.32;
        r = r * (1 - w) + glowRgb[0] * w;
        g = g * (1 - w) + glowRgb[1] * w;
        b = b * (1 - w) + glowRgb[2] * w;
      }
      const idx = (y * width + x) * 4;
      canvas[idx] = Math.round(r);
      canvas[idx + 1] = Math.round(g);
      canvas[idx + 2] = Math.round(b);
      canvas[idx + 3] = 255;
    }
  }
}
function drawRoundedRect(canvas, width, height, cx, cy, halfW, halfH, radius, rgb, opacity) {
  const x0 = Math.max(0, Math.floor(cx - halfW - 2));
  const x1 = Math.min(width - 1, Math.ceil(cx + halfW + 2));
  const y0 = Math.max(0, Math.floor(cy - halfH - 2));
  const y1 = Math.min(height - 1, Math.ceil(cy + halfH + 2));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const dist = signedDistRoundedRect(x, y, cx, cy, halfW, halfH, radius);
      if (dist <= 1) {
        const aa = dist <= -1 ? 1 : (1 - dist) / 2;
        blendPixel(canvas, (y * width + x) * 4, rgb[0], rgb[1], rgb[2], opacity * aa);
      }
    }
  }
}

// src/host/routes/http.ts
var MAX_JSON_BYTES = 15e6;
var MAX_UPLOAD_BYTES = 8e7;
function sendJson(res, status, payload) {
  res.statusCode = status;
  res.setHeader("content-type", "application/json; charset=utf-8");
  res.setHeader("cache-control", "no-store");
  res.end(JSON.stringify(payload));
}
async function readBodyBuffer(req, maxBytes) {
  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.length;
    if (total > maxBytes) {
      throw Object.assign(new Error("\u8BF7\u6C42\u4F53\u8D85\u51FA\u5927\u5C0F\u4E0A\u9650"), { status: 413 });
    }
    chunks.push(buf);
  }
  return Buffer.concat(chunks);
}
async function readJsonBody(req) {
  const raw = await readBodyBuffer(req, MAX_JSON_BYTES);
  if (raw.length === 0) return {};
  try {
    const parsed = JSON.parse(raw.toString("utf8"));
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    throw Object.assign(new Error("\u8BF7\u6C42\u4F53\u4E0D\u662F\u6709\u6548\u7684 JSON \u5BF9\u8C61"), { status: 400 });
  }
}
function checkRequestRejection(ctx, req) {
  const conn = ctx.get("connection");
  if (typeof conn?.requestRejection !== "function") {
    return 403;
  }
  return conn.requestRejection({ headers: req.headers });
}
function createHttpHandler(ctx, service) {
  return async function handleRequest(req, res) {
    try {
      const rejection = checkRequestRejection(ctx, req);
      if (rejection) {
        sendJson(res, rejection, { error: "\u672A\u6388\u6743\u8BBF\u95EE AppKernia Launch \u63A5\u53E3" });
        return;
      }
      const parsedUrl = new URL(req.url || "/", "http://127.0.0.1");
      const subPath = parsedUrl.pathname.replace(/^\/appkernia-launch\/?/, "");
      const method = (req.method || "GET").toUpperCase();
      if ((method === "GET" || method === "HEAD") && subPath.startsWith("blobs/")) {
        const blobId = decodeURIComponent(subPath.slice("blobs/".length));
        const blob = service.db.getBlob(blobId);
        if (!blob || !existsSync2(blob.filePath)) {
          sendJson(res, 404, { error: "\u8D44\u4EA7\u6587\u4EF6\u4E0D\u5B58\u5728" });
          return;
        }
        const stat = statSync2(blob.filePath);
        res.statusCode = 200;
        res.setHeader("content-type", blob.mimeType || "application/octet-stream");
        res.setHeader("content-length", stat.size);
        res.setHeader("cache-control", "private, max-age=3600");
        res.setHeader("x-content-type-options", "nosniff");
        if (method === "HEAD") {
          res.end();
          return;
        }
        createReadStream(blob.filePath).pipe(res);
        return;
      }
      if (method === "GET" && subPath === "snapshot") {
        const appId = parsedUrl.searchParams.get("appId") || void 0;
        const releaseId = parsedUrl.searchParams.get("releaseId") || void 0;
        sendJson(res, 200, service.getWorkspaceSnapshot(appId, releaseId));
        return;
      }
      if (method !== "POST") {
        sendJson(res, 405, { error: `\u4E0D\u652F\u6301\u7684 HTTP \u65B9\u6CD5: ${method}` });
        return;
      }
      if (subPath === "upload-raw") {
        const rawName = decodeURIComponent(req.headers["x-file-name"] ? String(req.headers["x-file-name"]) : "upload.png");
        const mime = req.headers["content-type"] ? String(req.headers["content-type"]) : void 0;
        const buf = await readBodyBuffer(req, MAX_UPLOAD_BYTES);
        if (buf.length === 0) {
          sendJson(res, 400, { error: "\u4E0A\u4F20\u6587\u4EF6\u5185\u5BB9\u4E3A\u7A7A" });
          return;
        }
        const blob = service.ingestUploadedBuffer(buf, rawName, mime);
        sendJson(res, 200, { blob });
        return;
      }
      const body = await readJsonBody(req);
      switch (subPath) {
        case "apps/upsert": {
          const out = service.upsertAppAndQualifications({
            id: typeof body.id === "string" && body.id.trim() ? body.id.trim() : void 0,
            name: String(body.name ?? "").trim() || "\u672A\u547D\u540D\u5E94\u7528",
            primaryBundleId: typeof body.primaryBundleId === "string" ? body.primaryBundleId : void 0,
            primaryPackageName: typeof body.primaryPackageName === "string" ? body.primaryPackageName : void 0,
            repoPath: typeof body.repoPath === "string" ? body.repoPath : void 0,
            category: typeof body.category === "string" ? body.category : void 0,
            iconBlobId: body.iconBlobId !== void 0 ? body.iconBlobId : void 0,
            qualifications: body.qualifications
          });
          sendJson(res, 200, {
            ...out,
            snapshot: service.getWorkspaceSnapshot(out.app.id)
          });
          return;
        }
        case "apps/delete": {
          const appId = String(body.appId ?? "").trim();
          if (!appId) throw Object.assign(new Error("\u7F3A\u5C11 appId"), { status: 400 });
          service.db.deleteApp(appId);
          sendJson(res, 200, { snapshot: service.getWorkspaceSnapshot() });
          return;
        }
        case "stores/profile": {
          const appId = String(body.appId ?? "").trim();
          const storeId = String(body.storeId ?? "");
          const profile = service.upsertStoreProfileWithCredential({
            appId,
            storeId,
            enabled: typeof body.enabled === "boolean" ? body.enabled : void 0,
            preferredMode: body.preferredMode,
            remoteAppId: typeof body.remoteAppId === "string" ? body.remoteAppId : void 0,
            credentialSecret: typeof body.credentialSecret === "string" ? body.credentialSecret : void 0,
            consoleUrl: typeof body.consoleUrl === "string" ? body.consoleUrl : void 0
          });
          sendJson(res, 200, {
            profile,
            snapshot: service.getWorkspaceSnapshot(appId, body.releaseId)
          });
          return;
        }
        case "releases/create": {
          const appId = String(body.appId ?? "").trim();
          const versionName = String(body.versionName ?? "1.0.0").trim();
          const buildNumber = Number(body.buildNumber ?? 1) || 1;
          const gitRange = String(body.gitRange ?? "").trim();
          const created = await service.createOrSelectRelease({
            appId,
            versionName,
            buildNumber,
            gitRange
          });
          sendJson(res, 200, {
            ...created,
            snapshot: service.getWorkspaceSnapshot(appId, created.release.id)
          });
          return;
        }
        case "binaries/attach-path": {
          const releaseId = String(body.releaseId ?? "").trim();
          const filePath = String(body.filePath ?? "").trim();
          const storeOverride = typeof body.storeOverride === "string" && body.storeOverride ? body.storeOverride : null;
          const binary = await service.attachBinaryFileToRelease({
            releaseId,
            filePath,
            storeOverride
          });
          const rel = service.db.getRelease(releaseId);
          sendJson(res, 200, {
            binary,
            snapshot: service.getWorkspaceSnapshot(rel?.appId, releaseId)
          });
          return;
        }
        case "binaries/delete": {
          const binaryId = String(body.binaryId ?? "").trim();
          const releaseId = String(body.releaseId ?? "").trim();
          service.db.deleteReleaseBinary(binaryId);
          const rel = service.db.getRelease(releaseId);
          sendJson(res, 200, {
            snapshot: service.getWorkspaceSnapshot(rel?.appId, releaseId)
          });
          return;
        }
        case "ai/generate-copy": {
          const releaseId = String(body.releaseId ?? "").trim();
          const result = await service.generateAndDeriveCopywriting({
            releaseId,
            locales: Array.isArray(body.locales) ? body.locales.map(String) : void 0,
            stores: Array.isArray(body.stores) ? body.stores : void 0,
            productBrief: typeof body.productBrief === "string" ? body.productBrief : void 0,
            highlightFeatures: Array.isArray(body.highlightFeatures) ? body.highlightFeatures.map(String) : void 0,
            runComplianceCheck: body.runComplianceCheck !== false
          });
          sendJson(res, 200, {
            engine: result.engine,
            snapshot: service.getWorkspaceSnapshot(result.release.appId, releaseId)
          });
          return;
        }
        case "ai/compliance": {
          const releaseId = String(body.releaseId ?? "").trim();
          const release = service.db.getRelease(releaseId);
          if (!release) throw Object.assign(new Error("\u7248\u672C\u4E0D\u5B58\u5728"), { status: 404 });
          const app = service.db.getApp(release.appId);
          const qualifications = service.db.getQualifications(app.id);
          const { generateComplianceSummary: generateComplianceSummary2 } = await Promise.resolve().then(() => (init_copywriting(), copywriting_exports));
          const summary = await generateComplianceSummary2(ctx, { app, release, qualifications });
          service.db.updateRelease(releaseId, { complianceSummary: summary });
          sendJson(res, 200, {
            summary,
            snapshot: service.getWorkspaceSnapshot(app.id, releaseId)
          });
          return;
        }
        case "copy/save-master": {
          const releaseId = String(body.releaseId ?? "").trim();
          const locale = String(body.locale ?? "zh-CN").trim();
          service.saveMasterAndReAdapt({
            releaseId,
            locale,
            appTitle: String(body.appTitle ?? ""),
            subtitle: String(body.subtitle ?? ""),
            shortHook: String(body.shortHook ?? ""),
            fullDescription: String(body.fullDescription ?? ""),
            releaseNotes: String(body.releaseNotes ?? ""),
            keywords: Array.isArray(body.keywords) ? body.keywords.map((k) => String(k).trim()).filter(Boolean) : String(body.keywords ?? "").split(/[,，\s]+/).map((k) => k.trim()).filter(Boolean),
            sourceSummary: "\u4EBA\u5DE5\u7F16\u8F91\u6BCD\u7248\u5E76\u81EA\u52A8\u6D3E\u751F\u81F3\u672A\u9501\u5B9A\u6E20\u9053"
          });
          const rel = service.db.getRelease(releaseId);
          sendJson(res, 200, {
            snapshot: service.getWorkspaceSnapshot(rel?.appId, releaseId)
          });
          return;
        }
        case "copy/update-listing": {
          const releaseId = String(body.releaseId ?? "").trim();
          const storeId = String(body.storeId ?? "");
          const locale = String(body.locale ?? "zh-CN").trim();
          service.updateStoreListingManual({
            releaseId,
            storeId,
            locale,
            patch: body.patch ?? {},
            toggleLockField: body.toggleLockField,
            autoLockEditedFields: body.autoLockEditedFields !== false
          });
          const rel = service.db.getRelease(releaseId);
          sendJson(res, 200, {
            snapshot: service.getWorkspaceSnapshot(rel?.appId, releaseId)
          });
          return;
        }
        case "posters/compose": {
          const releaseId = String(body.releaseId ?? "").trim();
          const locale = String(body.locale ?? "zh-CN").trim();
          await service.composeAndRenderPosters({
            releaseId,
            locale,
            rawScreenshotBlobIds: Array.isArray(body.rawScreenshotBlobIds) ? body.rawScreenshotBlobIds.map(String) : void 0,
            slidesOverride: Array.isArray(body.slides) ? body.slides : void 0,
            autoSuggestCopy: body.autoSuggestCopy === true,
            generateFeatureGraphicAi: body.generateFeatureGraphicAi === true,
            featureGraphicPrompt: typeof body.featureGraphicPrompt === "string" ? body.featureGraphicPrompt : void 0
          });
          const rel = service.db.getRelease(releaseId);
          sendJson(res, 200, {
            snapshot: service.getWorkspaceSnapshot(rel?.appId, releaseId)
          });
          return;
        }
        case "posters/save-rendered": {
          const releaseId = String(body.releaseId ?? "").trim();
          const locale = String(body.locale ?? "zh-CN").trim();
          const items = Array.isArray(body.items) ? body.items : [];
          for (const item of items) {
            const m = /^data:image\/png;base64,(.+)$/.exec(item.dataUrl || "");
            if (!m) continue;
            const rawBuf = Buffer.from(m[1], "base64");
            const opaqueBuf = renderSolidOrResizedAssetPng({
              sourceBuf: rawBuf,
              width: item.width,
              height: item.height
            });
            const blob = service.ingestUploadedBuffer(
              opaqueBuf,
              `canvas-${item.slotKind}-${locale}-${item.slideOrder + 1}.png`,
              "image/png"
            );
            service.db.upsertStoreVisual({
              releaseId,
              storeId: "shared",
              locale,
              slotKind: item.slotKind,
              slideOrder: item.slideOrder,
              blobId: blob.id,
              width: item.width,
              height: item.height
            });
          }
          const rel = service.db.getRelease(releaseId);
          sendJson(res, 200, {
            saved: items.length,
            snapshot: service.getWorkspaceSnapshot(rel?.appId, releaseId)
          });
          return;
        }
        case "ai/generate-image": {
          const blob = await service.generateAiImageAsset({
            prompt: String(body.prompt ?? "").trim(),
            targetKind: body.targetKind ?? "feature_graphic",
            releaseId: typeof body.releaseId === "string" ? body.releaseId : void 0,
            locale: typeof body.locale === "string" ? body.locale : void 0,
            slideIndex: typeof body.slideIndex === "number" ? body.slideIndex : void 0
          });
          const rel = typeof body.releaseId === "string" ? service.db.getRelease(body.releaseId) : null;
          sendJson(res, 200, {
            blob,
            snapshot: service.getWorkspaceSnapshot(rel?.appId, rel?.id)
          });
          return;
        }
        case "delivery/export": {
          const releaseId = String(body.releaseId ?? "").trim();
          const result = service.exportBundles({
            releaseId,
            stores: Array.isArray(body.stores) ? body.stores : void 0,
            outputDir: typeof body.outputDir === "string" ? body.outputDir : void 0,
            copyBinaries: body.copyBinaries === true
          });
          const rel = service.db.getRelease(releaseId);
          sendJson(res, 200, {
            exportResult: result,
            snapshot: service.getWorkspaceSnapshot(rel?.appId, releaseId)
          });
          return;
        }
        case "delivery/reveal": {
          const releaseId = String(body.releaseId ?? "").trim();
          const storeId = typeof body.storeId === "string" ? body.storeId : "";
          const subs = service.db.listStoreSubmissions(releaseId);
          const targetPath = storeId ? subs.find((s) => s.storeId === storeId)?.exportPath : subs.find((s) => s.exportPath)?.exportPath || service.getSettings().exportRootDir;
          if (!targetPath || !existsSync2(targetPath)) {
            throw Object.assign(new Error("\u5C1A\u672A\u5BFC\u51FA\u8BE5\u76EE\u5F55\u6216\u76EE\u5F55\u5DF2\u88AB\u6E05\u7406"), { status: 400 });
          }
          const cmd = process.platform === "darwin" ? "open" : process.platform === "win32" ? "explorer" : "xdg-open";
          execFile(cmd, [targetPath], () => {
          });
          sendJson(res, 200, { opened: targetPath });
          return;
        }
        case "delivery/push": {
          const releaseId = String(body.releaseId ?? "").trim();
          const action = String(body.action ?? "upload_draft");
          const out = await service.pushToStores({
            releaseId,
            stores: Array.isArray(body.stores) ? body.stores : void 0,
            action,
            deliveryModeOverride: body.deliveryMode,
            rolloutStrategy: body.rolloutStrategy
          });
          const rel = service.db.getRelease(releaseId);
          sendJson(res, 200, {
            ...out,
            snapshot: service.getWorkspaceSnapshot(rel?.appId, releaseId)
          });
          return;
        }
        case "delivery/browser-assist": {
          const releaseId = String(body.releaseId ?? "").trim();
          const storeId = String(body.storeId ?? "");
          const out = await service.runBrowserAssist({
            releaseId,
            storeId,
            locale: typeof body.locale === "string" ? body.locale : void 0
          });
          const rel = service.db.getRelease(releaseId);
          sendJson(res, 200, {
            ...out,
            snapshot: service.getWorkspaceSnapshot(rel?.appId, releaseId)
          });
          return;
        }
        case "delivery/update-status": {
          const releaseId = String(body.releaseId ?? "").trim();
          const storeId = String(body.storeId ?? "");
          service.updateSubmissionStatusManual({
            releaseId,
            storeId,
            remoteStatus: body.remoteStatus,
            rejectionReason: typeof body.rejectionReason === "string" ? body.rejectionReason : void 0,
            deliveryMode: body.deliveryMode,
            rolloutStrategy: body.rolloutStrategy
          });
          const rel = service.db.getRelease(releaseId);
          sendJson(res, 200, {
            snapshot: service.getWorkspaceSnapshot(rel?.appId, releaseId)
          });
          return;
        }
        case "delivery/diagnose-rejection": {
          const releaseId = String(body.releaseId ?? "").trim();
          const storeId = String(body.storeId ?? "");
          const rejectionReason = String(body.rejectionReason ?? "").trim();
          const out = await service.diagnoseAndSaveRejection({
            releaseId,
            storeId,
            rejectionReason,
            locale: typeof body.locale === "string" ? body.locale : void 0,
            applySuggestedPatch: body.applySuggestedPatch === true
          });
          const rel = service.db.getRelease(releaseId);
          sendJson(res, 200, {
            ...out,
            snapshot: service.getWorkspaceSnapshot(rel?.appId, releaseId)
          });
          return;
        }
        case "settings/update": {
          const settings = service.updateSettings(body);
          sendJson(res, 200, { settings });
          return;
        }
        default:
          sendJson(res, 404, { error: `\u672A\u77E5\u7684 AppKernia Launch \u63A5\u53E3: ${subPath}` });
      }
    } catch (err) {
      if (res.headersSent) {
        res.end();
        return;
      }
      const status = err && typeof err === "object" && typeof err.status === "number" ? err.status : 500;
      const message = err instanceof Error ? err.message : String(err);
      sendJson(res, status, { error: message });
    }
  };
}

// src/host/service.ts
init_copywriting();
init_llm();
import { randomUUID as randomUUID4 } from "node:crypto";
import { existsSync as existsSync10, mkdirSync as mkdirSync7, readFileSync as readFileSync8 } from "node:fs";
import { homedir as homedir2 } from "node:os";
import { join as join8, resolve as resolve4 } from "node:path";

// src/host/db/blobs.ts
import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, createReadStream as createReadStream2, existsSync as existsSync3, mkdirSync, readFileSync as readFileSync3, statSync as statSync3, writeFileSync as writeFileSync2 } from "node:fs";
import { basename, extname, join as join3, resolve as resolve2 } from "node:path";
function inspectImageBuffer(buf) {
  if (buf.length >= 29 && buf[0] === 137 && buf[1] === 80 && buf[2] === 78 && buf[3] === 71) {
    const width = buf.readUInt32BE(16);
    const height = buf.readUInt32BE(20);
    const colorType = buf[25];
    let hasAlpha = colorType === 4 || colorType === 6;
    if (!hasAlpha) {
      let offset = 8;
      while (offset + 8 <= buf.length) {
        const len = buf.readUInt32BE(offset);
        const type = buf.toString("ascii", offset + 4, offset + 8);
        if (type === "tRNS") {
          hasAlpha = true;
          break;
        }
        if (type === "IDAT" || type === "IEND") break;
        offset += 12 + len;
      }
    }
    return { width, height, hasAlpha, mimeType: "image/png", ext: ".png" };
  }
  if (buf.length >= 4 && buf[0] === 255 && buf[1] === 216) {
    let offset = 2;
    while (offset + 9 < buf.length) {
      if (buf[offset] !== 255) {
        offset++;
        continue;
      }
      const marker = buf[offset + 1];
      if (marker === 255) {
        offset++;
        continue;
      }
      if (marker === 216 || marker === 217) {
        offset += 2;
        continue;
      }
      const segLen = buf.readUInt16BE(offset + 2);
      if (segLen < 2) break;
      if (marker >= 192 && marker <= 195 || marker >= 197 && marker <= 199 || marker >= 201 && marker <= 203 || marker >= 205 && marker <= 207) {
        const height = buf.readUInt16BE(offset + 5);
        const width = buf.readUInt16BE(offset + 7);
        return { width, height, hasAlpha: false, mimeType: "image/jpeg", ext: ".jpg" };
      }
      offset += 2 + segLen;
    }
  }
  if (buf.length >= 30 && buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") {
    const chunk = buf.toString("ascii", 12, 16);
    if (chunk === "VP8X" && buf.length >= 30) {
      const flags = buf[20];
      const hasAlpha = Boolean(flags & 16);
      const width = 1 + buf.readUIntLE(24, 3);
      const height = 1 + buf.readUIntLE(27, 3);
      return { width, height, hasAlpha, mimeType: "image/webp", ext: ".webp" };
    }
    if (chunk === "VP8 " && buf.length >= 30) {
      const width = buf.readUInt16LE(26) & 16383;
      const height = buf.readUInt16LE(28) & 16383;
      return { width, height, hasAlpha: false, mimeType: "image/webp", ext: ".webp" };
    }
    if (chunk === "VP8L" && buf.length >= 25) {
      const b0 = buf[21];
      const b1 = buf[22];
      const b2 = buf[23];
      const b3 = buf[24];
      const width = 1 + ((b1 & 63) << 8 | b0);
      const height = 1 + ((b3 & 15) << 10 | b2 << 2 | (b1 & 192) >> 6);
      const hasAlpha = Boolean(b3 & 16);
      return { width, height, hasAlpha, mimeType: "image/webp", ext: ".webp" };
    }
  }
  return null;
}
function guessMimeByExt(ext) {
  switch (ext.toLowerCase()) {
    case ".png":
      return "image/png";
    case ".jpg":
    case ".jpeg":
      return "image/jpeg";
    case ".webp":
      return "image/webp";
    case ".pdf":
      return "application/pdf";
    case ".ipa":
      return "application/octet-stream";
    case ".apk":
      return "application/vnd.android.package-archive";
    case ".aab":
      return "application/x-authorware-bin";
    case ".app":
    case ".hap":
      return "application/octet-stream";
    default:
      return "application/octet-stream";
  }
}
async function sha256File(filePath) {
  const hash = createHash("sha256");
  await new Promise((resolvePromise, rejectPromise) => {
    const stream = createReadStream2(filePath);
    stream.on("data", (chunk) => hash.update(chunk));
    stream.on("end", () => resolvePromise());
    stream.on("error", rejectPromise);
  });
  return hash.digest("hex");
}
var ContentAddressedBlobStore = class {
  blobsDir;
  constructor(dataDir) {
    this.blobsDir = join3(dataDir, "blobs");
    mkdirSync(this.blobsDir, { recursive: true });
  }
  ingestBuffer(buffer, originalName, mimeOverride) {
    const sha256 = createHash("sha256").update(buffer).digest("hex");
    const img = inspectImageBuffer(buffer);
    const rawExt = extname(originalName).toLowerCase();
    const ext = img?.ext ?? (rawExt || ".bin");
    const mimeType = mimeOverride ?? img?.mimeType ?? guessMimeByExt(ext);
    const subDir = join3(this.blobsDir, sha256.slice(0, 2));
    mkdirSync(subDir, { recursive: true });
    const destPath = join3(subDir, `${sha256}${ext}`);
    if (!existsSync3(destPath)) {
      writeFileSync2(destPath, buffer);
    }
    return {
      id: `blob_${sha256.slice(0, 20)}`,
      sha256,
      mimeType,
      ext,
      byteSize: buffer.length,
      width: img?.width ?? null,
      height: img?.height ?? null,
      hasAlpha: img?.hasAlpha ?? null,
      storageKind: "managed",
      filePath: destPath,
      originalName: basename(originalName || `${randomUUID()}${ext}`)
    };
  }
  async ingestFile(sourcePath, mode) {
    const absPath = resolve2(sourcePath);
    const stat = statSync3(absPath);
    if (!stat.isFile()) {
      throw new Error(`\u4E0D\u662F\u6709\u6548\u7684\u6587\u4EF6\u8DEF\u5F84: ${absPath}`);
    }
    const sha256 = await sha256File(absPath);
    const rawExt = extname(absPath).toLowerCase() || ".bin";
    let img = null;
    if ([".png", ".jpg", ".jpeg", ".webp"].includes(rawExt) && stat.size <= 5e7) {
      img = inspectImageBuffer(readFileSync3(absPath));
    }
    const ext = img?.ext ?? rawExt;
    const mimeType = img?.mimeType ?? guessMimeByExt(ext);
    let storedPath = absPath;
    if (mode === "managed") {
      const subDir = join3(this.blobsDir, sha256.slice(0, 2));
      mkdirSync(subDir, { recursive: true });
      storedPath = join3(subDir, `${sha256}${ext}`);
      if (!existsSync3(storedPath)) {
        copyFileSync(absPath, storedPath);
      }
    }
    return {
      id: mode === "managed" ? `blob_${sha256.slice(0, 20)}` : `ref_${sha256.slice(0, 20)}`,
      sha256,
      mimeType,
      ext,
      byteSize: stat.size,
      width: img?.width ?? null,
      height: img?.height ?? null,
      hasAlpha: img?.hasAlpha ?? null,
      storageKind: mode,
      filePath: storedPath,
      originalName: basename(absPath)
    };
  }
};

// src/host/db/database.ts
import { randomUUID as randomUUID2 } from "node:crypto";
import { mkdirSync as mkdirSync2 } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";
function parseJson(raw, fallback) {
  if (typeof raw !== "string" || !raw) return fallback;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}
var LaunchDatabase = class {
  db;
  constructor(dbPath) {
    mkdirSync2(dirname(dbPath), { recursive: true });
    this.db = new DatabaseSync(dbPath);
    this.db.exec("PRAGMA journal_mode = WAL;");
    this.db.exec("PRAGMA synchronous = NORMAL;");
    this.db.exec("PRAGMA foreign_keys = ON;");
    this.migrate();
  }
  close() {
    try {
      this.db.close();
    } catch {
    }
  }
  migrate() {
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
    `);
  }
  // --- KV settings ---
  getKv(key, fallback) {
    const row = this.db.prepare("SELECT value_json FROM plugin_kv WHERE key = ?").get(key);
    if (!row) return fallback;
    return parseJson(row.value_json, fallback);
  }
  setKv(key, value) {
    const now = (/* @__PURE__ */ new Date()).toISOString();
    this.db.prepare(
      `INSERT INTO plugin_kv (key, value_json, updated_at)
         VALUES (?, ?, ?)
         ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at`
    ).run(key, JSON.stringify(value), now);
  }
  // --- Blobs ---
  upsertBlob(input) {
    const now = (/* @__PURE__ */ new Date()).toISOString();
    this.db.prepare(
      `INSERT INTO media_blobs (
          id, sha256, mime_type, ext, byte_size, width, height, has_alpha,
          storage_kind, file_path, original_name, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          file_path = excluded.file_path,
          original_name = excluded.original_name`
    ).run(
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
      now
    );
    return this.getBlob(input.id);
  }
  getBlob(id) {
    if (!id) return null;
    const row = this.db.prepare("SELECT * FROM media_blobs WHERE id = ?").get(id);
    if (!row) return null;
    return {
      id: String(row.id),
      sha256: String(row.sha256),
      mimeType: String(row.mime_type),
      ext: String(row.ext),
      byteSize: Number(row.byte_size),
      width: row.width === null ? null : Number(row.width),
      height: row.height === null ? null : Number(row.height),
      hasAlpha: row.has_alpha === null ? null : Number(row.has_alpha) === 1,
      storageKind: row.storage_kind,
      filePath: String(row.file_path),
      originalName: String(row.original_name),
      createdAt: String(row.created_at)
    };
  }
  listBlobsForRelease(releaseId) {
    const rows = this.db.prepare(
      `SELECT DISTINCT b.* FROM media_blobs b
         WHERE b.id IN (
           SELECT blob_id FROM release_binaries WHERE release_id = ?
           UNION
           SELECT icon_blob_id FROM release_binaries WHERE release_id = ? AND icon_blob_id IS NOT NULL
           UNION
           SELECT blob_id FROM store_visuals WHERE release_id = ?
           UNION
           SELECT feature_graphic_bg_blob_id FROM poster_projects WHERE release_id = ? AND feature_graphic_bg_blob_id IS NOT NULL
         )`
    ).all(releaseId, releaseId, releaseId, releaseId);
    return rows.map((r) => this.getBlob(String(r.id))).filter(Boolean);
  }
  // --- Apps & Qualifications ---
  listApps() {
    const rows = this.db.prepare("SELECT * FROM apps ORDER BY updated_at DESC").all();
    return rows.map((r) => this.mapApp(r));
  }
  getApp(id) {
    const row = this.db.prepare("SELECT * FROM apps WHERE id = ?").get(id);
    return row ? this.mapApp(row) : null;
  }
  mapApp(row) {
    return {
      id: String(row.id),
      name: String(row.name),
      primaryBundleId: String(row.primary_bundle_id ?? ""),
      primaryPackageName: String(row.primary_package_name ?? ""),
      repoPath: String(row.repo_path ?? ""),
      category: String(row.category ?? "Productivity"),
      iconBlobId: row.icon_blob_id ? String(row.icon_blob_id) : null,
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at)
    };
  }
  upsertApp(input) {
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const existing = input.id ? this.getApp(input.id) : null;
    const id = existing?.id ?? input.id ?? `app_${randomUUID2().slice(0, 8)}`;
    if (existing) {
      this.db.prepare(
        `UPDATE apps SET
            name = ?,
            primary_bundle_id = ?,
            primary_package_name = ?,
            repo_path = ?,
            category = ?,
            icon_blob_id = ?,
            updated_at = ?
           WHERE id = ?`
      ).run(
        input.name.trim() || existing.name,
        input.primaryBundleId ?? existing.primaryBundleId,
        input.primaryPackageName ?? existing.primaryPackageName,
        input.repoPath ?? existing.repoPath,
        input.category ?? existing.category,
        input.iconBlobId !== void 0 ? input.iconBlobId : existing.iconBlobId,
        now,
        id
      );
    } else {
      this.db.prepare(
        `INSERT INTO apps (
            id, name, primary_bundle_id, primary_package_name, repo_path, category, icon_blob_id, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        id,
        input.name.trim(),
        input.primaryBundleId ?? "",
        input.primaryPackageName ?? "",
        input.repoPath ?? "",
        input.category ?? "Productivity",
        input.iconBlobId ?? null,
        now,
        now
      );
      this.db.prepare(
        `INSERT OR IGNORE INTO app_qualifications (app_id, updated_at) VALUES (?, ?)`
      ).run(id, now);
    }
    return this.getApp(id);
  }
  deleteApp(appId) {
    this.db.prepare("DELETE FROM apps WHERE id = ?").run(appId);
  }
  getQualifications(appId) {
    const row = this.db.prepare("SELECT * FROM app_qualifications WHERE app_id = ?").get(appId);
    if (!row) {
      return {
        appId,
        icpFilingNo: "",
        copyrightBlobId: null,
        licenseBlobIds: [],
        privacyPolicyUrl: "",
        supportUrl: "",
        marketingUrl: "",
        testAccount: "",
        hasTestPassword: false,
        extraNotes: "",
        updatedAt: (/* @__PURE__ */ new Date()).toISOString()
      };
    }
    return {
      appId,
      icpFilingNo: String(row.icp_filing_no ?? ""),
      copyrightBlobId: row.copyright_blob_id ? String(row.copyright_blob_id) : null,
      licenseBlobIds: parseJson(row.license_blob_ids_json, []),
      privacyPolicyUrl: String(row.privacy_policy_url ?? ""),
      supportUrl: String(row.support_url ?? ""),
      marketingUrl: String(row.marketing_url ?? ""),
      testAccount: String(row.test_account ?? ""),
      hasTestPassword: Boolean(row.test_password_ref),
      extraNotes: String(row.extra_notes ?? ""),
      updatedAt: String(row.updated_at)
    };
  }
  getQualificationPasswordRef(appId) {
    const row = this.db.prepare("SELECT test_password_ref FROM app_qualifications WHERE app_id = ?").get(appId);
    return row?.test_password_ref ?? null;
  }
  upsertQualifications(appId, patch) {
    const current = this.getQualifications(appId);
    const currentRef = this.getQualificationPasswordRef(appId);
    const now = (/* @__PURE__ */ new Date()).toISOString();
    this.db.prepare(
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
          updated_at = excluded.updated_at`
    ).run(
      appId,
      patch.icpFilingNo ?? current.icpFilingNo,
      patch.copyrightBlobId !== void 0 ? patch.copyrightBlobId : current.copyrightBlobId,
      JSON.stringify(patch.licenseBlobIds ?? current.licenseBlobIds),
      patch.privacyPolicyUrl ?? current.privacyPolicyUrl,
      patch.supportUrl ?? current.supportUrl,
      patch.marketingUrl ?? current.marketingUrl,
      patch.testAccount ?? current.testAccount,
      patch.testPasswordRef !== void 0 ? patch.testPasswordRef : currentRef,
      patch.extraNotes ?? current.extraNotes,
      now
    );
    return this.getQualifications(appId);
  }
  // --- Store Profiles ---
  listStoreProfiles(appId) {
    const rows = this.db.prepare("SELECT * FROM store_profiles WHERE app_id = ? ORDER BY store_id ASC").all(appId);
    return rows.map((r) => ({
      id: String(r.id),
      appId: String(r.app_id),
      storeId: r.store_id,
      enabled: Number(r.enabled) === 1,
      preferredMode: r.preferred_mode,
      remoteAppId: String(r.remote_app_id ?? ""),
      credentialRef: r.credential_ref ? String(r.credential_ref) : null,
      credentialMasked: String(r.credential_masked ?? ""),
      consoleUrl: String(r.console_url ?? ""),
      updatedAt: String(r.updated_at)
    }));
  }
  upsertStoreProfile(input) {
    const existing = this.listStoreProfiles(input.appId).find((p) => p.storeId === input.storeId);
    const id = existing?.id ?? `sp_${randomUUID2().slice(0, 8)}`;
    const now = (/* @__PURE__ */ new Date()).toISOString();
    this.db.prepare(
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
          updated_at = excluded.updated_at`
    ).run(
      id,
      input.appId,
      input.storeId,
      input.enabled ?? existing?.enabled ?? true ? 1 : 0,
      input.preferredMode ?? existing?.preferredMode ?? "export",
      input.remoteAppId ?? existing?.remoteAppId ?? "",
      input.credentialRef !== void 0 ? input.credentialRef : existing?.credentialRef ?? null,
      input.credentialMasked !== void 0 ? input.credentialMasked : existing?.credentialMasked ?? "",
      input.consoleUrl ?? existing?.consoleUrl ?? "",
      now
    );
    return this.listStoreProfiles(input.appId).find((p) => p.storeId === input.storeId);
  }
  // --- Releases & Binaries ---
  listReleases(appId) {
    const rows = this.db.prepare("SELECT * FROM releases WHERE app_id = ? ORDER BY created_at DESC").all(appId);
    return rows.map((r) => this.mapRelease(r));
  }
  getRelease(releaseId) {
    const row = this.db.prepare("SELECT * FROM releases WHERE id = ?").get(releaseId);
    return row ? this.mapRelease(row) : null;
  }
  mapRelease(row) {
    return {
      id: String(row.id),
      appId: String(row.app_id),
      versionName: String(row.version_name),
      buildNumber: Number(row.build_number),
      gitRange: String(row.git_range ?? ""),
      parsedPermissions: parseJson(row.parsed_permissions_json, []),
      complianceSummary: parseJson(row.compliance_summary_json, null),
      status: row.status,
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at)
    };
  }
  createRelease(input) {
    const id = `rel_${randomUUID2().slice(0, 8)}`;
    const now = (/* @__PURE__ */ new Date()).toISOString();
    this.db.prepare(
      `INSERT INTO releases (
          id, app_id, version_name, build_number, git_range, parsed_permissions_json, compliance_summary_json, status, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, '[]', NULL, 'draft', ?, ?)`
    ).run(id, input.appId, input.versionName.trim(), input.buildNumber ?? 1, input.gitRange ?? "", now, now);
    this.db.prepare("UPDATE apps SET updated_at = ? WHERE id = ?").run(now, input.appId);
    return this.getRelease(id);
  }
  updateRelease(releaseId, patch) {
    const cur = this.getRelease(releaseId);
    if (!cur) throw new Error(`\u53D1\u5E03\u7248\u672C\u4E0D\u5B58\u5728: ${releaseId}`);
    const now = (/* @__PURE__ */ new Date()).toISOString();
    this.db.prepare(
      `UPDATE releases SET
          version_name = ?,
          build_number = ?,
          git_range = ?,
          parsed_permissions_json = ?,
          compliance_summary_json = ?,
          status = ?,
          updated_at = ?
         WHERE id = ?`
    ).run(
      patch.versionName ?? cur.versionName,
      patch.buildNumber ?? cur.buildNumber,
      patch.gitRange ?? cur.gitRange,
      JSON.stringify(patch.parsedPermissions ?? cur.parsedPermissions),
      patch.complianceSummary !== void 0 ? patch.complianceSummary ? JSON.stringify(patch.complianceSummary) : null : cur.complianceSummary ? JSON.stringify(cur.complianceSummary) : null,
      patch.status ?? cur.status,
      now,
      releaseId
    );
    return this.getRelease(releaseId);
  }
  listReleaseBinaries(releaseId) {
    const rows = this.db.prepare("SELECT * FROM release_binaries WHERE release_id = ? ORDER BY created_at ASC").all(releaseId);
    return rows.map((r) => ({
      id: String(r.id),
      releaseId: String(r.release_id),
      platform: r.platform,
      storeOverride: r.store_override ? String(r.store_override) : null,
      blobId: String(r.blob_id),
      packageIdentifier: String(r.package_identifier ?? ""),
      versionName: String(r.version_name ?? ""),
      versionCode: String(r.version_code ?? ""),
      minSdk: String(r.min_sdk ?? ""),
      iconBlobId: r.icon_blob_id ? String(r.icon_blob_id) : null,
      metadata: parseJson(r.metadata_json, { permissions: [] }),
      createdAt: String(r.created_at)
    }));
  }
  upsertReleaseBinary(input) {
    const existing = this.listReleaseBinaries(input.releaseId).find(
      (b) => b.platform === input.platform && b.storeOverride === input.storeOverride
    );
    const id = existing?.id ?? `bin_${randomUUID2().slice(0, 8)}`;
    const now = (/* @__PURE__ */ new Date()).toISOString();
    if (existing) {
      this.db.prepare("DELETE FROM release_binaries WHERE id = ?").run(existing.id);
    }
    this.db.prepare(
      `INSERT INTO release_binaries (
          id, release_id, platform, store_override, blob_id, package_identifier,
          version_name, version_code, min_sdk, icon_blob_id, metadata_json, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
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
      now
    );
    return this.listReleaseBinaries(input.releaseId).find((b) => b.id === id);
  }
  deleteReleaseBinary(binaryId) {
    this.db.prepare("DELETE FROM release_binaries WHERE id = ?").run(binaryId);
  }
  // --- Master Copywriting & Store Listings ---
  listMasterCopywriting(releaseId) {
    const rows = this.db.prepare("SELECT * FROM master_copywriting WHERE release_id = ? ORDER BY locale ASC").all(releaseId);
    return rows.map((r) => ({
      id: String(r.id),
      releaseId: String(r.release_id),
      locale: String(r.locale),
      appTitle: String(r.app_title ?? ""),
      subtitle: String(r.subtitle ?? ""),
      shortHook: String(r.short_hook ?? ""),
      fullDescription: String(r.full_description ?? ""),
      releaseNotes: String(r.release_notes ?? ""),
      keywords: parseJson(r.keywords_json, []),
      sourceSummary: String(r.source_summary ?? ""),
      updatedAt: String(r.updated_at)
    }));
  }
  upsertMasterCopywriting(input) {
    const existing = this.listMasterCopywriting(input.releaseId).find((m) => m.locale === input.locale);
    const id = existing?.id ?? `mc_${randomUUID2().slice(0, 8)}`;
    const now = (/* @__PURE__ */ new Date()).toISOString();
    this.db.prepare(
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
          updated_at = excluded.updated_at`
    ).run(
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
      now
    );
    return this.listMasterCopywriting(input.releaseId).find((m) => m.locale === input.locale);
  }
  listStoreListings(releaseId) {
    const rows = this.db.prepare("SELECT * FROM store_listings WHERE release_id = ? ORDER BY store_id ASC, locale ASC").all(releaseId);
    return rows.map((r) => ({
      id: String(r.id),
      releaseId: String(r.release_id),
      storeId: r.store_id,
      locale: String(r.locale),
      appTitle: String(r.app_title ?? ""),
      subtitleOrShortDesc: String(r.subtitle_or_short_desc ?? ""),
      promotionalText: String(r.promotional_text ?? ""),
      fullDescription: String(r.full_description ?? ""),
      releaseNotes: String(r.release_notes ?? ""),
      keywords: String(r.keywords ?? ""),
      reviewNotes: String(r.review_notes ?? ""),
      lockedFields: parseJson(r.locked_fields_json, []),
      validationWarnings: parseJson(r.validation_warnings_json, []),
      updatedAt: String(r.updated_at)
    }));
  }
  upsertStoreListing(input) {
    const existing = this.listStoreListings(input.releaseId).find(
      (l) => l.storeId === input.storeId && l.locale === input.locale
    );
    const id = existing?.id ?? `sl_${randomUUID2().slice(0, 8)}`;
    const now = (/* @__PURE__ */ new Date()).toISOString();
    this.db.prepare(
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
          updated_at = excluded.updated_at`
    ).run(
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
      now
    );
    return this.listStoreListings(input.releaseId).find(
      (l) => l.storeId === input.storeId && l.locale === input.locale
    );
  }
  // --- Poster Projects & Store Visuals ---
  listPosterProjects(releaseId) {
    const rows = this.db.prepare("SELECT * FROM poster_projects WHERE release_id = ? ORDER BY locale ASC").all(releaseId);
    return rows.map((r) => ({
      id: String(r.id),
      releaseId: String(r.release_id),
      locale: String(r.locale),
      slides: parseJson(r.slides_json, []),
      featureGraphicPrompt: String(r.feature_graphic_prompt ?? ""),
      featureGraphicTitle: String(r.feature_graphic_title ?? ""),
      featureGraphicSubtitle: String(r.feature_graphic_subtitle ?? ""),
      featureGraphicBgBlobId: r.feature_graphic_bg_blob_id ? String(r.feature_graphic_bg_blob_id) : null,
      updatedAt: String(r.updated_at)
    }));
  }
  upsertPosterProject(input) {
    const existing = this.listPosterProjects(input.releaseId).find((p) => p.locale === input.locale);
    const id = existing?.id ?? `pp_${randomUUID2().slice(0, 8)}`;
    const now = (/* @__PURE__ */ new Date()).toISOString();
    this.db.prepare(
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
          updated_at = excluded.updated_at`
    ).run(
      id,
      input.releaseId,
      input.locale,
      JSON.stringify(input.slides),
      input.featureGraphicPrompt,
      input.featureGraphicTitle,
      input.featureGraphicSubtitle,
      input.featureGraphicBgBlobId,
      now
    );
    return this.listPosterProjects(input.releaseId).find((p) => p.locale === input.locale);
  }
  listStoreVisuals(releaseId) {
    const rows = this.db.prepare(
      "SELECT * FROM store_visuals WHERE release_id = ? ORDER BY locale ASC, slot_kind ASC, slide_order ASC"
    ).all(releaseId);
    return rows.map((r) => ({
      id: String(r.id),
      releaseId: String(r.release_id),
      storeId: r.store_id,
      locale: String(r.locale),
      slotKind: r.slot_kind,
      slideOrder: Number(r.slide_order),
      blobId: String(r.blob_id),
      width: Number(r.width),
      height: Number(r.height),
      createdAt: String(r.created_at)
    }));
  }
  upsertStoreVisual(input) {
    const existing = this.listStoreVisuals(input.releaseId).find(
      (v) => v.storeId === input.storeId && v.locale === input.locale && v.slotKind === input.slotKind && v.slideOrder === input.slideOrder
    );
    const id = existing?.id ?? `vis_${randomUUID2().slice(0, 8)}`;
    const now = (/* @__PURE__ */ new Date()).toISOString();
    this.db.prepare(
      `INSERT INTO store_visuals (
          id, release_id, store_id, locale, slot_kind, slide_order, blob_id, width, height, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(release_id, store_id, locale, slot_kind, slide_order) DO UPDATE SET
          blob_id = excluded.blob_id,
          width = excluded.width,
          height = excluded.height,
          created_at = excluded.created_at`
    ).run(
      id,
      input.releaseId,
      input.storeId,
      input.locale,
      input.slotKind,
      input.slideOrder,
      input.blobId,
      input.width,
      input.height,
      now
    );
    return this.listStoreVisuals(input.releaseId).find(
      (v) => v.storeId === input.storeId && v.locale === input.locale && v.slotKind === input.slotKind && v.slideOrder === input.slideOrder
    );
  }
  deleteStoreVisualsBySlot(releaseId, locale, slotKind) {
    this.db.prepare("DELETE FROM store_visuals WHERE release_id = ? AND locale = ? AND slot_kind = ?").run(releaseId, locale, slotKind);
  }
  // --- Submissions ---
  listStoreSubmissions(releaseId) {
    const rows = this.db.prepare("SELECT * FROM store_submissions WHERE release_id = ? ORDER BY store_id ASC").all(releaseId);
    return rows.map((r) => ({
      id: String(r.id),
      releaseId: String(r.release_id),
      storeId: r.store_id,
      deliveryMode: r.delivery_mode,
      rolloutStrategy: parseJson(r.rollout_strategy_json, {
        mode: "immediate",
        rolloutPercent: 100
      }),
      remoteStatus: r.remote_status,
      remoteSubmissionId: String(r.remote_submission_id ?? ""),
      rejectionReason: String(r.rejection_reason ?? ""),
      aiDiagnosis: parseJson(r.ai_diagnosis_json, null),
      exportPath: String(r.export_path ?? ""),
      logs: parseJson(r.logs_json, []),
      lastSyncedAt: r.last_synced_at ? String(r.last_synced_at) : null,
      updatedAt: String(r.updated_at)
    }));
  }
  upsertStoreSubmission(input) {
    const existing = this.listStoreSubmissions(input.releaseId).find(
      (s) => s.storeId === input.storeId
    );
    const id = existing?.id ?? `sub_${randomUUID2().slice(0, 8)}`;
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const logs = [...existing?.logs ?? []];
    if (input.appendLog) {
      logs.push({ at: now, ...input.appendLog });
    }
    const trimmedLogs = logs.slice(-80);
    const diagnosis = input.aiDiagnosis !== void 0 ? input.aiDiagnosis : existing?.aiDiagnosis ?? null;
    this.db.prepare(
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
          updated_at = excluded.updated_at`
    ).run(
      id,
      input.releaseId,
      input.storeId,
      input.deliveryMode ?? existing?.deliveryMode ?? "export",
      JSON.stringify(
        input.rolloutStrategy ?? existing?.rolloutStrategy ?? { mode: "immediate", rolloutPercent: 100 }
      ),
      input.remoteStatus ?? existing?.remoteStatus ?? "not_submitted",
      input.remoteSubmissionId ?? existing?.remoteSubmissionId ?? "",
      input.rejectionReason ?? existing?.rejectionReason ?? "",
      diagnosis ? JSON.stringify(diagnosis) : null,
      input.exportPath ?? existing?.exportPath ?? "",
      JSON.stringify(trimmedLogs),
      input.syncedNow ? now : existing?.lastSyncedAt ?? null,
      now
    );
    return this.listStoreSubmissions(input.releaseId).find((s) => s.storeId === input.storeId);
  }
};

// src/host/parsers/inspector.ts
import { extname as extname2 } from "node:path";

// src/host/parsers/axml.ts
function parseAndroidBinaryXml(buf) {
  const result = {
    packageName: "",
    versionCode: "",
    versionName: "",
    minSdkVersion: "",
    targetSdkVersion: "",
    appLabel: "",
    permissions: []
  };
  if (buf.length < 16) return result;
  const magic = buf.readUInt32LE(0);
  if (magic !== 524291) {
    const text = buf.toString("utf8");
    if (text.includes("<manifest")) return parsePlainAndroidManifestXml(text);
    return result;
  }
  let strings = [];
  let pos = 8;
  while (pos + 8 <= buf.length) {
    const chunkType = buf.readUInt16LE(pos);
    const headerSize = buf.readUInt16LE(pos + 2);
    const chunkSize = buf.readUInt32LE(pos + 4);
    if (chunkSize < 8 || pos + chunkSize > buf.length) break;
    if (chunkType === 1) {
      strings = decodeStringPool(buf.subarray(pos, pos + chunkSize));
    } else if (chunkType === 258) {
      const nameIdx = buf.readInt32LE(pos + 20);
      const tagName = strings[nameIdx] ?? "";
      const attrStart = pos + 16 + buf.readUInt16LE(pos + 24);
      const attrSize = buf.readUInt16LE(pos + 26);
      const attrCount = buf.readUInt16LE(pos + 28);
      const attrs = {};
      for (let i = 0; i < attrCount; i++) {
        const aPos = attrStart + i * (attrSize || 20);
        if (aPos + 20 > pos + chunkSize) break;
        const attrNameIdx = buf.readInt32LE(aPos + 4);
        const rawValIdx = buf.readInt32LE(aPos + 8);
        const dataType = buf[aPos + 15];
        const dataVal = buf.readUInt32LE(aPos + 16);
        const attrName = strings[attrNameIdx] ?? "";
        let val = "";
        if (rawValIdx >= 0 && strings[rawValIdx] !== void 0) {
          val = strings[rawValIdx];
        } else if (dataType === 3 && strings[dataVal] !== void 0) {
          val = strings[dataVal];
        } else if (dataType === 16 || dataType === 17) {
          val = String(dataVal);
        } else if (dataType === 18) {
          val = dataVal !== 0 ? "true" : "false";
        }
        if (attrName) attrs[attrName] = val;
      }
      if (tagName === "manifest") {
        result.packageName = attrs.package || result.packageName;
        result.versionCode = attrs.versionCode || result.versionCode;
        result.versionName = attrs.versionName || result.versionName;
      } else if (tagName === "uses-sdk") {
        result.minSdkVersion = attrs.minSdkVersion || result.minSdkVersion;
        result.targetSdkVersion = attrs.targetSdkVersion || result.targetSdkVersion;
      } else if (tagName === "uses-permission" || tagName === "uses-permission-sdk-23") {
        if (attrs.name && !result.permissions.includes(attrs.name)) {
          result.permissions.push(attrs.name);
        }
      } else if (tagName === "application" && attrs.label && !attrs.label.startsWith("@")) {
        result.appLabel = attrs.label;
      }
    }
    pos += chunkSize;
    void headerSize;
  }
  return result;
}
function decodeStringPool(chunk) {
  const stringCount = chunk.readUInt32LE(8);
  const flags = chunk.readUInt32LE(16);
  const stringsStart = chunk.readUInt32LE(20);
  const isUtf8 = Boolean(flags & 1 << 8);
  const out = [];
  for (let i = 0; i < stringCount; i++) {
    const offsetEntryPos = 28 + i * 4;
    if (offsetEntryPos + 4 > chunk.length) break;
    const strPos = stringsStart + chunk.readUInt32LE(offsetEntryPos);
    if (strPos >= chunk.length) {
      out.push("");
      continue;
    }
    if (isUtf8) {
      let p = strPos;
      p += chunk[p] & 128 ? 2 : 1;
      let byteLen = chunk[p];
      if (byteLen & 128) {
        byteLen = (byteLen & 127) << 8 | chunk[p + 1];
        p += 2;
      } else {
        p += 1;
      }
      out.push(chunk.toString("utf8", p, Math.min(chunk.length, p + byteLen)));
    } else {
      let p = strPos;
      let charLen = chunk.readUInt16LE(p);
      if (charLen & 32768) {
        charLen = (charLen & 32767) << 16 | chunk.readUInt16LE(p + 2);
        p += 4;
      } else {
        p += 2;
      }
      out.push(chunk.toString("utf16le", p, Math.min(chunk.length, p + charLen * 2)));
    }
  }
  return out;
}
function parsePlainAndroidManifestXml(xml) {
  const pkg = /\bpackage="([^"]+)"/.exec(xml)?.[1] ?? "";
  const vc = /\bandroid:versionCode="([^"]+)"/.exec(xml)?.[1] ?? "";
  const vn = /\bandroid:versionName="([^"]+)"/.exec(xml)?.[1] ?? "";
  const minSdk = /\bandroid:minSdkVersion="([^"]+)"/.exec(xml)?.[1] ?? "";
  const targetSdk = /\bandroid:targetSdkVersion="([^"]+)"/.exec(xml)?.[1] ?? "";
  const label = /<application[^>]*\bandroid:label="([^"@][^"]*)"/.exec(xml)?.[1] ?? "";
  const perms = [];
  const permRe = /<uses-permission[^>]*\bandroid:name="([^"]+)"/g;
  let m;
  while ((m = permRe.exec(xml)) !== null) {
    if (!perms.includes(m[1])) perms.push(m[1]);
  }
  return {
    packageName: pkg,
    versionCode: vc,
    versionName: vn,
    minSdkVersion: minSdk,
    targetSdkVersion: targetSdk,
    appLabel: label,
    permissions: perms
  };
}
function parseAabProtobufManifest(buf) {
  const result = {
    packageName: "",
    versionCode: "",
    versionName: "",
    minSdkVersion: "",
    targetSdkVersion: "",
    appLabel: "",
    permissions: []
  };
  const textCheck = buf.toString("utf8", 0, Math.min(256, buf.length));
  if (textCheck.includes("<manifest")) {
    return parsePlainAndroidManifestXml(buf.toString("utf8"));
  }
  function walkXmlNode(nodeBuf) {
    let pos = 0;
    while (pos < nodeBuf.length) {
      const tag = readVarint(nodeBuf, pos);
      if (!tag) break;
      pos = tag.next;
      const fieldNo = tag.value >>> 3;
      const wireType = tag.value & 7;
      if (wireType === 2) {
        const len = readVarint(nodeBuf, pos);
        if (!len) break;
        const slice = nodeBuf.subarray(len.next, len.next + len.value);
        pos = len.next + len.value;
        if (fieldNo === 1) {
          walkXmlElement(slice);
        }
      } else {
        pos = skipWire(nodeBuf, pos, wireType);
      }
    }
  }
  function walkXmlElement(elBuf) {
    let name2 = "";
    const attrs = [];
    const children = [];
    let pos = 0;
    while (pos < elBuf.length) {
      const tag = readVarint(elBuf, pos);
      if (!tag) break;
      pos = tag.next;
      const fieldNo = tag.value >>> 3;
      const wireType = tag.value & 7;
      if (wireType === 2) {
        const len = readVarint(elBuf, pos);
        if (!len) break;
        const slice = elBuf.subarray(len.next, len.next + len.value);
        pos = len.next + len.value;
        if (fieldNo === 2) name2 = slice.toString("utf8");
        else if (fieldNo === 3) attrs.push(parsePbAttribute(slice));
        else if (fieldNo === 4) children.push(slice);
      } else {
        pos = skipWire(elBuf, pos, wireType);
      }
    }
    const map = {};
    for (const a of attrs) {
      map[a.name] = a.value || (a.intVal !== void 0 ? String(a.intVal) : "");
    }
    if (name2 === "manifest") {
      result.packageName = map.package || result.packageName;
      result.versionCode = map.versionCode || result.versionCode;
      result.versionName = map.versionName || result.versionName;
    } else if (name2 === "uses-sdk") {
      result.minSdkVersion = map.minSdkVersion || result.minSdkVersion;
      result.targetSdkVersion = map.targetSdkVersion || result.targetSdkVersion;
    } else if (name2 === "uses-permission" || name2 === "uses-permission-sdk-23") {
      if (map.name && !result.permissions.includes(map.name)) {
        result.permissions.push(map.name);
      }
    } else if (name2 === "application" && map.label && !map.label.startsWith("@")) {
      result.appLabel = map.label;
    }
    for (const child of children) walkXmlNode(child);
  }
  function parsePbAttribute(attrBuf) {
    let name2 = "";
    let value = "";
    let intVal;
    let pos = 0;
    while (pos < attrBuf.length) {
      const tag = readVarint(attrBuf, pos);
      if (!tag) break;
      pos = tag.next;
      const fieldNo = tag.value >>> 3;
      const wireType = tag.value & 7;
      if (wireType === 2) {
        const len = readVarint(attrBuf, pos);
        if (!len) break;
        const slice = attrBuf.subarray(len.next, len.next + len.value);
        pos = len.next + len.value;
        if (fieldNo === 2) name2 = slice.toString("utf8");
        else if (fieldNo === 3) value = slice.toString("utf8");
        else if (fieldNo === 6) intVal = extractPbPrimInt(slice);
      } else {
        pos = skipWire(attrBuf, pos, wireType);
      }
    }
    return { name: name2, value, intVal };
  }
  function extractPbPrimInt(itemBuf) {
    let pos = 0;
    while (pos < itemBuf.length) {
      const tag = readVarint(itemBuf, pos);
      if (!tag) break;
      pos = tag.next;
      const fieldNo = tag.value >>> 3;
      const wireType = tag.value & 7;
      if (wireType === 2 && fieldNo === 2) {
        const len = readVarint(itemBuf, pos);
        if (!len) break;
        const prim = itemBuf.subarray(len.next, len.next + len.value);
        let p2 = 0;
        while (p2 < prim.length) {
          const t2 = readVarint(prim, p2);
          if (!t2) break;
          p2 = t2.next;
          if ((t2.value & 7) === 0) {
            const v2 = readVarint(prim, p2);
            if (!v2) break;
            p2 = v2.next;
            if (t2.value >>> 3 === 6 || t2.value >>> 3 === 7) return v2.value;
          } else {
            p2 = skipWire(prim, p2, t2.value & 7);
          }
        }
        pos = len.next + len.value;
      } else {
        pos = skipWire(itemBuf, pos, wireType);
      }
    }
    return void 0;
  }
  walkXmlNode(buf);
  return result;
}
function readVarint(buf, pos) {
  let result = 0;
  let shift = 0;
  let p = pos;
  while (p < buf.length && shift < 35) {
    const byte = buf[p++];
    result |= (byte & 127) << shift;
    if ((byte & 128) === 0) {
      return { value: result >>> 0, next: p };
    }
    shift += 7;
  }
  return null;
}
function skipWire(buf, pos, wireType) {
  if (wireType === 0) {
    const v = readVarint(buf, pos);
    return v ? v.next : buf.length;
  }
  if (wireType === 1) return pos + 8;
  if (wireType === 2) {
    const len = readVarint(buf, pos);
    return len ? len.next + len.value : buf.length;
  }
  if (wireType === 5) return pos + 4;
  return buf.length;
}

// src/host/parsers/zip.ts
import { closeSync, openSync, readSync, statSync as statSync4 } from "node:fs";
import { inflateRawSync as inflateRawSync2 } from "node:zlib";
var RandomAccessZip = class _RandomAccessZip {
  fd;
  fileSize;
  entries;
  constructor(fd, fileSize, entries) {
    this.fd = fd;
    this.fileSize = fileSize;
    this.entries = entries;
  }
  static open(filePath) {
    const stat = statSync4(filePath);
    const fd = openSync(filePath, "r");
    try {
      const entries = _RandomAccessZip.readCentralDirectory(fd, stat.size);
      return new _RandomAccessZip(fd, stat.size, entries);
    } catch (err) {
      closeSync(fd);
      throw err;
    }
  }
  static fromBuffer(buf) {
    const entries = _RandomAccessZip.parseCentralDirectoryFromTail(
      buf.length,
      (offset, length) => buf.subarray(offset, offset + length)
    );
    return {
      entries,
      extract(entry) {
        const lh = buf.subarray(entry.localHeaderOffset, entry.localHeaderOffset + 30);
        if (lh.readUInt32LE(0) !== 67324752) {
          throw new Error(`\u635F\u574F\u7684 ZIP Local Header: ${entry.name}`);
        }
        const nameLen = lh.readUInt16LE(26);
        const extraLen = lh.readUInt16LE(28);
        const dataStart = entry.localHeaderOffset + 30 + nameLen + extraLen;
        const raw = buf.subarray(dataStart, dataStart + entry.compressedSize);
        if (entry.compressionMethod === 0) return Buffer.from(raw);
        if (entry.compressionMethod === 8) return inflateRawSync2(raw);
        throw new Error(`\u4E0D\u652F\u6301\u7684 ZIP \u538B\u7F29\u7B97\u6CD5 ${entry.compressionMethod}: ${entry.name}`);
      }
    };
  }
  close() {
    try {
      closeSync(this.fd);
    } catch {
    }
  }
  extract(entry) {
    if (entry.uncompressedSize > 64 * 1024 * 1024) {
      throw new Error(`ZIP \u6761\u76EE\u8FC7\u5927\uFF0C\u8DF3\u8FC7\u8BFB\u53D6: ${entry.name}`);
    }
    const header = Buffer.alloc(30);
    readSync(this.fd, header, 0, 30, entry.localHeaderOffset);
    if (header.readUInt32LE(0) !== 67324752) {
      throw new Error(`\u65E0\u6548\u7684 ZIP Local Header: ${entry.name}`);
    }
    const fileNameLen = header.readUInt16LE(26);
    const extraLen = header.readUInt16LE(28);
    const dataOffset = entry.localHeaderOffset + 30 + fileNameLen + extraLen;
    const raw = Buffer.alloc(entry.compressedSize);
    readSync(this.fd, raw, 0, entry.compressedSize, dataOffset);
    if (entry.compressionMethod === 0) return raw;
    if (entry.compressionMethod === 8) return inflateRawSync2(raw);
    throw new Error(`\u4E0D\u652F\u6301\u7684 ZIP \u538B\u7F29\u7B97\u6CD5 (${entry.compressionMethod}): ${entry.name}`);
  }
  static readCentralDirectory(fd, fileSize) {
    return _RandomAccessZip.parseCentralDirectoryFromTail(fileSize, (offset, length) => {
      const out = Buffer.alloc(length);
      readSync(fd, out, 0, length, offset);
      return out;
    });
  }
  static parseCentralDirectoryFromTail(fileSize, readSlice) {
    const tailLen = Math.min(fileSize, 65557);
    const tailOffset = fileSize - tailLen;
    const tail = readSlice(tailOffset, tailLen);
    let eocdPos = -1;
    for (let i = tail.length - 22; i >= 0; i--) {
      if (tail.readUInt32LE(i) === 101010256) {
        eocdPos = i;
        break;
      }
    }
    if (eocdPos < 0) {
      throw new Error("\u4E0D\u662F\u6709\u6548\u7684 ZIP \u5F52\u6863\u6587\u4EF6\uFF08\u672A\u627E\u5230 EOCD \u7B7E\u540D\uFF09");
    }
    const cdSize = tail.readUInt32LE(eocdPos + 12);
    const cdOffset = tail.readUInt32LE(eocdPos + 16);
    const cdBuf = readSlice(cdOffset, cdSize);
    const entries = [];
    let pos = 0;
    while (pos + 46 <= cdBuf.length) {
      if (cdBuf.readUInt32LE(pos) !== 33639248) break;
      const compressionMethod = cdBuf.readUInt16LE(pos + 10);
      const compressedSize = cdBuf.readUInt32LE(pos + 20);
      const uncompressedSize = cdBuf.readUInt32LE(pos + 24);
      const nameLen = cdBuf.readUInt16LE(pos + 28);
      const extraLen = cdBuf.readUInt16LE(pos + 30);
      const commentLen = cdBuf.readUInt16LE(pos + 32);
      const localHeaderOffset = cdBuf.readUInt32LE(pos + 42);
      const name2 = cdBuf.toString("utf8", pos + 46, pos + 46 + nameLen);
      entries.push({
        name: name2,
        compressionMethod,
        compressedSize,
        uncompressedSize,
        localHeaderOffset
      });
      pos += 46 + nameLen + extraLen + commentLen;
    }
    return entries;
  }
};

// src/host/parsers/inspector.ts
var SENSITIVE_KEYWORDS = [
  "CAMERA",
  "LOCATION",
  "RECORD_AUDIO",
  "MICROPHONE",
  "CONTACTS",
  "READ_EXTERNAL_STORAGE",
  "READ_MEDIA",
  "READ_PHONE_STATE",
  "CALL_PHONE",
  "SEND_SMS",
  "READ_SMS",
  "BLUETOOTH",
  "CALENDAR",
  "HEALTH",
  "APP_TRACKING",
  "NSUserTrackingUsageDescription",
  "NSCameraUsageDescription",
  "NSLocation",
  "NSMicrophoneUsageDescription",
  "NSPhotoLibrary",
  "NSContactsUsageDescription",
  "ohos.permission.CAMERA",
  "ohos.permission.LOCATION",
  "ohos.permission.MICROPHONE"
];
function isSensitivePermission(name2) {
  const upper = name2.toUpperCase();
  return SENSITIVE_KEYWORDS.some((kw) => upper.includes(kw.toUpperCase()));
}
function inspectAppPackage(filePath) {
  const ext = extname2(filePath).toLowerCase();
  const zip = RandomAccessZip.open(filePath);
  try {
    if (ext === ".ipa") {
      return inspectIpa(zip);
    }
    if (ext === ".aab") {
      return inspectAab(zip);
    }
    if (ext === ".app" || ext === ".hap") {
      return inspectHarmony(zip);
    }
    if (ext === ".apk") {
      return inspectApk(zip);
    }
    if (zip.entries.some((e) => /^Payload\/[^/]+\.app\/Info\.plist$/i.test(e.name))) {
      return inspectIpa(zip);
    }
    if (zip.entries.some((e) => e.name === "base/manifest/AndroidManifest.xml")) {
      return inspectAab(zip);
    }
    if (zip.entries.some((e) => e.name === "pack.info" || e.name === "module.json")) {
      return inspectHarmony(zip);
    }
    return inspectApk(zip);
  } finally {
    zip.close();
  }
}
function inspectIpa(zip) {
  const plistEntry = zip.entries.find((e) => /^Payload\/[^/]+\.app\/Info\.plist$/.test(e.name));
  if (!plistEntry) {
    throw new Error("IPA \u5305\u5185\u672A\u627E\u5230 Payload/*.app/Info.plist");
  }
  const appDirPrefix = plistEntry.name.slice(0, plistEntry.name.lastIndexOf("/") + 1);
  const plist = parsePlistBuffer(zip.extract(plistEntry));
  const bundleId = String(plist.CFBundleIdentifier ?? "");
  const versionName = String(plist.CFBundleShortVersionString ?? plist.CFBundleVersion ?? "1.0.0");
  const versionCode = String(plist.CFBundleVersion ?? "1");
  const minSdk = String(plist.MinimumOSVersion ?? "");
  const appName = String(plist.CFBundleDisplayName ?? plist.CFBundleName ?? "");
  const usageDescriptions = {};
  const permissions = [];
  for (const [k, v] of Object.entries(plist)) {
    if (k.startsWith("NS") && k.endsWith("UsageDescription") && typeof v === "string") {
      usageDescriptions[k] = v;
      permissions.push({
        name: k,
        platform: "ios",
        sensitive: isSensitivePermission(k),
        declaredPurpose: v
      });
    }
  }
  const iconCandidates = zip.entries.filter(
    (e) => e.name.startsWith(appDirPrefix) && !e.name.slice(appDirPrefix.length).includes("/") && /icon.*\.png$/i.test(e.name)
  ).sort((a, b) => b.uncompressedSize - a.uncompressedSize);
  let iconBuffer = null;
  if (iconCandidates.length > 0) {
    iconBuffer = normalizeApplePng(zip.extract(iconCandidates[0]));
  }
  return {
    platform: "ios",
    packageIdentifier: bundleId,
    versionName,
    versionCode,
    minSdk,
    appName,
    permissions,
    abis: ["arm64"],
    usageDescriptions,
    iconBuffer
  };
}
function inspectApk(zip) {
  const manifestEntry = zip.entries.find((e) => e.name === "AndroidManifest.xml");
  if (!manifestEntry) {
    throw new Error("APK \u5305\u5185\u672A\u627E\u5230 AndroidManifest.xml");
  }
  const manifest = parseAndroidBinaryXml(zip.extract(manifestEntry));
  const abis = extractZipAbis(zip.entries.map((e) => e.name), "lib/");
  const iconBuffer = pickBestAndroidIcon(zip, "res/");
  return {
    platform: "android_apk",
    packageIdentifier: manifest.packageName,
    versionName: manifest.versionName || "1.0.0",
    versionCode: manifest.versionCode || "1",
    minSdk: manifest.minSdkVersion,
    appName: manifest.appLabel,
    permissions: manifest.permissions.map((p) => ({
      name: p,
      platform: "android_apk",
      sensitive: isSensitivePermission(p)
    })),
    abis,
    usageDescriptions: {},
    iconBuffer
  };
}
function inspectAab(zip) {
  const manifestEntry = zip.entries.find((e) => e.name === "base/manifest/AndroidManifest.xml");
  if (!manifestEntry) {
    throw new Error("AAB \u5305\u5185\u672A\u627E\u5230 base/manifest/AndroidManifest.xml");
  }
  const manifest = parseAabProtobufManifest(zip.extract(manifestEntry));
  const abis = extractZipAbis(zip.entries.map((e) => e.name), "base/lib/");
  const iconBuffer = pickBestAndroidIcon(zip, "base/res/");
  return {
    platform: "android_aab",
    packageIdentifier: manifest.packageName,
    versionName: manifest.versionName || "1.0.0",
    versionCode: manifest.versionCode || "1",
    minSdk: manifest.minSdkVersion,
    appName: manifest.appLabel,
    permissions: manifest.permissions.map((p) => ({
      name: p,
      platform: "android_aab",
      sensitive: isSensitivePermission(p)
    })),
    abis,
    usageDescriptions: {},
    iconBuffer
  };
}
function inspectHarmony(zip) {
  let bundleName = "";
  let versionName = "1.0.0";
  let versionCode = "1";
  let minSdk = "";
  let appName = "";
  const permissions = [];
  let iconBuffer = null;
  const packInfoEntry = zip.entries.find((e) => e.name === "pack.info");
  if (packInfoEntry) {
    try {
      const packInfo = JSON.parse(zip.extract(packInfoEntry).toString("utf8"));
      const summary = packInfo.summary ?? {};
      const app = summary.app ?? {};
      const ver = app.version ?? {};
      bundleName = String(app.bundleName ?? "");
      versionName = String(ver.name ?? versionName);
      versionCode = String(ver.code ?? versionCode);
    } catch {
    }
  }
  const parseModuleJson = (raw) => {
    try {
      const mod = JSON.parse(raw.toString("utf8"));
      const appObj = mod.app ?? {};
      const modObj = mod.module ?? {};
      bundleName = bundleName || String(appObj.bundleName ?? "");
      versionName = String(appObj.versionName ?? versionName);
      versionCode = String(appObj.versionCode ?? versionCode);
      minSdk = String(appObj.minAPIVersion ?? minSdk);
      if (typeof appObj.label === "string" && !appObj.label.startsWith("$")) {
        appName = appObj.label;
      }
      const reqPerms = Array.isArray(modObj.requestPermissions) ? modObj.requestPermissions : [];
      for (const p of reqPerms) {
        if (p && typeof p === "object" && typeof p.name === "string") {
          const permName = String(p.name);
          if (!permissions.some((x) => x.name === permName)) {
            permissions.push({
              name: permName,
              platform: "harmony_app",
              sensitive: isSensitivePermission(permName)
            });
          }
        }
      }
    } catch {
    }
  };
  const directModule = zip.entries.find((e) => e.name === "module.json");
  if (directModule) {
    parseModuleJson(zip.extract(directModule));
  } else {
    const nestedHap = zip.entries.find((e) => e.name.endsWith(".hap"));
    if (nestedHap && nestedHap.uncompressedSize <= 64 * 1024 * 1024) {
      const hapZip = RandomAccessZip.fromBuffer(zip.extract(nestedHap));
      const innerMod = hapZip.entries.find((e) => e.name === "module.json");
      if (innerMod) parseModuleJson(hapZip.extract(innerMod));
      const innerIcon = hapZip.entries.filter((e) => /icon.*\.png$/i.test(e.name)).sort((a, b) => b.uncompressedSize - a.uncompressedSize)[0];
      if (innerIcon) iconBuffer = hapZip.extract(innerIcon);
    }
  }
  if (!iconBuffer) {
    const outerIcon = zip.entries.filter((e) => /icon.*\.png$/i.test(e.name)).sort((a, b) => b.uncompressedSize - a.uncompressedSize)[0];
    if (outerIcon) iconBuffer = zip.extract(outerIcon);
  }
  return {
    platform: "harmony_app",
    packageIdentifier: bundleName,
    versionName,
    versionCode,
    minSdk,
    appName,
    permissions,
    abis: [],
    usageDescriptions: {},
    iconBuffer
  };
}
function extractZipAbis(names, prefix) {
  const set = /* @__PURE__ */ new Set();
  for (const name2 of names) {
    if (name2.startsWith(prefix)) {
      const rest = name2.slice(prefix.length);
      const slash = rest.indexOf("/");
      if (slash > 0) set.add(rest.slice(0, slash));
    }
  }
  return [...set];
}
function pickBestAndroidIcon(zip, resPrefix) {
  const candidates = zip.entries.filter(
    (e) => e.name.startsWith(resPrefix) && /(ic_launcher|app_icon|icon)(?!.*(_round|_foreground|_background|_monochrome)).*\.png$/i.test(
      e.name
    )
  ).sort((a, b) => b.uncompressedSize - a.uncompressedSize);
  if (candidates.length > 0) {
    return zip.extract(candidates[0]);
  }
  const fallback = zip.entries.filter((e) => e.name.startsWith(resPrefix) && /launcher.*\.png$/i.test(e.name)).sort((a, b) => b.uncompressedSize - a.uncompressedSize);
  return fallback.length > 0 ? zip.extract(fallback[0]) : null;
}

// src/host/service.ts
init_stores();

// src/host/stores/adapter.ts
init_stores();

// src/host/stores/api-cn.ts
import { existsSync as existsSync4, readFileSync as readFileSync4 } from "node:fs";
import { basename as basename2, extname as extname3 } from "node:path";

// src/host/stores/crypto-jobs.ts
import { createHash as createHash2, createHmac, createSign, randomUUID as randomUUID3 } from "node:crypto";
function base64UrlEncode(input) {
  const buf = typeof input === "string" ? Buffer.from(input, "utf8") : input;
  return buf.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}
function signEs256Jwt(header, payload, pkcs8PrivateKeyPem) {
  const encodedHeader = base64UrlEncode(JSON.stringify(header));
  const encodedPayload = base64UrlEncode(JSON.stringify(payload));
  const signingInput = `${encodedHeader}.${encodedPayload}`;
  const signer = createSign("SHA256");
  signer.update(signingInput);
  signer.end();
  const sig = signer.sign({
    key: pkcs8PrivateKeyPem,
    dsaEncoding: "ieee-p1363"
  });
  return `${signingInput}.${base64UrlEncode(sig)}`;
}
function signRs256Jwt(header, payload, rsaPrivateKeyPem) {
  const encodedHeader = base64UrlEncode(JSON.stringify(header));
  const encodedPayload = base64UrlEncode(JSON.stringify(payload));
  const signingInput = `${encodedHeader}.${encodedPayload}`;
  const signer = createSign("RSA-SHA256");
  signer.update(signingInput);
  signer.end();
  const sig = signer.sign(rsaPrivateKeyPem);
  return `${signingInput}.${base64UrlEncode(sig)}`;
}
function hmacSha256Hex(secret, message) {
  return createHmac("sha256", secret).update(message, "utf8").digest("hex");
}
function md5Hex(buf) {
  return createHash2("md5").update(buf).digest("hex");
}
function sha256Hex(buf) {
  return createHash2("sha256").update(buf).digest("hex");
}
function parseCredentialJson(rawSecret, requiredFields, storeLabel) {
  let parsed;
  try {
    parsed = JSON.parse(rawSecret);
  } catch {
    throw new Error(
      `${storeLabel} API \u51ED\u636E\u683C\u5F0F\u9519\u8BEF\uFF1A\u8BF7\u586B\u5199 JSON \u5BF9\u8C61\uFF08\u9700\u5305\u542B\u5B57\u6BB5: ${requiredFields.join(", ")}\uFF09`
    );
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error(`${storeLabel} API \u51ED\u636E\u5FC5\u987B\u662F JSON \u5BF9\u8C61`);
  }
  const obj = parsed;
  for (const key of requiredFields) {
    const val = obj[key];
    if (typeof val !== "string" || !val.trim()) {
      throw new Error(`${storeLabel} API \u51ED\u636E\u7F3A\u5C11\u5FC5\u586B\u5B57\u6BB5 "${key}"`);
    }
  }
  return obj;
}
async function runStoreTransferTask(params) {
  const steps = [];
  const jobsSvc = params.ctx?.get("jobs");
  if (params.runInBackground && jobsSvc && typeof jobsSvc.start === "function") {
    const controller2 = new AbortController();
    const jobId = jobsSvc.start({
      kind: "appkernia-launch",
      label: params.label,
      ...params.ownerSessionId ? { owner: params.ownerSessionId } : {},
      run: (job) => {
        const done = params.work(
          {
            step(msg) {
              steps.push(msg);
              job.updateProgress?.(msg);
              job.append?.(`[${(/* @__PURE__ */ new Date()).toISOString()}] ${msg}
`);
            }
          },
          controller2.signal
        ).then((res) => ({ result: JSON.stringify(res) })).catch((err) => ({
          result: JSON.stringify({
            error: err instanceof Error ? err.message : String(err)
          })
        }));
        return {
          cancel: (reason) => controller2.abort(reason || `Cancelled job ${randomUUID3()}`),
          done
        };
      }
    });
    return { mode: "background", jobId, steps };
  }
  const controller = new AbortController();
  const result = await params.work(
    {
      step(msg) {
        steps.push(msg);
      }
    },
    controller.signal
  );
  return { mode: "foreground", result, steps };
}

// src/host/stores/api-cn.ts
async function executeHuaweiAgcApi(ctx) {
  const cred = parseCredentialJson(
    ctx.credentialSecret,
    ["clientId", "clientSecret"],
    "\u534E\u4E3A AppGallery Connect"
  );
  const fetchFn = ctx.fetchImpl ?? fetch;
  const baseUrl = (cred.baseUrl || "https://connect-api.cloud.huawei.com/api").replace(/\/+$/, "");
  const appId = (ctx.remoteAppId || cred.appId || "").trim();
  if (!appId) {
    throw new Error("\u534E\u4E3A AGC \u9700\u8981\u63D0\u4F9B\u5E94\u7528 App ID\uFF08\u53EF\u5728\u5DE5\u4F5C\u53F0\u5546\u5E97\u914D\u7F6E\u6216\u51ED\u636E JSON \u7684 appId \u5B57\u6BB5\u586B\u5199\uFF09");
  }
  const steps = [];
  const recordStep = (s) => {
    steps.push(s);
    ctx.progress.step(s);
  };
  recordStep("\u83B7\u53D6\u534E\u4E3A AppGallery Connect OAuth2 Bearer Token");
  const tokenRes = await fetchFn(`${baseUrl}/oauth2/v1/token`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      grant_type: "client_credentials",
      client_id: cred.clientId.trim(),
      client_secret: cred.clientSecret.trim()
    }),
    signal: ctx.signal
  });
  const tokenData = await tokenRes.json().catch(() => ({}));
  if (!tokenRes.ok || typeof tokenData.access_token !== "string") {
    throw new Error(`\u534E\u4E3A AGC OAuth2 \u9274\u6743\u5931\u8D25 (${tokenRes.status}): ${String(tokenData.ret ?? resStatus(tokenRes))}`);
  }
  const headers = {
    client_id: cred.clientId.trim(),
    authorization: `Bearer ${tokenData.access_token}`,
    "content-type": "application/json"
  };
  if (ctx.action === "sync_status") {
    recordStep(`\u67E5\u8BE2\u534E\u4E3A AGC \u5E94\u7528\u7EBF\u4E0A\u5BA1\u6838\u72B6\u6001 (appId=${appId})`);
    const infoRes = await fetchFn(
      `${baseUrl}/publish/v2/app-info?appId=${encodeURIComponent(appId)}`,
      { headers, signal: ctx.signal }
    );
    const infoJson = await infoRes.json().catch(() => ({}));
    if (!infoRes.ok) {
      throw new Error(`\u67E5\u8BE2\u534E\u4E3A\u5E94\u7528\u4FE1\u606F\u5931\u8D25 (${infoRes.status})`);
    }
    const releaseState = Number(infoJson?.appInfo?.releaseState ?? -1);
    const mapped = releaseState === 0 ? "live" : releaseState === 1 ? "rejected" : releaseState === 3 ? "in_review" : "draft_uploaded";
    return {
      remoteStatus: mapped,
      remoteSubmissionId: appId,
      message: `\u5DF2\u540C\u6B65\u534E\u4E3A AGC \u72B6\u6001 (releaseState=${releaseState})`,
      steps
    };
  }
  const listing = ctx.listings.find((l) => l.locale.startsWith("zh")) ?? ctx.listings[0];
  if (listing) {
    recordStep(`\u66F4\u65B0\u534E\u4E3A AGC \u591A\u8BED\u8A00\u5546\u54C1\u6587\u6848 (${listing.locale})`);
    const langRes = await fetchFn(
      `${baseUrl}/publish/v2/app-language-info?appId=${encodeURIComponent(appId)}`,
      {
        method: "PUT",
        headers,
        body: JSON.stringify({
          lang: listing.locale === "zh-CN" ? "zh-CN" : listing.locale,
          appName: listing.appTitle,
          briefInfo: listing.subtitleOrShortDesc,
          appDesc: listing.fullDescription,
          newFeatures: listing.releaseNotes
        }),
        signal: ctx.signal
      }
    );
    if (!langRes.ok) {
      throw new Error(`\u66F4\u65B0\u534E\u4E3A AGC \u6587\u6848\u5931\u8D25 (${langRes.status})`);
    }
  }
  if (ctx.binary && ctx.binaryBlob && existsSync4(ctx.binaryBlob.filePath)) {
    const fileBytes = readFileSync4(ctx.binaryBlob.filePath);
    const suffix = extname3(ctx.binaryBlob.filePath).replace(/^\./, "") || "apk";
    recordStep(`\u7533\u8BF7\u534E\u4E3A AGC OBS \u4E0A\u4F20\u51ED\u8BC1 (${suffix}, ${(fileBytes.length / 1024 / 1024).toFixed(2)} MB)`);
    const urlRes = await fetchFn(
      `${baseUrl}/publish/v2/upload-url/for-obs?appId=${encodeURIComponent(appId)}&fileName=${encodeURIComponent(basename2(ctx.binaryBlob.filePath))}&contentLength=${fileBytes.length}&sha256=${sha256Hex(fileBytes)}`,
      { headers, signal: ctx.signal }
    );
    const urlJson = await urlRes.json().catch(() => ({}));
    const uploadUrl = urlJson?.urlInfo?.url;
    if (uploadUrl) {
      recordStep("\u4E0A\u4F20\u5B89\u88C5\u5305\u5B57\u8282\u6D41\u81F3\u534E\u4E3A\u4E91 OBS");
      const obsHeaders = {
        "content-type": "application/octet-stream",
        ...urlJson?.urlInfo?.headers ?? {}
      };
      const putRes = await fetchFn(uploadUrl, {
        method: "PUT",
        headers: obsHeaders,
        body: new Uint8Array(fileBytes),
        signal: ctx.signal
      });
      if (!putRes.ok) throw new Error(`\u4E0A\u4F20\u534E\u4E3A OBS \u5931\u8D25 (${putRes.status})`);
      recordStep("\u7ED1\u5B9A\u534E\u4E3A AGC \u5B89\u88C5\u5305\u6587\u4EF6\u8BB0\u5F55");
      await fetchFn(`${baseUrl}/publish/v2/app-file-info?appId=${encodeURIComponent(appId)}`, {
        method: "PUT",
        headers,
        body: JSON.stringify({
          fileType: 5,
          files: [
            {
              fileName: basename2(ctx.binaryBlob.filePath),
              fileDestUrl: urlJson?.urlInfo?.objectId || uploadUrl
            }
          ]
        }),
        signal: ctx.signal
      });
    }
  }
  if (ctx.action === "upload_draft") {
    return {
      remoteStatus: "draft_uploaded",
      remoteSubmissionId: appId,
      message: `\u534E\u4E3A AppGallery Connect \u8349\u7A3F\u4E0E\u5305\u4F53\u5DF2\u4E0A\u4F20\u5B8C\u6210 (appId=${appId})`,
      steps
    };
  }
  recordStep("\u63D0\u4EA4\u534E\u4E3A AppGallery Connect \u6B63\u5F0F\u4E0A\u67B6\u5BA1\u6838");
  const query = new URLSearchParams({ appId });
  if (ctx.rolloutStrategy.mode === "scheduled" && ctx.rolloutStrategy.scheduledAt) {
    query.set("releaseTime", ctx.rolloutStrategy.scheduledAt);
  }
  if ((ctx.rolloutStrategy.rolloutPercent ?? 100) < 100) {
    query.set("releaseType", "3");
  }
  const subRes = await fetchFn(`${baseUrl}/publish/v2/app-submit?${query.toString()}`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      remark: listing?.reviewNotes || ctx.release.complianceSummary?.reviewerNotesDraft || `ICP\u5907\u6848: ${ctx.qualifications.icpFilingNo}`
    }),
    signal: ctx.signal
  });
  if (!subRes.ok) {
    throw new Error(`\u534E\u4E3A AGC \u63D0\u5BA1\u5931\u8D25 (${subRes.status})`);
  }
  return {
    remoteStatus: "in_review",
    remoteSubmissionId: appId,
    message: `\u5DF2\u63D0\u4EA4\u534E\u4E3A AppGallery Connect \u5BA1\u6838\u961F\u5217 (appId=${appId})`,
    steps
  };
}
async function executeHonorStoreApi(ctx) {
  const cred = parseCredentialJson(
    ctx.credentialSecret,
    ["clientId", "clientSecret"],
    "\u8363\u8000\u5F00\u653E\u5E73\u53F0"
  );
  const fetchFn = ctx.fetchImpl ?? fetch;
  const tokenUrl = cred.tokenUrl || "https://iam.developer.honor.com/auth/realms/developer/protocol/openid-connect/token";
  const apiBase = (cred.apiBaseUrl || "https://connect-api.cloud.honor.com/api/publish/v1").replace(
    /\/+$/,
    ""
  );
  const appId = (ctx.remoteAppId || cred.appId || "").trim();
  if (!appId) {
    throw new Error("\u8363\u8000\u5E94\u7528\u5E02\u573A API \u9700\u8981\u63D0\u4F9B appId");
  }
  const steps = [];
  const recordStep = (s) => {
    steps.push(s);
    ctx.progress.step(s);
  };
  recordStep("\u83B7\u53D6\u8363\u8000\u5F00\u53D1\u8005\u5E73\u53F0 OpenID Connect \u8BBF\u95EE\u4EE4\u724C");
  const tokRes = await fetchFn(tokenUrl, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "client_credentials",
      client_id: cred.clientId.trim(),
      client_secret: cred.clientSecret.trim()
    }).toString(),
    signal: ctx.signal
  });
  const tokJson = await tokRes.json().catch(() => ({}));
  if (!tokRes.ok || typeof tokJson.access_token !== "string") {
    throw new Error(`\u8363\u8000\u5F00\u653E\u5E73\u53F0\u9274\u6743\u5931\u8D25 (${tokRes.status})`);
  }
  const headers = {
    authorization: `Bearer ${tokJson.access_token}`,
    "content-type": "application/json"
  };
  if (ctx.action === "sync_status") {
    recordStep(`\u67E5\u8BE2\u8363\u8000\u5E94\u7528\u5E02\u573A\u5BA1\u6838\u72B6\u6001 (appId=${appId})`);
    const r = await fetchFn(`${apiBase}/app-info?appId=${encodeURIComponent(appId)}`, {
      headers,
      signal: ctx.signal
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(`\u67E5\u8BE2\u8363\u8000\u5E94\u7528\u72B6\u6001\u5931\u8D25 (${r.status})`);
    const st = Number(j?.data?.releaseState ?? -1);
    const mapped = st === 0 ? "live" : st === 2 ? "rejected" : st === 1 ? "in_review" : "draft_uploaded";
    return {
      remoteStatus: mapped,
      remoteSubmissionId: appId,
      message: `\u5DF2\u540C\u6B65\u8363\u8000\u5E94\u7528\u5E02\u573A\u72B6\u6001 (state=${st})`,
      steps
    };
  }
  const listing = ctx.listings.find((l) => l.locale.startsWith("zh")) ?? ctx.listings[0];
  if (listing) {
    recordStep("\u540C\u6B65\u8363\u8000\u5E94\u7528\u5E02\u573A\u591A\u8BED\u8A00\u6587\u672C\u4E0E\u5907\u6848\u4FE1\u606F");
    const upRes = await fetchFn(`${apiBase}/app-language-info?appId=${encodeURIComponent(appId)}`, {
      method: "PUT",
      headers,
      body: JSON.stringify({
        language: "zh-CN",
        appName: listing.appTitle,
        intro: listing.subtitleOrShortDesc,
        description: listing.fullDescription,
        newFeature: listing.releaseNotes,
        icpNumber: ctx.qualifications.icpFilingNo,
        privacyPolicyUrl: ctx.qualifications.privacyPolicyUrl
      }),
      signal: ctx.signal
    });
    if (!upRes.ok) throw new Error(`\u66F4\u65B0\u8363\u8000\u5E94\u7528\u5E02\u573A\u6587\u6848\u5931\u8D25 (${upRes.status})`);
  }
  if (ctx.action === "upload_draft") {
    return {
      remoteStatus: "draft_uploaded",
      remoteSubmissionId: appId,
      message: `\u8363\u8000\u5E94\u7528\u5E02\u573A\u8349\u7A3F\u4FE1\u606F\u5DF2\u540C\u6B65 (appId=${appId})`,
      steps
    };
  }
  recordStep("\u63D0\u4EA4\u8363\u8000\u5E94\u7528\u5E02\u573A\u7248\u672C\u5BA1\u6838");
  const subRes = await fetchFn(`${apiBase}/app-submit?appId=${encodeURIComponent(appId)}`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      releaseType: ctx.rolloutStrategy.mode === "scheduled" ? 2 : 1,
      releaseTime: ctx.rolloutStrategy.scheduledAt || void 0
    }),
    signal: ctx.signal
  });
  if (!subRes.ok) throw new Error(`\u63D0\u4EA4\u8363\u8000\u5BA1\u6838\u5931\u8D25 (${subRes.status})`);
  return {
    remoteStatus: "in_review",
    remoteSubmissionId: appId,
    message: `\u5DF2\u63D0\u4EA4\u8363\u8000\u5E94\u7528\u5E02\u573A\u5BA1\u6838\u961F\u5217 (appId=${appId})`,
    steps
  };
}
async function executeXiaomiStoreApi(ctx) {
  const cred = parseCredentialJson(
    ctx.credentialSecret,
    ["userName", "secret"],
    "\u5C0F\u7C73\u5F00\u653E\u5E73\u53F0"
  );
  const fetchFn = ctx.fetchImpl ?? fetch;
  const apiBase = (cred.apiBaseUrl || "https://api.developer.xiaomi.com/devupload").replace(
    /\/+$/,
    ""
  );
  const packageName = (ctx.remoteAppId || ctx.binary?.packageIdentifier || ctx.app.primaryPackageName).trim();
  if (!packageName) throw new Error("\u5C0F\u7C73\u5E94\u7528\u5546\u5E97 API \u9700\u8981 Android packageName");
  const steps = [];
  const recordStep = (s) => {
    steps.push(s);
    ctx.progress.step(s);
  };
  if (ctx.action === "sync_status") {
    recordStep(`\u67E5\u8BE2\u5C0F\u7C73\u5F00\u653E\u5E73\u53F0\u5305\u4F53\u5BA1\u6838\u72B6\u6001 (${packageName})`);
    const reqJson = JSON.stringify({ userName: cred.userName.trim(), packageName });
    const sig2 = hmacSha256Hex(cred.secret.trim(), reqJson);
    const res = await fetchFn(`${apiBase}/dev/query`, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ RequestData: reqJson, SIG: sig2 }).toString(),
      signal: ctx.signal
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.result !== void 0 && data.result !== 0) {
      throw new Error(`\u5C0F\u7C73\u72B6\u6001\u67E5\u8BE2\u5931\u8D25: ${String(data.message ?? res.statusText)}`);
    }
    const status = data?.packageInfo?.status;
    const mapped = status === "ONLINE" ? "live" : status === "REJECTED" ? "rejected" : status === "REVIEWING" ? "in_review" : "draft_uploaded";
    return {
      remoteStatus: mapped,
      remoteSubmissionId: packageName,
      message: `\u5DF2\u540C\u6B65\u5C0F\u7C73\u5E94\u7528\u5546\u5E97\u72B6\u6001 (${status ?? "UNKNOWN"})`,
      steps
    };
  }
  const listing = ctx.listings.find((l) => l.locale.startsWith("zh")) ?? ctx.listings[0];
  const synchroType = ctx.action === "upload_draft" ? -1 : ctx.rolloutStrategy.mode === "scheduled" ? 2 : ctx.rolloutStrategy.mode === "manual" ? 1 : 0;
  const appInfo = {
    appName: listing?.appTitle ?? ctx.app.name,
    packageName,
    brief: listing?.subtitleOrShortDesc ?? "",
    desc: listing?.fullDescription ?? "",
    updateDesc: listing?.releaseNotes ?? "",
    keyWords: listing?.keywords ?? "",
    privacyUrl: ctx.qualifications.privacyPolicyUrl,
    icpNumber: ctx.qualifications.icpFilingNo,
    testAccount: ctx.qualifications.testAccount ? { account: ctx.qualifications.testAccount, password: ctx.testPasswordPlaintext ?? "" } : void 0
  };
  const requestData = JSON.stringify({
    userName: cred.userName.trim(),
    synchroType,
    appInfo
  });
  const sig = hmacSha256Hex(cred.secret.trim(), requestData);
  const form = new FormData();
  form.set("RequestData", requestData);
  form.set("SIG", sig);
  if (ctx.binaryBlob && existsSync4(ctx.binaryBlob.filePath)) {
    const apkBytes = readFileSync4(ctx.binaryBlob.filePath);
    form.set(
      "apk",
      new Blob([new Uint8Array(apkBytes)], { type: "application/vnd.android.package-archive" }),
      basename2(ctx.binaryBlob.filePath)
    );
  }
  recordStep(`\u5411\u5C0F\u7C73\u5F00\u653E\u5E73\u53F0\u63A8\u9001\u5305\u4F53\u4E0E\u7248\u672C\u5143\u6570\u636E (${packageName})`);
  const pushRes = await fetchFn(`${apiBase}/dev/push`, {
    method: "POST",
    body: form,
    signal: ctx.signal
  });
  const pushJson = await pushRes.json().catch(() => ({}));
  if (!pushRes.ok || pushJson.result !== void 0 && pushJson.result !== 0) {
    throw new Error(`\u5C0F\u7C73\u5F00\u653E\u5E73\u53F0\u63A8\u9001\u5931\u8D25: ${String(pushJson.message ?? pushRes.statusText)}`);
  }
  return {
    remoteStatus: ctx.action === "upload_draft" ? "draft_uploaded" : "in_review",
    remoteSubmissionId: String(pushJson.taskId ?? packageName),
    message: ctx.action === "upload_draft" ? "\u5DF2\u540C\u6B65\u8349\u7A3F\u81F3\u5C0F\u7C73\u5F00\u653E\u5E73\u53F0" : "\u5DF2\u6B63\u5F0F\u63D0\u4EA4\u5C0F\u7C73\u5E94\u7528\u5546\u5E97\u5BA1\u6838\u961F\u5217",
    steps
  };
}
async function executeOppoStoreApi(ctx) {
  const cred = parseCredentialJson(
    ctx.credentialSecret,
    ["clientId", "clientSecret"],
    "OPPO \u5F00\u653E\u5E73\u53F0"
  );
  const fetchFn = ctx.fetchImpl ?? fetch;
  const apiBase = (cred.apiBaseUrl || "https://oop-openapi-cn.heytapmobi.com").replace(/\/+$/, "");
  const pkgName = (ctx.remoteAppId || ctx.binary?.packageIdentifier || ctx.app.primaryPackageName).trim();
  if (!pkgName) throw new Error("OPPO \u5F00\u653E\u5E73\u53F0 API \u9700\u8981 Android \u5305\u540D");
  const steps = [];
  const recordStep = (s) => {
    steps.push(s);
    ctx.progress.step(s);
  };
  recordStep("\u83B7\u53D6 OPPO \u5F00\u653E\u5E73\u53F0 Access Token");
  const tokRes = await fetchFn(
    `${apiBase}/developer/v1/token?client_id=${encodeURIComponent(cred.clientId.trim())}&client_secret=${encodeURIComponent(cred.clientSecret.trim())}`,
    { signal: ctx.signal }
  );
  const tokJson = await tokRes.json().catch(() => ({}));
  const accessToken = tokJson?.data?.access_token;
  if (!tokRes.ok || typeof accessToken !== "string") {
    throw new Error(`OPPO \u5F00\u653E\u5E73\u53F0\u83B7\u53D6 Token \u5931\u8D25 (${tokRes.status})`);
  }
  function signOppoParams(params) {
    const timestamp = String(Math.floor(Date.now() / 1e3));
    const all = {
      ...params,
      access_token: accessToken,
      timestamp
    };
    const sorted = Object.keys(all).sort().map((k) => `${k}=${all[k]}`).join("&");
    const apiSign = hmacSha256Hex(cred.clientSecret.trim(), sorted);
    return new URLSearchParams({ ...all, api_sign: apiSign });
  }
  if (ctx.action === "sync_status") {
    recordStep(`\u67E5\u8BE2 OPPO \u8F6F\u4EF6\u5546\u5E97\u7EBF\u4E0A\u5BA1\u6838\u72B6\u6001 (${pkgName})`);
    const qs = signOppoParams({ pkg_name: pkgName });
    const r = await fetchFn(`${apiBase}/resource/v1/app/upd/info?${qs.toString()}`, {
      signal: ctx.signal
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(`\u67E5\u8BE2 OPPO \u72B6\u6001\u5931\u8D25 (${r.status})`);
    const auditState = String(j?.data?.audit_status ?? "");
    const mapped = auditState === "PASS" ? "live" : auditState === "REJECT" ? "rejected" : auditState === "AUDITING" ? "in_review" : "draft_uploaded";
    return {
      remoteStatus: mapped,
      remoteSubmissionId: pkgName,
      message: `\u5DF2\u540C\u6B65 OPPO \u8F6F\u4EF6\u5546\u5E97\u5BA1\u6838\u72B6\u6001 (${auditState || "DRAFT"})`,
      steps
    };
  }
  let apkUrl = "";
  if (ctx.binaryBlob && existsSync4(ctx.binaryBlob.filePath)) {
    recordStep("\u4E0A\u4F20 APK \u5B89\u88C5\u5305\u81F3 OPPO \u8D44\u6E90\u670D\u52A1\u5668");
    const qs = signOppoParams({ type: "apk" });
    const form = new FormData();
    form.set(
      "file",
      new Blob([new Uint8Array(readFileSync4(ctx.binaryBlob.filePath))]),
      basename2(ctx.binaryBlob.filePath)
    );
    const upRes = await fetchFn(`${apiBase}/resource/v1/upload?${qs.toString()}`, {
      method: "POST",
      body: form,
      signal: ctx.signal
    });
    const upJson = await upRes.json().catch(() => ({}));
    if (!upRes.ok) throw new Error(`OPPO \u4E0A\u4F20 APK \u5931\u8D25 (${upRes.status})`);
    apkUrl = String(upJson?.data?.url ?? "");
  }
  const listing = ctx.listings.find((l) => l.locale.startsWith("zh")) ?? ctx.listings[0];
  const payloadParams = {
    pkg_name: pkgName,
    version_code: String(ctx.release.buildNumber),
    app_name: listing?.appTitle ?? ctx.app.name,
    summary: listing?.subtitleOrShortDesc ?? "",
    detail_desc: listing?.fullDescription ?? "",
    update_desc: listing?.releaseNotes ?? "",
    privacy_source_url: ctx.qualifications.privacyPolicyUrl,
    icp_number: ctx.qualifications.icpFilingNo,
    online_type: ctx.rolloutStrategy.mode === "scheduled" ? "2" : "1",
    ...apkUrl ? { apk_url: JSON.stringify([{ url: apkUrl, md5: "" }]) } : {}
  };
  if (ctx.action === "upload_draft") {
    return {
      remoteStatus: "draft_uploaded",
      remoteSubmissionId: pkgName,
      message: `\u5DF2\u5B8C\u6210 OPPO \u8F6F\u4EF6\u5546\u5E97 APK \u4E0A\u4F20\u4E0E\u53C2\u6570\u7B7E\u540D\u51C6\u5907 (${pkgName})`,
      steps
    };
  }
  recordStep("\u63D0\u4EA4 OPPO \u8F6F\u4EF6\u5546\u5E97\u7248\u672C\u53D1\u5E03\u5BA1\u6838");
  const pubQs = signOppoParams(payloadParams);
  const pubRes = await fetchFn(`${apiBase}/resource/v1/app/upd`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: pubQs.toString(),
    signal: ctx.signal
  });
  if (!pubRes.ok) throw new Error(`OPPO \u63D0\u5BA1\u63A5\u53E3\u8FD4\u56DE\u9519\u8BEF (${pubRes.status})`);
  return {
    remoteStatus: "in_review",
    remoteSubmissionId: pkgName,
    message: `\u5DF2\u63D0\u4EA4 OPPO \u8F6F\u4EF6\u5546\u5E97\u5BA1\u6838\u961F\u5217 (${pkgName})`,
    steps
  };
}
async function executeVivoStoreApi(ctx) {
  const cred = parseCredentialJson(
    ctx.credentialSecret,
    ["accessKey", "accessSecret"],
    "vivo \u5F00\u653E\u5E73\u53F0"
  );
  const fetchFn = ctx.fetchImpl ?? fetch;
  const routerUrl = (cred.apiBaseUrl || "https://developer-api.vivo.com.cn/router/rest").replace(
    /\/+$/,
    ""
  );
  const pkgName = (ctx.remoteAppId || ctx.binary?.packageIdentifier || ctx.app.primaryPackageName).trim();
  if (!pkgName) throw new Error("vivo \u5F00\u653E\u5E73\u53F0 API \u9700\u8981 Android \u5305\u540D");
  const steps = [];
  const recordStep = (s) => {
    steps.push(s);
    ctx.progress.step(s);
  };
  function buildVivoSignedParams(method, bizParams) {
    const base = {
      method,
      access_key: cred.accessKey.trim(),
      timestamp: String(Date.now()),
      format: "json",
      v: "1.0",
      sign_method: "hmac",
      target_app_key: "developer",
      ...bizParams
    };
    const sorted = Object.keys(base).sort().map((k) => `${k}=${base[k]}`).join("&");
    const sign = hmacSha256Hex(cred.accessSecret.trim(), sorted);
    return new URLSearchParams({ ...base, sign });
  }
  if (ctx.action === "sync_status") {
    recordStep(`\u67E5\u8BE2 vivo \u5E94\u7528\u5546\u5E97\u7248\u672C\u5BA1\u6838\u72B6\u6001 (${pkgName})`);
    const body = buildVivoSignedParams("app.query.details", { packageName: pkgName });
    const res = await fetchFn(routerUrl, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: body.toString(),
      signal: ctx.signal
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.code !== void 0 && data.code !== 0) {
      throw new Error(`vivo \u72B6\u6001\u67E5\u8BE2\u5931\u8D25: ${String(data.msg ?? res.statusText)}`);
    }
    const status = Number(data?.data?.status ?? 0);
    const mapped = status === 4 ? "live" : status === 3 ? "rejected" : status === 2 ? "in_review" : "draft_uploaded";
    return {
      remoteStatus: mapped,
      remoteSubmissionId: pkgName,
      message: `\u5DF2\u540C\u6B65 vivo \u5E94\u7528\u5546\u5E97\u72B6\u6001 (code=${status})`,
      steps
    };
  }
  let apkSerialnumber = "";
  if (ctx.binaryBlob && existsSync4(ctx.binaryBlob.filePath)) {
    recordStep("\u4E0A\u4F20 APK \u5B89\u88C5\u5305\u81F3 vivo \u5F00\u653E\u5E73\u53F0\u7F51\u5173");
    const fileBytes = readFileSync4(ctx.binaryBlob.filePath);
    const upParams = buildVivoSignedParams("app.upload.apk.app", {
      packageName: pkgName,
      fileMd5: sha256Hex(fileBytes).slice(0, 32)
    });
    const form = new FormData();
    for (const [k, v] of upParams.entries()) form.set(k, v);
    form.set("file", new Blob([new Uint8Array(fileBytes)]), basename2(ctx.binaryBlob.filePath));
    const upRes = await fetchFn(routerUrl, {
      method: "POST",
      body: form,
      signal: ctx.signal
    });
    const upData = await upRes.json().catch(() => ({}));
    if (!upRes.ok || upData.code !== void 0 && upData.code !== 0) {
      throw new Error(`vivo \u4E0A\u4F20 APK \u5931\u8D25: ${String(upData.msg ?? upRes.statusText)}`);
    }
    apkSerialnumber = String(upData?.data?.serialnumber ?? "");
  }
  if (ctx.action === "upload_draft") {
    return {
      remoteStatus: "draft_uploaded",
      remoteSubmissionId: apkSerialnumber || pkgName,
      message: `\u5DF2\u5B8C\u6210 vivo \u5E94\u7528\u5546\u5E97\u5305\u4F53\u4E0A\u4F20 (serial=${apkSerialnumber || "staged"})`,
      steps
    };
  }
  const listing = ctx.listings.find((l) => l.locale.startsWith("zh")) ?? ctx.listings[0];
  recordStep("\u540C\u6B65 vivo \u5546\u54C1\u6587\u6848\u5E76\u6B63\u5F0F\u63D0\u4EA4\u5BA1\u6838");
  const submitParams = buildVivoSignedParams("app.sync.update.app", {
    packageName: pkgName,
    versionCode: String(ctx.release.buildNumber),
    ...apkSerialnumber ? { apk: apkSerialnumber } : {},
    onlineType: ctx.rolloutStrategy.mode === "scheduled" ? "2" : "1",
    ...ctx.rolloutStrategy.scheduledAt ? { scheOnlineTime: ctx.rolloutStrategy.scheduledAt } : {},
    simpleDesc: listing?.subtitleOrShortDesc ?? "",
    detailDesc: listing?.fullDescription ?? "",
    updateDesc: listing?.releaseNotes ?? "",
    privacyUrl: ctx.qualifications.privacyPolicyUrl,
    icpNumber: ctx.qualifications.icpFilingNo
  });
  const subRes = await fetchFn(routerUrl, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: submitParams.toString(),
    signal: ctx.signal
  });
  const subData = await subRes.json().catch(() => ({}));
  if (!subRes.ok || subData.code !== void 0 && subData.code !== 0) {
    throw new Error(`vivo \u63D0\u5BA1\u5931\u8D25: ${String(subData.msg ?? subRes.statusText)}`);
  }
  return {
    remoteStatus: "in_review",
    remoteSubmissionId: apkSerialnumber || pkgName,
    message: `\u5DF2\u63D0\u4EA4 vivo \u5E94\u7528\u5546\u5E97\u5BA1\u6838\u961F\u5217 (${pkgName})`,
    steps
  };
}
function resStatus(r) {
  return r.statusText || String(r.status);
}

// src/host/stores/api-global.ts
import { execFile as execFile2 } from "node:child_process";
import { chmodSync, existsSync as existsSync5, mkdirSync as mkdirSync3, readFileSync as readFileSync5, rmSync as rmSync2, writeFileSync as writeFileSync3 } from "node:fs";
import { tmpdir as tmpdir2 } from "node:os";
import { basename as basename3, join as join4 } from "node:path";
import { promisify } from "node:util";
var execFileAsync = promisify(execFile2);
function mapAscLocale(locale) {
  const norm = locale.trim();
  if (norm === "zh-CN") return "zh-Hans";
  if (norm === "zh-TW") return "zh-Hant";
  return norm;
}
function mapAscStateToStatus(state) {
  switch (state) {
    case "READY_FOR_SALE":
    case "PROCESSING_FOR_APP_STORE":
      return "live";
    case "PENDING_DEVELOPER_RELEASE":
    case "PENDING_APPLE_RELEASE":
      return "approved";
    case "WAITING_FOR_REVIEW":
    case "IN_REVIEW":
      return "in_review";
    case "REJECTED":
    case "METADATA_REJECTED":
    case "DEVELOPER_REJECTED":
      return "rejected";
    case "PREPARE_FOR_SUBMISSION":
    default:
      return "draft_uploaded";
  }
}
async function executeAppStoreConnectApi(ctx) {
  const cred = parseCredentialJson(
    ctx.credentialSecret,
    ["issuerId", "keyId", "privateKey"],
    "Apple App Store Connect"
  );
  const fetchFn = ctx.fetchImpl ?? fetch;
  const baseUrl = (cred.baseUrl || "https://api.appstoreconnect.apple.com/v1").replace(/\/+$/, "");
  const privateKeyPem = cred.privateKey.includes("BEGIN PRIVATE KEY") ? cred.privateKey.replace(/\\n/g, "\n") : `-----BEGIN PRIVATE KEY-----
${cred.privateKey.trim()}
-----END PRIVATE KEY-----`;
  const nowSec = Math.floor(Date.now() / 1e3);
  const token = signEs256Jwt(
    { alg: "ES256", kid: cred.keyId.trim(), typ: "JWT" },
    {
      iss: cred.issuerId.trim(),
      iat: nowSec - 10,
      exp: nowSec + 1100,
      aud: "appstoreconnect-v1"
    },
    privateKeyPem
  );
  const steps = [];
  const recordStep = (s) => {
    steps.push(s);
    ctx.progress.step(s);
  };
  async function ascJson(path, init) {
    const url = path.startsWith("http") ? path : `${baseUrl}${path}`;
    const res = await fetchFn(url, {
      ...init,
      headers: {
        authorization: `Bearer ${token}`,
        "content-type": "application/json",
        ...init?.headers ?? {}
      },
      signal: ctx.signal
    });
    const text = await res.text();
    const body = text ? JSON.parse(text) : {};
    if (!res.ok) {
      const detail = body?.errors?.[0]?.detail || body?.errors?.[0]?.title || res.statusText;
      throw new Error(`App Store Connect API (${res.status}): ${detail}`);
    }
    return body;
  }
  let appId = (ctx.remoteAppId || cred.appAppleId || "").trim();
  if (!appId) {
    const bundleId = ctx.binary?.packageIdentifier || ctx.app.primaryBundleId;
    if (!bundleId) {
      throw new Error("\u672A\u6307\u5B9A App Store Apple ID \u4E14\u7F3A\u5C11 iOS Bundle ID");
    }
    recordStep(`\u901A\u8FC7 Bundle ID (${bundleId}) \u67E5\u8BE2 App Store \u5E94\u7528\u8BB0\u5F55`);
    const appsRes = await ascJson(`/apps?filter[bundleId]=${encodeURIComponent(bundleId)}&limit=1`);
    appId = appsRes?.data?.[0]?.id ?? "";
    if (!appId) {
      throw new Error(
        `App Store Connect \u4E2D\u672A\u627E\u5230 Bundle ID "${bundleId}"\uFF0C\u8BF7\u5148\u5728\u7F51\u9875\u540E\u53F0\u65B0\u5EFA\u4E00\u6B21\u7A7A\u767D App \u6761\u76EE`
      );
    }
  }
  recordStep(`\u8BFB\u53D6 App Store \u7248\u672C\u72B6\u6001 (appId=${appId})`);
  const versionsRes = await ascJson(
    `/apps/${encodeURIComponent(appId)}/appStoreVersions?filter[platform]=IOS&limit=5`
  );
  const versions = versionsRes?.data ?? [];
  if (ctx.action === "sync_status") {
    const latest = versions.find((v) => v?.attributes?.versionString === ctx.release.versionName) ?? versions[0];
    if (!latest) {
      return {
        remoteStatus: "not_submitted",
        remoteSubmissionId: appId,
        message: "App Store \u5C1A\u65E0\u5BF9\u5E94 iOS \u7248\u672C\u8BB0\u5F55",
        steps
      };
    }
    const state = String(latest.attributes?.appStoreState ?? "PREPARE_FOR_SUBMISSION");
    return {
      remoteStatus: mapAscStateToStatus(state),
      remoteSubmissionId: String(latest.id),
      message: `\u5DF2\u540C\u6B65 App Store \u72B6\u6001: ${state} (v${latest.attributes?.versionString})`,
      steps
    };
  }
  const releaseType = ctx.rolloutStrategy.mode === "manual" ? "MANUAL" : ctx.rolloutStrategy.mode === "scheduled" ? "SCHEDULED" : "AFTER_APPROVAL";
  let versionNode = versions.find(
    (v) => v?.attributes?.versionString === ctx.release.versionName
  );
  if (!versionNode) {
    recordStep(`\u521B\u5EFA App Store \u65B0\u7248\u672C v${ctx.release.versionName}`);
    const created = await ascJson("/appStoreVersions", {
      method: "POST",
      body: JSON.stringify({
        data: {
          type: "appStoreVersions",
          attributes: {
            platform: "IOS",
            versionString: ctx.release.versionName,
            releaseType,
            ...releaseType === "SCHEDULED" && ctx.rolloutStrategy.scheduledAt ? { earliestReleaseDate: ctx.rolloutStrategy.scheduledAt } : {}
          },
          relationships: {
            app: { data: { type: "apps", id: appId } }
          }
        }
      })
    });
    versionNode = created.data;
  } else {
    recordStep(`\u66F4\u65B0 App Store \u7248\u672C\u53D1\u5E03\u7B56\u7565 (${releaseType})`);
    await ascJson(`/appStoreVersions/${encodeURIComponent(versionNode.id)}`, {
      method: "PATCH",
      body: JSON.stringify({
        data: {
          type: "appStoreVersions",
          id: versionNode.id,
          attributes: {
            releaseType,
            ...releaseType === "SCHEDULED" && ctx.rolloutStrategy.scheduledAt ? { earliestReleaseDate: ctx.rolloutStrategy.scheduledAt } : {}
          }
        }
      })
    });
  }
  const versionId = String(versionNode.id);
  const locListRes = await ascJson(
    `/appStoreVersions/${encodeURIComponent(versionId)}/appStoreVersionLocalizations?limit=50`
  );
  const existingLocs = locListRes?.data ?? [];
  for (const listing of ctx.listings) {
    const ascLocale = mapAscLocale(listing.locale);
    const matched = existingLocs.find((l) => l?.attributes?.locale === ascLocale);
    const attrs = {
      description: listing.fullDescription,
      keywords: listing.keywords,
      promotionalText: listing.promotionalText || void 0,
      whatsNew: listing.releaseNotes || void 0,
      supportUrl: ctx.qualifications.supportUrl || void 0,
      marketingUrl: ctx.qualifications.marketingUrl || void 0
    };
    let locId = matched?.id;
    if (locId) {
      recordStep(`\u66F4\u65B0 App Store \u672C\u5730\u5316\u6587\u6848 (${ascLocale})`);
      await ascJson(`/appStoreVersionLocalizations/${encodeURIComponent(locId)}`, {
        method: "PATCH",
        body: JSON.stringify({
          data: {
            type: "appStoreVersionLocalizations",
            id: locId,
            attributes: attrs
          }
        })
      });
    } else {
      recordStep(`\u65B0\u5EFA App Store \u672C\u5730\u5316\u6587\u6848 (${ascLocale})`);
      const createdLoc = await ascJson("/appStoreVersionLocalizations", {
        method: "POST",
        body: JSON.stringify({
          data: {
            type: "appStoreVersionLocalizations",
            attributes: { locale: ascLocale, ...attrs },
            relationships: {
              appStoreVersion: { data: { type: "appStoreVersions", id: versionId } }
            }
          }
        })
      });
      locId = createdLoc?.data?.id;
    }
    const shots = ctx.visuals.filter((v) => v.locale === listing.locale && v.slotKind === "iphone_69").sort((a, b) => a.slideOrder - b.slideOrder);
    if (locId && shots.length > 0) {
      await uploadAscScreenshots({
        ascJson,
        fetchFn,
        localizationId: locId,
        shots,
        getBlob: ctx.getBlob,
        signal: ctx.signal,
        recordStep
      });
    }
  }
  if (ctx.runAltool !== false && process.platform === "darwin" && ctx.binaryBlob && existsSync5(ctx.binaryBlob.filePath)) {
    await uploadIpaViaAltool({
      ipaPath: ctx.binaryBlob.filePath,
      keyId: cred.keyId.trim(),
      issuerId: cred.issuerId.trim(),
      privateKeyPem,
      recordStep
    });
  }
  const reviewNoteText = ctx.listings[0]?.reviewNotes || ctx.release.complianceSummary?.reviewerNotesDraft || "";
  if (ctx.qualifications.testAccount || reviewNoteText) {
    recordStep("\u540C\u6B65 App Store \u5BA1\u6838\u6D4B\u8BD5\u8D26\u53F7\u4E0E\u5907\u6CE8");
    try {
      await ascJson("/appStoreReviewDetails", {
        method: "POST",
        body: JSON.stringify({
          data: {
            type: "appStoreReviewDetails",
            attributes: {
              demoAccountRequired: Boolean(ctx.qualifications.testAccount),
              demoAccountName: ctx.qualifications.testAccount || void 0,
              demoAccountPassword: ctx.testPasswordPlaintext || void 0,
              notes: reviewNoteText || void 0
            },
            relationships: {
              appStoreVersion: { data: { type: "appStoreVersions", id: versionId } }
            }
          }
        })
      });
    } catch {
    }
  }
  if (ctx.action === "upload_draft") {
    return {
      remoteStatus: "draft_uploaded",
      remoteSubmissionId: versionId,
      message: `App Store Connect \u8349\u7A3F\u6587\u6848\u4E0E\u622A\u56FE\u5DF2\u540C\u6B65\u5B8C\u6210 (versionId=${versionId})`,
      steps
    };
  }
  if (ctx.action === "rollout_production") {
    if ((ctx.rolloutStrategy.rolloutPercent ?? 100) < 100) {
      recordStep("\u5F00\u542F App Store 7 \u5929\u5206\u9636\u6BB5\u7070\u5EA6\u53D1\u5E03 (Phased Release)");
      await ascJson("/appStoreVersionPhasedReleases", {
        method: "POST",
        body: JSON.stringify({
          data: {
            type: "appStoreVersionPhasedReleases",
            attributes: { phasedReleaseState: "ACTIVE" },
            relationships: {
              appStoreVersion: { data: { type: "appStoreVersions", id: versionId } }
            }
          }
        })
      });
    } else {
      recordStep("\u89E6\u53D1 App Store \u8FC7\u5BA1\u7248\u672C\u6B63\u5F0F\u5168\u91CF\u4E0A\u67B6");
      await ascJson("/appStoreVersionReleaseRequests", {
        method: "POST",
        body: JSON.stringify({
          data: {
            type: "appStoreVersionReleaseRequests",
            relationships: {
              appStoreVersion: { data: { type: "appStoreVersions", id: versionId } }
            }
          }
        })
      });
    }
    return {
      remoteStatus: "live",
      remoteSubmissionId: versionId,
      message: "\u5DF2\u5411 App Store Connect \u53D1\u9001\u751F\u4EA7\u53D1\u5E03\u6307\u4EE4",
      steps
    };
  }
  recordStep("\u521B\u5EFA\u5E76\u63D0\u4EA4 App Store Review Submission \u5BA1\u6838\u5355");
  const subCreated = await ascJson("/reviewSubmissions", {
    method: "POST",
    body: JSON.stringify({
      data: {
        type: "reviewSubmissions",
        attributes: { platform: "IOS" },
        relationships: { app: { data: { type: "apps", id: appId } } }
      }
    })
  });
  const reviewSubId = String(subCreated.data.id);
  await ascJson("/reviewSubmissionItems", {
    method: "POST",
    body: JSON.stringify({
      data: {
        type: "reviewSubmissionItems",
        relationships: {
          reviewSubmission: { data: { type: "reviewSubmissions", id: reviewSubId } },
          appStoreVersion: { data: { type: "appStoreVersions", id: versionId } }
        }
      }
    })
  });
  await ascJson(`/reviewSubmissions/${encodeURIComponent(reviewSubId)}`, {
    method: "PATCH",
    body: JSON.stringify({
      data: {
        type: "reviewSubmissions",
        id: reviewSubId,
        attributes: { submitted: true }
      }
    })
  });
  return {
    remoteStatus: "in_review",
    remoteSubmissionId: reviewSubId,
    message: `\u5DF2\u6B63\u5F0F\u63D0\u4EA4 App Store \u5BA1\u6838\u961F\u5217 (submissionId=${reviewSubId})`,
    steps
  };
}
async function uploadAscScreenshots(params) {
  const setsRes = await params.ascJson(
    `/appStoreVersionLocalizations/${encodeURIComponent(params.localizationId)}/appScreenshotSets?limit=20`
  );
  let setNode = (setsRes?.data ?? []).find(
    (s) => s?.attributes?.screenshotDisplayType === "APP_IPHONE_67" || s?.attributes?.screenshotDisplayType === "APP_IPHONE_69"
  );
  if (!setNode) {
    const createdSet = await params.ascJson("/appScreenshotSets", {
      method: "POST",
      body: JSON.stringify({
        data: {
          type: "appScreenshotSets",
          attributes: { screenshotDisplayType: "APP_IPHONE_67" },
          relationships: {
            appStoreVersionLocalization: {
              data: { type: "appStoreVersionLocalizations", id: params.localizationId }
            }
          }
        }
      })
    });
    setNode = createdSet.data;
  }
  params.recordStep(`\u4E0A\u4F20 ${params.shots.length} \u5F20 iPhone \u5BA3\u4F20\u622A\u56FE\u81F3 App Store Connect`);
  for (const shot of params.shots.slice(0, 10)) {
    const blob = params.getBlob(shot.blobId);
    if (!blob || !existsSync5(blob.filePath)) continue;
    const bytes = readFileSync5(blob.filePath);
    const checksum = md5Hex(bytes);
    const reserved = await params.ascJson("/appScreenshots", {
      method: "POST",
      body: JSON.stringify({
        data: {
          type: "appScreenshots",
          attributes: {
            fileSize: bytes.length,
            fileName: basename3(blob.originalName || `shot-${shot.slideOrder + 1}.png`)
          },
          relationships: {
            appScreenshotSet: { data: { type: "appScreenshotSets", id: setNode.id } }
          }
        }
      })
    });
    const screenshotId = String(reserved.data.id);
    const uploadOps = reserved.data?.attributes?.uploadOperations ?? [];
    for (const op of uploadOps) {
      const headers = {};
      for (const h of op.requestHeaders ?? []) headers[h.name] = h.value;
      const chunk = bytes.subarray(op.offset, op.offset + op.length);
      const upRes = await params.fetchFn(op.url, {
        method: op.method || "PUT",
        headers,
        body: new Uint8Array(chunk),
        signal: params.signal
      });
      if (!upRes.ok) {
        throw new Error(`\u4E0A\u4F20 App Store \u622A\u56FE\u5206\u7247\u5931\u8D25 (${upRes.status})`);
      }
    }
    await params.ascJson(`/appScreenshots/${encodeURIComponent(screenshotId)}`, {
      method: "PATCH",
      body: JSON.stringify({
        data: {
          type: "appScreenshots",
          id: screenshotId,
          attributes: {
            uploaded: true,
            sourceFileChecksum: checksum
          }
        }
      })
    });
  }
}
async function uploadIpaViaAltool(params) {
  const keyDir = join4(tmpdir2(), `akl-asc-keys-${Date.now()}`);
  mkdirSync3(keyDir, { recursive: true, mode: 448 });
  const p8Path = join4(keyDir, `AuthKey_${params.keyId}.p8`);
  writeFileSync3(p8Path, params.privateKeyPem, { mode: 384 });
  try {
    chmodSync(p8Path, 384);
  } catch {
  }
  params.recordStep(`\u8C03\u7528 macOS xcrun altool \u4E0A\u4F20 IPA \u4E8C\u8FDB\u5236\u5305 (${basename3(params.ipaPath)})`);
  try {
    await execFileAsync(
      "xcrun",
      [
        "altool",
        "--upload-app",
        "-f",
        params.ipaPath,
        "-t",
        "ios",
        "--apiKey",
        params.keyId,
        "--apiIssuer",
        params.issuerId
      ],
      {
        env: { ...process.env, API_PRIVATE_KEYS_DIR: keyDir },
        timeout: 6e5
      }
    );
  } finally {
    rmSync2(keyDir, { recursive: true, force: true });
  }
}
async function executeGooglePlayApi(ctx) {
  const cred = parseCredentialJson(
    ctx.credentialSecret,
    ["client_email", "private_key"],
    "Google Play Service Account"
  );
  const fetchFn = ctx.fetchImpl ?? fetch;
  const tokenUri = cred.token_uri || "https://oauth2.googleapis.com/token";
  const apiBase = (cred.apiBaseUrl || "https://androidpublisher.googleapis.com/androidpublisher/v3").replace(/\/+$/, "");
  const uploadBase = (cred.uploadBaseUrl || "https://androidpublisher.googleapis.com/upload/androidpublisher/v3").replace(/\/+$/, "");
  const packageName = (ctx.remoteAppId || ctx.binary?.packageIdentifier || ctx.app.primaryPackageName).trim();
  if (!packageName) {
    throw new Error("\u7F3A\u5C11 Android \u5305\u540D (packageName)\uFF0C\u65E0\u6CD5\u8C03\u7528 Google Play Developer API");
  }
  const steps = [];
  const recordStep = (s) => {
    steps.push(s);
    ctx.progress.step(s);
  };
  recordStep(`\u5411 Google OAuth2 \u7533\u8BF7 androidpublisher \u8BBF\u95EE\u4EE4\u724C (${cred.client_email})`);
  const nowSec = Math.floor(Date.now() / 1e3);
  const privateKeyPem = cred.private_key.replace(/\\n/g, "\n");
  const assertion = signRs256Jwt(
    { alg: "RS256", typ: "JWT" },
    {
      iss: cred.client_email,
      scope: "https://www.googleapis.com/auth/androidpublisher",
      aud: tokenUri,
      iat: nowSec - 10,
      exp: nowSec + 3500
    },
    privateKeyPem
  );
  const tokenRes = await fetchFn(tokenUri, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion
    }).toString(),
    signal: ctx.signal
  });
  const tokenJson = await tokenRes.json().catch(() => ({}));
  if (!tokenRes.ok || typeof tokenJson.access_token !== "string") {
    throw new Error(
      `Google OAuth2 \u9274\u6743\u5931\u8D25 (${tokenRes.status}): ${String(tokenJson.error_description ?? tokenJson.error ?? tokenRes.statusText)}`
    );
  }
  const accessToken = tokenJson.access_token;
  async function playJson(url, init) {
    const res = await fetchFn(url, {
      ...init,
      headers: {
        authorization: `Bearer ${accessToken}`,
        "content-type": "application/json",
        ...init?.headers ?? {}
      },
      signal: ctx.signal
    });
    const text = await res.text();
    const body = text ? JSON.parse(text) : {};
    if (!res.ok) {
      const msg = body?.error?.message || res.statusText;
      throw new Error(`Google Play API (${res.status}): ${msg}`);
    }
    return body;
  }
  const pkgEnc = encodeURIComponent(packageName);
  recordStep(`\u5F00\u542F Google Play Edit \u4E8B\u52A1 (${packageName})`);
  const editObj = await playJson(`${apiBase}/applications/${pkgEnc}/edits`, {
    method: "POST",
    body: JSON.stringify({})
  });
  const editId = encodeURIComponent(String(editObj.id));
  if (ctx.action === "sync_status") {
    const tracksObj = await playJson(`${apiBase}/applications/${pkgEnc}/edits/${editId}/tracks`);
    await fetchFn(`${apiBase}/applications/${pkgEnc}/edits/${editId}`, {
      method: "DELETE",
      headers: { authorization: `Bearer ${accessToken}` },
      signal: ctx.signal
    }).catch(() => {
    });
    const tracks = tracksObj?.tracks ?? [];
    const prodTrack = tracks.find((t) => t.track === "production") ?? tracks[0];
    const latestRel = prodTrack?.releases?.[0];
    const gStatus = String(latestRel?.status ?? "");
    const mapped = gStatus === "completed" || gStatus === "inProgress" ? "live" : gStatus === "draft" ? "draft_uploaded" : "not_submitted";
    return {
      remoteStatus: mapped,
      remoteSubmissionId: String(editObj.id),
      message: `Google Play \u5F53\u524D\u8F68\u9053 (${prodTrack?.track ?? "none"}) \u72B6\u6001: ${gStatus || "\u65E0\u53D1\u5E03\u8BB0\u5F55"}`,
      steps
    };
  }
  let uploadedVersionCode = ctx.release.buildNumber;
  if (ctx.binary && ctx.binaryBlob && existsSync5(ctx.binaryBlob.filePath)) {
    const binBytes = readFileSync5(ctx.binaryBlob.filePath);
    const isAab = ctx.binary.platform === "android_aab";
    const endpoint = isAab ? `${uploadBase}/applications/${pkgEnc}/edits/${editId}/bundles?uploadType=media` : `${uploadBase}/applications/${pkgEnc}/edits/${editId}/apks?uploadType=media`;
    recordStep(`\u4E0A\u4F20 ${isAab ? "Android App Bundle (.aab)" : "APK"} \u81F3 Google Play`);
    const upRes = await fetchFn(endpoint, {
      method: "POST",
      headers: {
        authorization: `Bearer ${accessToken}`,
        "content-type": "application/octet-stream"
      },
      body: new Uint8Array(binBytes),
      signal: ctx.signal
    });
    const upJson = await upRes.json().catch(() => ({}));
    if (!upRes.ok) {
      throw new Error(
        `Google Play \u4E0A\u4F20\u5305\u4F53\u5931\u8D25 (${upRes.status}): ${String(upJson.error?.message ?? upRes.statusText)}`
      );
    }
    if (typeof upJson.versionCode === "number") {
      uploadedVersionCode = upJson.versionCode;
    }
  }
  for (const listing of ctx.listings) {
    const lang = encodeURIComponent(listing.locale);
    recordStep(`\u540C\u6B65 Google Play \u591A\u8BED\u8A00\u5546\u54C1\u8BE6\u60C5 (${listing.locale})`);
    await playJson(`${apiBase}/applications/${pkgEnc}/edits/${editId}/listings/${lang}`, {
      method: "PUT",
      body: JSON.stringify({
        language: listing.locale,
        title: listing.appTitle,
        shortDescription: listing.subtitleOrShortDesc,
        fullDescription: listing.fullDescription
      })
    });
    const fgVis = ctx.visuals.find(
      (v) => v.locale === listing.locale && v.slotKind === "feature_graphic"
    );
    const fgBlob = ctx.getBlob(fgVis?.blobId);
    if (fgBlob && existsSync5(fgBlob.filePath)) {
      recordStep(`\u4E0A\u4F20 Google Play \u7F6E\u9876\u5927\u56FE Feature Graphic (${listing.locale})`);
      await uploadPlayImage({
        fetchFn,
        uploadBase,
        pkgEnc,
        editId,
        lang,
        imageType: "featureGraphic",
        bytes: readFileSync5(fgBlob.filePath),
        accessToken,
        signal: ctx.signal
      });
    }
    const shots = ctx.visuals.filter((v) => v.locale === listing.locale && v.slotKind === "phone_1080x1920").sort((a, b) => a.slideOrder - b.slideOrder).slice(0, 8);
    if (shots.length > 0) {
      recordStep(`\u4E0A\u4F20 ${shots.length} \u5F20 Google Play \u624B\u673A\u622A\u56FE (${listing.locale})`);
      for (const s of shots) {
        const b = ctx.getBlob(s.blobId);
        if (!b || !existsSync5(b.filePath)) continue;
        await uploadPlayImage({
          fetchFn,
          uploadBase,
          pkgEnc,
          editId,
          lang,
          imageType: "phoneScreenshots",
          bytes: readFileSync5(b.filePath),
          accessToken,
          signal: ctx.signal
        });
      }
    }
  }
  const isDraftOnly = ctx.action === "upload_draft";
  const pct = ctx.rolloutStrategy.rolloutPercent ?? 100;
  const releaseStatus = isDraftOnly ? "draft" : pct < 100 ? "inProgress" : "completed";
  const releaseNotes = ctx.listings.filter((l) => l.releaseNotes.trim()).map((l) => ({
    language: l.locale,
    text: l.releaseNotes.slice(0, 500)
  }));
  recordStep(`\u914D\u7F6E Google Play production \u8F68\u9053\u72B6\u6001 (${releaseStatus}, versionCode=${uploadedVersionCode})`);
  await playJson(`${apiBase}/applications/${pkgEnc}/edits/${editId}/tracks/production`, {
    method: "PUT",
    body: JSON.stringify({
      track: "production",
      releases: [
        {
          name: ctx.release.versionName,
          versionCodes: [String(uploadedVersionCode)],
          status: releaseStatus,
          ...releaseStatus === "inProgress" ? { userFraction: pct / 100 } : {},
          ...releaseNotes.length > 0 ? { releaseNotes } : {}
        }
      ]
    })
  });
  recordStep("\u63D0\u4EA4 Google Play Edit \u4E8B\u52A1\u751F\u6548 (:commit)");
  await playJson(`${apiBase}/applications/${pkgEnc}/edits/${editId}:commit`, {
    method: "POST"
  });
  return {
    remoteStatus: isDraftOnly ? "draft_uploaded" : "in_review",
    remoteSubmissionId: decodeURIComponent(editId),
    message: isDraftOnly ? `\u5DF2\u4E0A\u4F20\u8349\u7A3F\u81F3 Google Play Console (editId=${decodeURIComponent(editId)})` : `\u5DF2\u63D0\u4EA4 Google Play \u751F\u4EA7\u8F68\u9053\u53D1\u5E03\u5BA1\u6838 (${pct < 100 ? `\u7070\u5EA6 ${pct}%` : "\u5168\u91CF\u53D1\u5E03"})`,
    steps
  };
}
async function uploadPlayImage(params) {
  const res = await params.fetchFn(
    `${params.uploadBase}/applications/${params.pkgEnc}/edits/${params.editId}/listings/${params.lang}/${params.imageType}?uploadType=media`,
    {
      method: "POST",
      headers: {
        authorization: `Bearer ${params.accessToken}`,
        "content-type": "image/png"
      },
      body: new Uint8Array(params.bytes),
      signal: params.signal
    }
  );
  if (!res.ok) {
    throw new Error(`Google Play \u4E0A\u4F20\u56FE\u7247 (${params.imageType}) \u5931\u8D25 (${res.status})`);
  }
}

// src/host/stores/browser-engine.ts
init_stores();
import { existsSync as existsSync6, mkdirSync as mkdirSync4, writeFileSync as writeFileSync4 } from "node:fs";
import { join as join5 } from "node:path";
var PORTAL_PRESETS = {
  myapp: {
    portalUrl: "https://open.tencent.com/developer_center/app_manage",
    loginPatterns: ["login", "passport", "qq.com/oauth"],
    titleSelectors: ['input[placeholder*="\u5E94\u7528\u540D\u79F0"]', 'input[name*="appName"]'],
    shortDescSelectors: ['input[placeholder*="\u4E00\u53E5\u8BDD\u7B80\u4ECB"]', 'input[name*="brief"]'],
    fullDescSelectors: ['textarea[placeholder*="\u5E94\u7528\u7B80\u4ECB"]', 'textarea[name*="description"]'],
    releaseNotesSelectors: ['textarea[placeholder*="\u66F4\u65B0\u8BF4\u660E"]', 'textarea[name*="updateDesc"]'],
    keywordsSelectors: ['input[placeholder*="\u5173\u952E\u8BCD"]', 'input[name*="keyword"]'],
    icpSelectors: ['input[placeholder*="\u5907\u6848\u53F7"]', 'input[name*="icp"]'],
    privacyUrlSelectors: ['input[placeholder*="\u9690\u79C1"]', 'input[name*="privacyUrl"]'],
    binaryInputSelectors: ['input[type="file"][accept*=".apk"]'],
    screenshotInputSelectors: ['input[type="file"][accept*="image"]']
  },
  app_store: {
    portalUrl: "https://appstoreconnect.apple.com/apps",
    loginPatterns: ["idmsa.apple.com", "signin"],
    titleSelectors: ['input[name="name"]'],
    shortDescSelectors: ['input[name="subtitle"]'],
    fullDescSelectors: ['div[aria-label*="Description"]', 'textarea[name="description"]'],
    releaseNotesSelectors: [`div[aria-label*="What's New"]`, 'textarea[name="whatsNew"]'],
    keywordsSelectors: ['input[name="keywords"]'],
    icpSelectors: ['input[name*="icp"]'],
    privacyUrlSelectors: ['input[name="privacyPolicyUrl"]'],
    binaryInputSelectors: [],
    screenshotInputSelectors: ['input[type="file"][accept*="image/png"]']
  },
  google_play: {
    portalUrl: "https://play.google.com/console",
    loginPatterns: ["accounts.google.com"],
    titleSelectors: ['input[aria-label*="App name"]', 'input[aria-label*="\u5E94\u7528\u540D\u79F0"]'],
    shortDescSelectors: ['input[aria-label*="Short description"]', 'input[aria-label*="\u7B80\u77ED\u63CF\u8FF0"]'],
    fullDescSelectors: ['textarea[aria-label*="Full description"]', 'textarea[aria-label*="\u5B8C\u6574\u63CF\u8FF0"]'],
    releaseNotesSelectors: ['textarea[aria-label*="Release notes"]'],
    keywordsSelectors: [],
    icpSelectors: [],
    privacyUrlSelectors: ['input[aria-label*="Privacy policy"]'],
    binaryInputSelectors: ['input[type="file"][accept*=".aab"]'],
    screenshotInputSelectors: ['input[type="file"][accept*="image"]']
  },
  huawei: {
    portalUrl: "https://developer.huawei.com/consumer/cn/service/josp/agc/index.html",
    loginPatterns: ["id1.cloud.huawei.com", "uniportal"],
    titleSelectors: ['input[placeholder*="\u5E94\u7528\u540D\u79F0"]'],
    shortDescSelectors: ['input[placeholder*="\u7B80\u77ED\u4ECB\u7ECD"]', 'textarea[placeholder*="\u7B80\u77ED\u4ECB\u7ECD"]'],
    fullDescSelectors: ['textarea[placeholder*="\u8BE6\u7EC6\u4ECB\u7ECD"]'],
    releaseNotesSelectors: ['textarea[placeholder*="\u65B0\u529F\u80FD"]'],
    keywordsSelectors: ['input[placeholder*="\u641C\u7D22\u5173\u952E\u8BCD"]'],
    icpSelectors: ['input[placeholder*="\u5907\u6848"]'],
    privacyUrlSelectors: ['input[placeholder*="\u9690\u79C1\u58F0\u660E"]'],
    binaryInputSelectors: ['input[type="file"][accept*=".apk"],input[type="file"][accept*=".app"]'],
    screenshotInputSelectors: ['input[type="file"][accept*="image"]']
  },
  xiaomi: {
    portalUrl: "https://dev.mi.com/console/appservice/",
    loginPatterns: ["account.xiaomi.com"],
    titleSelectors: ['input[placeholder*="\u5E94\u7528\u540D\u79F0"]'],
    shortDescSelectors: ['input[placeholder*="\u4E00\u53E5\u8BDD\u7B80\u4ECB"]'],
    fullDescSelectors: ['textarea[placeholder*="\u5E94\u7528\u4ECB\u7ECD"]'],
    releaseNotesSelectors: ['textarea[placeholder*="\u65B0\u7248\u7279\u6027"]'],
    keywordsSelectors: ['input[placeholder*="\u5173\u952E\u8BCD"]'],
    icpSelectors: ['input[placeholder*="ICP\u5907\u6848"]'],
    privacyUrlSelectors: ['input[placeholder*="\u9690\u79C1\u653F\u7B56"]'],
    binaryInputSelectors: ['input[type="file"][accept*=".apk"]'],
    screenshotInputSelectors: ['input[type="file"][accept*="image"]']
  },
  oppo: {
    portalUrl: "https://open.oppomobile.com/",
    loginPatterns: ["id.heytap.com", "login"],
    titleSelectors: ['input[placeholder*="\u5E94\u7528\u540D\u79F0"]'],
    shortDescSelectors: ['input[placeholder*="\u4E00\u53E5\u8BDD\u7B80\u4ECB"]'],
    fullDescSelectors: ['textarea[placeholder*="\u8F6F\u4EF6\u4ECB\u7ECD"]'],
    releaseNotesSelectors: ['textarea[placeholder*="\u66F4\u65B0\u8BF4\u660E"]'],
    keywordsSelectors: ['input[placeholder*="\u641C\u7D22\u8BCD"]'],
    icpSelectors: ['input[placeholder*="\u5907\u6848\u53F7"]'],
    privacyUrlSelectors: ['input[placeholder*="\u9690\u79C1\u653F\u7B56\u7F51\u5740"]'],
    binaryInputSelectors: ['input[type="file"][accept*=".apk"]'],
    screenshotInputSelectors: ['input[type="file"][accept*="image"]']
  },
  vivo: {
    portalUrl: "https://dev.vivo.com.cn/",
    loginPatterns: ["passport.vivo.com.cn"],
    titleSelectors: ['input[placeholder*="\u5E94\u7528\u540D\u79F0"]'],
    shortDescSelectors: ['input[placeholder*="\u4E00\u53E5\u8BDD\u7B80\u4ECB"]'],
    fullDescSelectors: ['textarea[placeholder*="\u5E94\u7528\u7B80\u4ECB"]'],
    releaseNotesSelectors: ['textarea[placeholder*="\u66F4\u65B0\u8BF4\u660E"]'],
    keywordsSelectors: ['input[placeholder*="\u5173\u952E\u8BCD"]'],
    icpSelectors: ['input[placeholder*="\u5907\u6848"]'],
    privacyUrlSelectors: ['input[placeholder*="\u9690\u79C1\u6743\u653F\u7B56"]'],
    binaryInputSelectors: ['input[type="file"][accept*=".apk"]'],
    screenshotInputSelectors: ['input[type="file"][accept*="image"]']
  },
  honor: {
    portalUrl: "https://developer.honor.com/cn/",
    loginPatterns: ["hihonor.com", "login"],
    titleSelectors: ['input[placeholder*="\u5E94\u7528\u540D\u79F0"]'],
    shortDescSelectors: ['input[placeholder*="\u4E00\u53E5\u8BDD\u7B80\u4ECB"]'],
    fullDescSelectors: ['textarea[placeholder*="\u5E94\u7528\u4ECB\u7ECD"]'],
    releaseNotesSelectors: ['textarea[placeholder*="\u7248\u672C\u66F4\u65B0\u8BF4\u660E"]'],
    keywordsSelectors: ['input[placeholder*="\u6807\u7B7E"]'],
    icpSelectors: ['input[placeholder*="\u5907\u6848"]'],
    privacyUrlSelectors: ['input[placeholder*="\u9690\u79C1\u58F0\u660E\u94FE\u63A5"]'],
    binaryInputSelectors: ['input[type="file"][accept*=".apk"]'],
    screenshotInputSelectors: ['input[type="file"][accept*="image"]']
  }
};
function buildStoreBrowserPlaybook(params) {
  const spec = STORE_SPECS[params.storeId];
  const preset = PORTAL_PRESETS[params.storeId];
  const portalUrl = params.consoleUrlOverride?.trim() || preset.portalUrl;
  const listing = params.listing;
  const fields = [];
  if (listing?.appTitle) {
    fields.push({
      field: "appTitle",
      label: "\u5E94\u7528\u540D\u79F0",
      selectors: preset.titleSelectors,
      value: listing.appTitle
    });
  }
  if (listing?.subtitleOrShortDesc) {
    fields.push({
      field: "subtitleOrShortDesc",
      label: spec.subtitleLabel,
      selectors: preset.shortDescSelectors,
      value: listing.subtitleOrShortDesc
    });
  }
  if (listing?.fullDescription) {
    fields.push({
      field: "fullDescription",
      label: "\u5B8C\u6574\u5E94\u7528\u63CF\u8FF0",
      selectors: preset.fullDescSelectors,
      value: listing.fullDescription
    });
  }
  if (listing?.releaseNotes) {
    fields.push({
      field: "releaseNotes",
      label: "\u7248\u672C\u66F4\u65B0\u8BF4\u660E",
      selectors: preset.releaseNotesSelectors,
      value: listing.releaseNotes
    });
  }
  if (spec.keywordsRule.supported && listing?.keywords && preset.keywordsSelectors.length > 0) {
    fields.push({
      field: "keywords",
      label: "\u641C\u7D22\u5173\u952E\u8BCD",
      selectors: preset.keywordsSelectors,
      value: listing.keywords
    });
  }
  if (spec.requiresIcpFiling && params.qualifications.icpFilingNo && preset.icpSelectors.length > 0) {
    fields.push({
      field: "icpFilingNo",
      label: "App ICP \u5907\u6848\u53F7",
      selectors: preset.icpSelectors,
      value: params.qualifications.icpFilingNo
    });
  }
  if (params.qualifications.privacyPolicyUrl && preset.privacyUrlSelectors.length > 0) {
    fields.push({
      field: "privacyPolicyUrl",
      label: "\u9690\u79C1\u653F\u7B56 URL",
      selectors: preset.privacyUrlSelectors,
      value: params.qualifications.privacyPolicyUrl
    });
  }
  const uploads = [];
  if (params.binaryBlob && existsSync6(params.binaryBlob.filePath) && preset.binaryInputSelectors.length > 0) {
    uploads.push({
      kind: "binary",
      label: "\u5B89\u88C5\u5305\u6587\u4EF6",
      selectors: preset.binaryInputSelectors,
      filePaths: [params.binaryBlob.filePath]
    });
  }
  const targetSlot = params.storeId === "app_store" ? "iphone_69" : "phone_1080x1920";
  const shotPaths = params.visuals.filter((v) => v.slotKind === targetSlot).sort((a, b) => a.slideOrder - b.slideOrder).map((v) => params.getBlob(v.blobId)?.filePath).filter((p) => Boolean(p && existsSync6(p)));
  if (shotPaths.length > 0 && preset.screenshotInputSelectors.length > 0) {
    uploads.push({
      kind: "screenshots",
      label: "\u5BA3\u4F20\u622A\u56FE\u96C6\u5408",
      selectors: preset.screenshotInputSelectors,
      filePaths: shotPaths
    });
  }
  return {
    storeId: params.storeId,
    storeName: spec.name,
    portalUrl,
    loginUrlPatterns: preset.loginPatterns,
    fields,
    uploads,
    submitGuardNotice: "\u5B89\u5168\u7EA2\u7EBF\uFF1A\u81EA\u52A8\u586B\u62A5\u5728\u5B8C\u6210\u6240\u6709\u6587\u672C\u4E0E\u56FE\u7247\u6302\u8F7D\u540E\u5FC5\u987B\u7ACB\u5373\u6682\u505C\uFF0C\u4E25\u7981\u81EA\u52A8\u70B9\u51FB\u300C\u63D0\u4EA4\u5BA1\u6838 / \u53D1\u5E03\u4E0A\u7EBF\u300D\u6309\u94AE\uFF0C\u987B\u4EA4\u7531\u5F00\u53D1\u8005\u4EBA\u5DE5\u6838\u9A8C\u70B9\u51FB\u3002"
  };
}
async function executeBrowserSemiAutoFlow(params) {
  mkdirSync4(params.stagedExportDir, { recursive: true });
  const playbookPath = join5(params.stagedExportDir, "browser-playbook.json");
  const playwrightScriptPath = join5(params.stagedExportDir, "autofill-playwright.mjs");
  writeFileSync4(playbookPath, JSON.stringify(params.playbook, null, 2), "utf8");
  writeFileSync4(playwrightScriptPath, generatePlaywrightScript(params.playbook), "utf8");
  const agentRelayPrompt = buildAgentBrowserRelayInstruction(params.playbook, params.stagedExportDir);
  const rawBrowserSvc = params.ctx?.get("browserUse");
  const driver = typeof rawBrowserSvc?.activeDriver === "function" ? rawBrowserSvc.activeDriver() : rawBrowserSvc;
  if (driver && typeof driver.navigate === "function") {
    const nav = await driver.navigate(params.playbook.portalUrl);
    const landedUrl = nav?.url || await driver.currentUrl?.() || params.playbook.portalUrl;
    const hitLoginGate = params.playbook.loginUrlPatterns.some(
      (pat) => landedUrl.toLowerCase().includes(pat.toLowerCase())
    );
    if (hitLoginGate) {
      return {
        status: "awaiting_login",
        portalUrl: params.playbook.portalUrl,
        playbookPath,
        playwrightScriptPath,
        filledFieldsCount: 0,
        uploadedFilesCount: 0,
        agentRelayPrompt,
        message: `\u5DF2\u5728\u6D4F\u89C8\u5668\u6253\u5F00 ${params.playbook.storeName} \u540E\u53F0 (${landedUrl})\uFF0C\u68C0\u6D4B\u5230\u9700\u8981\u626B\u7801/\u767B\u5F55\u5F00\u53D1\u8005\u8D26\u53F7\u3002\u8BF7\u5B8C\u6210\u767B\u5F55\u540E\u518D\u6B21\u70B9\u51FB\u300C\u7F51\u9875\u534A\u81EA\u52A8\u586B\u8868\u300D\u7EE7\u7EED\u81EA\u52A8\u586B\u5145\u3002`
      };
    }
    let filledFieldsCount = 0;
    if (typeof driver.fill === "function") {
      for (const field of params.playbook.fields) {
        for (const sel of field.selectors) {
          try {
            const ok = await driver.fill(sel, field.value);
            if (ok) {
              filledFieldsCount++;
              break;
            }
          } catch {
          }
        }
      }
    }
    let uploadedFilesCount = 0;
    if (typeof driver.uploadFiles === "function") {
      for (const up of params.playbook.uploads) {
        for (const sel of up.selectors) {
          try {
            const ok = await driver.uploadFiles(sel, up.filePaths);
            if (ok) {
              uploadedFilesCount += up.filePaths.length;
              break;
            }
          } catch {
          }
        }
      }
    }
    return {
      status: "filled_awaiting_human_submit",
      portalUrl: params.playbook.portalUrl,
      playbookPath,
      playwrightScriptPath,
      filledFieldsCount,
      uploadedFilesCount,
      agentRelayPrompt,
      message: `${params.playbook.storeName} \u7F51\u9875\u540E\u53F0\u5DF2\u534A\u81EA\u52A8\u586B\u5165 ${filledFieldsCount} \u9879\u6587\u6848\u3001\u6302\u8F7D ${uploadedFilesCount} \u4E2A\u6587\u4EF6\uFF0C\u5E76\u5DF2\u6309\u5B89\u5168\u95E8\u7981\u505C\u5728\u300C\u63D0\u4EA4\u5BA1\u6838\u300D\u6309\u94AE\u4E4B\u524D\uFF0C\u8BF7\u4EBA\u5DE5\u6838\u5BF9\u65E0\u8BEF\u540E\u70B9\u51FB\u63D0\u4EA4\u3002`
    };
  }
  return {
    status: "playbook_staged",
    portalUrl: params.playbook.portalUrl,
    playbookPath,
    playwrightScriptPath,
    filledFieldsCount: 0,
    uploadedFilesCount: 0,
    agentRelayPrompt,
    message: `\u5DF2\u751F\u6210 ${params.playbook.storeName} \u7F51\u9875\u534A\u81EA\u52A8\u586B\u8868\u5267\u672C (${playbookPath}) \u4E0E\u72EC\u7ACB\u53EF\u6267\u884C\u811A\u672C (${playwrightScriptPath})\uFF1B\u4E5F\u53EF\u5728 DSH \u5BF9\u8BDD\u4E2D\u8C03\u7528 launch_browser_assist \u9A71\u52A8\u6D4F\u89C8\u5668\u4EE3\u7406\u81EA\u52A8\u586B\u8868\u3002`
  };
}
function buildAgentBrowserRelayInstruction(playbook, stagedDir) {
  const lines = [
    `\u8BF7\u4F7F\u7528\u6D4F\u89C8\u5668\u5DE5\u5177\u6253\u5F00\u300C${playbook.storeName}\u300D\u5F00\u53D1\u8005\u540E\u53F0\uFF1A${playbook.portalUrl}`,
    `1. \u82E5\u5F53\u524D\u9875\u9762\u8DF3\u8F6C\u81F3\u767B\u5F55\u9875\uFF08\u5305\u542B ${playbook.loginUrlPatterns.join(" / ")}\uFF09\uFF0C\u8BF7\u5148\u6682\u505C\u5E76\u63D0\u9192\u7528\u6237\u5B8C\u6210\u626B\u7801/\u8D26\u53F7\u767B\u5F55\uFF0C\u5207\u52FF\u81EA\u884C\u8F93\u5165\u5BC6\u7801\u3002`,
    `2. \u767B\u5F55\u8FDB\u5165\u5BF9\u5E94\u5E94\u7528\u7248\u672C\u7F16\u8F91\u9875\u540E\uFF0C\u6309\u4EE5\u4E0B\u5DF2\u6821\u9A8C\u6570\u636E\u9010\u9879\u586B\u5165\u8868\u5355\uFF1A`
  ];
  for (const f of playbook.fields) {
    lines.push(
      `   - \u3010${f.label}\u3011\uFF08\u5019\u9009\u9009\u62E9\u5668: ${f.selectors.join(", ")}\uFF09\uFF1A
     ${JSON.stringify(f.value)}`
    );
  }
  for (const u of playbook.uploads) {
    lines.push(
      `   - \u3010\u4E0A\u4F20 ${u.label}\u3011\uFF1A${u.filePaths.join(", ")}`
    );
  }
  lines.push(`3. \u5907\u7528\u6807\u51C6\u5BFC\u51FA\u7269\u6599\u76EE\u5F55\uFF1A${stagedDir}`);
  lines.push(`4. ${playbook.submitGuardNotice}`);
  return lines.join("\n");
}
function generatePlaywrightScript(playbook) {
  return `#!/usr/bin/env node
// Auto-generated by AppKernia Launch (M3 Browser Semi-Auto Engine)
// Usage: npx playwright install chromium && node autofill-playwright.mjs
import { chromium } from 'playwright';

const PLAYBOOK = ${JSON.stringify(playbook, null, 2)};

async function main() {
  const browser = await chromium.launch({ headless: false });
  const context = await browser.newContext({ viewport: { width: 1440, height: 920 } });
  const page = await context.newPage();
  console.log('[AppKernia Launch] \u6B63\u5728\u6253\u5F00 ' + PLAYBOOK.storeName + ' \u540E\u53F0:', PLAYBOOK.portalUrl);
  await page.goto(PLAYBOOK.portalUrl, { waitUntil: 'domcontentloaded' });

  console.log('[AppKernia Launch] \u8BF7\u5728\u6253\u5F00\u7684\u6D4F\u89C8\u5668\u7A97\u53E3\u4E2D\u767B\u5F55\u5F00\u53D1\u8005\u540E\u53F0\u5E76\u8FDB\u5165\u5E94\u7528\u7248\u672C\u7F16\u8F91\u9875\u9762...');
  console.log('[AppKernia Launch] \u51C6\u5907\u597D\u540E\uFF0C\u5728\u7EC8\u7AEF\u6309\u56DE\u8F66\u952E\u5F00\u59CB\u81EA\u52A8\u586B\u8868\u4E0E\u4F20\u56FE\uFF01');
  await new Promise((resolve) => process.stdin.once('data', resolve));

  for (const field of PLAYBOOK.fields) {
    let filled = false;
    for (const selector of field.selectors) {
      const loc = page.locator(selector).first();
      if ((await loc.count()) > 0 && (await loc.isVisible().catch(() => false))) {
        await loc.fill(field.value);
        console.log('  \u2713 \u5DF2\u586B\u5165:', field.label);
        filled = true;
        break;
      }
    }
    if (!filled) {
      console.log('  \u25B3 \u672A\u5339\u914D\u5230\u8F93\u5165\u6846\uFF0C\u8BF7\u624B\u52A8\u7C98\u8D34:', field.label);
    }
  }

  for (const up of PLAYBOOK.uploads) {
    for (const selector of up.selectors) {
      const loc = page.locator(selector).first();
      if ((await loc.count()) > 0) {
        await loc.setInputFiles(up.filePaths);
        console.log('  \u2713 \u5DF2\u6302\u8F7D\u6587\u4EF6:', up.label, '(' + up.filePaths.length + ' \u4E2A)');
        break;
      }
    }
  }

  console.log('\\n[AppKernia Launch] ' + PLAYBOOK.submitGuardNotice);
  console.log('[AppKernia Launch] \u6D4F\u89C8\u5668\u4FDD\u6301\u6253\u5F00\u72B6\u6001\u4F9B\u60A8\u4EBA\u5DE5\u6838\u5BF9\u4E0E\u70B9\u51FB\u63D0\u4EA4\u3002');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
`;
}

// src/host/stores/adapter.ts
async function dispatchOfficialStoreApi(storeId, apiCtx) {
  switch (storeId) {
    case "app_store":
      return executeAppStoreConnectApi(apiCtx);
    case "google_play":
      return executeGooglePlayApi(apiCtx);
    case "huawei":
      return executeHuaweiAgcApi(apiCtx);
    case "xiaomi":
      return executeXiaomiStoreApi(apiCtx);
    case "oppo":
      return executeOppoStoreApi(apiCtx);
    case "vivo":
      return executeVivoStoreApi(apiCtx);
    case "honor":
      return executeHonorStoreApi(apiCtx);
    default:
      throw new Error(`${STORE_SPECS[storeId].name} \u6682\u672A\u63D0\u4F9B\u516C\u5F00\u76F4\u8FDE\u4E0A\u67B6 API\uFF0C\u8BF7\u4F7F\u7528\u7F51\u9875\u534A\u81EA\u52A8\u6216\u5BFC\u51FA\u6A21\u5F0F`);
  }
}
async function executeStoreDeliveryAction(input) {
  const spec = STORE_SPECS[input.storeId];
  const consoleUrl = input.profile?.consoleUrl || spec.consoleUrl;
  if (input.deliveryMode === "api" && spec.supportedModes.includes("api")) {
    if (!input.credentialSecret) {
      if (input.action === "sync_status") {
        return {
          storeId: input.storeId,
          deliveryMode: "api",
          executedTier: "export",
          remoteStatus: "not_submitted",
          consoleUrl,
          message: `${spec.name} \u5C1A\u672A\u914D\u7F6E\u5F00\u653E\u5E73\u53F0 API \u51ED\u636E\uFF0C\u8DF3\u8FC7\u8FDC\u7AEF\u72B6\u6001\u8F6E\u8BE2`
        };
      }
      const stagedDir3 = input.exportBundleFn();
      return {
        storeId: input.storeId,
        deliveryMode: "api",
        executedTier: "export",
        remoteStatus: "not_submitted",
        exportPath: stagedDir3,
        consoleUrl,
        message: `${spec.name} \u5C1A\u672A\u914D\u7F6E\u5F00\u653E\u5E73\u53F0 API \u51ED\u636E\uFF0C\u5DF2\u81EA\u52A8\u964D\u7EA7\u5BFC\u51FA\u6807\u51C6\u5408\u89C4\u7269\u6599\u5305\u81F3 ${stagedDir3}`
      };
    }
    const stagedDir2 = input.action === "sync_status" ? void 0 : input.exportBundleFn();
    const taskRes = await runStoreTransferTask({
      ctx: input.ctx,
      label: `AppKernia Launch \xB7 ${spec.name} (${input.action})`,
      ownerSessionId: input.ownerSessionId,
      runInBackground: input.runInBackground && input.action !== "sync_status",
      work: (progress, signal) => dispatchOfficialStoreApi(input.storeId, {
        app: input.app,
        qualifications: input.qualifications,
        testPasswordPlaintext: input.testPasswordPlaintext,
        release: input.release,
        binary: input.binary,
        binaryBlob: input.binaryBlob,
        listings: input.listings,
        visuals: input.visuals,
        getBlob: input.getBlob,
        rolloutStrategy: input.rolloutStrategy,
        action: input.action,
        remoteAppId: input.profile?.remoteAppId || void 0,
        credentialSecret: input.credentialSecret,
        fetchImpl: input.fetchImpl,
        runAltool: input.runAltool,
        progress,
        signal
      })
    });
    if (taskRes.mode === "background") {
      return {
        storeId: input.storeId,
        deliveryMode: "api",
        executedTier: "api",
        remoteStatus: input.action === "upload_draft" ? "draft_uploaded" : "in_review",
        jobId: taskRes.jobId,
        exportPath: stagedDir2,
        consoleUrl,
        message: `${spec.name} \u5B98\u65B9 API \u4F20\u8F93\u4EFB\u52A1\u5DF2\u8F6C\u5165\u540E\u53F0\u8FD0\u884C (jobId=${taskRes.jobId})`
      };
    }
    const outcome = taskRes.result;
    return {
      storeId: input.storeId,
      deliveryMode: "api",
      executedTier: "api",
      remoteStatus: outcome.remoteStatus,
      remoteSubmissionId: outcome.remoteSubmissionId,
      exportPath: stagedDir2,
      consoleUrl,
      steps: outcome.steps,
      message: outcome.message
    };
  }
  if (input.action === "sync_status") {
    return {
      storeId: input.storeId,
      deliveryMode: input.deliveryMode,
      executedTier: input.deliveryMode,
      remoteStatus: "not_submitted",
      consoleUrl,
      message: `${spec.name} \u5F53\u524D\u4F7F\u7528 ${input.deliveryMode === "browser" ? "\u7F51\u9875\u534A\u81EA\u52A8" : "\u672C\u5730\u5BFC\u51FA"} \u6A21\u5F0F\uFF0C\u8BF7\u5728\u5F00\u53D1\u8005\u540E\u53F0\u6838\u5BF9\u72B6\u6001\u5E76\u5728\u5DE5\u4F5C\u53F0\u6807\u8BB0\u3002`
    };
  }
  const stagedDir = input.exportBundleFn();
  if (input.deliveryMode === "browser" && spec.supportedModes.includes("browser")) {
    const primaryListing = input.listings.find((l) => l.locale.startsWith("zh")) ?? input.listings[0] ?? null;
    const playbook = buildStoreBrowserPlaybook({
      storeId: input.storeId,
      consoleUrlOverride: input.profile?.consoleUrl,
      app: input.app,
      qualifications: input.qualifications,
      release: input.release,
      binary: input.binary,
      binaryBlob: input.binaryBlob,
      listing: primaryListing,
      visuals: input.visuals,
      getBlob: input.getBlob,
      stagedExportDir: stagedDir
    });
    const browserResult = await executeBrowserSemiAutoFlow({
      ctx: input.ctx,
      playbook,
      stagedExportDir: stagedDir
    });
    return {
      storeId: input.storeId,
      deliveryMode: "browser",
      executedTier: "browser",
      remoteStatus: browserResult.status === "filled_awaiting_human_submit" ? "draft_uploaded" : "not_submitted",
      browserResult,
      exportPath: stagedDir,
      consoleUrl: browserResult.portalUrl,
      message: browserResult.message
    };
  }
  return {
    storeId: input.storeId,
    deliveryMode: "export",
    executedTier: "export",
    remoteStatus: "not_submitted",
    exportPath: stagedDir,
    consoleUrl,
    message: `\u5DF2\u6210\u529F\u5BFC\u51FA ${spec.name} \u6807\u51C6\u89C4\u683C\u7269\u6599\u5305\u81F3 ${stagedDir}`
  };
}

// src/host/stores/exporter.ts
init_stores();
import { copyFileSync as copyFileSync2, existsSync as existsSync8, mkdirSync as mkdirSync5, readFileSync as readFileSync6, writeFileSync as writeFileSync5 } from "node:fs";
import { homedir } from "node:os";
import { basename as basename4, join as join6, resolve as resolve3 } from "node:path";

// src/host/stores/preflight.ts
init_stores();
import { existsSync as existsSync7 } from "node:fs";
function selectBinaryForStore(binaries, storeId) {
  const spec = STORE_SPECS[storeId];
  if (!spec) return null;
  const override = binaries.find(
    (b) => b.storeOverride === storeId && spec.supportedPlatforms.includes(b.platform)
  );
  if (override) return override;
  for (const platform of spec.supportedPlatforms) {
    const found = binaries.find((b) => b.storeOverride === null && b.platform === platform);
    if (found) return found;
  }
  return null;
}
function selectVisualsForRequirement(visuals, storeId, locale, slotKind) {
  const storeSpecific = visuals.filter(
    (v) => v.storeId === storeId && v.locale === locale && v.slotKind === slotKind
  );
  if (storeSpecific.length > 0) {
    return storeSpecific.sort((a, b) => a.slideOrder - b.slideOrder);
  }
  const sharedLocale = visuals.filter(
    (v) => v.storeId === "shared" && v.locale === locale && v.slotKind === slotKind
  );
  if (sharedLocale.length > 0) {
    return sharedLocale.sort((a, b) => a.slideOrder - b.slideOrder);
  }
  return visuals.filter((v) => v.storeId === "shared" && v.slotKind === slotKind).sort((a, b) => a.slideOrder - b.slideOrder);
}
function runReleasePreflight(params) {
  const targetStores = params.stores && params.stores.length > 0 ? params.stores : ALL_STORE_IDS;
  const storeReports = [];
  for (const storeId of targetStores) {
    const spec = STORE_SPECS[storeId];
    const blockers = [];
    const warnings = [];
    const matchedBin = selectBinaryForStore(params.binaries, storeId);
    let binaryReady = false;
    if (!matchedBin) {
      blockers.push(
        `\u7F3A\u5C11\u9002\u914D\u5B89\u88C5\u5305\uFF08\u652F\u6301\u683C\u5F0F: ${spec.supportedPlatforms.join(" / ")}\uFF09`
      );
    } else {
      const binBlob = params.getBlob(matchedBin.blobId);
      if (!binBlob || !existsSync7(binBlob.filePath)) {
        blockers.push(`\u5173\u8054\u5B89\u88C5\u5305\u6587\u4EF6\u4E0D\u5B58\u5728\u6216\u5DF2\u88AB\u79FB\u52A8: ${binBlob?.filePath ?? matchedBin.blobId}`);
      } else {
        binaryReady = true;
      }
    }
    let qualificationReady = true;
    if (!params.qualifications.privacyPolicyUrl.trim()) {
      blockers.push("\u672A\u586B\u5199\u300A\u9690\u79C1\u653F\u7B56\u300BURL\uFF08\u56FD\u5185\u5916\u5E94\u7528\u5546\u5E97\u5747\u4E3A\u5FC5\u586B\u9879\uFF09");
      qualificationReady = false;
    }
    if (spec.requiresIcpFiling && !params.qualifications.icpFilingNo.trim()) {
      blockers.push(`${spec.name} \u8981\u6C42\u5FC5\u987B\u63D0\u4F9B\u6709\u6548\u7684 App ICP \u5907\u6848\u53F7`);
      qualificationReady = false;
    }
    if (spec.requiresCopyright && !params.qualifications.copyrightBlobId) {
      warnings.push(`${spec.name} \u901A\u5E38\u8981\u6C42\u63D0\u4F9B\u300A\u8BA1\u7B97\u673A\u8F6F\u4EF6\u8457\u4F5C\u6743\u767B\u8BB0\u8BC1\u4E66\u300B\u6216\u7535\u5B50\u7248\u6743\u8BA4\u8BC1`);
    }
    if (params.release.parsedPermissions.some((p) => p.sensitive) && !params.release.complianceSummary) {
      warnings.push("\u5305\u4F53\u5305\u542B\u654F\u611F\u6743\u9650\uFF0C\u5EFA\u8BAE\u8FD0\u884C\u300CAI \u6743\u9650\u5408\u89C4\u52A9\u624B\u300D\u751F\u6210\u5BA1\u6838\u5907\u6CE8\u8BF4\u660E");
    }
    const storeListings = params.listings.filter((l) => l.storeId === storeId);
    const localesChecked = storeListings.map((l) => l.locale);
    if (storeListings.length === 0) {
      blockers.push("\u5C1A\u672A\u751F\u6210\u6216\u586B\u5199\u8BE5\u5546\u5E97\u7684\u4E0A\u67B6\u6587\u6848");
    } else {
      for (const listing of storeListings) {
        const issues = validateListingAgainstSpec(listing);
        for (const issue of issues) {
          const formatted = `[${listing.locale}] ${issue.message}`;
          if (issue.severity === "error") blockers.push(formatted);
          else warnings.push(formatted);
        }
      }
    }
    const targetLocales = localesChecked.length > 0 ? localesChecked : ["zh-CN"];
    let visualsReady = true;
    for (const req of spec.imageSpecs) {
      if (req.minCount === 0) continue;
      if (req.slotKind === "icon") {
        const iconVis = selectVisualsForRequirement(
          params.visuals,
          storeId,
          targetLocales[0],
          "icon"
        )[0];
        const fallbackBlobId = iconVis?.blobId ?? params.app.iconBlobId ?? matchedBin?.iconBlobId;
        const iconBlob = params.getBlob(fallbackBlobId);
        if (!iconBlob || !existsSync7(iconBlob.filePath)) {
          blockers.push(`\u7F3A\u5C11 ${req.label}`);
          visualsReady = false;
        } else if (req.disallowAlpha && iconBlob.hasAlpha) {
          warnings.push(
            `${req.label} \u5F53\u524D\u539F\u56FE\u542B\u900F\u660E\u901A\u9053 (Alpha)\uFF0C\u5BFC\u51FA\u6216\u4E0A\u4F20\u65F6\u5C06\u81EA\u52A8\u5408\u6210\u4E3A\u65E0\u900F\u660E RGB PNG`
          );
        }
        continue;
      }
      for (const loc of targetLocales) {
        const items = selectVisualsForRequirement(params.visuals, storeId, loc, req.slotKind);
        if (items.length < req.minCount) {
          blockers.push(
            `[${loc}] ${req.label} \u6570\u91CF\u4E0D\u8DB3\uFF08\u5F53\u524D ${items.length} \u5F20\uFF0C\u81F3\u5C11\u9700\u8981 ${req.minCount} \u5F20\uFF09`
          );
          visualsReady = false;
        }
        for (const vis of items) {
          const b = params.getBlob(vis.blobId);
          if (!b || !existsSync7(b.filePath)) {
            blockers.push(`[${loc}] ${req.label} \u6587\u4EF6\u7F3A\u5931 (${vis.blobId})`);
            visualsReady = false;
          } else {
            if (b.width !== req.width || b.height !== req.height) {
              warnings.push(
                `[${loc}] ${req.label} \u5C3A\u5BF8\u4E3A ${b.width}\xD7${b.height}\uFF0C\u5BFC\u51FA\u65F6\u5C06\u81EA\u52A8\u9002\u914D\u4E3A\u6807\u51C6 ${req.width}\xD7${req.height}`
              );
            }
            if (req.disallowAlpha && b.hasAlpha) {
              warnings.push(`[${loc}] ${req.label} \u542B Alpha \u900F\u660E\u901A\u9053\uFF0C\u5BFC\u51FA\u65F6\u5C06\u81EA\u52A8\u53BB\u9664\u900F\u660E\u5C42`);
            }
          }
        }
      }
    }
    storeReports.push({
      storeId,
      storeName: spec.name,
      ready: blockers.length === 0,
      blockers,
      warnings,
      binaryReady,
      qualificationReady,
      localesChecked,
      visualsReady
    });
  }
  return {
    releaseId: params.release.id,
    checkedAt: (/* @__PURE__ */ new Date()).toISOString(),
    overallReady: storeReports.every((s) => s.ready),
    stores: storeReports
  };
}

// src/host/stores/exporter.ts
function safeSlug(text) {
  return text.trim().replace(/[\\/:*?"<>|\s]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 48) || "app";
}
function resolveDefaultExportBaseDir(configuredDir, dataDir) {
  if (configuredDir.trim()) return resolve3(configuredDir.trim());
  const downloads = join6(homedir(), "Downloads");
  if (existsSync8(downloads)) return join6(downloads, "AppKernia-Launch-Exports");
  return join6(dataDir, "exports");
}
function exportStandardStoreBundles(params) {
  const targetStores = params.stores && params.stores.length > 0 ? params.stores : ALL_STORE_IDS;
  const folderName = `${safeSlug(params.app.name)}-v${safeSlug(params.release.versionName)}-b${params.release.buildNumber}`;
  const exportRoot = join6(params.baseExportDir, folderName);
  mkdirSync5(exportRoot, { recursive: true });
  const preflightMd = formatPreflightMarkdown(params.app, params.release, params.preflight);
  const preflightPath = join6(exportRoot, "00-Preflight-Report.md");
  writeFileSync5(preflightPath, preflightMd, "utf8");
  const exportedStores = [];
  for (const storeId of targetStores) {
    const spec = STORE_SPECS[storeId];
    if (!spec) continue;
    const storeDir = join6(exportRoot, storeId);
    mkdirSync5(storeDir, { recursive: true });
    let filesWritten = 0;
    const matchedBin = selectBinaryForStore(params.binaries, storeId);
    const binDir = join6(storeDir, "binary");
    mkdirSync5(binDir, { recursive: true });
    if (matchedBin) {
      const binBlob = params.getBlob(matchedBin.blobId);
      if (binBlob && existsSync8(binBlob.filePath)) {
        if (params.copyBinaries) {
          const destBin = join6(binDir, basename4(binBlob.originalName || binBlob.filePath));
          copyFileSync2(binBlob.filePath, destBin);
          filesWritten++;
        }
        writeFileSync5(
          join6(binDir, "BINARY-INFO.json"),
          JSON.stringify(
            {
              platform: matchedBin.platform,
              packageIdentifier: matchedBin.packageIdentifier,
              versionName: matchedBin.versionName,
              versionCode: matchedBin.versionCode,
              sha256: binBlob.sha256,
              byteSize: binBlob.byteSize,
              sourceFilePath: binBlob.filePath
            },
            null,
            2
          ),
          "utf8"
        );
        filesWritten++;
      }
    }
    if (spec.requiresCopyright || spec.requiresIcpFiling) {
      const qualDir = join6(storeDir, "qualifications");
      mkdirSync5(qualDir, { recursive: true });
      const copyrightBlob = params.getBlob(params.qualifications.copyrightBlobId);
      if (copyrightBlob && existsSync8(copyrightBlob.filePath)) {
        copyFileSync2(
          copyrightBlob.filePath,
          join6(qualDir, `software-copyright${copyrightBlob.ext}`)
        );
        filesWritten++;
      }
      writeFileSync5(
        join6(qualDir, "compliance-checklist.md"),
        [
          `# ${spec.name} \u5408\u89C4\u4E0E\u8D44\u8D28\u901F\u586B\u6E05\u5355`,
          "",
          `- **App ICP \u5907\u6848\u53F7**: ${params.qualifications.icpFilingNo || "\uFF08\u672A\u586B\u5199\uFF09"}`,
          `- **\u9690\u79C1\u653F\u7B56\u94FE\u63A5**: ${params.qualifications.privacyPolicyUrl || "\uFF08\u672A\u586B\u5199\uFF09"}`,
          `- **\u6280\u672F\u652F\u6301/\u5B98\u7F51**: ${params.qualifications.supportUrl || "\uFF08\u672A\u586B\u5199\uFF09"}`,
          `- **\u5BA1\u6838\u6D4B\u8BD5\u8D26\u53F7**: ${params.qualifications.testAccount || "\uFF08\u65E0\u9700\u767B\u5F55/\u672A\u586B\u5199\uFF09"}`,
          "",
          "## \u9690\u79C1\u5408\u89C4\u8BF4\u660E\u6458\u8981",
          params.release.complianceSummary?.privacyHighlight || "\uFF08\u6682\u672A\u751F\u6210\uFF09",
          "",
          "## \u654F\u611F\u6743\u9650\u7528\u9014\u660E\u7EC6",
          ...params.release.complianceSummary?.permissionJustifications.map(
            (j) => `- **${j.label}** (\`${j.permission}\`): ${j.reason}`
          ) ?? ["- \u65E0\u654F\u611F\u6743\u9650\u8BB0\u5F55"]
        ].join("\n"),
        "utf8"
      );
      filesWritten++;
    }
    const storeListings = params.listings.filter((l) => l.storeId === storeId);
    const locales = storeListings.length > 0 ? storeListings.map((l) => l.locale) : ["zh-CN"];
    for (const listing of storeListings) {
      const locDir = join6(storeDir, listing.locale);
      mkdirSync5(locDir, { recursive: true });
      writeFileSync5(join6(locDir, "listing.json"), JSON.stringify(listing, null, 2), "utf8");
      writeFileSync5(
        join6(locDir, "listing-copy-paste.md"),
        [
          `# ${spec.name} \xB7 \u4E0A\u67B6\u6587\u6848\u901F\u586B\u5355 (${listing.locale})`,
          "",
          `## \u5E94\u7528\u540D\u79F0 (${[...listing.appTitle].length}/${spec.titleMaxLen})`,
          listing.appTitle,
          "",
          `## ${spec.subtitleLabel} (${[...listing.subtitleOrShortDesc].length}/${spec.subtitleMaxLen})`,
          listing.subtitleOrShortDesc,
          ...spec.hasPromotionalText ? [
            "",
            `## \u5BA3\u4F20\u6587\u672C (${[...listing.promotionalText].length}/${spec.promoMaxLen})`,
            listing.promotionalText
          ] : [],
          ...spec.keywordsRule.supported ? [
            "",
            `## \u641C\u7D22\u5173\u952E\u8BCD (${spec.keywordsRule.hint})`,
            listing.keywords
          ] : [],
          "",
          `## \u5E94\u7528\u8BE6\u60C5\u63CF\u8FF0 (${[...listing.fullDescription].length}/${spec.descMaxLen})`,
          listing.fullDescription,
          "",
          `## \u672C\u6B21\u7248\u672C\u66F4\u65B0\u8BF4\u660E (${[...listing.releaseNotes].length}/${spec.releaseNotesMaxLen})`,
          listing.releaseNotes,
          "",
          "## \u5BA1\u6838\u5458\u5907\u6CE8 (Review Notes)",
          listing.reviewNotes || params.release.complianceSummary?.reviewerNotesDraft || ""
        ].join("\n"),
        "utf8"
      );
      filesWritten += 2;
    }
    for (const loc of locales) {
      const locAssetsDir = join6(storeDir, loc, "assets");
      mkdirSync5(locAssetsDir, { recursive: true });
      for (const imgReq of spec.imageSpecs) {
        if (imgReq.slotKind === "icon") {
          const iconVis = selectVisualsForRequirement(params.visuals, storeId, loc, "icon")[0];
          const iconBlob = params.getBlob(
            iconVis?.blobId ?? params.app.iconBlobId ?? matchedBin?.iconBlobId
          );
          if (iconBlob && existsSync8(iconBlob.filePath)) {
            const srcBuf = readFileSync6(iconBlob.filePath);
            const needsTransform = iconBlob.width !== imgReq.width || iconBlob.height !== imgReq.height || imgReq.disallowAlpha && iconBlob.hasAlpha;
            const outBuf = needsTransform ? renderSolidOrResizedAssetPng({
              sourceBuf: srcBuf,
              width: imgReq.width,
              height: imgReq.height
            }) : srcBuf;
            writeFileSync5(
              join6(locAssetsDir, `icon-${imgReq.width}x${imgReq.height}.png`),
              outBuf
            );
            filesWritten++;
          }
          continue;
        }
        const matchedVisuals = selectVisualsForRequirement(
          params.visuals,
          storeId,
          loc,
          imgReq.slotKind
        );
        const fallbackVisuals = matchedVisuals.length > 0 ? matchedVisuals : imgReq.slotKind !== "feature_graphic" ? selectVisualsForRequirement(params.visuals, storeId, loc, "phone_1080x1920").concat(
          selectVisualsForRequirement(params.visuals, storeId, loc, "iphone_69")
        ) : [];
        const uniqueSlides = dedupeBySlideOrder(fallbackVisuals).slice(0, imgReq.maxCount);
        for (let idx = 0; idx < uniqueSlides.length; idx++) {
          const vis = uniqueSlides[idx];
          const blob = params.getBlob(vis.blobId);
          if (!blob || !existsSync8(blob.filePath)) continue;
          const srcBuf = readFileSync6(blob.filePath);
          const needsTransform = blob.width !== imgReq.width || blob.height !== imgReq.height || imgReq.disallowAlpha && blob.hasAlpha;
          const outBuf = needsTransform ? renderSolidOrResizedAssetPng({
            sourceBuf: srcBuf,
            width: imgReq.width,
            height: imgReq.height
          }) : srcBuf;
          const fileName = imgReq.slotKind === "feature_graphic" ? `feature-graphic-${imgReq.width}x${imgReq.height}.png` : `${imgReq.slotKind}-${String(idx + 1).padStart(2, "0")}-${imgReq.width}x${imgReq.height}.png`;
          writeFileSync5(join6(locAssetsDir, fileName), outBuf);
          filesWritten++;
        }
      }
    }
    exportedStores.push({
      storeId,
      storeName: spec.name,
      dir: storeDir,
      filesWritten
    });
  }
  const manifestPath = join6(exportRoot, "manifest.json");
  writeFileSync5(
    manifestPath,
    JSON.stringify(
      {
        generator: "AppKernia Launch (dsh-appkernia-launch)",
        exportedAt: (/* @__PURE__ */ new Date()).toISOString(),
        app: {
          id: params.app.id,
          name: params.app.name,
          bundleId: params.app.primaryBundleId,
          packageName: params.app.primaryPackageName
        },
        release: {
          id: params.release.id,
          versionName: params.release.versionName,
          buildNumber: params.release.buildNumber
        },
        stores: exportedStores
      },
      null,
      2
    ),
    "utf8"
  );
  return {
    exportRoot,
    exportedStores,
    preflightPath,
    manifestPath
  };
}
function dedupeBySlideOrder(items) {
  const seen = /* @__PURE__ */ new Set();
  const out = [];
  for (const item of items) {
    if (!seen.has(item.slideOrder)) {
      seen.add(item.slideOrder);
      out.push(item);
    }
  }
  return out;
}
function formatPreflightMarkdown(app, release, report) {
  const lines = [
    `# AppKernia Launch \xB7 \u5168\u6E20\u9053\u63D0\u5BA1\u524D\u9884\u68C0\u62A5\u544A`,
    "",
    `- **\u5E94\u7528\u540D\u79F0**: ${app.name}`,
    `- **\u76EE\u6807\u7248\u672C**: v${release.versionName} (Build ${release.buildNumber})`,
    `- **\u68C0\u67E5\u65F6\u95F4**: ${report.checkedAt}`,
    `- **\u6574\u4F53\u5C31\u7EEA\u72B6\u6001**: ${report.overallReady ? "\u5168\u90E8\u901A\u8FC7" : "\u5B58\u5728\u5F85\u8865\u9F50\u963B\u585E\u9879"}`,
    "",
    "## 8 \u5927\u5E94\u7528\u5546\u5E97\u5C31\u7EEA\u603B\u89C8",
    "",
    "| \u5546\u5E97 | \u72B6\u6001 | \u5B89\u88C5\u5305 | \u5408\u89C4\u8D44\u8D28 | \u622A\u56FE\u7269\u6599 | \u963B\u585E\u9879\u6570 | \u63D0\u793A\u9879\u6570 |",
    "|---|---|---|---|---|---|---|"
  ];
  for (const s of report.stores) {
    lines.push(
      `| ${s.storeName} | ${s.ready ? "READY" : "BLOCKED"} | ${s.binaryReady ? "OK" : "\u7F3A\u5931"} | ${s.qualificationReady ? "OK" : "\u5F85\u8865\u5168"} | ${s.visualsReady ? "OK" : "\u5F85\u751F\u6210"} | ${s.blockers.length} | ${s.warnings.length} |`
    );
  }
  lines.push("");
  for (const s of report.stores) {
    if (s.blockers.length === 0 && s.warnings.length === 0) continue;
    lines.push(`### ${s.storeName}`);
    for (const b of s.blockers) lines.push(`- [\u963B\u585E] ${b}`);
    for (const w of s.warnings) lines.push(`- [\u5EFA\u8BAE] ${w}`);
    lines.push("");
  }
  return lines.join("\n");
}

// src/host/vault/vault.ts
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { chmodSync as chmodSync2, existsSync as existsSync9, mkdirSync as mkdirSync6, readFileSync as readFileSync7, writeFileSync as writeFileSync6 } from "node:fs";
import { join as join7 } from "node:path";
function maskSecret(raw) {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (trimmed.length <= 8) return "\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022";
  return `${trimmed.slice(0, 3)}\u2022\u2022\u2022\u2022${trimmed.slice(-4)}`;
}
var SecretVault = class {
  keyPath;
  vaultPath;
  masterKey = null;
  constructor(dataDir) {
    mkdirSync6(dataDir, { recursive: true });
    this.keyPath = join7(dataDir, ".vault.key");
    this.vaultPath = join7(dataDir, "vault.enc.json");
  }
  ensureKey() {
    if (this.masterKey) return this.masterKey;
    if (existsSync9(this.keyPath)) {
      const hex = readFileSync7(this.keyPath, "utf8").trim();
      const buf = Buffer.from(hex, "hex");
      if (buf.length === 32) {
        this.masterKey = buf;
        return buf;
      }
    }
    const generated = randomBytes(32);
    writeFileSync6(this.keyPath, generated.toString("hex"), { mode: 384 });
    try {
      chmodSync2(this.keyPath, 384);
    } catch {
    }
    this.masterKey = generated;
    return generated;
  }
  readVault() {
    if (!existsSync9(this.vaultPath)) {
      return { version: 1, entries: {} };
    }
    try {
      const parsed = JSON.parse(readFileSync7(this.vaultPath, "utf8"));
      if (parsed && parsed.version === 1 && parsed.entries && typeof parsed.entries === "object") {
        return parsed;
      }
    } catch {
    }
    return { version: 1, entries: {} };
  }
  writeVault(payload) {
    writeFileSync6(this.vaultPath, JSON.stringify(payload, null, 2), { mode: 384 });
    try {
      chmodSync2(this.vaultPath, 384);
    } catch {
    }
  }
  setSecret(refId, plaintext) {
    const key = this.ensureKey();
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", key, iv);
    const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
    const tag = cipher.getAuthTag();
    const vault = this.readVault();
    vault.entries[refId] = {
      iv: iv.toString("base64"),
      tag: tag.toString("base64"),
      ciphertext: encrypted.toString("base64"),
      updatedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    this.writeVault(vault);
    return { refId, masked: maskSecret(plaintext) };
  }
  getSecret(refId) {
    if (!refId) return null;
    const vault = this.readVault();
    const item = vault.entries[refId];
    if (!item) return null;
    try {
      const key = this.ensureKey();
      const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(item.iv, "base64"));
      decipher.setAuthTag(Buffer.from(item.tag, "base64"));
      const out = Buffer.concat([
        decipher.update(Buffer.from(item.ciphertext, "base64")),
        decipher.final()
      ]);
      return out.toString("utf8");
    } catch {
      return null;
    }
  }
  hasSecret(refId) {
    if (!refId) return false;
    const vault = this.readVault();
    return Boolean(vault.entries[refId]);
  }
  deleteSecret(refId) {
    if (!refId) return;
    const vault = this.readVault();
    if (vault.entries[refId]) {
      delete vault.entries[refId];
      this.writeVault(vault);
    }
  }
};

// src/host/visual/image-gen.ts
var MAX_IMAGE_BYTES = 35e6;
function redactSecret(msg, secret) {
  const clean = msg.slice(0, 280);
  return secret ? clean.split(secret).join("***") : clean;
}
function assertSafeHttpUrl(rawUrl) {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error(`\u4E0D\u652F\u6301\u7684\u56FE\u7247\u534F\u8BAE: ${parsed.protocol}`);
  }
  return parsed.toString();
}
async function requestExternalImageGeneration(cfg, prompt, signal) {
  const baseUrl = cfg.baseUrl.trim().replace(/\/+$/, "");
  const model = cfg.model.trim();
  const apiKey = cfg.apiKey.trim();
  if (!baseUrl || !model || !apiKey) {
    throw new Error("\u5C1A\u672A\u914D\u7F6E\u5B8C\u6574\u7684\u6587\u751F\u56FE\u670D\u52A1\uFF08\u63A5\u53E3\u5730\u5740\u3001\u6A21\u578B\u540D\u79F0\u4E0E API Key\uFF09");
  }
  const timeout = AbortSignal.timeout(18e4);
  const combinedSignal = signal ? AbortSignal.any([signal, timeout]) : timeout;
  if (baseUrl.includes("generativelanguage.googleapis.com")) {
    const endpoint = `${baseUrl}/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const res2 = await fetch(endpoint, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { responseModalities: ["TEXT", "IMAGE"] }
      }),
      signal: combinedSignal
    });
    const data = await res2.json().catch(() => null);
    if (!res2.ok) {
      const detail = String(data?.error?.message ?? res2.statusText);
      throw new Error(`Gemini \u751F\u56FE\u8FD4\u56DE ${res2.status}: ${redactSecret(detail, apiKey)}`);
    }
    const candidates = data?.candidates ?? [];
    const parts = candidates[0]?.content?.parts ?? [];
    const imgPart = parts.find((p) => p.inlineData && typeof p.inlineData.data === "string");
    if (!imgPart) {
      throw new Error("Gemini \u54CD\u5E94\u4E2D\u672A\u5305\u542B\u751F\u6210\u7684\u56FE\u50CF\u6570\u636E");
    }
    const b64 = String(imgPart.inlineData.data);
    const buf = Buffer.from(b64, "base64");
    if (buf.length > MAX_IMAGE_BYTES) throw new Error("\u751F\u6210\u7684\u56FE\u50CF\u8D85\u51FA\u5927\u5C0F\u4E0A\u9650");
    return { buffer: buf };
  }
  const url = baseUrl.endsWith("/images/generations") ? baseUrl : `${baseUrl}/images/generations`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      authorization: `Bearer ${apiKey}`,
      "content-type": "application/json"
    },
    body: JSON.stringify({
      model,
      prompt,
      n: 1,
      ...cfg.size ? { size: cfg.size } : {}
    }),
    signal: combinedSignal
  });
  const text = await res.text();
  let parsed = null;
  try {
    parsed = JSON.parse(text);
  } catch {
  }
  if (!res.ok) {
    const errMsg = String(
      parsed?.error?.message ?? parsed?.message ?? res.statusText
    );
    throw new Error(`\u751F\u56FE\u670D\u52A1\u9519\u8BEF (${res.status}): ${redactSecret(errMsg, apiKey)}`);
  }
  const list = parsed?.data ?? parsed?.images;
  const first = list?.[0];
  if (first && typeof first.b64_json === "string") {
    const buf = Buffer.from(first.b64_json, "base64");
    if (buf.length > MAX_IMAGE_BYTES) throw new Error("\u751F\u6210\u7684\u56FE\u50CF\u8D85\u51FA\u5927\u5C0F\u4E0A\u9650");
    return {
      buffer: buf,
      revisedPrompt: typeof first.revised_prompt === "string" ? first.revised_prompt : void 0
    };
  }
  if (first && typeof first.url === "string") {
    const imgUrl = assertSafeHttpUrl(first.url);
    const dl = await fetch(imgUrl, { signal: combinedSignal });
    if (!dl.ok) throw new Error(`\u4E0B\u8F7D\u751F\u6210\u7684\u56FE\u7247\u5931\u8D25 (${dl.status})`);
    const buf = Buffer.from(await dl.arrayBuffer());
    if (buf.length > MAX_IMAGE_BYTES) throw new Error("\u4E0B\u8F7D\u7684\u56FE\u50CF\u8D85\u51FA\u5927\u5C0F\u4E0A\u9650");
    return {
      buffer: buf,
      revisedPrompt: typeof first.revised_prompt === "string" ? first.revised_prompt : void 0
    };
  }
  throw new Error("\u751F\u56FE\u670D\u52A1\u54CD\u5E94\u683C\u5F0F\u65E0\u6CD5\u8BC6\u522B\uFF08\u672A\u8FD4\u56DE b64_json \u6216 url\uFF09");
}

// src/host/service.ts
var IMAGE_GEN_VAULT_REF = "settings:image_gen_api_key";
function resolvePluginDataDir(configDataDir) {
  if (configDataDir.trim()) return resolve4(configDataDir.trim());
  const dshHome = process.env.DSH_HOME?.trim() || join8(homedir2(), ".dsh");
  return join8(dshHome, "appkernia-launch");
}
var AppKerniaLaunchService = class {
  dataDir;
  db;
  blobs;
  vault;
  ctx;
  config;
  constructor(ctx, config) {
    this.ctx = ctx;
    this.config = config;
    this.dataDir = resolvePluginDataDir(config.dataDir);
    mkdirSync7(this.dataDir, { recursive: true });
    this.db = new LaunchDatabase(join8(this.dataDir, "launch.sqlite"));
    this.blobs = new ContentAddressedBlobStore(this.dataDir);
    this.vault = new SecretVault(this.dataDir);
  }
  updateContextAndConfig(ctx, config) {
    this.ctx = ctx;
    this.config = config;
  }
  close() {
    this.db.close();
  }
  // --- Settings & Model Status ---
  getSettings() {
    const stored = this.db.getKv("settings", {});
    const envKey = this.config.imageGenApiKeyEnv ? (process.env[this.config.imageGenApiKeyEnv] ?? "").trim() : "";
    const vaultKey = this.vault.getSecret(IMAGE_GEN_VAULT_REF) ?? "";
    const effectiveKey = vaultKey || envKey;
    return {
      imageGen: {
        baseUrl: stored.imageGenBaseUrl ?? this.config.imageGenBaseUrl,
        model: stored.imageGenModel ?? this.config.imageGenModel,
        hasApiKey: Boolean(effectiveKey),
        apiKeyMasked: maskSecret(effectiveKey),
        size: stored.imageGenSize ?? "1024x1024"
      },
      exportRootDir: stored.exportRootDir || resolveDefaultExportBaseDir(this.config.exportRootDir, this.dataDir),
      binaryStorageMode: stored.binaryStorageMode ?? this.config.binaryStorageMode,
      defaultLocales: stored.defaultLocales ?? this.config.defaultLocales
    };
  }
  updateSettings(patch) {
    const current = this.db.getKv("settings", {});
    const next = { ...current };
    if (patch.imageGenBaseUrl !== void 0) next.imageGenBaseUrl = patch.imageGenBaseUrl.trim();
    if (patch.imageGenModel !== void 0) next.imageGenModel = patch.imageGenModel.trim();
    if (patch.imageGenSize !== void 0) next.imageGenSize = patch.imageGenSize.trim();
    if (patch.exportRootDir !== void 0) next.exportRootDir = patch.exportRootDir.trim();
    if (patch.binaryStorageMode !== void 0) next.binaryStorageMode = patch.binaryStorageMode;
    if (Array.isArray(patch.defaultLocales) && patch.defaultLocales.length > 0) {
      next.defaultLocales = patch.defaultLocales;
    }
    if (patch.imageGenApiKey !== void 0) {
      const trimmed = patch.imageGenApiKey.trim();
      if (trimmed) {
        this.vault.setSecret(IMAGE_GEN_VAULT_REF, trimmed);
      } else {
        this.vault.deleteSecret(IMAGE_GEN_VAULT_REF);
      }
    }
    this.db.setKv("settings", next);
    return this.getSettings();
  }
  getEffectiveImageGenCredentials() {
    const s = this.getSettings();
    const envKey = this.config.imageGenApiKeyEnv ? (process.env[this.config.imageGenApiKeyEnv] ?? "").trim() : "";
    const apiKey = this.vault.getSecret(IMAGE_GEN_VAULT_REF) || envKey;
    return {
      baseUrl: s.imageGen.baseUrl,
      model: s.imageGen.model,
      apiKey,
      size: s.imageGen.size
    };
  }
  // --- Full Snapshot for Web UI ---
  getWorkspaceSnapshot(selectedAppId, selectedReleaseId) {
    const apps = this.db.listApps();
    const activeApp = (selectedAppId ? apps.find((a) => a.id === selectedAppId) : null) ?? apps[0] ?? null;
    const releases = activeApp ? this.db.listReleases(activeApp.id) : [];
    const activeRelease = (selectedReleaseId ? releases.find((r) => r.id === selectedReleaseId) : null) ?? releases[0] ?? null;
    const qualifications = activeApp ? this.db.getQualifications(activeApp.id) : null;
    const storeProfiles = activeApp ? this.db.listStoreProfiles(activeApp.id) : [];
    const binaries = activeRelease ? this.db.listReleaseBinaries(activeRelease.id) : [];
    const masterCopy = activeRelease ? this.db.listMasterCopywriting(activeRelease.id) : [];
    const listings = activeRelease ? this.db.listStoreListings(activeRelease.id) : [];
    const posterProjects = activeRelease ? this.db.listPosterProjects(activeRelease.id) : [];
    const visuals = activeRelease ? this.db.listStoreVisuals(activeRelease.id) : [];
    const submissions = activeRelease ? this.db.listStoreSubmissions(activeRelease.id) : [];
    const preflight = activeApp && activeRelease && qualifications ? this.preflightRelease(activeRelease.id) : null;
    const blobIds = /* @__PURE__ */ new Set();
    if (activeApp?.iconBlobId) blobIds.add(activeApp.iconBlobId);
    if (qualifications?.copyrightBlobId) blobIds.add(qualifications.copyrightBlobId);
    for (const id of qualifications?.licenseBlobIds ?? []) blobIds.add(id);
    for (const b of binaries) {
      blobIds.add(b.blobId);
      if (b.iconBlobId) blobIds.add(b.iconBlobId);
    }
    for (const p of posterProjects) {
      if (p.featureGraphicBgBlobId) blobIds.add(p.featureGraphicBgBlobId);
      for (const s of p.slides) {
        if (s.rawScreenshotBlobId) blobIds.add(s.rawScreenshotBlobId);
        if (s.backgroundBlobId) blobIds.add(s.backgroundBlobId);
      }
    }
    for (const v of visuals) blobIds.add(v.blobId);
    const blobs = {};
    for (const id of blobIds) {
      const b = this.db.getBlob(id);
      if (b) blobs[id] = b;
    }
    const activeModel = resolveActiveModel(this.ctx);
    return {
      model: activeModel,
      settings: this.getSettings(),
      storeSpecs: STORE_SPECS,
      apps,
      activeApp,
      qualifications,
      storeProfiles,
      releases,
      activeRelease,
      binaries,
      masterCopy,
      listings,
      posterProjects,
      visuals,
      submissions,
      preflight,
      blobs
    };
  }
  // --- App & Qualifications Management ---
  upsertAppAndQualifications(input) {
    const app = this.db.upsertApp(input);
    let qualifications = this.db.getQualifications(app.id);
    if (input.qualifications) {
      const { testPassword, ...rest } = input.qualifications;
      let testPasswordRef;
      if (testPassword !== void 0) {
        if (testPassword.trim()) {
          const ref = `qual_pwd:${app.id}`;
          this.vault.setSecret(ref, testPassword.trim());
          testPasswordRef = ref;
        } else {
          this.vault.deleteSecret(`qual_pwd:${app.id}`);
          testPasswordRef = null;
        }
      }
      qualifications = this.db.upsertQualifications(app.id, {
        ...rest,
        ...testPasswordRef !== void 0 ? { testPasswordRef } : {}
      });
    }
    return { app, qualifications };
  }
  upsertStoreProfileWithCredential(input) {
    let credentialRef;
    let credentialMasked;
    if (input.credentialSecret !== void 0) {
      const refId = `store_cred:${input.appId}:${input.storeId}`;
      if (input.credentialSecret.trim()) {
        const stored = this.vault.setSecret(refId, input.credentialSecret.trim());
        credentialRef = stored.refId;
        credentialMasked = stored.masked;
      } else {
        this.vault.deleteSecret(refId);
        credentialRef = null;
        credentialMasked = "";
      }
    }
    return this.db.upsertStoreProfile({
      appId: input.appId,
      storeId: input.storeId,
      enabled: input.enabled,
      preferredMode: input.preferredMode,
      remoteAppId: input.remoteAppId,
      credentialRef,
      credentialMasked,
      consoleUrl: input.consoleUrl
    });
  }
  // --- Release & Binary Ingestion ---
  async createOrSelectRelease(input) {
    let release = this.db.createRelease({
      appId: input.appId,
      versionName: input.versionName,
      buildNumber: input.buildNumber ?? 1,
      gitRange: input.gitRange ?? ""
    });
    if (Array.isArray(input.binaryPaths)) {
      for (const item of input.binaryPaths) {
        await this.attachBinaryFileToRelease({
          releaseId: release.id,
          filePath: item.filePath,
          storeOverride: item.storeOverride ?? null
        });
      }
      release = this.db.getRelease(release.id);
    }
    return {
      release,
      binaries: this.db.listReleaseBinaries(release.id)
    };
  }
  async attachBinaryFileToRelease(params) {
    const release = this.db.getRelease(params.releaseId);
    if (!release) throw new Error(`\u7248\u672C\u4E0D\u5B58\u5728: ${params.releaseId}`);
    const app = this.db.getApp(release.appId);
    if (!app) throw new Error(`\u5E94\u7528\u4E0D\u5B58\u5728: ${release.appId}`);
    const settings = this.getSettings();
    const storageMode = settings.binaryStorageMode === "archive" ? "managed" : "reference";
    const blobInput = await this.blobs.ingestFile(params.filePath, storageMode);
    const binBlob = this.db.upsertBlob(blobInput);
    const inspected = inspectAppPackage(binBlob.filePath);
    let iconBlobId = null;
    if (inspected.iconBuffer) {
      const iconBlob = this.db.upsertBlob(
        this.blobs.ingestBuffer(inspected.iconBuffer, `${app.name}-icon.png`, "image/png")
      );
      iconBlobId = iconBlob.id;
      if (!app.iconBlobId) {
        this.db.upsertApp({ id: app.id, name: app.name, iconBlobId });
      }
    }
    if (inspected.platform === "ios" && !app.primaryBundleId && inspected.packageIdentifier) {
      this.db.upsertApp({
        id: app.id,
        name: app.name,
        primaryBundleId: inspected.packageIdentifier
      });
    } else if (inspected.platform !== "ios" && !app.primaryPackageName && inspected.packageIdentifier) {
      this.db.upsertApp({
        id: app.id,
        name: app.name,
        primaryPackageName: inspected.packageIdentifier
      });
    }
    const binaryRecord = this.db.upsertReleaseBinary({
      releaseId: release.id,
      platform: inspected.platform,
      storeOverride: params.storeOverride ?? null,
      blobId: binBlob.id,
      packageIdentifier: inspected.packageIdentifier,
      versionName: inspected.versionName,
      versionCode: inspected.versionCode,
      minSdk: inspected.minSdk,
      iconBlobId,
      metadata: {
        appName: inspected.appName || void 0,
        permissions: inspected.permissions.map((p) => p.name),
        abis: inspected.abis,
        usageDescriptions: inspected.usageDescriptions
      }
    });
    const allBinaries = this.db.listReleaseBinaries(release.id);
    const mergedPerms = [...release.parsedPermissions];
    for (const perm of inspected.permissions) {
      if (!mergedPerms.some((p) => p.name === perm.name && p.platform === perm.platform)) {
        mergedPerms.push(perm);
      }
    }
    const parsedBuild = Number.parseInt(inspected.versionCode, 10);
    this.db.updateRelease(release.id, {
      versionName: allBinaries.length === 1 && inspected.versionName ? inspected.versionName : release.versionName,
      buildNumber: allBinaries.length === 1 && Number.isFinite(parsedBuild) && parsedBuild > 0 ? parsedBuild : release.buildNumber,
      parsedPermissions: mergedPerms
    });
    return binaryRecord;
  }
  ingestUploadedBuffer(buffer, originalName, mimeOverride) {
    const item = this.blobs.ingestBuffer(buffer, originalName, mimeOverride);
    return this.db.upsertBlob(item);
  }
  // --- AI Copywriting & Store Adaptation ---
  async generateAndDeriveCopywriting(params) {
    const release = this.db.getRelease(params.releaseId);
    if (!release) throw new Error(`\u53D1\u5E03\u7248\u672C\u4E0D\u5B58\u5728: ${params.releaseId}`);
    const app = this.db.getApp(release.appId);
    if (!app) throw new Error(`\u5E94\u7528\u4E0D\u5B58\u5728: ${release.appId}`);
    const qualifications = this.db.getQualifications(app.id);
    const settings = this.getSettings();
    const targetLocales = params.locales && params.locales.length > 0 ? params.locales : settings.defaultLocales;
    let updatedRelease = release;
    if (params.runComplianceCheck !== false) {
      const compliance = await generateComplianceSummary(this.ctx, {
        app,
        release,
        qualifications,
        signal: params.signal
      });
      updatedRelease = this.db.updateRelease(release.id, { complianceSummary: compliance });
    }
    const masters = [];
    const existingListings = this.db.listStoreListings(release.id);
    const updatedListings = [];
    let usedEngine = "local-template";
    for (const locale of targetLocales) {
      const { copy, engine } = await generateMasterCopy(this.ctx, {
        app,
        release: updatedRelease,
        locale,
        productBrief: params.productBrief,
        highlightFeatures: params.highlightFeatures,
        signal: params.signal
      });
      usedEngine = engine;
      const savedMaster = this.db.upsertMasterCopywriting(copy);
      masters.push(savedMaster);
      const derived = adaptMasterToStoreListings({
        master: savedMaster,
        stores: params.stores,
        existingListings,
        complianceReviewerNotes: updatedRelease.complianceSummary?.reviewerNotesDraft
      });
      for (const row of derived) {
        updatedListings.push(this.db.upsertStoreListing(row));
      }
    }
    return {
      engine: usedEngine,
      masters,
      listings: updatedListings,
      release: updatedRelease
    };
  }
  saveMasterAndReAdapt(input, stores) {
    const master = this.db.upsertMasterCopywriting(input);
    const release = this.db.getRelease(input.releaseId);
    const existingListings = this.db.listStoreListings(input.releaseId);
    const derived = adaptMasterToStoreListings({
      master,
      stores,
      existingListings,
      complianceReviewerNotes: release?.complianceSummary?.reviewerNotesDraft
    });
    const listings = derived.map((d) => this.db.upsertStoreListing(d));
    return { master, listings };
  }
  updateStoreListingManual(input) {
    const existing = this.db.listStoreListings(input.releaseId).find((l) => l.storeId === input.storeId && l.locale === input.locale) ?? {
      releaseId: input.releaseId,
      storeId: input.storeId,
      locale: input.locale,
      appTitle: "",
      subtitleOrShortDesc: "",
      promotionalText: "",
      fullDescription: "",
      releaseNotes: "",
      keywords: "",
      reviewNotes: "",
      lockedFields: [],
      validationWarnings: []
    };
    const lockedSet = new Set(existing.lockedFields);
    if (input.autoLockEditedFields !== false) {
      for (const key of Object.keys(input.patch)) {
        lockedSet.add(key);
      }
    }
    if (input.toggleLockField) {
      if (lockedSet.has(input.toggleLockField)) lockedSet.delete(input.toggleLockField);
      else lockedSet.add(input.toggleLockField);
    }
    const merged = {
      releaseId: input.releaseId,
      storeId: input.storeId,
      locale: input.locale,
      appTitle: input.patch.appTitle ?? existing.appTitle,
      subtitleOrShortDesc: input.patch.subtitleOrShortDesc ?? existing.subtitleOrShortDesc,
      promotionalText: input.patch.promotionalText ?? existing.promotionalText,
      fullDescription: input.patch.fullDescription ?? existing.fullDescription,
      releaseNotes: input.patch.releaseNotes ?? existing.releaseNotes,
      keywords: input.patch.keywords ?? existing.keywords,
      reviewNotes: input.patch.reviewNotes ?? existing.reviewNotes,
      lockedFields: [...lockedSet]
    };
    const validationWarnings = validateListingAgainstSpec(merged);
    return this.db.upsertStoreListing({
      ...merged,
      validationWarnings
    });
  }
  // --- Poster Studio & Visual Generation ---
  async composeAndRenderPosters(params) {
    const release = this.db.getRelease(params.releaseId);
    if (!release) throw new Error(`\u7248\u672C\u4E0D\u5B58\u5728: ${params.releaseId}`);
    const app = this.db.getApp(release.appId);
    if (!app) throw new Error(`\u5E94\u7528\u4E0D\u5B58\u5728: ${release.appId}`);
    const existingProj = this.db.listPosterProjects(release.id).find((p) => p.locale === params.locale);
    const paletteBank = [
      { bgStartColor: "#0f172a", bgEndColor: "#2563eb", accentColor: "#60a5fa" },
      { bgStartColor: "#1e1b4b", bgEndColor: "#4f46e5", accentColor: "#818cf8" },
      { bgStartColor: "#042f2e", bgEndColor: "#0d9488", accentColor: "#2dd4bf" },
      { bgStartColor: "#172554", bgEndColor: "#0284c7", accentColor: "#38bdf8" },
      { bgStartColor: "#27272a", bgEndColor: "#3f3f46", accentColor: "#a1a1aa" }
    ];
    let slides = params.slidesOverride ?? existingProj?.slides ?? [];
    if (params.rawScreenshotBlobIds && params.rawScreenshotBlobIds.length > 0) {
      slides = params.rawScreenshotBlobIds.map((blobId, idx) => {
        const prev = slides[idx];
        const pal = paletteBank[idx % paletteBank.length];
        return {
          id: prev?.id ?? `slide_${randomUUID4().slice(0, 6)}`,
          order: idx,
          rawScreenshotBlobId: blobId,
          headline: prev?.headline ?? "",
          subheadline: prev?.subheadline ?? "",
          badgeText: prev?.badgeText ?? "",
          layout: prev?.layout ?? "center-device",
          accentColor: prev?.accentColor ?? pal.accentColor,
          bgStartColor: prev?.bgStartColor ?? pal.bgStartColor,
          bgEndColor: prev?.bgEndColor ?? pal.bgEndColor,
          backgroundBlobId: prev?.backgroundBlobId ?? null,
          deviceFrame: prev?.deviceFrame ?? "iphone"
        };
      });
    }
    if (slides.length === 0) {
      slides = Array.from({ length: 4 }, (_, idx) => {
        const pal = paletteBank[idx % paletteBank.length];
        return {
          id: `slide_${randomUUID4().slice(0, 6)}`,
          order: idx,
          rawScreenshotBlobId: null,
          headline: "",
          subheadline: "",
          badgeText: "",
          layout: "center-device",
          accentColor: pal.accentColor,
          bgStartColor: pal.bgStartColor,
          bgEndColor: pal.bgEndColor,
          backgroundBlobId: null,
          deviceFrame: "iphone"
        };
      });
    }
    if (params.autoSuggestCopy !== false || slides.some((s) => !s.headline)) {
      const master2 = this.db.listMasterCopywriting(release.id).find((m) => m.locale === params.locale) ?? null;
      const suggestions = await generatePosterCopySuggestions(this.ctx, {
        app,
        master: master2,
        slideCount: slides.length,
        locale: params.locale,
        signal: params.signal
      });
      slides = slides.map((s, idx) => ({
        ...s,
        headline: params.autoSuggestCopy ? suggestions[idx].headline : s.headline || suggestions[idx].headline,
        subheadline: params.autoSuggestCopy ? suggestions[idx].subheadline : s.subheadline || suggestions[idx].subheadline,
        badgeText: params.autoSuggestCopy ? suggestions[idx].badgeText : s.badgeText || suggestions[idx].badgeText
      }));
    }
    let featureGraphicBgBlobId = existingProj?.featureGraphicBgBlobId ?? null;
    const fgPrompt = params.featureGraphicPrompt ?? existingProj?.featureGraphicPrompt ?? `Modern minimalist abstract tech banner background for mobile app "${app.name}", smooth gradient lighting, clean composition, no text, no letters, high aesthetic quality.`;
    if (params.generateFeatureGraphicAi) {
      const imgCreds = this.getEffectiveImageGenCredentials();
      const { buffer } = await requestExternalImageGeneration(imgCreds, fgPrompt, params.signal);
      const bgBlob = this.db.upsertBlob(
        this.blobs.ingestBuffer(buffer, `feature-bg-${params.locale}.png`)
      );
      featureGraphicBgBlobId = bgBlob.id;
    }
    const master = this.db.listMasterCopywriting(release.id).find((m) => m.locale === params.locale) ?? null;
    const project = this.db.upsertPosterProject({
      releaseId: release.id,
      locale: params.locale,
      slides,
      featureGraphicPrompt: fgPrompt,
      featureGraphicTitle: existingProj?.featureGraphicTitle || master?.appTitle || app.name,
      featureGraphicSubtitle: existingProj?.featureGraphicSubtitle || master?.subtitle || "",
      featureGraphicBgBlobId
    });
    const targetSlots = [
      { slotKind: "iphone_69", width: 1320, height: 2868 },
      { slotKind: "phone_1080x1920", width: 1080, height: 1920 }
    ];
    for (const slot of targetSlots) {
      this.db.deleteStoreVisualsBySlot(release.id, params.locale, slot.slotKind);
      for (let i = 0; i < project.slides.length; i++) {
        const slide = project.slides[i];
        const rawBlob = this.db.getBlob(slide.rawScreenshotBlobId);
        const bgBlob = this.db.getBlob(slide.backgroundBlobId);
        const screenshotBuf = rawBlob && existsSync10(rawBlob.filePath) ? readFileSync8(rawBlob.filePath) : null;
        const backgroundBuf = bgBlob && existsSync10(bgBlob.filePath) ? readFileSync8(bgBlob.filePath) : null;
        const pngBuf = renderPosterSlidePng({
          width: slot.width,
          height: slot.height,
          slide: {
            ...slide,
            deviceFrame: slot.slotKind === "phone_1080x1920" && slide.deviceFrame === "iphone" ? "android" : slide.deviceFrame
          },
          screenshotBuf,
          backgroundBuf
        });
        const outBlob = this.db.upsertBlob(
          this.blobs.ingestBuffer(
            pngBuf,
            `${slot.slotKind}-${params.locale}-${i + 1}.png`,
            "image/png"
          )
        );
        this.db.upsertStoreVisual({
          releaseId: release.id,
          storeId: "shared",
          locale: params.locale,
          slotKind: slot.slotKind,
          slideOrder: i,
          blobId: outBlob.id,
          width: slot.width,
          height: slot.height
        });
      }
    }
    const fgSourceBlob = this.db.getBlob(project.featureGraphicBgBlobId);
    const fgSourceBuf = fgSourceBlob && existsSync10(fgSourceBlob.filePath) ? readFileSync8(fgSourceBlob.filePath) : null;
    const fgPng = renderSolidOrResizedAssetPng({
      sourceBuf: fgSourceBuf,
      width: 1024,
      height: 500,
      bgStartHex: project.slides[0]?.bgStartColor || "#1e293b",
      bgEndHex: project.slides[0]?.bgEndColor || "#2563eb"
    });
    const fgOutBlob = this.db.upsertBlob(
      this.blobs.ingestBuffer(fgPng, `feature-graphic-${params.locale}.png`, "image/png")
    );
    this.db.upsertStoreVisual({
      releaseId: release.id,
      storeId: "shared",
      locale: params.locale,
      slotKind: "feature_graphic",
      slideOrder: 0,
      blobId: fgOutBlob.id,
      width: 1024,
      height: 500
    });
    if (app.iconBlobId) {
      const rawIcon = this.db.getBlob(app.iconBlobId);
      if (rawIcon && existsSync10(rawIcon.filePath)) {
        const opaqueIcon = renderSolidOrResizedAssetPng({
          sourceBuf: readFileSync8(rawIcon.filePath),
          width: 1024,
          height: 1024
        });
        const iconBlob = this.db.upsertBlob(
          this.blobs.ingestBuffer(opaqueIcon, "icon-1024-opaque.png", "image/png")
        );
        this.db.upsertStoreVisual({
          releaseId: release.id,
          storeId: "shared",
          locale: params.locale,
          slotKind: "icon",
          slideOrder: 0,
          blobId: iconBlob.id,
          width: 1024,
          height: 1024
        });
      }
    }
    return {
      project,
      visuals: this.db.listStoreVisuals(release.id)
    };
  }
  async generateAiImageAsset(params) {
    const creds = this.getEffectiveImageGenCredentials();
    const styledPrompt = params.targetKind === "icon" ? `Minimalist modern iOS/Android mobile app icon, centered geometric emblem, clean vibrant gradient, rounded aesthetic, no text, no letters: ${params.prompt}` : params.targetKind === "feature_graphic" ? `Wide 2:1 Google Play feature graphic banner illustration, modern tech aesthetic, clean composition, no text, no letters: ${params.prompt}` : `Subtle abstract gradient background texture for mobile app showcase poster, calm lighting, no text, no letters: ${params.prompt}`;
    const { buffer } = await requestExternalImageGeneration(creds, styledPrompt, params.signal);
    const targetDims = params.targetKind === "icon" ? { w: 1024, h: 1024 } : params.targetKind === "feature_graphic" ? { w: 1024, h: 500 } : { w: 1320, h: 2868 };
    const normalized = renderSolidOrResizedAssetPng({
      sourceBuf: buffer,
      width: targetDims.w,
      height: targetDims.h
    });
    const blob = this.db.upsertBlob(
      this.blobs.ingestBuffer(normalized, `ai-${params.targetKind}.png`, "image/png")
    );
    if (params.releaseId) {
      const release = this.db.getRelease(params.releaseId);
      if (release) {
        const loc = params.locale || "zh-CN";
        if (params.targetKind === "icon") {
          const app = this.db.getApp(release.appId);
          if (app) this.db.upsertApp({ id: app.id, name: app.name, iconBlobId: blob.id });
          this.db.upsertStoreVisual({
            releaseId: release.id,
            storeId: "shared",
            locale: loc,
            slotKind: "icon",
            slideOrder: 0,
            blobId: blob.id,
            width: 1024,
            height: 1024
          });
        } else if (params.targetKind === "feature_graphic") {
          this.db.upsertStoreVisual({
            releaseId: release.id,
            storeId: "shared",
            locale: loc,
            slotKind: "feature_graphic",
            slideOrder: 0,
            blobId: blob.id,
            width: 1024,
            height: 500
          });
        } else if (params.targetKind === "poster_bg" && params.slideIndex !== void 0) {
          const proj = this.db.listPosterProjects(release.id).find((p) => p.locale === loc);
          if (proj && proj.slides[params.slideIndex]) {
            proj.slides[params.slideIndex].backgroundBlobId = blob.id;
            this.db.upsertPosterProject(proj);
          }
        }
      }
    }
    return blob;
  }
  // --- Preflight, Export & Store Push ---
  preflightRelease(releaseId, stores) {
    const release = this.db.getRelease(releaseId);
    if (!release) throw new Error(`\u53D1\u5E03\u7248\u672C\u4E0D\u5B58\u5728: ${releaseId}`);
    const app = this.db.getApp(release.appId);
    if (!app) throw new Error(`\u5E94\u7528\u4E0D\u5B58\u5728: ${release.appId}`);
    const qualifications = this.db.getQualifications(app.id);
    return runReleasePreflight({
      app,
      qualifications,
      release,
      binaries: this.db.listReleaseBinaries(releaseId),
      listings: this.db.listStoreListings(releaseId),
      visuals: this.db.listStoreVisuals(releaseId),
      getBlob: (id) => this.db.getBlob(id),
      stores
    });
  }
  exportBundles(params) {
    const release = this.db.getRelease(params.releaseId);
    if (!release) throw new Error(`\u53D1\u5E03\u7248\u672C\u4E0D\u5B58\u5728: ${params.releaseId}`);
    const app = this.db.getApp(release.appId);
    if (!app) throw new Error(`\u5E94\u7528\u4E0D\u5B58\u5728: ${release.appId}`);
    const qualifications = this.db.getQualifications(app.id);
    const preflight = this.preflightRelease(params.releaseId, params.stores);
    const settings = this.getSettings();
    const baseExportDir = params.outputDir?.trim() ? resolve4(params.outputDir.trim()) : settings.exportRootDir;
    const exported = exportStandardStoreBundles({
      baseExportDir,
      copyBinaries: params.copyBinaries ?? false,
      app,
      qualifications,
      release,
      binaries: this.db.listReleaseBinaries(params.releaseId),
      listings: this.db.listStoreListings(params.releaseId),
      visuals: this.db.listStoreVisuals(params.releaseId),
      preflight,
      getBlob: (id) => this.db.getBlob(id),
      stores: params.stores
    });
    for (const item of exported.exportedStores) {
      this.db.upsertStoreSubmission({
        releaseId: params.releaseId,
        storeId: item.storeId,
        exportPath: item.dir,
        appendLog: {
          level: "info",
          message: `\u5DF2\u5BFC\u51FA\u6807\u51C6\u5408\u89C4\u7269\u6599\u5305 (${item.filesWritten} \u4E2A\u6587\u4EF6) \u81F3 ${item.dir}`
        }
      });
    }
    return exported;
  }
  async pushToStores(params) {
    const release = this.db.getRelease(params.releaseId);
    if (!release) throw new Error(`\u53D1\u5E03\u7248\u672C\u4E0D\u5B58\u5728: ${params.releaseId}`);
    const app = this.db.getApp(release.appId);
    if (!app) throw new Error(`\u5E94\u7528\u4E0D\u5B58\u5728: ${release.appId}`);
    const qualifications = this.db.getQualifications(app.id);
    const pwdRef = this.db.getQualificationPasswordRef(app.id);
    const testPasswordPlaintext = pwdRef ? this.vault.getSecret(pwdRef) : null;
    const allBinaries = this.db.listReleaseBinaries(release.id);
    const allListings = this.db.listStoreListings(release.id);
    const allVisuals = this.db.listStoreVisuals(release.id);
    const profiles = this.db.listStoreProfiles(release.appId);
    const targetStores = params.stores && params.stores.length > 0 ? params.stores : ALL_STORE_IDS;
    const results = [];
    for (const storeId of targetStores) {
      const profile = profiles.find((p) => p.storeId === storeId) ?? null;
      const existingSub = this.db.listStoreSubmissions(release.id).find((s) => s.storeId === storeId) ?? null;
      const mode = params.deliveryModeOverride ?? profile?.preferredMode ?? existingSub?.deliveryMode ?? "export";
      const rollout = params.rolloutStrategy ?? existingSub?.rolloutStrategy ?? { mode: "immediate", rolloutPercent: 100 };
      const secret = profile?.credentialRef ? this.vault.getSecret(profile.credentialRef) : null;
      const matchedBin = selectBinaryForStore(allBinaries, storeId);
      const matchedBinBlob = matchedBin ? this.db.getBlob(matchedBin.blobId) : null;
      const storeListings = allListings.filter((l) => l.storeId === storeId);
      const res = await executeStoreDeliveryAction({
        ctx: this.ctx,
        storeId,
        action: params.action,
        deliveryMode: mode,
        profile,
        credentialSecret: secret,
        rolloutStrategy: rollout,
        app,
        qualifications,
        testPasswordPlaintext,
        release,
        binary: matchedBin,
        binaryBlob: matchedBinBlob,
        listings: storeListings,
        visuals: allVisuals,
        getBlob: (id) => this.db.getBlob(id),
        exportBundleFn: () => {
          const out = this.exportBundles({ releaseId: release.id, stores: [storeId] });
          return out.exportedStores[0]?.dir ?? out.exportRoot;
        },
        fetchImpl: params.fetchImpl,
        runAltool: params.runAltool,
        runInBackground: params.runInBackground,
        ownerSessionId: params.ownerSessionId
      });
      this.db.upsertStoreSubmission({
        releaseId: release.id,
        storeId,
        deliveryMode: mode,
        rolloutStrategy: rollout,
        remoteStatus: params.action === "sync_status" && res.executedTier !== "api" && existingSub ? existingSub.remoteStatus : res.remoteStatus,
        remoteSubmissionId: res.remoteSubmissionId ?? existingSub?.remoteSubmissionId ?? "",
        exportPath: res.exportPath ?? existingSub?.exportPath ?? "",
        appendLog: { level: "info", message: res.message },
        syncedNow: true
      });
      results.push(res);
    }
    return {
      results,
      submissions: this.db.listStoreSubmissions(release.id)
    };
  }
  async runBrowserAssist(params) {
    const release = this.db.getRelease(params.releaseId);
    if (!release) throw new Error(`\u53D1\u5E03\u7248\u672C\u4E0D\u5B58\u5728: ${params.releaseId}`);
    const app = this.db.getApp(release.appId);
    if (!app) throw new Error(`\u5E94\u7528\u4E0D\u5B58\u5728: ${release.appId}`);
    const qualifications = this.db.getQualifications(app.id);
    const profile = this.db.listStoreProfiles(app.id).find((p) => p.storeId === params.storeId) ?? null;
    const allBinaries = this.db.listReleaseBinaries(release.id);
    const matchedBin = selectBinaryForStore(allBinaries, params.storeId);
    const matchedBinBlob = matchedBin ? this.db.getBlob(matchedBin.blobId) : null;
    const storeListings = this.db.listStoreListings(release.id).filter((l) => l.storeId === params.storeId);
    const listing = (params.locale ? storeListings.find((l) => l.locale === params.locale) : null) ?? storeListings.find((l) => l.locale.startsWith("zh")) ?? storeListings[0] ?? null;
    const exported = this.exportBundles({ releaseId: release.id, stores: [params.storeId] });
    const stagedDir = exported.exportedStores[0]?.dir ?? exported.exportRoot;
    const playbook = buildStoreBrowserPlaybook({
      storeId: params.storeId,
      consoleUrlOverride: profile?.consoleUrl,
      app,
      qualifications,
      release,
      binary: matchedBin,
      binaryBlob: matchedBinBlob,
      listing,
      visuals: this.db.listStoreVisuals(release.id),
      getBlob: (id) => this.db.getBlob(id),
      stagedExportDir: stagedDir
    });
    const automation = await executeBrowserSemiAutoFlow({
      ctx: this.ctx,
      playbook,
      stagedExportDir: stagedDir
    });
    this.db.upsertStoreSubmission({
      releaseId: release.id,
      storeId: params.storeId,
      deliveryMode: "browser",
      remoteStatus: automation.status === "filled_awaiting_human_submit" ? "draft_uploaded" : void 0,
      exportPath: stagedDir,
      appendLog: { level: "info", message: automation.message },
      syncedNow: true
    });
    return { playbook, automation };
  }
  updateSubmissionStatusManual(params) {
    return this.db.upsertStoreSubmission({
      releaseId: params.releaseId,
      storeId: params.storeId,
      remoteStatus: params.remoteStatus,
      rejectionReason: params.rejectionReason,
      deliveryMode: params.deliveryMode,
      rolloutStrategy: params.rolloutStrategy,
      appendLog: {
        level: params.remoteStatus === "rejected" ? "warn" : "info",
        message: `\u72B6\u6001\u66F4\u65B0\u4E3A ${params.remoteStatus ?? "\u5DF2\u4FEE\u6539\u914D\u7F6E"}${params.rejectionReason ? `\uFF1A${params.rejectionReason.slice(0, 80)}` : ""}`
      },
      syncedNow: true
    });
  }
  async diagnoseAndSaveRejection(params) {
    const release = this.db.getRelease(params.releaseId);
    if (!release) throw new Error(`\u53D1\u5E03\u7248\u672C\u4E0D\u5B58\u5728: ${params.releaseId}`);
    const app = this.db.getApp(release.appId);
    if (!app) throw new Error(`\u5E94\u7528\u4E0D\u5B58\u5728: ${release.appId}`);
    const qualifications = this.db.getQualifications(app.id);
    const listings = this.db.listStoreListings(release.id).filter((l) => l.storeId === params.storeId);
    const targetListing = (params.locale ? listings.find((l) => l.locale === params.locale) : listings[0]) ?? null;
    const diagnosis = await diagnoseStoreRejection(this.ctx, {
      app,
      storeId: params.storeId,
      rejectionReason: params.rejectionReason,
      listing: targetListing,
      qualifications,
      signal: params.signal
    });
    const submission = this.db.upsertStoreSubmission({
      releaseId: release.id,
      storeId: params.storeId,
      remoteStatus: "rejected",
      rejectionReason: params.rejectionReason,
      aiDiagnosis: diagnosis,
      appendLog: {
        level: "warn",
        message: `\u5DF2\u5B8C\u6210\u62D2\u5BA1 AI \u8BCA\u65AD\uFF1A${diagnosis.summary}`
      },
      syncedNow: true
    });
    let updatedListing;
    if (params.applySuggestedPatch && diagnosis.suggestedListingPatch && targetListing) {
      updatedListing = this.updateStoreListingManual({
        releaseId: release.id,
        storeId: params.storeId,
        locale: targetListing.locale,
        patch: diagnosis.suggestedListingPatch
      });
    }
    return { submission, updatedListing };
  }
};

// src/host/tools/tools.ts
init_stores();
var JSON_OBJECT_OUTPUT = {
  schema: { type: "object", additionalProperties: true },
  render: (_args, value) => [
    { type: "text", text: JSON.stringify(value, null, 2) }
  ]
};
var STORE_ENUM = [...ALL_STORE_IDS];
function parseStoreArray(raw) {
  if (!Array.isArray(raw) || raw.length === 0) return void 0;
  const valid = raw.map((s) => String(s).trim()).filter((s) => ALL_STORE_IDS.includes(s));
  return valid.length > 0 ? valid : void 0;
}
function createLaunchToolDefinitions(service) {
  return [
    {
      name: "launch_list_apps",
      description: "\u5217\u51FA AppKernia Launch \u672C\u5730 SQLite \u6570\u636E\u5E93\u4E2D\u7684\u5168\u90E8\u79FB\u52A8\u5E94\u7528\u3001\u5173\u8054\u5305\u540D\u3001\u6700\u65B0\u53D1\u7248\u72B6\u6001\u4E0E 8 \u5927\u5E94\u7528\u5546\u5E97\u6982\u89C8\u3002",
      parameters: {
        type: "object",
        properties: {
          appId: { type: "string", description: "\u53EF\u9009\uFF1A\u4EC5\u67E5\u770B\u6307\u5B9A appId \u7684\u5B8C\u6574\u8BE6\u60C5\u4E0E\u7248\u672C\u5217\u8868" }
        },
        additionalProperties: false
      },
      output: JSON_OBJECT_OUTPUT,
      isConcurrencySafe: () => true,
      presentCall: () => ({
        card: "generic",
        title: "AppKernia Launch \xB7 \u67E5\u8BE2\u5E94\u7528\u5217\u8868"
      }),
      async execute(args, exec) {
        exec?.signal?.throwIfAborted();
        const appId = typeof args.appId === "string" ? args.appId.trim() : "";
        if (appId) {
          const snap = service.getWorkspaceSnapshot(appId);
          return {
            app: snap.activeApp,
            qualifications: snap.qualifications,
            releases: snap.releases,
            activeReleaseId: snap.activeRelease?.id ?? null,
            preflightReady: snap.preflight?.overallReady ?? false
          };
        }
        const apps = service.db.listApps().map((app) => {
          const releases = service.db.listReleases(app.id);
          return {
            ...app,
            releaseCount: releases.length,
            latestVersion: releases[0]?.versionName ?? null,
            latestReleaseId: releases[0]?.id ?? null
          };
        });
        return { count: apps.length, apps };
      }
    },
    {
      name: "launch_upsert_app",
      description: "\u521B\u5EFA\u6216\u66F4\u65B0\u79FB\u52A8\u5E94\u7528\u6863\u6848\u53CA\u5176\u516C\u5171\u5408\u89C4\u8D44\u8D28\uFF08App ICP \u5907\u6848\u53F7\u3001\u9690\u79C1\u653F\u7B56 URL\u3001\u5B98\u7F51\u652F\u6301\u5730\u5740\u3001\u5BA1\u6838\u6D4B\u8BD5\u8D26\u53F7\u4E0E\u5BC6\u7801\u7B49\uFF09\u3002\u654F\u611F\u5BC6\u7801\u81EA\u52A8\u5B58\u5165\u52A0\u5BC6\u51ED\u636E\u4ED3\u3002",
      parameters: {
        type: "object",
        properties: {
          id: { type: "string", description: "\u5DF2\u6709\u5E94\u7528 ID\uFF08\u7559\u7A7A\u5219\u65B0\u5EFA\u5E94\u7528\uFF09" },
          name: { type: "string", description: "\u5E94\u7528\u540D\u79F0\uFF08\u5FC5\u586B\uFF09" },
          primaryBundleId: { type: "string", description: "iOS Bundle Identifier\uFF0C\u5982 com.example.app" },
          primaryPackageName: { type: "string", description: "Android / HarmonyOS \u5305\u540D" },
          repoPath: { type: "string", description: "\u53EF\u9009\uFF1A\u672C\u5730\u6E90\u4EE3\u7801\u4ED3\u5E93\u7EDD\u5BF9\u8DEF\u5F84\uFF08\u7528\u4E8E\u81EA\u52A8\u8BFB\u53D6 README \u4E0E Git \u63D0\u4EA4\u751F\u6210\u6587\u6848\uFF09" },
          category: { type: "string", description: "\u5E94\u7528\u5206\u7C7B\uFF0C\u5982 Productivity / Lifestyle / Education / Games" },
          icpFilingNo: { type: "string", description: "\u56FD\u5185\u5546\u5E97\u5FC5\u586B\u7684 App ICP \u5907\u6848\u53F7\uFF0C\u5982 \u7CA4ICP\u5907xxxxxxxx\u53F7-1A" },
          privacyPolicyUrl: { type: "string", description: "\u300A\u9690\u79C1\u653F\u7B56\u300B\u516C\u7F51\u53EF\u8BBF\u95EE URL" },
          supportUrl: { type: "string", description: "\u6280\u672F\u652F\u6301\u6216\u5B98\u7F51 URL" },
          testAccount: { type: "string", description: "\u63D0\u4F9B\u7ED9\u5546\u5E97\u5BA1\u6838\u5458\u7684\u767B\u5F55\u6D4B\u8BD5\u8D26\u53F7" },
          testPassword: { type: "string", description: "\u5BA1\u6838\u6D4B\u8BD5\u8D26\u53F7\u5BC6\u7801\uFF08\u5C06\u72EC\u7ACB\u52A0\u5BC6\u4FDD\u5B58\uFF09" },
          extraNotes: { type: "string", description: "\u957F\u671F\u590D\u7528\u7684\u5BA1\u6838\u8BF4\u660E\u5907\u6CE8" }
        },
        required: ["name"],
        additionalProperties: false
      },
      output: JSON_OBJECT_OUTPUT,
      presentCall: (args) => ({
        card: "generic",
        title: `AppKernia Launch \xB7 \u4FDD\u5B58\u5E94\u7528\u6863\u6848 (${String(args.name ?? "")})`
      }),
      async execute(args, exec) {
        exec?.signal?.throwIfAborted();
        const name2 = String(args.name ?? "").trim();
        if (!name2) throw new Error("name \u4E0D\u80FD\u4E3A\u7A7A");
        return service.upsertAppAndQualifications({
          id: typeof args.id === "string" && args.id.trim() ? args.id.trim() : void 0,
          name: name2,
          primaryBundleId: typeof args.primaryBundleId === "string" ? args.primaryBundleId.trim() : void 0,
          primaryPackageName: typeof args.primaryPackageName === "string" ? args.primaryPackageName.trim() : void 0,
          repoPath: typeof args.repoPath === "string" ? args.repoPath.trim() : void 0,
          category: typeof args.category === "string" ? args.category.trim() : void 0,
          qualifications: {
            icpFilingNo: typeof args.icpFilingNo === "string" ? args.icpFilingNo.trim() : void 0,
            privacyPolicyUrl: typeof args.privacyPolicyUrl === "string" ? args.privacyPolicyUrl.trim() : void 0,
            supportUrl: typeof args.supportUrl === "string" ? args.supportUrl.trim() : void 0,
            testAccount: typeof args.testAccount === "string" ? args.testAccount.trim() : void 0,
            testPassword: typeof args.testPassword === "string" ? args.testPassword : void 0,
            extraNotes: typeof args.extraNotes === "string" ? args.extraNotes.trim() : void 0
          }
        });
      }
    },
    {
      name: "launch_create_release",
      description: "\u4E3A\u6307\u5B9A\u5E94\u7528\u521B\u5EFA\u65B0\u4E0A\u67B6\u7248\u672C\uFF08\u6216\u5411\u5DF2\u6709\u7248\u672C\u8FFD\u52A0\u5B89\u88C5\u5305\uFF09\uFF0C\u652F\u6301\u5BFC\u5165 .ipa / .aab / .apk / \u9E3F\u8499 .app \u6587\u4EF6\u5E76\u81EA\u52A8\u89E3\u5305\u63D0\u53D6\u5305\u540D\u3001\u7248\u672C\u53F7\u3001Build \u53F7\u3001\u654F\u611F\u6743\u9650\u5217\u8868\u4E0E\u5E94\u7528\u56FE\u6807\u3002",
      parameters: {
        type: "object",
        properties: {
          appId: { type: "string", description: "\u6240\u5C5E\u5E94\u7528 ID" },
          releaseId: { type: "string", description: "\u53EF\u9009\uFF1A\u82E5\u5411\u5DF2\u6709\u7248\u672C\u8FFD\u52A0\u6E20\u9053\u5305\u5219\u4F20 releaseId\uFF0C\u5426\u5219\u65B0\u5EFA\u7248\u672C" },
          versionName: { type: "string", description: "\u8BED\u4E49\u5316\u7248\u672C\u53F7\uFF0C\u5982 1.2.0" },
          buildNumber: { type: "integer", description: "\u6574\u6570\u6784\u5EFA\u53F7\uFF0C\u5982 102" },
          gitRange: { type: "string", description: "\u53EF\u9009 Git \u53D8\u66F4\u8303\u56F4\uFF0C\u5982 v1.1.0..HEAD" },
          binaryFilePath: { type: "string", description: "\u53EF\u9009\uFF1A\u672C\u5730\u5B89\u88C5\u5305\u7EDD\u5BF9\u8DEF\u5F84 (.ipa/.aab/.apk/.app)" },
          storeOverride: {
            type: "string",
            enum: STORE_ENUM,
            description: "\u53EF\u9009\uFF1A\u82E5\u8BE5\u5B89\u88C5\u5305\u4E3A\u67D0\u5546\u5E97\u4E13\u5C5E\u6E20\u9053\u5305\uFF08\u5982 xiaomi\uFF09\uFF0C\u6307\u5B9A\u5BF9\u5E94\u5546\u5E97 ID\uFF1B\u7559\u7A7A\u8868\u793A\u5E73\u53F0\u901A\u7528\u57FA\u7840\u5305"
          }
        },
        required: ["appId"],
        additionalProperties: false
      },
      output: JSON_OBJECT_OUTPUT,
      presentCall: (args) => ({
        card: "generic",
        title: `AppKernia Launch \xB7 \u51C6\u5907\u53D1\u5E03\u7248\u672C ${String(args.versionName ?? args.releaseId ?? "")}`
      }),
      async execute(args, exec) {
        exec?.signal?.throwIfAborted();
        const appId = String(args.appId ?? "").trim();
        const existingReleaseId = typeof args.releaseId === "string" ? args.releaseId.trim() : "";
        const filePath = typeof args.binaryFilePath === "string" ? args.binaryFilePath.trim() : "";
        const storeOverride = typeof args.storeOverride === "string" && ALL_STORE_IDS.includes(args.storeOverride) ? args.storeOverride : null;
        if (existingReleaseId) {
          if (filePath) {
            await service.attachBinaryFileToRelease({
              releaseId: existingReleaseId,
              filePath,
              storeOverride
            });
          }
          return {
            release: service.db.getRelease(existingReleaseId),
            binaries: service.db.listReleaseBinaries(existingReleaseId)
          };
        }
        const versionName = typeof args.versionName === "string" && args.versionName.trim() ? args.versionName.trim() : "1.0.0";
        return service.createOrSelectRelease({
          appId,
          versionName,
          buildNumber: typeof args.buildNumber === "number" ? Math.trunc(args.buildNumber) : 1,
          gitRange: typeof args.gitRange === "string" ? args.gitRange.trim() : "",
          binaryPaths: filePath ? [{ filePath, storeOverride }] : []
        });
      }
    },
    {
      name: "launch_generate_copy",
      description: "\u5229\u7528 DSH AI \u80FD\u529B\uFF08\u7ED3\u5408\u7528\u6237\u7B80\u4ECB\u3001\u4EE3\u7801\u4ED3 README \u4E0E Git \u63D0\u4EA4\u53CA\u89E3\u5305\u6743\u9650\u5217\u8868\uFF09\u751F\u6210\u591A\u8BED\u8A00\u6BCD\u7248\u6587\u6848\u3001\u9690\u79C1\u6743\u9650\u8BF4\u660E\uFF0C\u5E76\u81EA\u52A8\u6309 8 \u5927\u5546\u5E97\u5B57\u6570\u4E0A\u9650\u4E0E\u65B0\u5E7F\u544A\u6CD5\u8FDD\u7981\u8BCD\u89C4\u5219\u6D3E\u751F\u4E13\u5C5E\u4E0A\u67B6\u6587\u6848\uFF08\u4FDD\u7559\u4EBA\u5DE5\u9501\u5B9A\u5B57\u6BB5\uFF09\u3002",
      parameters: {
        type: "object",
        properties: {
          releaseId: { type: "string", description: "\u76EE\u6807\u53D1\u5E03\u7248\u672C ID" },
          locales: {
            type: "array",
            items: { type: "string" },
            description: '\u9700\u8981\u751F\u6210\u7684\u8BED\u8A00\u5217\u8868\uFF0C\u5982 ["zh-CN", "en-US"]'
          },
          stores: {
            type: "array",
            items: { type: "string", enum: STORE_ENUM },
            description: "\u53EF\u9009\uFF1A\u9650\u5B9A\u6D3E\u751F\u7684\u5546\u5E97\u5217\u8868\uFF1B\u7701\u7565\u5219\u8986\u76D6\u5168\u90E8 8 \u5927\u5546\u5E97"
          },
          productBrief: { type: "string", description: "\u5E94\u7528\u6838\u5FC3\u529F\u80FD\u4E0E\u76EE\u6807\u53D7\u4F17\u8865\u5145\u8BF4\u660E" },
          highlightFeatures: {
            type: "array",
            items: { type: "string" },
            description: "\u91CD\u70B9\u7A81\u51FA\u7684\u5356\u70B9\u5217\u8868"
          }
        },
        required: ["releaseId"],
        additionalProperties: false
      },
      output: JSON_OBJECT_OUTPUT,
      presentCall: () => ({
        card: "generic",
        title: "AppKernia Launch \xB7 AI \u751F\u6210\u6BCD\u7248\u4E0E 8 \u5E97\u672C\u5730\u5316\u6587\u6848"
      }),
      async execute(args, exec) {
        exec?.signal?.throwIfAborted();
        const res = await service.generateAndDeriveCopywriting({
          releaseId: String(args.releaseId ?? "").trim(),
          locales: Array.isArray(args.locales) ? args.locales.map((x) => String(x).trim()).filter(Boolean) : void 0,
          stores: parseStoreArray(args.stores),
          productBrief: typeof args.productBrief === "string" ? args.productBrief : void 0,
          highlightFeatures: Array.isArray(args.highlightFeatures) ? args.highlightFeatures.map((x) => String(x)) : void 0,
          signal: exec?.signal
        });
        return {
          engine: res.engine,
          localesGenerated: res.masters.map((m) => m.locale),
          listingsUpdatedCount: res.listings.length,
          warningCount: res.listings.reduce((acc, l) => acc + l.validationWarnings.length, 0),
          complianceGenerated: Boolean(res.release.complianceSummary),
          masters: res.masters
        };
      }
    },
    {
      name: "launch_compose_posters",
      description: "\u5BFC\u5165\u672C\u5730\u771F\u673A\u622A\u56FE\u6587\u4EF6\u5E76\u7528 AI \u751F\u6210\u5356\u70B9\u5927\u5B57\uFF0C\u81EA\u52A8\u5408\u6210\u4E3A\u9002\u914D App Store (1320\xD72868)\u3001Google Play (\u7F6E\u9876\u56FE 1024\xD7500 + 1080\xD71920) \u4E0E\u56FD\u5185\u534E\u7C73 OV \u8363\u53CA\u5E94\u7528\u5B9D\u7684\u65E0\u900F\u660E\u901A\u9053\u5BA3\u4F20\u6D77\u62A5\u3002",
      parameters: {
        type: "object",
        properties: {
          releaseId: { type: "string", description: "\u76EE\u6807\u53D1\u5E03\u7248\u672C ID" },
          locale: { type: "string", description: "\u76EE\u6807\u8BED\u8A00\uFF0C\u9ED8\u8BA4 zh-CN" },
          screenshotFilePaths: {
            type: "array",
            items: { type: "string" },
            description: "\u53EF\u9009\uFF1A\u672C\u5730\u539F\u59CB\u624B\u673A\u622A\u56FE\u8DEF\u5F84\u6570\u7EC4\uFF08PNG/JPG\uFF09"
          },
          generateFeatureGraphicAi: {
            type: "boolean",
            description: "\u53EF\u9009\uFF1A\u662F\u5426\u8C03\u7528\u5DF2\u914D\u7F6E\u7684\u6587\u751F\u56FE\u63A5\u53E3\u751F\u6210 Google Play \u7F6E\u9876\u5927\u56FE\u80CC\u666F"
          },
          featureGraphicPrompt: {
            type: "string",
            description: "\u53EF\u9009\uFF1A\u81EA\u5B9A\u4E49\u7F6E\u9876\u5927\u56FE\u82F1\u6587\u753B\u9762\u63D0\u793A\u8BCD"
          }
        },
        required: ["releaseId"],
        additionalProperties: false
      },
      output: JSON_OBJECT_OUTPUT,
      presentCall: () => ({
        card: "generic",
        title: "AppKernia Launch \xB7 \u5408\u6210\u5168\u6E20\u9053\u5E26\u58F3\u5BA3\u4F20\u622A\u56FE\u4E0E\u7F6E\u9876\u56FE"
      }),
      async execute(args, exec) {
        exec?.signal?.throwIfAborted();
        const releaseId = String(args.releaseId ?? "").trim();
        const locale = typeof args.locale === "string" && args.locale.trim() ? args.locale.trim() : "zh-CN";
        let rawScreenshotBlobIds;
        if (Array.isArray(args.screenshotFilePaths) && args.screenshotFilePaths.length > 0) {
          rawScreenshotBlobIds = [];
          for (const p of args.screenshotFilePaths) {
            const ingested = await service.blobs.ingestFile(String(p).trim(), "managed");
            const saved = service.db.upsertBlob(ingested);
            rawScreenshotBlobIds.push(saved.id);
          }
        }
        const out = await service.composeAndRenderPosters({
          releaseId,
          locale,
          rawScreenshotBlobIds,
          autoSuggestCopy: true,
          generateFeatureGraphicAi: args.generateFeatureGraphicAi === true,
          featureGraphicPrompt: typeof args.featureGraphicPrompt === "string" ? args.featureGraphicPrompt : void 0,
          signal: exec?.signal
        });
        return {
          locale,
          slideCount: out.project.slides.length,
          slides: out.project.slides.map((s) => ({
            order: s.order + 1,
            badgeText: s.badgeText,
            headline: s.headline,
            subheadline: s.subheadline
          })),
          renderedVisualCount: out.visuals.filter((v) => v.locale === locale).length
        };
      }
    },
    {
      name: "launch_preflight_check",
      description: "\u5BF9\u6307\u5B9A\u53D1\u5E03\u7248\u672C\u6267\u884C 8 \u5927\u5E94\u7528\u5546\u5E97\u5168\u91CF\u63D0\u5BA1\u524D\u5408\u89C4\u9884\u68C0\uFF08\u6838\u67E5\u5305\u4F53\u5339\u914D\u5EA6\u3001ICP \u5907\u6848\u53F7\u3001\u9690\u79C1\u653F\u7B56 URL\u3001\u5B57\u6570\u4E0A\u4E0B\u9650\u3001\u65B0\u5E7F\u544A\u6CD5\u8FDD\u7981\u8BCD\u3001\u622A\u56FE\u5F20\u6570\u4E0E Alpha \u900F\u660E\u901A\u9053\uFF09\u3002",
      parameters: {
        type: "object",
        properties: {
          releaseId: { type: "string", description: "\u76EE\u6807\u53D1\u5E03\u7248\u672C ID" },
          stores: {
            type: "array",
            items: { type: "string", enum: STORE_ENUM },
            description: "\u53EF\u9009\uFF1A\u4EC5\u9884\u68C0\u6307\u5B9A\u5546\u5E97"
          }
        },
        required: ["releaseId"],
        additionalProperties: false
      },
      output: JSON_OBJECT_OUTPUT,
      isConcurrencySafe: () => true,
      presentCall: () => ({
        card: "generic",
        title: "AppKernia Launch \xB7 \u6267\u884C 8 \u5927\u5546\u5E97\u63D0\u5BA1\u524D\u5408\u89C4\u9884\u68C0"
      }),
      async execute(args, exec) {
        exec?.signal?.throwIfAborted();
        return service.preflightRelease(
          String(args.releaseId ?? "").trim(),
          parseStoreArray(args.stores)
        );
      }
    },
    {
      name: "launch_export_bundle",
      description: "\u6309 Tier 3 \u5BFC\u51FA\u4E00\u4E2A\u6216\u591A\u4E2A\u5E94\u7528\u5546\u5E97\u7684\u6807\u51C6\u89C4\u683C\u672C\u5730\u4E0A\u67B6\u7269\u6599\u5305\uFF08\u81EA\u52A8\u5B8C\u6210\u56FE\u50CF\u5C3A\u5BF8\u88C1\u5207\u3001\u53BB\u9664 Alpha \u900F\u660E\u901A\u9053\u3001\u751F\u6210\u53EF\u590D\u5236\u7C98\u8D34\u7684\u6587\u6848\u6E05\u5355\u4E0E\u9884\u68C0\u62A5\u544A\uFF09\u3002",
      parameters: {
        type: "object",
        properties: {
          releaseId: { type: "string", description: "\u76EE\u6807\u53D1\u5E03\u7248\u672C ID" },
          stores: {
            type: "array",
            items: { type: "string", enum: STORE_ENUM },
            description: "\u53EF\u9009\uFF1A\u5BFC\u51FA\u7684\u5546\u5E97\u5217\u8868\uFF1B\u7701\u7565\u5219\u5BFC\u51FA\u5168\u90E8 8 \u5BB6\u5546\u5E97"
          },
          outputDir: { type: "string", description: "\u53EF\u9009\uFF1A\u81EA\u5B9A\u4E49\u5BFC\u51FA\u6839\u76EE\u5F55\u7EDD\u5BF9\u8DEF\u5F84" },
          copyBinaries: {
            type: "boolean",
            description: "\u662F\u5426\u5C06\u5927\u4F53\u79EF\u5B89\u88C5\u5305\u6587\u4EF6\u62F7\u8D1D\u8FDB\u5BFC\u51FA\u76EE\u5F55\uFF08\u9ED8\u8BA4 false\uFF0C\u4EC5\u8F93\u51FA\u5143\u4FE1\u606F\u4E0E\u6E90\u8DEF\u5F84\u7D22\u5F15\u4EE5\u8282\u7701\u78C1\u76D8\uFF09"
          }
        },
        required: ["releaseId"],
        additionalProperties: false
      },
      output: JSON_OBJECT_OUTPUT,
      presentCall: () => ({
        card: "generic",
        title: "AppKernia Launch \xB7 \u5BFC\u51FA\u6807\u51C6\u89C4\u683C\u672C\u5730\u4E0A\u67B6\u7269\u6599\u5305"
      }),
      async execute(args, exec) {
        exec?.signal?.throwIfAborted();
        return service.exportBundles({
          releaseId: String(args.releaseId ?? "").trim(),
          stores: parseStoreArray(args.stores),
          outputDir: typeof args.outputDir === "string" ? args.outputDir : void 0,
          copyBinaries: args.copyBinaries === true
        });
      }
    },
    {
      name: "launch_push_store",
      description: "\u5411\u76EE\u6807\u5E94\u7528\u5546\u5E97\u63A8\u9001\u8349\u7A3F\u3001\u63D0\u4EA4\u6B63\u5F0F\u5BA1\u6838\u3001\u5F00\u542F\u7070\u5EA6\u653E\u91CF\u6216\u540C\u6B65\u5BA1\u6838\u72B6\u6001\u3002\u6CE8\u610F\uFF1Asubmit_review \u4E0E rollout_production \u5C5E\u4E8E\u9AD8\u98CE\u9669\u52A8\u4F5C\uFF0C\u53D7\u4EBA\u5DE5\u5BA1\u6279\u95E8\u7981\u4FDD\u62A4\u3002",
      parameters: {
        type: "object",
        properties: {
          releaseId: { type: "string", description: "\u76EE\u6807\u53D1\u5E03\u7248\u672C ID" },
          action: {
            type: "string",
            enum: ["upload_draft", "submit_review", "rollout_production", "sync_status"],
            description: "\u6267\u884C\u52A8\u4F5C\uFF1Aupload_draft(\u4E0A\u4F20\u8349\u7A3F\u7BB1) / submit_review(\u6B63\u5F0F\u63D0\u5BA1) / rollout_production(\u751F\u4EA7\u653E\u91CF) / sync_status(\u540C\u6B65\u5BA1\u6838\u72B6\u6001)"
          },
          stores: {
            type: "array",
            items: { type: "string", enum: STORE_ENUM },
            description: "\u76EE\u6807\u5546\u5E97\u5217\u8868"
          },
          deliveryMode: {
            type: "string",
            enum: ["api", "browser", "export"],
            description: "\u53EF\u9009\uFF1A\u4E34\u65F6\u8986\u76D6\u901A\u9053\u6A21\u5F0F\uFF08api / browser / export\uFF09"
          },
          rolloutMode: {
            type: "string",
            enum: ["immediate", "manual", "scheduled"],
            description: "\u53EF\u9009\uFF1A\u8FC7\u5BA1\u540E\u53D1\u5E03\u6A21\u5F0F\uFF08\u7ACB\u5373\u4E0A\u67B6 / \u624B\u52A8\u53D1\u5E03 / \u5B9A\u65F6\u4E0A\u67B6\uFF09"
          },
          scheduledAt: {
            type: "string",
            description: "\u53EF\u9009\uFF1A\u5B9A\u65F6\u4E0A\u67B6 ISO 8601 \u65F6\u95F4\u5B57\u7B26\u4E32"
          },
          rolloutPercent: {
            type: "number",
            description: "\u53EF\u9009\uFF1A\u5206\u9636\u6BB5\u7070\u5EA6\u53D1\u5E03\u6BD4\u4F8B (1 ~ 100)"
          },
          runInBackground: {
            type: "boolean",
            description: "\u53EF\u9009\uFF1A\u5927\u4F53\u79EF\u5B89\u88C5\u5305\u5B98\u65B9 API \u4E0A\u4F20\u65F6\u662F\u5426\u6302\u8F7D\u5230 DSH \u540E\u53F0\u4EFB\u52A1 (ctx.jobs)"
          }
        },
        required: ["releaseId", "action"],
        additionalProperties: false
      },
      output: JSON_OBJECT_OUTPUT,
      presentCall: (args) => ({
        card: "generic",
        title: `AppKernia Launch \xB7 \u5546\u5E97\u53D1\u5E03\u6267\u884C (${String(args.action ?? "")})`
      }),
      async execute(args, exec) {
        exec?.signal?.throwIfAborted();
        const action = String(args.action);
        const rolloutMode = args.rolloutMode ?? "immediate";
        const rolloutPercent = typeof args.rolloutPercent === "number" ? Math.max(1, Math.min(100, args.rolloutPercent)) : 100;
        return service.pushToStores({
          releaseId: String(args.releaseId ?? "").trim(),
          stores: parseStoreArray(args.stores),
          action,
          deliveryModeOverride: args.deliveryMode,
          rolloutStrategy: {
            mode: rolloutMode,
            scheduledAt: typeof args.scheduledAt === "string" ? args.scheduledAt : null,
            rolloutPercent
          },
          runInBackground: args.runInBackground === true,
          ownerSessionId: exec?.agent?.id
        });
      }
    },
    {
      name: "launch_browser_assist",
      description: "\u6267\u884C Tier 2 \u7F51\u9875\u534A\u81EA\u52A8\u4E0A\u67B6\uFF1A\u51C6\u5907\u76EE\u6807\u5E94\u7528\u5546\u5E97\uFF08\u7279\u522B\u662F\u817E\u8BAF\u5E94\u7528\u5B9D\u6216\u672A\u914D\u7F6E\u5F00\u653E\u5E73\u53F0\u5BC6\u94A5\u7684\u5546\u5E97\uFF09\u7684\u7F51\u9875\u81EA\u52A8\u586B\u5355\u5267\u672C\uFF0C\u82E5\u5DF2\u6302\u8F7D browserUse \u9A71\u52A8\u5219\u81EA\u52A8\u5BFC\u822A\u3001\u68C0\u6D4B\u626B\u7801\u767B\u5F55\u95E8\u7981\u5E76\u586B\u5165\u6587\u6848\u4E0E\u622A\u56FE\uFF0C\u4E25\u683C\u505C\u5728\u63D0\u4EA4\u5BA1\u6838\u6309\u94AE\u4E4B\u524D\u4EA4\u7531\u4EBA\u5DE5\u786E\u8BA4\u3002",
      parameters: {
        type: "object",
        properties: {
          releaseId: { type: "string", description: "\u76EE\u6807\u53D1\u5E03\u7248\u672C ID" },
          storeId: {
            type: "string",
            enum: STORE_ENUM,
            description: "\u76EE\u6807\u5546\u5E97 ID\uFF0C\u5982 myapp (\u5E94\u7528\u5B9D) / xiaomi / huawei / app_store \u7B49"
          },
          locale: { type: "string", description: "\u53EF\u9009\uFF1A\u4F7F\u7528\u7684\u6587\u6848\u8BED\u8A00\uFF0C\u9ED8\u8BA4 zh-CN" }
        },
        required: ["releaseId", "storeId"],
        additionalProperties: false
      },
      output: JSON_OBJECT_OUTPUT,
      presentCall: (args) => ({
        card: "generic",
        title: `AppKernia Launch \xB7 \u7F51\u9875\u534A\u81EA\u52A8\u586B\u62A5 (${String(args.storeId ?? "")})`
      }),
      async execute(args, exec) {
        exec?.signal?.throwIfAborted();
        return service.runBrowserAssist({
          releaseId: String(args.releaseId ?? "").trim(),
          storeId: String(args.storeId),
          locale: typeof args.locale === "string" ? args.locale.trim() : void 0
        });
      }
    },
    {
      name: "launch_diagnose_rejection",
      description: "\u8BB0\u5F55\u5E94\u7528\u5546\u5E97\u9A73\u56DE\u539F\u56E0\u5E76\u8C03\u7528 AI \u5BA1\u6838\u5408\u89C4\u4E13\u5BB6\u8BCA\u65AD\u6839\u672C\u539F\u56E0\u3001\u53D7\u5F71\u54CD\u5B57\u6BB5\u3001\u5177\u4F53\u6574\u6539\u6B65\u9AA4\u4E0E\u7533\u8BC9\u56DE\u590D\u8349\u7A3F\uFF0C\u53EF\u9009\u4E00\u952E\u5E94\u7528\u4FEE\u8BA2\u540E\u7684\u6587\u6848\u3002",
      parameters: {
        type: "object",
        properties: {
          releaseId: { type: "string", description: "\u76EE\u6807\u53D1\u5E03\u7248\u672C ID" },
          storeId: {
            type: "string",
            enum: STORE_ENUM,
            description: "\u88AB\u9A73\u56DE\u7684\u5E94\u7528\u5546\u5E97 ID"
          },
          rejectionReason: {
            type: "string",
            description: "\u5546\u5E97\u5BA1\u6838\u4E2D\u5FC3\u8FD4\u56DE\u7684\u9A73\u56DE\u90AE\u4EF6\u6216\u901A\u77E5\u539F\u6587"
          },
          locale: { type: "string", description: "\u53EF\u9009\uFF1A\u5173\u8054\u6587\u6848\u8BED\u8A00\uFF0C\u5982 zh-CN" },
          applySuggestedPatch: {
            type: "boolean",
            description: "\u662F\u5426\u81EA\u52A8\u5C06\u5EFA\u8BAE\u4FEE\u8BA2\u6587\u6848\u5199\u5165\u8BE5\u5546\u5E97\u5BF9\u5E94\u5B57\u6BB5"
          }
        },
        required: ["releaseId", "storeId", "rejectionReason"],
        additionalProperties: false
      },
      output: JSON_OBJECT_OUTPUT,
      presentCall: (args) => ({
        card: "generic",
        title: `AppKernia Launch \xB7 \u62D2\u5BA1 AI \u8BCA\u65AD (${String(args.storeId ?? "")})`
      }),
      async execute(args, exec) {
        exec?.signal?.throwIfAborted();
        return service.diagnoseAndSaveRejection({
          releaseId: String(args.releaseId ?? "").trim(),
          storeId: String(args.storeId),
          rejectionReason: String(args.rejectionReason ?? "").trim(),
          locale: typeof args.locale === "string" ? args.locale.trim() : void 0,
          applySuggestedPatch: args.applySuggestedPatch === true,
          signal: exec?.signal
        });
      }
    }
  ];
}
function createSubmissionApprovalHook(config) {
  return async function onPreExecute(exec, next) {
    const currentCfg = config();
    if (currentCfg.requireApprovalOnSubmit && exec?.name === "launch_push_store") {
      const args = exec.args ?? {};
      const action = String(args.action ?? "");
      if (action === "submit_review" || action === "rollout_production") {
        const storesLabel = Array.isArray(args.stores) && args.stores.length > 0 ? args.stores.join(", ") : "\u5168\u90E8\u542F\u7528\u6E20\u9053";
        const actionLabel = action === "submit_review" ? "\u6B63\u5F0F\u63D0\u4EA4\u5E94\u7528\u5546\u5E97\u5BA1\u6838" : "\u5F00\u542F\u7EBF\u4E0A\u751F\u4EA7\u653E\u91CF\u53D1\u5E03";
        return {
          kind: "ask",
          reason: `AppKernia Launch \u5B89\u5168\u95E8\u7981\uFF1A\u5373\u5C06\u6267\u884C\u300C${actionLabel}\u300D\uFF08\u76EE\u6807\u5546\u5E97\uFF1A${storesLabel}\uFF09\u3002`,
          displayReason: `\u786E\u8BA4\u5411 [${storesLabel}] \u6267\u884C\u300C${actionLabel}\u300D\u5417\uFF1F`
        };
      }
    }
    return next();
  };
}

// src/host/index.ts
var name = PLUGIN_NAME;
function apply(ctx, rawConfig) {
  const config = validateAndNormalizeConfig(rawConfig);
  const service = new AppKerniaLaunchService(ctx, config);
  ctx.provide("appkerniaLaunch", service);
  ctx.effect(() => {
    return () => {
      service.close();
    };
  }, "dsh-appkernia-launch:sqlite-service");
  ctx.inject(["tools"], (toolsCtx) => {
    toolsCtx.effect(() => {
      const defs = createLaunchToolDefinitions(service);
      const disposers = defs.map((def) => toolsCtx.tools.register(def));
      return () => {
        for (const dispose of disposers) {
          try {
            dispose();
          } catch {
          }
        }
      };
    }, "dsh-appkernia-launch:tools");
    toolsCtx.on("tools/pre-execute", createSubmissionApprovalHook(() => config));
  });
  ctx.inject(["webServer", "connection"], (webCtx) => {
    webCtx.effect(
      () => webCtx.webServer.register({
        kind: "prefix",
        path: "/appkernia-launch",
        handler: createHttpHandler(webCtx, service)
      }),
      "dsh-appkernia-launch:http-routes"
    );
  });
  ctx.inject(["systemPrompt"], (promptCtx) => {
    if (typeof promptCtx.systemPrompt?.section === "function") {
      promptCtx.effect(
        () => promptCtx.systemPrompt.section(
          "appkernia-launch:guide",
          () => "\u5F53\u7528\u6237\u9700\u8981\u51C6\u5907\u79FB\u52A8\u7AEF App \u4E0A\u67B6\u7269\u6599\uFF08iOS App Store\u3001Google Play\u3001\u534E\u4E3A\u3001\u5C0F\u7C73\u3001OPPO\u3001vivo\u3001\u8363\u8000\u3001\u5E94\u7528\u5B9D\uFF09\u3001\u89E3\u6790 .ipa/.apk/.aab/.app \u5305\u4F53\u3001\u751F\u6210\u591A\u8BED\u8A00\u5546\u5E97\u6587\u6848\u6216\u5E26\u58F3\u622A\u56FE\u6D77\u62A5\u3001\u68C0\u67E5\u5907\u6848\u4E0E\u9690\u79C1\u5408\u89C4\u3001\u5BFC\u51FA\u4E0A\u67B6\u5305\u6216\u8BCA\u65AD\u62D2\u5BA1\u539F\u56E0\u65F6\uFF0C\u4F18\u5148\u8C03\u7528 `launch_*` \u7CFB\u5217\u5DE5\u5177\u8BFB\u5199\u672C\u5730 SQLite \u8D44\u4EA7\u5E93\uFF1B\u6B63\u5F0F\u63D0\u5BA1\u52A8\u4F5C\u9075\u5FAA\u5BA1\u6279\u95E8\u7981\u3002"
        ),
        "dsh-appkernia-launch:system-prompt"
      );
    }
  });
  try {
    ctx.logger?.info?.(
      `[dsh-appkernia-launch] active (dataDir=${service.dataDir}, approvalGate=${config.requireApprovalOnSubmit})`
    );
  } catch {
  }
}
var index_default = {
  name: PLUGIN_NAME,
  Config,
  apply
};
export {
  Config,
  apply,
  index_default as default,
  name
};
