window.__ModuleLoader__.load({id:"dsh-appkernia-launch",factory:(require)=>{const module={exports:{}};const exports=module.exports;
"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/client/index.tsx
var index_exports = {};
__export(index_exports, {
  apply: () => apply,
  inject: () => inject
});
module.exports = __toCommonJS(index_exports);
var React2 = __toESM(require("react"), 1);

// src/client/Workbench.tsx
var React = __toESM(require("react"), 1);

// src/client/api.ts
var API_PREFIX = "appkernia-launch/";
function blobUrl(blobId) {
  if (!blobId) return "";
  return `${API_PREFIX}blobs/${encodeURIComponent(blobId)}`;
}
async function fetchSnapshot(appId, releaseId) {
  const qs = new URLSearchParams();
  if (appId) qs.set("appId", appId);
  if (releaseId) qs.set("releaseId", releaseId);
  const suffix = qs.toString() ? `?${qs.toString()}` : "";
  const res = await fetch(`${API_PREFIX}snapshot${suffix}`);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `\u52A0\u8F7D\u5931\u8D25 (${res.status})`);
  return data;
}
async function postApi(endpoint, body) {
  const res = await fetch(`${API_PREFIX}${endpoint}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body)
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `\u8BF7\u6C42\u5931\u8D25 (${res.status})`);
  return data;
}
async function uploadRawFile(file) {
  const buf = await file.arrayBuffer();
  const res = await fetch(`${API_PREFIX}upload-raw`, {
    method: "POST",
    headers: {
      "content-type": file.type || "application/octet-stream",
      "x-file-name": encodeURIComponent(file.name)
    },
    body: buf
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `\u4E0A\u4F20\u5931\u8D25 (${res.status})`);
  return data.blob;
}
function loadImage(src) {
  return new Promise((resolveImg, rejectImg) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolveImg(img);
    img.onerror = () => rejectImg(new Error("\u52A0\u8F7D\u56FE\u7247\u5931\u8D25"));
    img.src = src;
  });
}
async function renderSlideOnCanvas(params) {
  const { slide, width, height } = params;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  const grad = ctx.createLinearGradient(0, 0, width * 0.4, height);
  grad.addColorStop(0, slide.bgStartColor || "#0f172a");
  grad.addColorStop(1, slide.bgEndColor || "#2563eb");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);
  if (slide.backgroundBlobId) {
    try {
      const bgImg = await loadImage(blobUrl(slide.backgroundBlobId));
      const scale = Math.max(width / bgImg.width, height / bgImg.height);
      ctx.drawImage(
        bgImg,
        (width - bgImg.width * scale) / 2,
        (height - bgImg.height * scale) / 2,
        bgImg.width * scale,
        bgImg.height * scale
      );
      ctx.fillStyle = "rgba(10, 15, 30, 0.36)";
      ctx.fillRect(0, 0, width, height);
    } catch {
    }
  }
  const glow = ctx.createRadialGradient(
    width * 0.8,
    height * 0.14,
    0,
    width * 0.8,
    height * 0.14,
    width * 0.65
  );
  glow.addColorStop(0, "rgba(255,255,255,0.22)");
  glow.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  let cursorY = height * 0.075;
  if (slide.badgeText) {
    const badgeFont = Math.round(width * 0.032);
    ctx.font = `600 ${badgeFont}px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif`;
    const textW = ctx.measureText(slide.badgeText).width;
    const padX = badgeFont * 0.9;
    const pillW = textW + padX * 2;
    const pillH = badgeFont * 1.75;
    ctx.fillStyle = "rgba(255,255,255,0.18)";
    ctx.beginPath();
    ctx.roundRect((width - pillW) / 2, cursorY - pillH / 2, pillW, pillH, pillH / 2);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.fillText(slide.badgeText, width / 2, cursorY + 1);
    cursorY += pillH * 1.25;
  }
  if (slide.headline) {
    const headFont = Math.round(width * 0.072);
    ctx.font = `700 ${headFont}px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif`;
    ctx.fillStyle = "#ffffff";
    ctx.shadowColor = "rgba(0,0,0,0.24)";
    ctx.shadowBlur = 18;
    ctx.fillText(slide.headline, width / 2, cursorY + headFont * 0.45, width * 0.88);
    ctx.shadowBlur = 0;
    cursorY += headFont * 1.35;
  }
  if (slide.subheadline) {
    const subFont = Math.round(width * 0.036);
    ctx.font = `500 ${subFont}px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif`;
    ctx.fillStyle = "rgba(255,255,255,0.86)";
    ctx.fillText(slide.subheadline, width / 2, cursorY + subFont * 0.4, width * 0.86);
  }
  const screenW = Math.round(width * 0.78);
  const screenH = Math.round(height * 0.67);
  const bezel = slide.deviceFrame === "frameless" ? 0 : Math.round(width * 0.022);
  const screenX = Math.round((width - screenW) / 2);
  const screenY = Math.round(height * 0.27);
  const radius = Math.round(width * 0.065);
  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, 0.42)";
  ctx.shadowBlur = width * 0.055;
  ctx.shadowOffsetY = height * 0.015;
  ctx.fillStyle = "#111827";
  ctx.beginPath();
  ctx.roundRect(
    screenX - bezel,
    screenY - bezel,
    screenW + bezel * 2,
    screenH + bezel * 2,
    radius + bezel
  );
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(screenX, screenY, screenW, screenH, radius);
  ctx.clip();
  if (slide.rawScreenshotBlobId) {
    try {
      const shot = await loadImage(blobUrl(slide.rawScreenshotBlobId));
      const scale = Math.max(screenW / shot.width, screenH / shot.height);
      ctx.drawImage(
        shot,
        screenX + (screenW - shot.width * scale) / 2,
        screenY + (screenH - shot.height * scale) / 2,
        shot.width * scale,
        shot.height * scale
      );
    } catch {
      ctx.fillStyle = "#f1f5f9";
      ctx.fillRect(screenX, screenY, screenW, screenH);
    }
  } else {
    ctx.fillStyle = "#f8fafc";
    ctx.fillRect(screenX, screenY, screenW, screenH);
    ctx.fillStyle = "#94a3b8";
    ctx.font = `500 ${Math.round(width * 0.035)}px sans-serif`;
    ctx.fillText("\u62D6\u5165\u6216\u4E0A\u4F20\u771F\u673A\u622A\u56FE", width / 2, screenY + screenH / 2);
  }
  ctx.restore();
  if (slide.deviceFrame === "iphone") {
    const islandW = Math.round(screenW * 0.26);
    const islandH = Math.round(screenH * 0.026);
    ctx.fillStyle = "#090d16";
    ctx.beginPath();
    ctx.roundRect(
      (width - islandW) / 2,
      screenY + islandH * 0.7,
      islandW,
      islandH,
      islandH / 2
    );
    ctx.fill();
  }
  return canvas.toDataURL("image/png");
}

// src/client/styles.css
var styles_default = '.akl-root {\n  --ink: var(--dsw-alias-label-primary, #0f172a);\n  --ink2: var(--dsw-alias-label-secondary, #475569);\n  --ink3: var(--dsw-alias-label-tertiary, #64748b);\n  --bg: var(--dsw-alias-bg-base, #f8fafc);\n  --card: var(--dsw-alias-bg-layer-2, #ffffff);\n  --hover: var(--dsw-alias-interactive-bg-hover, rgba(15, 23, 42, 0.05));\n  --active: var(--dsw-alias-interactive-bg-active, rgba(15, 23, 42, 0.09));\n  --line: var(--dsw-alias-border-l2, rgba(148, 163, 184, 0.28));\n  --line-strong: var(--dsw-alias-border-l4, rgba(148, 163, 184, 0.48));\n  --primary: var(--dsw-alias-button-primary-fill, #2563eb);\n  --on-primary: var(--dsw-alias-label-primary-inverted, #ffffff);\n  --accent: var(--dsw-alias-link, #2563eb);\n  --danger: #dc2626;\n  --ok: #059669;\n  --warn: #d97706;\n  --r-sm: var(--dsw-radius-sm, 8px);\n  --r-md: var(--dsw-radius-md, 12px);\n  --r-lg: var(--dsw-radius-lg, 16px);\n\n  display: flex;\n  flex-direction: column;\n  width: 100%;\n  height: 100%;\n  min-height: 0;\n  overflow: hidden;\n  background: var(--bg);\n  color: var(--ink);\n  font-family: var(--dsw-font-family, -apple-system, BlinkMacSystemFont, "PingFang SC", "Segoe UI", sans-serif);\n  font-size: 13.5px;\n  line-height: 1.5;\n  box-sizing: border-box;\n}\n\n.akl-root *, .akl-root *::before, .akl-root *::after {\n  box-sizing: border-box;\n}\n\n.akl-topbar {\n  display: flex;\n  align-items: center;\n  gap: 10px;\n  padding: 12px 20px 12px max(20px, var(--dsh-frame-leading-clearance, 0px));\n  border-bottom: 1px solid var(--line);\n  background: var(--card);\n  flex-shrink: 0;\n  flex-wrap: wrap;\n}\n\n.akl-brand {\n  display: flex;\n  align-items: center;\n  gap: 8px;\n  font-weight: 600;\n  font-size: 14.5px;\n  margin-right: 6px;\n}\n\n.akl-brand-badge {\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  width: 26px;\n  height: 26px;\n  border-radius: 7px;\n  background: linear-gradient(135deg, #2563eb, #4f46e5);\n  color: #fff;\n  font-weight: 700;\n  font-size: 13px;\n}\n\n.akl-select {\n  height: 32px;\n  padding: 0 10px;\n  border-radius: var(--r-sm);\n  border: 1px solid var(--line-strong);\n  background: var(--bg);\n  color: var(--ink);\n  font-size: 13px;\n}\n\n.akl-nav {\n  display: flex;\n  gap: 3px;\n  padding: 3px;\n  border-radius: var(--r-md);\n  background: var(--hover);\n}\n\n.akl-nav button {\n  height: 28px;\n  padding: 0 12px;\n  border: 0;\n  border-radius: var(--r-sm);\n  background: transparent;\n  color: var(--ink2);\n  font-size: 12.5px;\n  font-weight: 500;\n  cursor: pointer;\n  white-space: nowrap;\n}\n\n.akl-nav button:hover {\n  color: var(--ink);\n  background: var(--hover);\n}\n\n.akl-nav button.is-active {\n  background: var(--primary);\n  color: var(--on-primary);\n}\n\n.akl-spacer {\n  flex: 1;\n}\n\n.akl-body {\n  flex: 1;\n  min-height: 0;\n  overflow-y: auto;\n  padding: 20px;\n}\n\n.akl-container {\n  max-width: 1280px;\n  margin: 0 auto;\n  display: flex;\n  flex-direction: column;\n  gap: 16px;\n}\n\n.akl-grid-2 {\n  display: grid;\n  grid-template-columns: repeat(auto-fit, minmax(380px, 1fr));\n  gap: 16px;\n}\n\n.akl-grid-3 {\n  display: grid;\n  grid-template-columns: repeat(auto-fill, minmax(290px, 1fr));\n  gap: 14px;\n}\n\n.akl-card {\n  background: var(--card);\n  border: 1px solid var(--line);\n  border-radius: var(--r-lg);\n  padding: 16px 18px;\n  display: flex;\n  flex-direction: column;\n  gap: 12px;\n}\n\n.akl-card-head {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 10px;\n}\n\n.akl-card-head h3 {\n  margin: 0;\n  font-size: 14.5px;\n  font-weight: 600;\n}\n\n.akl-muted {\n  color: var(--ink3);\n  font-size: 12.5px;\n}\n\n.akl-btn {\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  gap: 6px;\n  height: 32px;\n  padding: 0 13px;\n  border-radius: var(--r-sm);\n  border: 1px solid var(--line-strong);\n  background: var(--card);\n  color: var(--ink);\n  font-size: 12.5px;\n  font-weight: 500;\n  cursor: pointer;\n  white-space: nowrap;\n}\n\n.akl-btn:hover:not(:disabled) {\n  background: var(--hover);\n}\n\n.akl-btn:disabled {\n  opacity: 0.55;\n  cursor: not-allowed;\n}\n\n.akl-btn.is-primary {\n  background: var(--primary);\n  color: var(--on-primary);\n  border-color: transparent;\n}\n\n.akl-btn.is-danger {\n  color: var(--danger);\n  border-color: rgba(220, 38, 38, 0.35);\n}\n\n.akl-field {\n  display: flex;\n  flex-direction: column;\n  gap: 5px;\n}\n\n.akl-field-label {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  font-size: 12.5px;\n  font-weight: 500;\n  color: var(--ink2);\n}\n\n.akl-input, .akl-textarea {\n  width: 100%;\n  padding: 7px 10px;\n  border-radius: var(--r-sm);\n  border: 1px solid var(--line-strong);\n  background: var(--bg);\n  color: var(--ink);\n  font: inherit;\n  font-size: 13px;\n}\n\n.akl-textarea {\n  resize: vertical;\n  min-height: 76px;\n}\n\n.akl-input:focus, .akl-textarea:focus, .akl-select:focus {\n  outline: 2px solid var(--accent);\n  outline-offset: 1px;\n}\n\n.akl-pill {\n  display: inline-flex;\n  align-items: center;\n  gap: 4px;\n  height: 22px;\n  padding: 0 8px;\n  border-radius: 999px;\n  font-size: 11.5px;\n  font-weight: 500;\n  background: var(--hover);\n  color: var(--ink2);\n}\n\n.akl-pill.is-ok {\n  background: rgba(5, 150, 105, 0.14);\n  color: var(--ok);\n}\n\n.akl-pill.is-warn {\n  background: rgba(217, 119, 6, 0.15);\n  color: var(--warn);\n}\n\n.akl-pill.is-err {\n  background: rgba(220, 38, 38, 0.14);\n  color: var(--danger);\n}\n\n.akl-row {\n  display: flex;\n  align-items: center;\n  gap: 8px;\n  flex-wrap: wrap;\n}\n\n.akl-store-tabs {\n  display: flex;\n  gap: 6px;\n  flex-wrap: wrap;\n}\n\n.akl-store-tab {\n  padding: 6px 12px;\n  border-radius: var(--r-sm);\n  border: 1px solid var(--line);\n  background: var(--card);\n  color: var(--ink2);\n  font-size: 12.5px;\n  cursor: pointer;\n}\n\n.akl-store-tab.is-active {\n  background: var(--primary);\n  color: var(--on-primary);\n  border-color: transparent;\n}\n\n.akl-alert {\n  padding: 9px 12px;\n  border-radius: var(--r-sm);\n  font-size: 12.5px;\n  background: rgba(217, 119, 6, 0.12);\n  color: var(--warn);\n}\n\n.akl-alert.is-err {\n  background: rgba(220, 38, 38, 0.12);\n  color: var(--danger);\n}\n\n.akl-toast {\n  position: fixed;\n  right: 22px;\n  bottom: 22px;\n  z-index: 90;\n  padding: 10px 16px;\n  border-radius: var(--r-md);\n  background: var(--ink);\n  color: var(--bg);\n  font-size: 13px;\n  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.22);\n}\n\n.akl-toast.is-err {\n  background: var(--danger);\n  color: #fff;\n}\n\n.akl-poster-strip {\n  display: flex;\n  gap: 14px;\n  overflow-x: auto;\n  padding-bottom: 8px;\n}\n\n.akl-poster-preview {\n  flex: none;\n  width: 210px;\n  border-radius: var(--r-md);\n  border: 1px solid var(--line);\n  overflow: hidden;\n  background: var(--bg);\n  cursor: pointer;\n}\n\n.akl-poster-preview.is-selected {\n  outline: 2px solid var(--primary);\n}\n\n.akl-poster-preview img, .akl-poster-preview canvas {\n  display: block;\n  width: 100%;\n  height: auto;\n}\n\n.akl-lock-btn {\n  border: 0;\n  background: transparent;\n  color: var(--ink3);\n  font-size: 11.5px;\n  cursor: pointer;\n  padding: 2px 6px;\n  border-radius: 4px;\n}\n\n.akl-lock-btn.is-locked {\n  background: rgba(37, 99, 235, 0.14);\n  color: var(--accent);\n  font-weight: 600;\n}\n\n.akl-empty {\n  padding: 44px 24px;\n  text-align: center;\n  border: 1px dashed var(--line-strong);\n  border-radius: var(--r-lg);\n  background: var(--card);\n  display: flex;\n  flex-direction: column;\n  align-items: center;\n  gap: 10px;\n}\n';

// src/client/Workbench.tsx
var ALL_STORES = [
  "app_store",
  "google_play",
  "huawei",
  "xiaomi",
  "oppo",
  "vivo",
  "honor",
  "myapp"
];
var STATUS_LABELS = {
  not_submitted: { text: "\u5F85\u63D0\u4EA4", cls: "" },
  draft_uploaded: { text: "\u5DF2\u4F20\u8349\u7A3F", cls: "is-warn" },
  in_review: { text: "\u5BA1\u6838\u4E2D", cls: "is-warn" },
  rejected: { text: "\u5BA1\u6838\u9A73\u56DE", cls: "is-err" },
  approved: { text: "\u5BA1\u6838\u901A\u8FC7", cls: "is-ok" },
  live: { text: "\u5DF2\u4E0A\u67B6", cls: "is-ok" }
};
function AppKerniaLaunchWorkbench() {
  const [snap, setSnap] = React.useState(null);
  const [tab, setTab] = React.useState("overview");
  const [busy, setBusy] = React.useState(null);
  const [toast, setToast] = React.useState(null);
  const [showNewApp, setShowNewApp] = React.useState(false);
  const [newAppName, setNewAppName] = React.useState("");
  const [newBundleId, setNewBundleId] = React.useState("");
  const [newPkgName, setNewPkgName] = React.useState("");
  const [newRepoPath, setNewRepoPath] = React.useState("");
  const [newVersionName, setNewVersionName] = React.useState("1.0.0");
  const [newBuildNum, setNewBuildNum] = React.useState("1");
  const [binaryPathInput, setBinaryPathInput] = React.useState("");
  const [binaryStoreOverride, setBinaryStoreOverride] = React.useState("");
  const [selectedLocale, setSelectedLocale] = React.useState("zh-CN");
  const [selectedStore, setSelectedStore] = React.useState("app_store");
  const [productBrief, setProductBrief] = React.useState("");
  const [selectedSlideIdx, setSelectedSlideIdx] = React.useState(0);
  const [previewUrl, setPreviewUrl] = React.useState("");
  const [aiImagePrompt, setAiImagePrompt] = React.useState("");
  const [diagnoseStore, setDiagnoseStore] = React.useState(null);
  const [rejectionInput, setRejectionInput] = React.useState("");
  const notify = React.useCallback((text, isErr = false) => {
    setToast({ text, isErr });
    setTimeout(() => {
      setToast((prev) => prev?.text === text ? null : prev);
    }, 4500);
  }, []);
  const reload = React.useCallback(
    async (appId, releaseId) => {
      try {
        const data = await fetchSnapshot(appId, releaseId);
        setSnap(data);
      } catch (err) {
        notify(err instanceof Error ? err.message : String(err), true);
      }
    },
    [notify]
  );
  React.useEffect(() => {
    void reload();
  }, [reload]);
  const activeApp = snap?.activeApp ?? null;
  const activeRelease = snap?.activeRelease ?? null;
  const activePoster = snap?.posterProjects.find((p) => p.locale === selectedLocale) ?? snap?.posterProjects[0] ?? null;
  const currentSlide = activePoster?.slides[selectedSlideIdx] ?? activePoster?.slides[0] ?? null;
  React.useEffect(() => {
    if (tab !== "posters" || !currentSlide) {
      setPreviewUrl("");
      return;
    }
    let cancelled = false;
    void renderSlideOnCanvas({ slide: currentSlide, width: 540, height: 960 }).then((url) => {
      if (!cancelled) setPreviewUrl(url);
    }).catch(() => {
    });
    return () => {
      cancelled = true;
    };
  }, [tab, currentSlide]);
  async function runAction(label, fn) {
    setBusy(label);
    try {
      await fn();
    } catch (err) {
      notify(err instanceof Error ? err.message : String(err), true);
    } finally {
      setBusy(null);
    }
  }
  return /* @__PURE__ */ React.createElement("div", { className: "akl-root" }, /* @__PURE__ */ React.createElement("style", null, styles_default), /* @__PURE__ */ React.createElement("header", { className: "akl-topbar", "data-window-drag": "" }, /* @__PURE__ */ React.createElement("div", { className: "akl-brand" }, /* @__PURE__ */ React.createElement("span", { className: "akl-brand-badge" }, "A"), /* @__PURE__ */ React.createElement("span", null, "AppKernia Launch")), snap && snap.apps.length > 0 && /* @__PURE__ */ React.createElement(
    "select",
    {
      className: "akl-select",
      value: activeApp?.id ?? "",
      onChange: (e) => void reload(e.target.value),
      "aria-label": "\u9009\u62E9\u5E94\u7528"
    },
    snap.apps.map((a) => /* @__PURE__ */ React.createElement("option", { key: a.id, value: a.id }, a.name))
  ), snap && snap.releases.length > 0 && /* @__PURE__ */ React.createElement(
    "select",
    {
      className: "akl-select",
      value: activeRelease?.id ?? "",
      onChange: (e) => void reload(activeApp?.id, e.target.value),
      "aria-label": "\u9009\u62E9\u7248\u672C"
    },
    snap.releases.map((r) => /* @__PURE__ */ React.createElement("option", { key: r.id, value: r.id }, "v", r.versionName, " (", r.buildNumber, ")"))
  ), /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      className: "akl-btn",
      onClick: () => setShowNewApp((v) => !v)
    },
    "+ \u65B0\u5EFA\u5E94\u7528"
  ), /* @__PURE__ */ React.createElement("nav", { className: "akl-nav", "aria-label": "\u4E0A\u67B6\u5DE5\u4F5C\u53F0\u6A21\u5757" }, [
    ["overview", "\u603B\u89C8\u4E0E\u9884\u68C0"],
    ["binaries", "\u5305\u4F53\u4E0E\u8D44\u8D28"],
    ["copywriting", "\u6BCD\u7248\u4E0E8\u5E97\u6587\u6848"],
    ["posters", "\u6D77\u62A5\u4E0E\u89C6\u89C9\u5DE5\u574A"],
    ["delivery", "8\u5E97\u53D1\u5E03\u4E0E\u62D2\u5BA1\u8BCA\u65AD"],
    ["settings", "\u8BBE\u7F6E"]
  ].map(([id, label]) => /* @__PURE__ */ React.createElement(
    "button",
    {
      key: id,
      type: "button",
      className: tab === id ? "is-active" : "",
      onClick: () => setTab(id)
    },
    label
  ))), /* @__PURE__ */ React.createElement("div", { className: "akl-spacer" }), /* @__PURE__ */ React.createElement("span", { className: `akl-pill ${snap?.model ? "is-ok" : "is-warn"}` }, snap?.model ? `AI: ${snap.model.model}` : "\u672C\u5730\u89C4\u5219\u6A21\u5F0F")), /* @__PURE__ */ React.createElement("main", { className: "akl-body" }, /* @__PURE__ */ React.createElement("div", { className: "akl-container" }, showNewApp && /* @__PURE__ */ React.createElement("div", { className: "akl-card" }, /* @__PURE__ */ React.createElement("div", { className: "akl-card-head" }, /* @__PURE__ */ React.createElement("h3", null, "\u521B\u5EFA\u65B0\u79FB\u52A8\u5E94\u7528\u6863\u6848"), /* @__PURE__ */ React.createElement("button", { type: "button", className: "akl-btn", onClick: () => setShowNewApp(false) }, "\u6536\u8D77")), /* @__PURE__ */ React.createElement("div", { className: "akl-grid-2" }, /* @__PURE__ */ React.createElement("label", { className: "akl-field" }, /* @__PURE__ */ React.createElement("span", { className: "akl-field-label" }, "\u5E94\u7528\u540D\u79F0 *"), /* @__PURE__ */ React.createElement(
    "input",
    {
      className: "akl-input",
      value: newAppName,
      onChange: (e) => setNewAppName(e.target.value),
      placeholder: "\u4F8B\u5982\uFF1A\u8F7B\u8BB0\u8D26 / FokusNote"
    }
  )), /* @__PURE__ */ React.createElement("label", { className: "akl-field" }, /* @__PURE__ */ React.createElement("span", { className: "akl-field-label" }, "\u672C\u5730\u4EE3\u7801\u4ED3\u8DEF\u5F84\uFF08\u53EF\u9009\uFF0C\u81EA\u52A8\u8BFB\u53D6 README \u4E0E Git \u8BB0\u5F55\uFF09"), /* @__PURE__ */ React.createElement(
    "input",
    {
      className: "akl-input",
      value: newRepoPath,
      onChange: (e) => setNewRepoPath(e.target.value),
      placeholder: "/Users/.../my-mobile-app"
    }
  )), /* @__PURE__ */ React.createElement("label", { className: "akl-field" }, /* @__PURE__ */ React.createElement("span", { className: "akl-field-label" }, "iOS Bundle ID\uFF08\u5BFC\u5165 .ipa \u4EA6\u53EF\u81EA\u52A8\u8BC6\u522B\uFF09"), /* @__PURE__ */ React.createElement(
    "input",
    {
      className: "akl-input",
      value: newBundleId,
      onChange: (e) => setNewBundleId(e.target.value),
      placeholder: "com.company.app"
    }
  )), /* @__PURE__ */ React.createElement("label", { className: "akl-field" }, /* @__PURE__ */ React.createElement("span", { className: "akl-field-label" }, "Android / \u9E3F\u8499\u5305\u540D\uFF08\u5BFC\u5165 .apk/.aab/.app \u81EA\u52A8\u8BC6\u522B\uFF09"), /* @__PURE__ */ React.createElement(
    "input",
    {
      className: "akl-input",
      value: newPkgName,
      onChange: (e) => setNewPkgName(e.target.value),
      placeholder: "com.company.app"
    }
  ))), /* @__PURE__ */ React.createElement("div", { className: "akl-row" }, /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      className: "akl-btn is-primary",
      disabled: !newAppName.trim() || Boolean(busy),
      onClick: () => void runAction("\u521B\u5EFA\u5E94\u7528", async () => {
        const created = await postApi("apps/upsert", {
          name: newAppName.trim(),
          primaryBundleId: newBundleId.trim(),
          primaryPackageName: newPkgName.trim(),
          repoPath: newRepoPath.trim()
        });
        const withRel = await postApi(
          "releases/create",
          {
            appId: created.app.id,
            versionName: "1.0.0",
            buildNumber: 1
          }
        );
        setSnap(withRel.snapshot);
        setNewAppName("");
        setShowNewApp(false);
        notify("\u5E94\u7528\u4E0E\u521D\u59CB v1.0.0 \u7248\u672C\u5DF2\u521B\u5EFA");
      })
    },
    "\u521B\u5EFA\u5E94\u7528\u5E76\u521D\u59CB\u5316 v1.0.0"
  ))), !snap ? /* @__PURE__ */ React.createElement("div", { className: "akl-empty" }, "\u6B63\u5728\u8FDE\u63A5\u672C\u5730 SQLite \u8D44\u4EA7\u5E93\u2026") : !activeApp && tab !== "settings" ? /* @__PURE__ */ React.createElement("div", { className: "akl-empty" }, /* @__PURE__ */ React.createElement("h3", null, "\u6B22\u8FCE\u4F7F\u7528 AppKernia Launch \u5168\u6E20\u9053\u4E0A\u67B6\u5DE5\u4F5C\u53F0"), /* @__PURE__ */ React.createElement("p", { className: "akl-muted" }, "\u4E00\u7AD9\u5F0F\u7BA1\u7406 App Store\u3001Google Play \u53CA\u534E\u4E3A\u3001\u5C0F\u7C73\u3001OPPO\u3001vivo\u3001\u8363\u8000\u3001\u5E94\u7528\u5B9D\u7684\u4E0A\u67B6\u5305\u4F53\u3001AI \u672C\u5730\u5316\u6587\u6848\u3001\u5E26\u58F3\u622A\u56FE\u4E0E\u5BA1\u6838\u95ED\u73AF\u3002"), /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      className: "akl-btn is-primary",
      onClick: () => setShowNewApp(true)
    },
    "+ \u521B\u5EFA\u7B2C\u4E00\u4E2A\u5E94\u7528"
  )) : /* @__PURE__ */ React.createElement(React.Fragment, null, tab === "overview" && activeApp && /* @__PURE__ */ React.createElement(
    OverviewView,
    {
      snap,
      busy,
      newVersionName,
      setNewVersionName,
      newBuildNum,
      setNewBuildNum,
      onSwitchTab: setTab,
      runAction,
      setSnap,
      notify
    }
  ), tab === "binaries" && activeApp && /* @__PURE__ */ React.createElement(
    BinariesAndQualificationsView,
    {
      snap,
      busy,
      binaryPathInput,
      setBinaryPathInput,
      binaryStoreOverride,
      setBinaryStoreOverride,
      runAction,
      setSnap,
      notify
    }
  ), tab === "copywriting" && activeApp && activeRelease && /* @__PURE__ */ React.createElement(
    CopywritingView,
    {
      snap,
      busy,
      selectedLocale,
      setSelectedLocale,
      selectedStore,
      setSelectedStore,
      productBrief,
      setProductBrief,
      runAction,
      setSnap,
      notify
    }
  ), tab === "posters" && activeApp && activeRelease && /* @__PURE__ */ React.createElement(
    PosterStudioView,
    {
      snap,
      busy,
      selectedLocale,
      setSelectedLocale,
      selectedSlideIdx,
      setSelectedSlideIdx,
      previewUrl,
      aiImagePrompt,
      setAiImagePrompt,
      runAction,
      setSnap,
      notify
    }
  ), tab === "delivery" && activeApp && activeRelease && /* @__PURE__ */ React.createElement(
    DeliveryMatrixView,
    {
      snap,
      busy,
      diagnoseStore,
      setDiagnoseStore,
      rejectionInput,
      setRejectionInput,
      runAction,
      setSnap,
      notify
    }
  ), tab === "settings" && /* @__PURE__ */ React.createElement(
    SettingsView,
    {
      snap,
      busy,
      runAction,
      reload,
      notify
    }
  )))), busy && /* @__PURE__ */ React.createElement("div", { className: "akl-toast" }, "\u6B63\u5728\u6267\u884C\uFF1A", busy, "\u2026"), !busy && toast && /* @__PURE__ */ React.createElement("div", { className: `akl-toast ${toast.isErr ? "is-err" : ""}` }, toast.text));
}
function OverviewView(props) {
  const { snap, busy } = props;
  const app = snap.activeApp;
  const rel = snap.activeRelease;
  return /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("div", { className: "akl-card" }, /* @__PURE__ */ React.createElement("div", { className: "akl-card-head" }, /* @__PURE__ */ React.createElement("div", { className: "akl-row" }, app.iconBlobId ? /* @__PURE__ */ React.createElement(
    "img",
    {
      src: blobUrl(app.iconBlobId),
      alt: "",
      style: { width: 48, height: 48, borderRadius: 12, objectFit: "cover" }
    }
  ) : /* @__PURE__ */ React.createElement("div", { className: "akl-brand-badge", style: { width: 48, height: 48, fontSize: 20 } }, app.name.slice(0, 1)), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("h3", null, app.name), /* @__PURE__ */ React.createElement("div", { className: "akl-muted" }, "iOS: ", app.primaryBundleId || "\u672A\u7ED1\u5B9A", " \xB7 Android/Harmony:", " ", app.primaryPackageName || "\u672A\u7ED1\u5B9A"))), /* @__PURE__ */ React.createElement("div", { className: "akl-row" }, rel && /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      className: "akl-btn is-primary",
      disabled: Boolean(busy),
      onClick: () => void props.runAction("\u5BFC\u51FA\u5168\u6E20\u9053\u6807\u51C6\u7269\u6599\u5305", async () => {
        const res = await postApi("delivery/export", { releaseId: rel.id });
        props.setSnap(res.snapshot);
        props.notify(`\u5DF2\u5BFC\u51FA 8 \u5927\u5546\u5E97\u6807\u51C6\u7269\u6599\u5305\u81F3 ${res.exportResult.exportRoot}`);
      })
    },
    "\u4E00\u952E\u5BFC\u51FA 8 \u5E97\u6807\u51C6\u7269\u6599\u5305"
  ))), /* @__PURE__ */ React.createElement("div", { className: "akl-row", style: { borderTop: "1px solid var(--line)", paddingTop: 12 } }, /* @__PURE__ */ React.createElement("span", { className: "akl-muted" }, "\u65B0\u5EFA\u8FED\u4EE3\u7248\u672C\uFF1A"), /* @__PURE__ */ React.createElement(
    "input",
    {
      className: "akl-input",
      style: { width: 120 },
      value: props.newVersionName,
      onChange: (e) => props.setNewVersionName(e.target.value),
      placeholder: "\u7248\u672C\u53F7 1.1.0"
    }
  ), /* @__PURE__ */ React.createElement(
    "input",
    {
      className: "akl-input",
      style: { width: 95 },
      value: props.newBuildNum,
      onChange: (e) => props.setNewBuildNum(e.target.value),
      placeholder: "Build \u53F7"
    }
  ), /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      className: "akl-btn",
      disabled: Boolean(busy),
      onClick: () => void props.runAction("\u65B0\u5EFA\u7248\u672C", async () => {
        const out = await postApi("releases/create", {
          appId: app.id,
          versionName: props.newVersionName,
          buildNumber: Number(props.newBuildNum) || 1
        });
        props.setSnap(out.snapshot);
        props.notify(`\u5DF2\u5207\u6362\u5230\u65B0\u7248\u672C v${props.newVersionName}`);
      })
    },
    "+ \u521B\u5EFA\u65B0\u7248\u672C"
  ))), snap.preflight && /* @__PURE__ */ React.createElement("div", { className: "akl-card" }, /* @__PURE__ */ React.createElement("div", { className: "akl-card-head" }, /* @__PURE__ */ React.createElement("h3", null, "8 \u5927\u5E94\u7528\u5546\u5E97\u63D0\u5BA1\u524D\u5408\u89C4\u9884\u68C0\uFF08v", rel?.versionName, "\uFF09"), /* @__PURE__ */ React.createElement("span", { className: `akl-pill ${snap.preflight.overallReady ? "is-ok" : "is-warn"}` }, snap.preflight.overallReady ? "\u5168\u90E8\u5546\u5E97\u7269\u6599\u5DF2\u5C31\u7EEA" : `${snap.preflight.stores.filter((s) => s.ready).length} / ${snap.preflight.stores.length} \u5BB6\u5DF2\u5C31\u7EEA`)), /* @__PURE__ */ React.createElement("div", { className: "akl-grid-3" }, snap.preflight.stores.map((st) => /* @__PURE__ */ React.createElement("div", { key: st.storeId, className: "akl-card", style: { padding: 13 } }, /* @__PURE__ */ React.createElement("div", { className: "akl-card-head" }, /* @__PURE__ */ React.createElement("strong", null, st.storeName), /* @__PURE__ */ React.createElement("span", { className: `akl-pill ${st.ready ? "is-ok" : "is-err"}` }, st.ready ? "\u53EF\u63D0\u5BA1" : `${st.blockers.length} \u9879\u5F85\u8865\u9F50`)), /* @__PURE__ */ React.createElement("div", { className: "akl-row" }, /* @__PURE__ */ React.createElement("span", { className: `akl-pill ${st.binaryReady ? "is-ok" : "is-err"}` }, "\u5305\u4F53 ", st.binaryReady ? "\u2713" : "\u2717"), /* @__PURE__ */ React.createElement("span", { className: `akl-pill ${st.qualificationReady ? "is-ok" : "is-err"}` }, "\u8D44\u8D28 ", st.qualificationReady ? "\u2713" : "\u2717"), /* @__PURE__ */ React.createElement("span", { className: `akl-pill ${st.visualsReady ? "is-ok" : "is-warn"}` }, "\u89C6\u89C9 ", st.visualsReady ? "\u2713" : "\u5F85\u5408\u6210")), st.blockers.slice(0, 3).map((b, idx) => /* @__PURE__ */ React.createElement("div", { key: idx, className: "akl-muted", style: { color: "var(--danger)" } }, "\u2022 ", b)), st.warnings.slice(0, 2).map((w, idx) => /* @__PURE__ */ React.createElement("div", { key: idx, className: "akl-muted" }, "\u25B3 ", w))))), /* @__PURE__ */ React.createElement("div", { className: "akl-row" }, /* @__PURE__ */ React.createElement("button", { type: "button", className: "akl-btn", onClick: () => props.onSwitchTab("binaries") }, "1. \u5BFC\u5165\u5B89\u88C5\u5305\u4E0E\u5907\u6848\u8D44\u8D28 \u2192"), /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      className: "akl-btn",
      onClick: () => props.onSwitchTab("copywriting")
    },
    "2. AI \u751F\u6210\u6BCD\u7248\u4E0E 8 \u5E97\u6587\u6848 \u2192"
  ), /* @__PURE__ */ React.createElement("button", { type: "button", className: "akl-btn", onClick: () => props.onSwitchTab("posters") }, "3. \u5408\u6210\u5E26\u58F3\u622A\u56FE\u4E0E\u7F6E\u9876\u56FE \u2192"), /* @__PURE__ */ React.createElement("button", { type: "button", className: "akl-btn", onClick: () => props.onSwitchTab("delivery") }, "4. \u63A8\u9001\u4E0A\u67B6\u4E0E\u5BA1\u6838\u8FFD\u8E2A \u2192"))));
}
function BinariesAndQualificationsView(props) {
  const { snap } = props;
  const app = snap.activeApp;
  const rel = snap.activeRelease;
  const qual = snap.qualifications;
  const [icp, setIcp] = React.useState(qual.icpFilingNo);
  const [privacyUrl, setPrivacyUrl] = React.useState(qual.privacyPolicyUrl);
  const [supportUrl, setSupportUrl] = React.useState(qual.supportUrl);
  const [testAccount, setTestAccount] = React.useState(qual.testAccount);
  const [testPassword, setTestPassword] = React.useState("");
  const [extraNotes, setExtraNotes] = React.useState(qual.extraNotes);
  const [repoPath, setRepoPath] = React.useState(app.repoPath);
  React.useEffect(() => {
    setIcp(qual.icpFilingNo);
    setPrivacyUrl(qual.privacyPolicyUrl);
    setSupportUrl(qual.supportUrl);
    setTestAccount(qual.testAccount);
    setTestPassword("");
    setExtraNotes(qual.extraNotes);
    setRepoPath(app.repoPath);
  }, [app.id, qual.updatedAt, app.repoPath]);
  return /* @__PURE__ */ React.createElement("div", { className: "akl-grid-2" }, /* @__PURE__ */ React.createElement("div", { className: "akl-card" }, /* @__PURE__ */ React.createElement("div", { className: "akl-card-head" }, /* @__PURE__ */ React.createElement("h3", null, "\u5B89\u88C5\u5305\u5BFC\u5165\u4E0E\u81EA\u52A8\u89E3\u5305\uFF08v", rel?.versionName ?? "-", "\uFF09"), /* @__PURE__ */ React.createElement("span", { className: "akl-muted" }, "\u652F\u6301 .ipa / .aab / .apk / \u9E3F\u8499 .app")), rel ? /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("label", { className: "akl-field" }, /* @__PURE__ */ React.createElement("span", { className: "akl-field-label" }, "\u672C\u5730\u5B89\u88C5\u5305\u7EDD\u5BF9\u8DEF\u5F84"), /* @__PURE__ */ React.createElement(
    "input",
    {
      className: "akl-input",
      value: props.binaryPathInput,
      onChange: (e) => props.setBinaryPathInput(e.target.value),
      placeholder: "/Users/.../build/Release/MyApp.ipa \u6216 app-release.apk"
    }
  )), /* @__PURE__ */ React.createElement("div", { className: "akl-row" }, /* @__PURE__ */ React.createElement(
    "select",
    {
      className: "akl-select",
      value: props.binaryStoreOverride,
      onChange: (e) => props.setBinaryStoreOverride(e.target.value)
    },
    /* @__PURE__ */ React.createElement("option", { value: "" }, "\u4F5C\u4E3A\u8BE5\u5E73\u53F0\u901A\u7528\u9ED8\u8BA4\u5305"),
    ALL_STORES.map((sid) => /* @__PURE__ */ React.createElement("option", { key: sid, value: sid }, "\u4EC5\u8986\u76D6\u6E20\u9053\uFF1A", snap.storeSpecs[sid].name))
  ), /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      className: "akl-btn is-primary",
      disabled: !props.binaryPathInput.trim() || Boolean(props.busy),
      onClick: () => void props.runAction("\u89E3\u5305\u5E76\u5173\u8054\u5B89\u88C5\u5305", async () => {
        const out = await postApi(
          "binaries/attach-path",
          {
            releaseId: rel.id,
            filePath: props.binaryPathInput.trim(),
            storeOverride: props.binaryStoreOverride || null
          }
        );
        props.setSnap(out.snapshot);
        props.setBinaryPathInput("");
        props.notify("\u5B89\u88C5\u5305\u89E3\u5305\u6210\u529F\uFF0C\u5DF2\u63D0\u53D6\u5305\u540D\u3001\u7248\u672C\u3001\u6743\u9650\u4E0E\u56FE\u6807");
      })
    },
    "\u5BFC\u5165\u5E76\u81EA\u52A8\u89E3\u5305"
  )), snap.binaries.length === 0 ? /* @__PURE__ */ React.createElement("div", { className: "akl-muted" }, "\u5F53\u524D\u7248\u672C\u5C1A\u672A\u5173\u8054\u5B89\u88C5\u5305\u6587\u4EF6\u3002") : snap.binaries.map((b) => /* @__PURE__ */ React.createElement("div", { key: b.id, className: "akl-card", style: { padding: 12, background: "var(--bg)" } }, /* @__PURE__ */ React.createElement("div", { className: "akl-card-head" }, /* @__PURE__ */ React.createElement("strong", null, b.platform.toUpperCase(), " ", b.storeOverride ? `(${snap.storeSpecs[b.storeOverride].name} \u4E13\u5C5E\u5305)` : "(\u5E73\u53F0\u9ED8\u8BA4\u5305)"), /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      className: "akl-btn is-danger",
      onClick: () => void props.runAction("\u79FB\u9664\u5B89\u88C5\u5305", async () => {
        const out = await postApi(
          "binaries/delete",
          { binaryId: b.id, releaseId: rel.id }
        );
        props.setSnap(out.snapshot);
      })
    },
    "\u79FB\u9664"
  )), /* @__PURE__ */ React.createElement("div", { className: "akl-muted" }, "\u5305\u540D: ", /* @__PURE__ */ React.createElement("code", null, b.packageIdentifier || "-"), " \xB7 \u7248\u672C: ", b.versionName, " (", b.versionCode, ") \xB7 \u6743\u9650\u6570: ", b.metadata.permissions.length))), /* @__PURE__ */ React.createElement("div", { style: { borderTop: "1px solid var(--line)", paddingTop: 12 } }, /* @__PURE__ */ React.createElement("div", { className: "akl-card-head" }, /* @__PURE__ */ React.createElement("strong", null, "\u654F\u611F\u6743\u9650\u4E0E\u9690\u79C1\u5BA1\u6838\u52A9\u624B"), /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      className: "akl-btn",
      disabled: Boolean(props.busy),
      onClick: () => void props.runAction("\u751F\u6210 AI \u6743\u9650\u9690\u79C1\u8BF4\u660E", async () => {
        const out = await postApi("ai/compliance", {
          releaseId: rel.id
        });
        props.setSnap(out.snapshot);
        props.notify("\u5DF2\u6839\u636E\u5305\u4F53\u6743\u9650\u751F\u6210\u5408\u89C4\u6458\u8981\u4E0E\u5BA1\u6838\u5907\u6CE8");
      })
    },
    "AI \u751F\u6210\u6743\u9650\u8BF4\u660E\u4E0E\u5BA1\u6838\u5907\u6CE8"
  )), rel.complianceSummary && /* @__PURE__ */ React.createElement("div", { className: "akl-muted", style: { marginTop: 8, whiteSpace: "pre-wrap" } }, rel.complianceSummary.reviewerNotesDraft))) : /* @__PURE__ */ React.createElement("div", { className: "akl-muted" }, "\u8BF7\u5148\u5728\u603B\u89C8\u9875\u521B\u5EFA\u53D1\u5E03\u7248\u672C\u3002")), /* @__PURE__ */ React.createElement("div", { className: "akl-card" }, /* @__PURE__ */ React.createElement("div", { className: "akl-card-head" }, /* @__PURE__ */ React.createElement("h3", null, "\u516C\u5171\u5408\u89C4\u8D44\u8D28\u4E0E\u5BA1\u6838\u6D4B\u8BD5\u6863\u6848"), /* @__PURE__ */ React.createElement("span", { className: "akl-muted" }, "\u8DE8\u7248\u672C\u4E0E\u5168\u5546\u5E97\u81EA\u52A8\u590D\u7528")), /* @__PURE__ */ React.createElement("label", { className: "akl-field" }, /* @__PURE__ */ React.createElement("span", { className: "akl-field-label" }, "\u5173\u8054\u4EE3\u7801\u4ED3\u76EE\u5F55\uFF08\u7528\u4E8E\u63D0\u53D6 README \u4E0E Git \u63D0\u4EA4\uFF09"), /* @__PURE__ */ React.createElement(
    "input",
    {
      className: "akl-input",
      value: repoPath,
      onChange: (e) => setRepoPath(e.target.value),
      placeholder: "/Users/.../project"
    }
  )), /* @__PURE__ */ React.createElement("label", { className: "akl-field" }, /* @__PURE__ */ React.createElement("span", { className: "akl-field-label" }, "App ICP \u5907\u6848\u53F7\uFF08\u534E\u7C73 OV \u8363\u4E0E\u5E94\u7528\u5B9D\u5FC5\u586B\uFF09"), /* @__PURE__ */ React.createElement(
    "input",
    {
      className: "akl-input",
      value: icp,
      onChange: (e) => setIcp(e.target.value),
      placeholder: "\u4F8B\u5982\uFF1A\u7CA4ICP\u59072026000000\u53F7-1A"
    }
  )), /* @__PURE__ */ React.createElement("label", { className: "akl-field" }, /* @__PURE__ */ React.createElement("span", { className: "akl-field-label" }, "\u300A\u9690\u79C1\u653F\u7B56\u300B\u516C\u7F51 URL *"), /* @__PURE__ */ React.createElement(
    "input",
    {
      className: "akl-input",
      value: privacyUrl,
      onChange: (e) => setPrivacyUrl(e.target.value),
      placeholder: "https://example.com/privacy"
    }
  )), /* @__PURE__ */ React.createElement("label", { className: "akl-field" }, /* @__PURE__ */ React.createElement("span", { className: "akl-field-label" }, "\u5B98\u7F51 / \u6280\u672F\u652F\u6301 URL"), /* @__PURE__ */ React.createElement(
    "input",
    {
      className: "akl-input",
      value: supportUrl,
      onChange: (e) => setSupportUrl(e.target.value),
      placeholder: "https://example.com/support"
    }
  )), /* @__PURE__ */ React.createElement("div", { className: "akl-grid-2" }, /* @__PURE__ */ React.createElement("label", { className: "akl-field" }, /* @__PURE__ */ React.createElement("span", { className: "akl-field-label" }, "\u5BA1\u6838\u6D4B\u8BD5\u8D26\u53F7"), /* @__PURE__ */ React.createElement(
    "input",
    {
      className: "akl-input",
      value: testAccount,
      onChange: (e) => setTestAccount(e.target.value),
      placeholder: "demo@example.com / 13800138000"
    }
  )), /* @__PURE__ */ React.createElement("label", { className: "akl-field" }, /* @__PURE__ */ React.createElement("span", { className: "akl-field-label" }, "\u6D4B\u8BD5\u5BC6\u7801 ", qual.hasTestPassword ? "(\u5DF2\u52A0\u5BC6\u4FDD\u5B58\uFF0C\u7559\u7A7A\u4FDD\u6301\u4E0D\u53D8)" : "(AES-256 \u72EC\u7ACB\u52A0\u5BC6)"), /* @__PURE__ */ React.createElement(
    "input",
    {
      type: "password",
      className: "akl-input",
      value: testPassword,
      onChange: (e) => setTestPassword(e.target.value),
      placeholder: "\u8F93\u5165\u65B0\u6D4B\u8BD5\u5BC6\u7801"
    }
  ))), /* @__PURE__ */ React.createElement("div", { className: "akl-field" }, /* @__PURE__ */ React.createElement("span", { className: "akl-field-label" }, "\u8F6F\u8457\u8BC1\u4E66\u4E0E\u5E94\u7528\u56FE\u6807\u4E0A\u4F20", " ", qual.copyrightBlobId ? "\uFF08\u8F6F\u8457\u5DF2\u5F52\u6863 \u2713\uFF09" : "\uFF08\u5EFA\u8BAE\u4E0A\u4F20\u8F6F\u8457\u626B\u63CF\u4EF6 PDF/PNG\uFF09"), /* @__PURE__ */ React.createElement("div", { className: "akl-row" }, /* @__PURE__ */ React.createElement("label", { className: "akl-btn" }, "\u4E0A\u4F20\u8F6F\u8457\u8BC1\u4E66", /* @__PURE__ */ React.createElement(
    "input",
    {
      type: "file",
      hidden: true,
      accept: "image/*,application/pdf",
      onChange: (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        void props.runAction("\u4E0A\u4F20\u8F6F\u8457\u8BC1\u4E66", async () => {
          const blob = await uploadRawFile(file);
          const out = await postApi("apps/upsert", {
            id: app.id,
            name: app.name,
            qualifications: { copyrightBlobId: blob.id }
          });
          props.setSnap(out.snapshot);
          props.notify("\u8F6F\u8457\u8BC1\u4E66\u5DF2\u5B58\u5165\u5185\u5BB9\u5BFB\u5740\u8D44\u4EA7\u4ED3");
        });
      }
    }
  )), /* @__PURE__ */ React.createElement("label", { className: "akl-btn" }, "\u4E0A\u4F20\u9AD8\u6E05\u5E94\u7528\u56FE\u6807 (1024\xD71024)", /* @__PURE__ */ React.createElement(
    "input",
    {
      type: "file",
      hidden: true,
      accept: "image/png,image/jpeg,image/webp",
      onChange: (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        void props.runAction("\u4E0A\u4F20\u5E94\u7528\u56FE\u6807", async () => {
          const blob = await uploadRawFile(file);
          const out = await postApi("apps/upsert", {
            id: app.id,
            name: app.name,
            iconBlobId: blob.id
          });
          props.setSnap(out.snapshot);
          props.notify("\u5E94\u7528\u56FE\u6807\u5DF2\u66F4\u65B0");
        });
      }
    }
  )))), /* @__PURE__ */ React.createElement("label", { className: "akl-field" }, /* @__PURE__ */ React.createElement("span", { className: "akl-field-label" }, "\u957F\u671F\u5BA1\u6838\u8BF4\u660E\u8865\u5145"), /* @__PURE__ */ React.createElement(
    "textarea",
    {
      className: "akl-textarea",
      value: extraNotes,
      onChange: (e) => setExtraNotes(e.target.value),
      placeholder: "\u4F8B\u5982\uFF1A\u672C\u5E94\u7528\u652F\u6301\u514D\u767B\u5F55\u4F53\u9A8C\u6838\u5FC3\u529F\u80FD\uFF1B\u9A8C\u8BC1\u7801\u56FA\u5B9A\u4E3A 888888"
    }
  )), /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      className: "akl-btn is-primary",
      disabled: Boolean(props.busy),
      onClick: () => void props.runAction("\u4FDD\u5B58\u8D44\u8D28\u6863\u6848", async () => {
        const out = await postApi("apps/upsert", {
          id: app.id,
          name: app.name,
          repoPath,
          qualifications: {
            icpFilingNo: icp,
            privacyPolicyUrl: privacyUrl,
            supportUrl,
            testAccount,
            ...testPassword ? { testPassword } : {},
            extraNotes
          }
        });
        props.setSnap(out.snapshot);
        setTestPassword("");
        props.notify("\u5E94\u7528\u516C\u5171\u8D44\u8D28\u6863\u6848\u5DF2\u4FDD\u5B58");
      })
    },
    "\u4FDD\u5B58\u5408\u89C4\u8D44\u8D28\u6863\u6848"
  )));
}
function CopywritingView(props) {
  const { snap, selectedLocale, selectedStore } = props;
  const rel = snap.activeRelease;
  const spec = snap.storeSpecs[selectedStore];
  const master = snap.masterCopy.find((m) => m.locale === selectedLocale);
  const listing = snap.listings.find(
    (l) => l.storeId === selectedStore && l.locale === selectedLocale
  );
  const [mTitle, setMTitle] = React.useState(master?.appTitle ?? snap.activeApp?.name ?? "");
  const [mSub, setMSub] = React.useState(master?.subtitle ?? "");
  const [mHook, setMHook] = React.useState(master?.shortHook ?? "");
  const [mDesc, setMDesc] = React.useState(master?.fullDescription ?? "");
  const [mNotes, setMNotes] = React.useState(master?.releaseNotes ?? "");
  const [mKeywords, setMKeywords] = React.useState(master?.keywords.join(", ") ?? "");
  React.useEffect(() => {
    setMTitle(master?.appTitle ?? snap.activeApp?.name ?? "");
    setMSub(master?.subtitle ?? "");
    setMHook(master?.shortHook ?? "");
    setMDesc(master?.fullDescription ?? "");
    setMNotes(master?.releaseNotes ?? "");
    setMKeywords(master?.keywords.join(", ") ?? "");
  }, [master?.updatedAt, selectedLocale, snap.activeApp?.name]);
  const updateStoreField = (field, val) => {
    void postApi("copy/update-listing", {
      releaseId: rel.id,
      storeId: selectedStore,
      locale: selectedLocale,
      patch: { [field]: val },
      autoLockEditedFields: true
    }).then((out) => props.setSnap(out.snapshot));
  };
  const toggleLock = (field) => {
    void postApi("copy/update-listing", {
      releaseId: rel.id,
      storeId: selectedStore,
      locale: selectedLocale,
      patch: {},
      toggleLockField: field,
      autoLockEditedFields: false
    }).then((out) => props.setSnap(out.snapshot));
  };
  return /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("div", { className: "akl-card" }, /* @__PURE__ */ React.createElement("div", { className: "akl-card-head" }, /* @__PURE__ */ React.createElement("h3", null, "AI \u6BCD\u7248\u6587\u6848\u751F\u6210\u4E0E\u591A\u8BED\u8A00\u6D3E\u751F"), /* @__PURE__ */ React.createElement("div", { className: "akl-row" }, /* @__PURE__ */ React.createElement("span", { className: "akl-muted" }, "\u5F53\u524D\u8BED\u8A00\uFF1A"), ["zh-CN", "en-US", "zh-Hant", "ja-JP"].map((loc) => /* @__PURE__ */ React.createElement(
    "button",
    {
      key: loc,
      type: "button",
      className: `akl-store-tab ${selectedLocale === loc ? "is-active" : ""}`,
      onClick: () => props.setSelectedLocale(loc)
    },
    loc
  )))), /* @__PURE__ */ React.createElement("div", { className: "akl-row" }, /* @__PURE__ */ React.createElement(
    "input",
    {
      className: "akl-input",
      style: { flex: 1 },
      value: props.productBrief,
      onChange: (e) => props.setProductBrief(e.target.value),
      placeholder: "\u4E00\u53E5\u8BDD\u63CF\u8FF0\u4F60\u7684 App \u6838\u5FC3\u529F\u80FD\u3001\u76EE\u6807\u4EBA\u7FA4\u4E0E\u672C\u6B21\u66F4\u65B0\u91CD\u70B9\uFF08\u82E5\u5DF2\u5173\u8054\u4EE3\u7801\u4ED3\u5C06\u81EA\u52A8\u7ED3\u5408 README \u4E0E Git log\uFF09"
    }
  ), /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      className: "akl-btn is-primary",
      disabled: Boolean(props.busy),
      onClick: () => void props.runAction("AI \u751F\u6210\u6BCD\u7248\u5E76\u6D3E\u751F 8 \u5E97\u6587\u6848", async () => {
        const out = await postApi(
          "ai/generate-copy",
          {
            releaseId: rel.id,
            locales: [selectedLocale],
            productBrief: props.productBrief
          }
        );
        props.setSnap(out.snapshot);
        props.notify(`\u5DF2\u5B8C\u6210 ${selectedLocale} \u6BCD\u7248\u53CA 8 \u5E97\u5DEE\u5F02\u5316\u6D3E\u751F\uFF08\u5F15\u64CE: ${out.engine}\uFF09`);
      })
    },
    "AI \u751F\u6210\u5F53\u524D\u8BED\u8A00\u5E76\u540C\u6B65 8 \u5E97"
  ), /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      className: "akl-btn",
      disabled: Boolean(props.busy),
      onClick: () => void props.runAction("\u4E00\u952E\u751F\u6210\u4E2D\u82F1\u53CC\u8BED\u6587\u6848", async () => {
        const out = await postApi("ai/generate-copy", {
          releaseId: rel.id,
          locales: ["zh-CN", "en-US"],
          productBrief: props.productBrief
        });
        props.setSnap(out.snapshot);
        props.notify("\u5DF2\u540C\u65F6\u751F\u6210 zh-CN \u4E0E en-US \u5168\u5957\u5546\u5E97\u6587\u6848");
      })
    },
    "\u4E00\u952E\u751F\u6210\u4E2D\u82F1\u53CC\u8BED"
  ))), /* @__PURE__ */ React.createElement("div", { className: "akl-grid-2" }, /* @__PURE__ */ React.createElement("div", { className: "akl-card" }, /* @__PURE__ */ React.createElement("div", { className: "akl-card-head" }, /* @__PURE__ */ React.createElement("h3", null, "\u6BCD\u7248\u6587\u6848 (", selectedLocale, ")"), /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      className: "akl-btn",
      disabled: Boolean(props.busy),
      onClick: () => void props.runAction("\u4FDD\u5B58\u6BCD\u7248\u5E76\u91CD\u7B97\u672A\u9501\u5B9A\u6E20\u9053", async () => {
        const out = await postApi("copy/save-master", {
          releaseId: rel.id,
          locale: selectedLocale,
          appTitle: mTitle,
          subtitle: mSub,
          shortHook: mHook,
          fullDescription: mDesc,
          releaseNotes: mNotes,
          keywords: mKeywords
        });
        props.setSnap(out.snapshot);
        props.notify("\u6BCD\u7248\u5DF2\u4FDD\u5B58\uFF0C\u5E76\u5DF2\u540C\u6B65\u81F3\u6240\u6709\u672A\u9501\u5B9A\u5B57\u6BB5");
      })
    },
    "\u4FDD\u5B58\u6BCD\u7248\u5E76\u6D3E\u751F\u81F3\u672A\u9501\u5B57\u6BB5"
  )), /* @__PURE__ */ React.createElement("label", { className: "akl-field" }, /* @__PURE__ */ React.createElement("span", { className: "akl-field-label" }, "\u6BCD\u7248\u5E94\u7528\u540D\u79F0"), /* @__PURE__ */ React.createElement("input", { className: "akl-input", value: mTitle, onChange: (e) => setMTitle(e.target.value) })), /* @__PURE__ */ React.createElement("label", { className: "akl-field" }, /* @__PURE__ */ React.createElement("span", { className: "akl-field-label" }, "\u526F\u6807\u9898\uFF08App Store / Google Play \u7B80\u77ED\u63CF\u8FF0\u57FA\u5E95\uFF09"), /* @__PURE__ */ React.createElement("input", { className: "akl-input", value: mSub, onChange: (e) => setMSub(e.target.value) })), /* @__PURE__ */ React.createElement("label", { className: "akl-field" }, /* @__PURE__ */ React.createElement("span", { className: "akl-field-label" }, "16 \u5B57\u7CBE\u70BC\u77ED\u53E5\uFF08\u517C\u987E\u5C0F\u7C73 17 \u5B57\u4E25\u82DB\u7B80\u4ECB\u4E0A\u9650\uFF09"), /* @__PURE__ */ React.createElement("input", { className: "akl-input", value: mHook, onChange: (e) => setMHook(e.target.value) })), /* @__PURE__ */ React.createElement("label", { className: "akl-field" }, /* @__PURE__ */ React.createElement("span", { className: "akl-field-label" }, "\u6838\u5FC3\u5173\u952E\u8BCD\u6C60\uFF08\u9017\u53F7\u5206\u9694\uFF09"), /* @__PURE__ */ React.createElement(
    "input",
    {
      className: "akl-input",
      value: mKeywords,
      onChange: (e) => setMKeywords(e.target.value)
    }
  )), /* @__PURE__ */ React.createElement("label", { className: "akl-field" }, /* @__PURE__ */ React.createElement("span", { className: "akl-field-label" }, "\u6BCD\u7248\u5B8C\u6574\u5E94\u7528\u4ECB\u7ECD"), /* @__PURE__ */ React.createElement(
    "textarea",
    {
      className: "akl-textarea",
      rows: 6,
      value: mDesc,
      onChange: (e) => setMDesc(e.target.value)
    }
  )), /* @__PURE__ */ React.createElement("label", { className: "akl-field" }, /* @__PURE__ */ React.createElement("span", { className: "akl-field-label" }, "\u672C\u6B21\u7248\u672C\u66F4\u65B0\u65E5\u5FD7 (What's New)"), /* @__PURE__ */ React.createElement(
    "textarea",
    {
      className: "akl-textarea",
      rows: 4,
      value: mNotes,
      onChange: (e) => setMNotes(e.target.value)
    }
  ))), /* @__PURE__ */ React.createElement("div", { className: "akl-card" }, /* @__PURE__ */ React.createElement("div", { className: "akl-store-tabs" }, ALL_STORES.map((sid) => {
    const sl = snap.listings.find(
      (l) => l.storeId === sid && l.locale === selectedLocale
    );
    const hasErr = sl?.validationWarnings.some((w) => w.severity === "error");
    return /* @__PURE__ */ React.createElement(
      "button",
      {
        key: sid,
        type: "button",
        className: `akl-store-tab ${selectedStore === sid ? "is-active" : ""}`,
        onClick: () => props.setSelectedStore(sid)
      },
      snap.storeSpecs[sid].name.split(" ")[0],
      " ",
      hasErr ? "!" : ""
    );
  })), /* @__PURE__ */ React.createElement("div", { className: "akl-card-head" }, /* @__PURE__ */ React.createElement("h3", null, spec.name, " \xB7 \u4E13\u5C5E\u6587\u6848 (", selectedLocale, ")"), /* @__PURE__ */ React.createElement("span", { className: "akl-muted" }, "\u624B\u6539\u4EFB\u610F\u6846\u5C06\u81EA\u52A8\u52A0\u9501\u4FDD\u62A4")), listing?.validationWarnings.map((w, idx) => /* @__PURE__ */ React.createElement("div", { key: idx, className: `akl-alert ${w.severity === "error" ? "is-err" : ""}` }, "[", w.severity === "error" ? "\u963B\u65AD" : "\u5408\u89C4\u5EFA\u8BAE", "] ", w.message)), listing ? /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement(
    StoreFieldEditor,
    {
      label: "\u5E94\u7528\u540D\u79F0",
      value: listing.appTitle,
      maxLen: spec.titleMaxLen,
      locked: listing.lockedFields.includes("appTitle"),
      onToggleLock: () => toggleLock("appTitle"),
      onSave: (v) => updateStoreField("appTitle", v)
    }
  ), /* @__PURE__ */ React.createElement(
    StoreFieldEditor,
    {
      label: spec.subtitleLabel,
      value: listing.subtitleOrShortDesc,
      maxLen: spec.subtitleMaxLen,
      locked: listing.lockedFields.includes("subtitleOrShortDesc"),
      onToggleLock: () => toggleLock("subtitleOrShortDesc"),
      onSave: (v) => updateStoreField("subtitleOrShortDesc", v)
    }
  ), spec.hasPromotionalText && /* @__PURE__ */ React.createElement(
    StoreFieldEditor,
    {
      label: "\u5BA3\u4F20\u6587\u672C (Promotional Text)",
      value: listing.promotionalText,
      maxLen: spec.promoMaxLen,
      locked: listing.lockedFields.includes("promotionalText"),
      onToggleLock: () => toggleLock("promotionalText"),
      onSave: (v) => updateStoreField("promotionalText", v)
    }
  ), spec.keywordsRule.supported && /* @__PURE__ */ React.createElement(
    StoreFieldEditor,
    {
      label: `\u641C\u7D22\u5173\u952E\u8BCD (${spec.keywordsRule.hint})`,
      value: listing.keywords,
      maxLen: spec.keywordsRule.maxChars,
      locked: listing.lockedFields.includes("keywords"),
      onToggleLock: () => toggleLock("keywords"),
      onSave: (v) => updateStoreField("keywords", v)
    }
  ), /* @__PURE__ */ React.createElement(
    StoreFieldEditor,
    {
      label: `\u5B8C\u6574\u5E94\u7528\u63CF\u8FF0 (\u8981\u6C42 ${spec.descMinLen}~${spec.descMaxLen} \u5B57)`,
      value: listing.fullDescription,
      maxLen: spec.descMaxLen,
      multiline: true,
      rows: 6,
      locked: listing.lockedFields.includes("fullDescription"),
      onToggleLock: () => toggleLock("fullDescription"),
      onSave: (v) => updateStoreField("fullDescription", v)
    }
  ), /* @__PURE__ */ React.createElement(
    StoreFieldEditor,
    {
      label: "\u7248\u672C\u66F4\u65B0\u8BF4\u660E",
      value: listing.releaseNotes,
      maxLen: spec.releaseNotesMaxLen,
      multiline: true,
      rows: 3,
      locked: listing.lockedFields.includes("releaseNotes"),
      onToggleLock: () => toggleLock("releaseNotes"),
      onSave: (v) => updateStoreField("releaseNotes", v)
    }
  ), /* @__PURE__ */ React.createElement(
    StoreFieldEditor,
    {
      label: "\u63D0\u4EA4\u7ED9\u5BA1\u6838\u5458\u7684\u5907\u6CE8",
      value: listing.reviewNotes,
      maxLen: 2e3,
      multiline: true,
      rows: 3,
      locked: listing.lockedFields.includes("reviewNotes"),
      onToggleLock: () => toggleLock("reviewNotes"),
      onSave: (v) => updateStoreField("reviewNotes", v)
    }
  )) : /* @__PURE__ */ React.createElement("div", { className: "akl-muted" }, "\u70B9\u51FB\u4E0A\u65B9\u300CAI \u751F\u6210\u300D\u6216\u300C\u4FDD\u5B58\u6BCD\u7248\u300D\u81EA\u52A8\u6D3E\u751F\u8BE5\u5546\u5E97\u6587\u6848\u3002"))));
}
function StoreFieldEditor(props) {
  const [draft, setDraft] = React.useState(props.value);
  React.useEffect(() => {
    setDraft(props.value);
  }, [props.value]);
  const len = [...draft].length;
  const over = props.maxLen > 0 && len > props.maxLen;
  return /* @__PURE__ */ React.createElement("div", { className: "akl-field" }, /* @__PURE__ */ React.createElement("div", { className: "akl-field-label" }, /* @__PURE__ */ React.createElement("span", null, props.label), /* @__PURE__ */ React.createElement("div", { className: "akl-row" }, /* @__PURE__ */ React.createElement("span", { style: { color: over ? "var(--danger)" : "var(--ink3)" } }, len, "/", props.maxLen), /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      className: `akl-lock-btn ${props.locked ? "is-locked" : ""}`,
      onClick: props.onToggleLock
    },
    props.locked ? "\u5DF2\u9501\u5B9A" : "\u672A\u9501\u5B9A"
  ))), props.multiline ? /* @__PURE__ */ React.createElement(
    "textarea",
    {
      className: "akl-textarea",
      rows: props.rows ?? 4,
      value: draft,
      onChange: (e) => setDraft(e.target.value),
      onBlur: () => {
        if (draft !== props.value) props.onSave(draft);
      }
    }
  ) : /* @__PURE__ */ React.createElement(
    "input",
    {
      className: "akl-input",
      value: draft,
      onChange: (e) => setDraft(e.target.value),
      onBlur: () => {
        if (draft !== props.value) props.onSave(draft);
      }
    }
  ));
}
function PosterStudioView(props) {
  const { snap, selectedLocale, selectedSlideIdx } = props;
  const rel = snap.activeRelease;
  const proj = snap.posterProjects.find((p) => p.locale === selectedLocale);
  const slides = proj?.slides ?? [];
  const current = slides[selectedSlideIdx] ?? slides[0] ?? null;
  const saveSlidesAndRenderCanvas = async (nextSlides, autoSuggestCopy = false) => {
    const composed = await postApi("posters/compose", {
      releaseId: rel.id,
      locale: selectedLocale,
      slides: nextSlides,
      autoSuggestCopy
    });
    const updatedProj = composed.snapshot.posterProjects.find((p) => p.locale === selectedLocale);
    if (updatedProj && updatedProj.slides.length > 0) {
      const renderedItems = [];
      for (let i = 0; i < updatedProj.slides.length; i++) {
        const s = updatedProj.slides[i];
        const iosUrl = await renderSlideOnCanvas({ slide: s, width: 1320, height: 2868 });
        renderedItems.push({
          slotKind: "iphone_69",
          slideOrder: i,
          width: 1320,
          height: 2868,
          dataUrl: iosUrl
        });
        const andUrl = await renderSlideOnCanvas({
          slide: { ...s, deviceFrame: s.deviceFrame === "iphone" ? "android" : s.deviceFrame },
          width: 1080,
          height: 1920
        });
        renderedItems.push({
          slotKind: "phone_1080x1920",
          slideOrder: i,
          width: 1080,
          height: 1920,
          dataUrl: andUrl
        });
      }
      const saved = await postApi("posters/save-rendered", {
        releaseId: rel.id,
        locale: selectedLocale,
        items: renderedItems
      });
      props.setSnap(saved.snapshot);
    } else {
      props.setSnap(composed.snapshot);
    }
  };
  return /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("div", { className: "akl-card" }, /* @__PURE__ */ React.createElement("div", { className: "akl-card-head" }, /* @__PURE__ */ React.createElement("h3", null, "\u771F\u673A\u622A\u56FE\u5E26\u58F3\u6D77\u62A5\u5DE5\u574A (", selectedLocale, ")"), /* @__PURE__ */ React.createElement("div", { className: "akl-row" }, /* @__PURE__ */ React.createElement("label", { className: "akl-btn is-primary" }, "+ \u6279\u91CF\u4E0A\u4F20\u539F\u59CB\u624B\u673A\u622A\u56FE", /* @__PURE__ */ React.createElement(
    "input",
    {
      type: "file",
      hidden: true,
      multiple: true,
      accept: "image/png,image/jpeg,image/webp",
      onChange: (e) => {
        const files = Array.from(e.target.files ?? []);
        if (!files.length) return;
        void props.runAction("\u4E0A\u4F20\u622A\u56FE\u5E76 AI \u5408\u6210\u6D77\u62A5", async () => {
          const blobIds = [];
          for (const f of files) {
            const b = await uploadRawFile(f);
            blobIds.push(b.id);
          }
          const composed = await postApi(
            "posters/compose",
            {
              releaseId: rel.id,
              locale: selectedLocale,
              rawScreenshotBlobIds: blobIds,
              autoSuggestCopy: true
            }
          );
          const nextProj = composed.snapshot.posterProjects.find(
            (p) => p.locale === selectedLocale
          );
          if (nextProj) {
            await saveSlidesAndRenderCanvas(nextProj.slides, false);
          }
          props.notify(`\u5DF2\u5BFC\u5165 ${files.length} \u5F20\u771F\u673A\u622A\u56FE\u5E76\u751F\u6210\u5168\u5957\u65E0\u900F\u660E\u901A\u9053\u5BA3\u4F20\u6D77\u62A5`);
        });
      }
    }
  )), /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      className: "akl-btn",
      disabled: Boolean(props.busy),
      onClick: () => void props.runAction("AI \u91CD\u65B0\u751F\u6210\u6D77\u62A5\u5356\u70B9\u5927\u5B57", async () => {
        await saveSlidesAndRenderCanvas(slides, true);
        props.notify("\u5DF2\u66F4\u65B0\u6D77\u62A5\u5356\u70B9\u6587\u6848\u5E76\u91CD\u7ED8\u5168\u90E8\u5C3A\u5BF8");
      })
    },
    "AI \u751F\u6210\u5356\u70B9\u6807\u9898\u5E76\u6E32\u67D3\u5168\u5C3A\u5BF8"
  ))), slides.length > 0 && /* @__PURE__ */ React.createElement("div", { className: "akl-poster-strip" }, slides.map((s, idx) => {
    const renderedVis = snap.visuals.find(
      (v) => v.locale === selectedLocale && v.slotKind === "phone_1080x1920" && v.slideOrder === idx
    );
    return /* @__PURE__ */ React.createElement(
      "div",
      {
        key: s.id,
        className: `akl-poster-preview ${selectedSlideIdx === idx ? "is-selected" : ""}`,
        onClick: () => props.setSelectedSlideIdx(idx)
      },
      renderedVis ? /* @__PURE__ */ React.createElement("img", { src: blobUrl(renderedVis.blobId), alt: s.headline }) : /* @__PURE__ */ React.createElement("div", { style: { padding: 24, textAlign: "center" } }, "\u7B2C ", idx + 1, " \u5F20")
    );
  }))), current && /* @__PURE__ */ React.createElement("div", { className: "akl-grid-2" }, /* @__PURE__ */ React.createElement("div", { className: "akl-card", style: { alignItems: "center" } }, /* @__PURE__ */ React.createElement("div", { className: "akl-card-head", style: { width: "100%" } }, /* @__PURE__ */ React.createElement("h3", null, "\u7B2C ", selectedSlideIdx + 1, " \u5F20\u5B9E\u65F6\u9884\u89C8"), /* @__PURE__ */ React.createElement("span", { className: "akl-muted" }, "\u81EA\u52A8\u8F93\u51FA 1320\xD72868 \u4E0E 1080\xD71920 \u65E0\u900F\u660E PNG")), props.previewUrl && /* @__PURE__ */ React.createElement(
    "img",
    {
      src: props.previewUrl,
      alt: "Poster preview",
      style: { maxHeight: 520, borderRadius: 14, border: "1px solid var(--line)" }
    }
  )), /* @__PURE__ */ React.createElement("div", { className: "akl-card" }, /* @__PURE__ */ React.createElement("div", { className: "akl-card-head" }, /* @__PURE__ */ React.createElement("h3", null, "\u6D77\u62A5\u6587\u6848\u4E0E\u673A\u578B\u58F3\u6837\u5F0F\u5FAE\u8C03"), /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      className: "akl-btn is-primary",
      disabled: Boolean(props.busy),
      onClick: () => void props.runAction("\u4FDD\u5B58\u5E76\u6E32\u67D3\u9AD8\u6E05\u6D77\u62A5", async () => {
        await saveSlidesAndRenderCanvas(slides, false);
        props.notify("\u9AD8\u6E05\u65E0\u900F\u660E\u901A\u9053\u5546\u5E97\u622A\u56FE\u5DF2\u66F4\u65B0\u5165\u5E93");
      })
    },
    "\u4FDD\u5B58\u5E76\u91CD\u7ED8\u5165\u5E93"
  )), /* @__PURE__ */ React.createElement("label", { className: "akl-field" }, /* @__PURE__ */ React.createElement("span", { className: "akl-field-label" }, "\u9876\u90E8\u80F6\u56CA\u89D2\u6807"), /* @__PURE__ */ React.createElement(
    "input",
    {
      className: "akl-input",
      value: current.badgeText,
      onChange: (e) => {
        const next = slides.map(
          (s, i) => i === selectedSlideIdx ? { ...s, badgeText: e.target.value } : s
        );
        props.setSnap({
          ...snap,
          posterProjects: snap.posterProjects.map(
            (p) => p.locale === selectedLocale ? { ...p, slides: next } : p
          )
        });
      }
    }
  )), /* @__PURE__ */ React.createElement("label", { className: "akl-field" }, /* @__PURE__ */ React.createElement("span", { className: "akl-field-label" }, "\u4E3B\u5356\u70B9\u5927\u6807\u9898"), /* @__PURE__ */ React.createElement(
    "input",
    {
      className: "akl-input",
      value: current.headline,
      onChange: (e) => {
        const next = slides.map(
          (s, i) => i === selectedSlideIdx ? { ...s, headline: e.target.value } : s
        );
        props.setSnap({
          ...snap,
          posterProjects: snap.posterProjects.map(
            (p) => p.locale === selectedLocale ? { ...p, slides: next } : p
          )
        });
      }
    }
  )), /* @__PURE__ */ React.createElement("label", { className: "akl-field" }, /* @__PURE__ */ React.createElement("span", { className: "akl-field-label" }, "\u526F\u6807\u9898\u8BF4\u660E"), /* @__PURE__ */ React.createElement(
    "input",
    {
      className: "akl-input",
      value: current.subheadline,
      onChange: (e) => {
        const next = slides.map(
          (s, i) => i === selectedSlideIdx ? { ...s, subheadline: e.target.value } : s
        );
        props.setSnap({
          ...snap,
          posterProjects: snap.posterProjects.map(
            (p) => p.locale === selectedLocale ? { ...p, slides: next } : p
          )
        });
      }
    }
  )), /* @__PURE__ */ React.createElement("div", { className: "akl-grid-2" }, /* @__PURE__ */ React.createElement("label", { className: "akl-field" }, /* @__PURE__ */ React.createElement("span", { className: "akl-field-label" }, "\u8BBE\u5907\u5957\u58F3\u6837\u5F0F"), /* @__PURE__ */ React.createElement(
    "select",
    {
      className: "akl-select",
      value: current.deviceFrame,
      onChange: (e) => {
        const next = slides.map(
          (s, i) => i === selectedSlideIdx ? { ...s, deviceFrame: e.target.value } : s
        );
        props.setSnap({
          ...snap,
          posterProjects: snap.posterProjects.map(
            (p) => p.locale === selectedLocale ? { ...p, slides: next } : p
          )
        });
      }
    },
    /* @__PURE__ */ React.createElement("option", { value: "iphone" }, "iPhone \u7075\u52A8\u5C9B\u5957\u58F3"),
    /* @__PURE__ */ React.createElement("option", { value: "android" }, "Android \u6781\u7A84\u76F4\u5C4F\u58F3"),
    /* @__PURE__ */ React.createElement("option", { value: "frameless" }, "\u7EAF\u51C0\u5706\u89D2\u65E0\u5916\u58F3")
  )), /* @__PURE__ */ React.createElement("div", { className: "akl-field" }, /* @__PURE__ */ React.createElement("span", { className: "akl-field-label" }, "\u6E10\u53D8\u4E3B\u8272\u8C03"), /* @__PURE__ */ React.createElement("div", { className: "akl-row" }, /* @__PURE__ */ React.createElement(
    "input",
    {
      type: "color",
      value: current.bgStartColor,
      onChange: (e) => {
        const next = slides.map(
          (s, i) => i === selectedSlideIdx ? { ...s, bgStartColor: e.target.value } : s
        );
        props.setSnap({
          ...snap,
          posterProjects: snap.posterProjects.map(
            (p) => p.locale === selectedLocale ? { ...p, slides: next } : p
          )
        });
      }
    }
  ), /* @__PURE__ */ React.createElement(
    "input",
    {
      type: "color",
      value: current.bgEndColor,
      onChange: (e) => {
        const next = slides.map(
          (s, i) => i === selectedSlideIdx ? { ...s, bgEndColor: e.target.value } : s
        );
        props.setSnap({
          ...snap,
          posterProjects: snap.posterProjects.map(
            (p) => p.locale === selectedLocale ? { ...p, slides: next } : p
          )
        });
      }
    }
  )))), /* @__PURE__ */ React.createElement("div", { style: { borderTop: "1px solid var(--line)", paddingTop: 12 } }, /* @__PURE__ */ React.createElement("span", { className: "akl-field-label" }, "\u5916\u63A5 AI \u6587\u751F\u56FE\uFF08\u7F6E\u9876\u5927\u56FE 1024\xD7500 / \u5019\u9009\u56FE\u6807 / \u6D77\u62A5\u827A\u672F\u80CC\u666F\uFF09"), /* @__PURE__ */ React.createElement("div", { className: "akl-row", style: { marginTop: 6 } }, /* @__PURE__ */ React.createElement(
    "input",
    {
      className: "akl-input",
      style: { flex: 1 },
      value: props.aiImagePrompt,
      onChange: (e) => props.setAiImagePrompt(e.target.value),
      placeholder: "\u63CF\u8FF0\u4F60\u60F3\u8981\u7684\u827A\u672F\u80CC\u666F\u6216\u56FE\u6807\u98CE\u683C\uFF08\u9700\u5728\u8BBE\u7F6E\u9875\u914D\u7F6E\u6587\u751F\u56FE\u63A5\u53E3\uFF09"
    }
  )), /* @__PURE__ */ React.createElement("div", { className: "akl-row", style: { marginTop: 8 } }, [
    ["feature_graphic", "\u751F\u6210 Google Play \u7F6E\u9876\u5927\u56FE"],
    ["poster_bg", "\u751F\u6210\u5F53\u524D\u9875\u827A\u672F\u5E95\u56FE"],
    ["icon", "\u751F\u6210\u5019\u9009 App \u56FE\u6807"]
  ].map(([kind, label]) => /* @__PURE__ */ React.createElement(
    "button",
    {
      key: kind,
      type: "button",
      className: "akl-btn",
      disabled: Boolean(props.busy),
      onClick: () => void props.runAction(label, async () => {
        const out = await postApi(
          "ai/generate-image",
          {
            prompt: props.aiImagePrompt || snap.activeApp.name,
            targetKind: kind,
            releaseId: rel.id,
            locale: selectedLocale,
            slideIndex: selectedSlideIdx
          }
        );
        props.setSnap(out.snapshot);
        props.notify(`${label} \u5DF2\u751F\u6210\u5E76\u505A\u53BB\u900F\u660E\u901A\u9053\u5904\u7406`);
      })
    },
    label
  )))))));
}
function DeliveryMatrixView(props) {
  const { snap } = props;
  const app = snap.activeApp;
  const rel = snap.activeRelease;
  const [browserAssistInfo, setBrowserAssistInfo] = React.useState(null);
  return /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("div", { className: "akl-card" }, /* @__PURE__ */ React.createElement("div", { className: "akl-card-head" }, /* @__PURE__ */ React.createElement("h3", null, "8 \u5927\u5E94\u7528\u5546\u5E97\u4E09\u5C42\u9012\u8FDB\u53D1\u5E03\u770B\u677F\uFF08v", rel.versionName, "\uFF09"), /* @__PURE__ */ React.createElement("div", { className: "akl-row" }, /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      className: "akl-btn",
      disabled: Boolean(props.busy),
      onClick: () => void props.runAction("\u8F6E\u8BE2\u5168\u5E97\u8FDC\u7AEF\u5BA1\u6838\u72B6\u6001", async () => {
        const out = await postApi("delivery/push", {
          releaseId: rel.id,
          action: "sync_status"
        });
        props.setSnap(out.snapshot);
        props.notify("\u5DF2\u5B8C\u6210\u5168\u6E20\u9053\u5BA1\u6838\u72B6\u6001\u540C\u6B65");
      })
    },
    "\u4E00\u952E\u540C\u6B65 8 \u5E97\u5BA1\u6838\u72B6\u6001"
  ), /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      className: "akl-btn",
      disabled: Boolean(props.busy),
      onClick: () => void props.runAction("\u5BFC\u51FA\u5168\u5E97\u6807\u51C6\u7269\u6599\u5305", async () => {
        const res = await postApi("delivery/export", { releaseId: rel.id });
        props.setSnap(res.snapshot);
        props.notify(`\u5DF2\u5BFC\u51FA\u81F3 ${res.exportResult.exportRoot}`);
      })
    },
    "\u5BFC\u51FA\u5168\u90E8 8 \u5E97\u7269\u6599\u5305"
  ), /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      className: "akl-btn",
      onClick: () => void postApi("delivery/reveal", { releaseId: rel.id }).catch(
        (e) => props.notify(e.message, true)
      )
    },
    "\u5728\u8BBF\u8FBE/\u6587\u4EF6\u7BA1\u7406\u5668\u4E2D\u6253\u5F00\u5BFC\u51FA\u76EE\u5F55"
  )))), browserAssistInfo && /* @__PURE__ */ React.createElement("div", { className: "akl-card", style: { borderColor: "var(--primary)" } }, /* @__PURE__ */ React.createElement("div", { className: "akl-card-head" }, /* @__PURE__ */ React.createElement("h3", null, "M3 \u7F51\u9875\u534A\u81EA\u52A8\u586B\u8868\u5F15\u64CE \xB7 ", browserAssistInfo.storeName, "\uFF08", browserAssistInfo.status, "\uFF09"), /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      className: "akl-btn",
      onClick: () => setBrowserAssistInfo(null)
    },
    "\u6536\u8D77"
  )), /* @__PURE__ */ React.createElement("div", { className: "akl-muted" }, browserAssistInfo.message), /* @__PURE__ */ React.createElement("div", { className: "akl-field" }, /* @__PURE__ */ React.createElement("span", { className: "akl-field-label" }, "\u672C\u5730\u72EC\u7ACB Playwright \u534A\u81EA\u52A8\u586B\u8868\u811A\u672C\u547D\u4EE4"), /* @__PURE__ */ React.createElement(
    "input",
    {
      className: "akl-input",
      readOnly: true,
      value: `node "${browserAssistInfo.playwrightScriptPath}"`,
      onClick: (e) => e.target.select()
    }
  )), /* @__PURE__ */ React.createElement("div", { className: "akl-field" }, /* @__PURE__ */ React.createElement("span", { className: "akl-field-label" }, "\u53EF\u590D\u5236\u7C98\u8D34\u7ED9 DSH \u6D4F\u89C8\u5668\u4EE3\u7406\u7684\u534A\u81EA\u52A8\u4E0A\u67B6\u6307\u4EE4"), /* @__PURE__ */ React.createElement(
    "textarea",
    {
      className: "akl-textarea",
      rows: 5,
      readOnly: true,
      value: browserAssistInfo.agentRelayPrompt
    }
  ))), props.diagnoseStore && /* @__PURE__ */ React.createElement("div", { className: "akl-card", style: { borderColor: "var(--danger)" } }, /* @__PURE__ */ React.createElement("div", { className: "akl-card-head" }, /* @__PURE__ */ React.createElement("h3", null, "\u62D2\u5BA1 AI \u8BCA\u65AD\u4E0E\u6574\u6539\u7533\u8BC9\u52A9\u624B \xB7 ", snap.storeSpecs[props.diagnoseStore].name), /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      className: "akl-btn",
      onClick: () => props.setDiagnoseStore(null)
    },
    "\u5173\u95ED"
  )), /* @__PURE__ */ React.createElement(
    "textarea",
    {
      className: "akl-textarea",
      rows: 4,
      value: props.rejectionInput,
      onChange: (e) => props.setRejectionInput(e.target.value),
      placeholder: "\u7C98\u8D34\u5546\u5E97\u5BA1\u6838\u4E2D\u5FC3\u53D1\u6765\u7684\u9A73\u56DE\u90AE\u4EF6\u6216\u62D2\u5BA1\u539F\u56E0\u539F\u6587\uFF08\u5982 Guideline 2.3.3 / \u9690\u79C1\u5F39\u7A97\u521D\u59CB\u5316\u524D\u8BFB\u53D6 OAID / \u6D4B\u8BD5\u8D26\u53F7\u65E0\u6CD5\u767B\u5F55\u7B49\uFF09"
    }
  ), /* @__PURE__ */ React.createElement("div", { className: "akl-row" }, /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      className: "akl-btn is-primary",
      disabled: !props.rejectionInput.trim() || Boolean(props.busy),
      onClick: () => void props.runAction("AI \u8BCA\u65AD\u9A73\u56DE\u539F\u56E0", async () => {
        const out = await postApi(
          "delivery/diagnose-rejection",
          {
            releaseId: rel.id,
            storeId: props.diagnoseStore,
            rejectionReason: props.rejectionInput.trim(),
            applySuggestedPatch: true
          }
        );
        props.setSnap(out.snapshot);
        props.notify("\u5DF2\u5B8C\u6210\u62D2\u5BA1\u539F\u56E0\u5B9A\u4F4D\u5E76\u751F\u6210\u6574\u6539\u6B65\u9AA4\u4E0E\u7533\u8BC9\u56DE\u590D\u8349\u7A3F");
      })
    },
    "AI \u8BCA\u65AD\u5B9A\u4F4D\u5E76\u751F\u6210\u7533\u8BC9\u8349\u7A3F"
  ))), /* @__PURE__ */ React.createElement("div", { className: "akl-grid-2" }, ALL_STORES.map((storeId) => /* @__PURE__ */ React.createElement(
    StoreDeliveryCard,
    {
      key: storeId,
      storeId,
      snap,
      appId: app.id,
      releaseId: rel.id,
      busy: props.busy,
      onOpenDiagnose: (existingReason) => {
        props.setDiagnoseStore(storeId);
        props.setRejectionInput(existingReason);
      },
      onBrowserAssistResult: (info) => setBrowserAssistInfo(info),
      runAction: props.runAction,
      setSnap: props.setSnap,
      notify: props.notify
    }
  ))));
}
var CREDENTIAL_TEMPLATES = {
  app_store: '{\n  "issuerId": "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx",\n  "keyId": "AB12CD34EF",\n  "privateKey": "-----BEGIN PRIVATE KEY-----\\n...\\n-----END PRIVATE KEY-----"\n}',
  google_play: '{\n  "client_email": "play-publisher@project.iam.gserviceaccount.com",\n  "private_key": "-----BEGIN PRIVATE KEY-----\\n...\\n-----END PRIVATE KEY-----"\n}',
  huawei: '{\n  "clientId": "10xxxxxxxx",\n  "clientSecret": "your_agc_client_secret",\n  "appId": "10xxxxxxxx"\n}',
  honor: '{\n  "clientId": "honor_client_id",\n  "clientSecret": "honor_client_secret",\n  "appId": "honor_app_id"\n}',
  xiaomi: '{\n  "userName": "dev@company.com",\n  "secret": "xiaomi_open_api_secret"\n}',
  oppo: '{\n  "clientId": "oppo_client_id",\n  "clientSecret": "oppo_client_secret"\n}',
  vivo: '{\n  "accessKey": "vivo_access_key",\n  "accessSecret": "vivo_access_secret"\n}'
};
function StoreDeliveryCard(props) {
  const { storeId, snap } = props;
  const spec = snap.storeSpecs[storeId];
  const profile = snap.storeProfiles.find((p) => p.storeId === storeId);
  const sub = snap.submissions.find((s) => s.storeId === storeId);
  const preflight = snap.preflight?.stores.find((s) => s.storeId === storeId);
  const [mode, setMode] = React.useState(
    profile?.preferredMode ?? sub?.deliveryMode ?? "export"
  );
  const [rolloutMode, setRolloutMode] = React.useState(
    sub?.rolloutStrategy.mode ?? "immediate"
  );
  const [rolloutPct, setRolloutPct] = React.useState(
    sub?.rolloutStrategy.rolloutPercent ?? 100
  );
  const [remoteAppId, setRemoteAppId] = React.useState(profile?.remoteAppId ?? "");
  const [credInput, setCredInput] = React.useState("");
  const [showCred, setShowCred] = React.useState(false);
  const statusMeta = STATUS_LABELS[sub?.remoteStatus ?? "not_submitted"];
  return /* @__PURE__ */ React.createElement("div", { className: "akl-card" }, /* @__PURE__ */ React.createElement("div", { className: "akl-card-head" }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("h3", null, spec.name), /* @__PURE__ */ React.createElement("div", { className: "akl-muted" }, "\u9884\u68C0: ", preflight?.ready ? "\u5C31\u7EEA \u2713" : `${preflight?.blockers.length ?? 0} \u9879\u963B\u585E`, " \xB7 \u51ED\u636E:", " ", profile?.credentialMasked || "\u672A\u914D\u7F6E API \u5BC6\u94A5")), /* @__PURE__ */ React.createElement("span", { className: `akl-pill ${statusMeta.cls}` }, statusMeta.text)), /* @__PURE__ */ React.createElement("div", { className: "akl-row" }, /* @__PURE__ */ React.createElement(
    "select",
    {
      className: "akl-select",
      value: mode,
      onChange: (e) => {
        const nextMode = e.target.value;
        setMode(nextMode);
        void postApi("stores/profile", {
          appId: props.appId,
          releaseId: props.releaseId,
          storeId,
          preferredMode: nextMode
        }).then((r) => props.setSnap(r.snapshot));
      }
    },
    spec.supportedModes.includes("api") && /* @__PURE__ */ React.createElement("option", { value: "api" }, "Tier 1 \xB7 \u5B98\u65B9 API \u76F4\u8FDE"),
    spec.supportedModes.includes("browser") && /* @__PURE__ */ React.createElement("option", { value: "browser" }, "Tier 2 \xB7 \u7F51\u9875\u534A\u81EA\u52A8\u586B\u8868"),
    /* @__PURE__ */ React.createElement("option", { value: "export" }, "Tier 3 \xB7 \u6807\u51C6\u7269\u6599\u5305\u5BFC\u51FA")
  ), /* @__PURE__ */ React.createElement(
    "select",
    {
      className: "akl-select",
      value: rolloutMode,
      onChange: (e) => setRolloutMode(e.target.value)
    },
    /* @__PURE__ */ React.createElement("option", { value: "immediate" }, "\u8FC7\u5BA1\u7ACB\u5373\u53D1\u5E03"),
    /* @__PURE__ */ React.createElement("option", { value: "manual" }, "\u8FC7\u5BA1\u624B\u52A8\u53D1\u5E03"),
    /* @__PURE__ */ React.createElement("option", { value: "scheduled" }, "\u5B9A\u65F6\u4E0A\u67B6")
  ), /* @__PURE__ */ React.createElement("label", { className: "akl-muted", style: { display: "flex", alignItems: "center", gap: 4 } }, "\u7070\u5EA6 ", rolloutPct, "%", /* @__PURE__ */ React.createElement(
    "input",
    {
      type: "range",
      min: 5,
      max: 100,
      step: 5,
      value: rolloutPct,
      onChange: (e) => setRolloutPct(Number(e.target.value))
    }
  ))), showCred && /* @__PURE__ */ React.createElement("div", { className: "akl-card", style: { padding: 12, background: "var(--bg)" } }, /* @__PURE__ */ React.createElement("label", { className: "akl-field" }, /* @__PURE__ */ React.createElement("span", { className: "akl-field-label" }, "\u8FDC\u7AEF\u5546\u5E97 App ID / \u5305\u540D\uFF08\u534E\u4E3A/\u8363\u8000/App Store \u53EF\u586B\uFF09"), /* @__PURE__ */ React.createElement(
    "input",
    {
      className: "akl-input",
      value: remoteAppId,
      onChange: (e) => setRemoteAppId(e.target.value),
      placeholder: "\u5982 108239120 \u6216 com.company.app"
    }
  )), /* @__PURE__ */ React.createElement("label", { className: "akl-field" }, /* @__PURE__ */ React.createElement("div", { className: "akl-field-label" }, /* @__PURE__ */ React.createElement("span", null, "\u5F00\u653E\u5E73\u53F0 API \u5BC6\u94A5 JSON\uFF08\u72EC\u7ACB AES-256 \u52A0\u5BC6\u5B58\u50A8\uFF09"), CREDENTIAL_TEMPLATES[storeId] && /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      className: "akl-lock-btn is-locked",
      onClick: () => setCredInput(CREDENTIAL_TEMPLATES[storeId])
    },
    "\u586B\u5165 JSON \u6A21\u677F"
  )), /* @__PURE__ */ React.createElement(
    "textarea",
    {
      className: "akl-textarea",
      rows: 4,
      value: credInput,
      onChange: (e) => setCredInput(e.target.value),
      placeholder: CREDENTIAL_TEMPLATES[storeId] || '{"apiKey":"..."}'
    }
  )), /* @__PURE__ */ React.createElement("div", { className: "akl-row" }, /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      className: "akl-btn is-primary",
      onClick: () => void props.runAction("\u52A0\u5BC6\u4FDD\u5B58\u5546\u5E97 API \u51ED\u636E", async () => {
        const out = await postApi("stores/profile", {
          appId: props.appId,
          releaseId: props.releaseId,
          storeId,
          remoteAppId: remoteAppId.trim(),
          ...credInput.trim() ? { credentialSecret: credInput.trim() } : {}
        });
        props.setSnap(out.snapshot);
        setCredInput("");
        setShowCred(false);
        props.notify(`${spec.name} \u51ED\u636E\u4E0E\u8FDC\u7AEF\u914D\u7F6E\u5DF2\u52A0\u5BC6\u4FDD\u5B58`);
      })
    },
    "\u4FDD\u5B58\u5BC6\u94A5\u914D\u7F6E"
  ))), /* @__PURE__ */ React.createElement("div", { className: "akl-row" }, /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      className: "akl-btn",
      disabled: Boolean(props.busy),
      onClick: () => void props.runAction(`\u63A8\u9001 ${spec.name} \u8349\u7A3F`, async () => {
        const out = await postApi("delivery/push", {
          releaseId: props.releaseId,
          stores: [storeId],
          action: "upload_draft",
          deliveryMode: mode,
          rolloutStrategy: { mode: rolloutMode, rolloutPercent: rolloutPct }
        });
        props.setSnap(out.snapshot);
        props.notify(`${spec.name} \u8349\u7A3F\u540C\u6B65\u6D41\u7A0B\u5DF2\u5B8C\u6210`);
      })
    },
    "\u540C\u6B65\u8349\u7A3F / \u5BFC\u51FA\u5305"
  ), /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      className: "akl-btn",
      disabled: Boolean(props.busy),
      onClick: () => void props.runAction(`\u542F\u52A8 ${spec.name} \u7F51\u9875\u534A\u81EA\u52A8\u586B\u62A5`, async () => {
        const out = await postApi("delivery/browser-assist", {
          releaseId: props.releaseId,
          storeId
        });
        props.setSnap(out.snapshot);
        props.onBrowserAssistResult({
          storeName: spec.name,
          ...out.automation
        });
        props.notify(out.automation.message);
      })
    },
    "\u7F51\u9875\u534A\u81EA\u52A8\u586B\u8868"
  ), /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      className: "akl-btn is-primary",
      disabled: Boolean(props.busy),
      onClick: () => {
        if (!window.confirm(`\u786E\u8BA4\u5C06\u5F53\u524D\u7248\u672C\u5411\u300C${spec.name}\u300D\u6B63\u5F0F\u63D0\u4EA4\u5BA1\u6838\u5417\uFF1F`)) return;
        void props.runAction(`\u63D0\u5BA1 ${spec.name}`, async () => {
          const out = await postApi("delivery/push", {
            releaseId: props.releaseId,
            stores: [storeId],
            action: "submit_review",
            deliveryMode: mode,
            rolloutStrategy: { mode: rolloutMode, rolloutPercent: rolloutPct }
          });
          props.setSnap(out.snapshot);
          props.notify(`${spec.name} \u5DF2\u6267\u884C\u63D0\u5BA1\u6D41\u6C34\u7EBF`);
        });
      }
    },
    "\u6B63\u5F0F\u63D0\u5BA1"
  ), spec.supportedModes.includes("api") && /* @__PURE__ */ React.createElement("button", { type: "button", className: "akl-btn", onClick: () => setShowCred((v) => !v) }, "API \u5BC6\u94A5"), /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      className: "akl-btn is-danger",
      onClick: () => props.onOpenDiagnose(sub?.rejectionReason ?? "")
    },
    "\u62D2\u5BA1\u8BCA\u65AD"
  ), /* @__PURE__ */ React.createElement(
    "select",
    {
      className: "akl-select",
      value: sub?.remoteStatus ?? "not_submitted",
      onChange: (e) => {
        const st = e.target.value;
        void postApi("delivery/update-status", {
          releaseId: props.releaseId,
          storeId,
          remoteStatus: st
        }).then((r) => props.setSnap(r.snapshot));
      }
    },
    Object.entries(STATUS_LABELS).map(([k, v]) => /* @__PURE__ */ React.createElement("option", { key: k, value: k }, "\u72B6\u6001: ", v.text))
  )), sub?.logs && sub.logs.length > 0 && /* @__PURE__ */ React.createElement("div", { className: "akl-muted" }, "\u6700\u8FD1\u65E5\u5FD7\uFF1A", sub.logs[sub.logs.length - 1].message), sub?.aiDiagnosis && /* @__PURE__ */ React.createElement("div", { className: "akl-card", style: { padding: 12, background: "var(--bg)" } }, /* @__PURE__ */ React.createElement("strong", null, "AI \u8BCA\u65AD\u7ED3\u8BBA\uFF1A", sub.aiDiagnosis.summary), sub.aiDiagnosis.remediationSteps.map((step, idx) => /* @__PURE__ */ React.createElement("div", { key: idx, className: "akl-muted" }, idx + 1, ". ", step)), /* @__PURE__ */ React.createElement("div", { className: "akl-muted", style: { whiteSpace: "pre-wrap", marginTop: 4 } }, /* @__PURE__ */ React.createElement("strong", null, "\u7533\u8BC9/\u56DE\u590D\u8349\u7A3F\uFF1A"), sub.aiDiagnosis.appealDraft)));
}
function SettingsView(props) {
  const s = props.snap.settings;
  const [baseUrl, setBaseUrl] = React.useState(s.imageGen.baseUrl);
  const [model, setModel] = React.useState(s.imageGen.model);
  const [apiKey, setApiKey] = React.useState("");
  const [exportDir, setExportDir] = React.useState(s.exportRootDir);
  const [storageMode, setStorageMode] = React.useState(s.binaryStorageMode);
  return /* @__PURE__ */ React.createElement("div", { className: "akl-card", style: { maxWidth: 720 } }, /* @__PURE__ */ React.createElement("div", { className: "akl-card-head" }, /* @__PURE__ */ React.createElement("h3", null, "AppKernia Launch \u5DE5\u4F5C\u53F0\u5168\u5C40\u8BBE\u7F6E")), /* @__PURE__ */ React.createElement("label", { className: "akl-field" }, /* @__PURE__ */ React.createElement("span", { className: "akl-field-label" }, "\u5916\u63A5\u6587\u751F\u56FE\u670D\u52A1\u5730\u5740\uFF08\u517C\u5BB9 OpenAI /v1/images/generations \u6216 Google Gemini API\uFF09"), /* @__PURE__ */ React.createElement(
    "input",
    {
      className: "akl-input",
      value: baseUrl,
      onChange: (e) => setBaseUrl(e.target.value),
      placeholder: "\u4F8B\u5982 https://api.openai.com/v1 \u6216 https://api.siliconflow.cn/v1"
    }
  )), /* @__PURE__ */ React.createElement("label", { className: "akl-field" }, /* @__PURE__ */ React.createElement("span", { className: "akl-field-label" }, "\u751F\u56FE\u6A21\u578B\u540D\u79F0"), /* @__PURE__ */ React.createElement(
    "input",
    {
      className: "akl-input",
      value: model,
      onChange: (e) => setModel(e.target.value),
      placeholder: "\u4F8B\u5982 gpt-image-1 / Kwai-Kolors/Kolors / gemini-2.5-flash-image-preview"
    }
  )), /* @__PURE__ */ React.createElement("label", { className: "akl-field" }, /* @__PURE__ */ React.createElement("span", { className: "akl-field-label" }, "\u751F\u56FE API Key ", s.imageGen.hasApiKey ? `\uFF08\u5F53\u524D\u5DF2\u4FDD\u5B58: ${s.imageGen.apiKeyMasked}\uFF09` : ""), /* @__PURE__ */ React.createElement(
    "input",
    {
      type: "password",
      className: "akl-input",
      value: apiKey,
      onChange: (e) => setApiKey(e.target.value),
      placeholder: "\u7559\u7A7A\u5219\u4FDD\u6301\u73B0\u6709\u52A0\u5BC6\u5BC6\u94A5\u4E0D\u53D8"
    }
  )), /* @__PURE__ */ React.createElement("label", { className: "akl-field" }, /* @__PURE__ */ React.createElement("span", { className: "akl-field-label" }, "\u6807\u51C6\u7269\u6599\u5305\u9ED8\u8BA4\u5BFC\u51FA\u76EE\u5F55"), /* @__PURE__ */ React.createElement(
    "input",
    {
      className: "akl-input",
      value: exportDir,
      onChange: (e) => setExportDir(e.target.value)
    }
  )), /* @__PURE__ */ React.createElement("label", { className: "akl-field" }, /* @__PURE__ */ React.createElement("span", { className: "akl-field-label" }, "\u5927\u4F53\u79EF\u5B89\u88C5\u5305 (.ipa/.aab/.apk/.app) \u5B58\u50A8\u7B56\u7565"), /* @__PURE__ */ React.createElement(
    "select",
    {
      className: "akl-select",
      value: storageMode,
      onChange: (e) => setStorageMode(e.target.value)
    },
    /* @__PURE__ */ React.createElement("option", { value: "reference" }, "\u4EC5\u8BB0\u5F55\u539F\u8DEF\u5F84\u5E76\u6821\u9A8C SHA-256\uFF08\u63A8\u8350\uFF0C\u8282\u7701\u78C1\u76D8\u7A7A\u95F4\uFF09"),
    /* @__PURE__ */ React.createElement("option", { value: "archive" }, "\u5B8C\u6574\u62F7\u8D1D\u5F52\u6863\u81F3 $DSH_HOME/appkernia-launch/blobs/")
  )), /* @__PURE__ */ React.createElement("div", { className: "akl-row" }, /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      className: "akl-btn is-primary",
      disabled: Boolean(props.busy),
      onClick: () => void props.runAction("\u4FDD\u5B58\u8BBE\u7F6E", async () => {
        await postApi("settings/update", {
          imageGenBaseUrl: baseUrl,
          imageGenModel: model,
          ...apiKey.trim() ? { imageGenApiKey: apiKey.trim() } : {},
          exportRootDir: exportDir,
          binaryStorageMode: storageMode
        });
        setApiKey("");
        await props.reload();
        props.notify("\u8BBE\u7F6E\u5DF2\u4FDD\u5B58");
      })
    },
    "\u4FDD\u5B58\u5168\u5C40\u8BBE\u7F6E"
  )));
}

// src/client/index.tsx
var PANEL_KEY = "appkernia-launch";
function SidebarIcon({ size = 18 }) {
  return /* @__PURE__ */ React2.createElement(
    "svg",
    {
      width: size,
      height: size,
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "currentColor",
      strokeWidth: "1.8",
      strokeLinecap: "round",
      strokeLinejoin: "round"
    },
    /* @__PURE__ */ React2.createElement("path", { d: "M12 3L19.5 19H15.8L14.2 15.2H9.8L8.2 19H4.5L12 3Z" }),
    /* @__PURE__ */ React2.createElement("path", { d: "M9.8 15.2L12 9.5L14.2 15.2" }),
    /* @__PURE__ */ React2.createElement("path", { d: "M6 21C9.5 19.6 14.5 19.6 18 21" })
  );
}
var inject = ["slots"];
function apply(ctx) {
  ctx.slots.inject(
    "main",
    () => ctx.slots.register(
      {
        name: "main",
        key: PANEL_KEY
      },
      AppKerniaLaunchWorkbench
    )
  );
  ctx.slots.inject(
    "sidebar.panellist",
    () => ctx.slots.register(
      {
        name: "sidebar.panellist",
        id: PANEL_KEY,
        order: 6,
        label: () => "AppKernia Launch"
      },
      SidebarIcon
    )
  );
}
return module.exports}});
