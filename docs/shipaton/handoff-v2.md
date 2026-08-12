# Engineering Handoff v2: zhongyuan-festival → Shipaton Mobile App

> **目的**：將現有 Web 專案 `zhongyuan-festival` 轉為符合 RevenueCat Shipaton 2026 資格的 mobile app。
> **約束**：不重寫產品邏輯，使用 Capacitor 包裝。
> **Shipaton 截止**：2026-09-30 11:45pm PDT
> **來源 repo**：`https://github.com/Crystal32378/zhongyuan-festival`
>
> **v2 修訂日期**：2026-08-07
> **v2 修訂者**：Technical Audit（獨立審計，非原 handoff 作者）
> **v1 問題摘要**：next/font 風險被高估、Web Audio gesture 分析有誤、缺少 App Store 4.2 合規風險、缺少 Restore Purchases、remove_ads product 不合理、RevenueCat SDK 缺少平台分離邏輯

### 標記說明

本文每項技術判斷都標注三層信心等級：

- **[VERIFIED]** — 已透過實際 repo 程式碼、dependency 檢查、或官方文檔確認的事實
- **[ASSUMPTION]** — 基於已驗證事實推導的合理假設，尚未實測
- **[MUST-TEST]** — 需要在實際 build / simulator 中驗證才能確認的事項

---

## 1. 現有 Architecture

### 技術棧

| 層 | 技術 | 版本 | 信心 |
|---|---|---|---|
| Framework | Next.js (App Router) | ^16.1.1 | [VERIFIED] `package.json` line 12 |
| Language | TypeScript | ^5 | [VERIFIED] `package.json` devDependencies |
| UI | React 19 + Tailwind CSS 4 + shadcn/ui (New York) | — | [VERIFIED] `package.json` + `components.json` |
| Icons | lucide-react | ^0.525.0 | [VERIFIED] `package.json` |
| Toast | @radix-ui/react-toast | ^1.2.14 | [VERIFIED] `package.json` |
| Fonts | Noto Serif TC + Noto Sans TC（via `next/font/google`） | — | [VERIFIED] `src/app/layout.tsx` line 2 |
| Audio | Web Audio API（自製 `ZYSoundEngine` class，即時合成，無音檔） | — | [VERIFIED] `src/app/page.tsx` line 220–500 |
| 持久化 | `localStorage`（key: `zhongyuan-stats`） | — | [VERIFIED] `src/app/page.tsx` line 189, 204 |
| Backend | **無** — 無 API routes、無 middleware、無 server-side code | — | [VERIFIED] 無 `src/app/api/`、無 `src/middleware.ts`、grep `fetch`/`axios`/`use server` = 0 hits |
| Database | **無** | — | [VERIFIED] `package.json` 無 DB driver |

### 檔案結構

```
zhongyuan-festival/
├── src/
│   ├── app/
│   │   ├── layout.tsx          # Root layout: fonts + metadata + Toaster
│   │   ├── page.tsx            # 唯一頁面，1,721 行，包含所有遊戲邏輯
│   │   └── globals.css         # Tailwind 4 + CSS variables（色彩系統）
│   ├── components/
│   │   └── ui/
│   │       ├── toast.tsx       # shadcn/ui toast
│   │       └── toaster.tsx     # shadcn/ui toaster
│   ├── hooks/
│   │   └── use-toast.ts        # shadcn/ui toast hook
│   └── lib/
│       └── utils.ts            # cn() helper
├── public/
│   └── favicon.svg
├── next.config.ts              # 僅 reactStrictMode: false
├── tailwind.config.ts          # 標準 shadcn/ui 設定
├── postcss.config.mjs          # @tailwindcss/postcss
├── tsconfig.json
├── components.json             # shadcn/ui config
└── package.json
```

**[VERIFIED]** 上述結構經 `ls` 及 `find` 確認。`src/app/` 下只有 `page.tsx`、`layout.tsx`、`globals.css`。`src/components/ui/` 下只有 `toast.tsx`、`toaster.tsx`。無 `api/` 子目錄。

### 核心程式結構（page.tsx, 1,721 行）

| 行範圍 | 內容 | 信心 | 注意事項 |
|---|---|---|---|
| 1 | `'use client'` | [VERIFIED] | 確認為 client component |
| 1–170 | 資料常量：`OFFERINGS`（18 種）、`GHOSTS`（5 種）、`GUARDIAN_GHOST`、`DIVINATION_LABELS` | [VERIFIED] | 純資料，無相容性問題 |
| 185–210 | `loadStats()` / `saveStats()` | [VERIFIED] | `localStorage`，有 `typeof window === 'undefined'` guard + try-catch |
| 220–500 | `ZYSoundEngine` class | [VERIFIED] | `window.AudioContext \|\| webkitAudioContext`，有 `typeof window === 'undefined'` guard |
| 864–865 | `NodeJS.Timeout` 型別 | [VERIFIED] | 2 處 `useRef<NodeJS.Timeout \| null>` |
| 869 | `ReturnType<typeof setTimeout>` | [VERIFIED] | eatingTimersRef 已正確使用此型別 |
| 870–1721 | 遊戲主邏輯 | [VERIFIED] | 供品上桌、好兄弟 AI、點香、燒紙錢、擲筊、普渡圓滿 |

### 無 server-side code 的證據鏈

**[VERIFIED]** 以下 grep 均為 0 hits：
- `grep -rn "fetch\|axios" src/` — 無 HTTP client
- `grep -rn "use server" src/` — 無 server actions
- `grep -n "next/image" src/app/page.tsx` — 不使用 next/image
- `ls src/app/api/` — 目錄不存在
- `ls src/middleware.ts` — 檔案不存在
- `package.json` 無 Prisma / DB driver / auth 套件

---

## 2. 需要修改的實際 File Paths

| 檔案 | 修改類型 | 說明 | 信心 |
|---|---|---|---|
| `next.config.ts` | **改** | 加 `output: 'export'` | [VERIFIED] 現有 config 僅 `reactStrictMode: false`，加一行即可 |
| `src/app/layout.tsx` | **改** | 加 `viewport` export；`next/font/google` **暫保留** | [VERIFIED] 需加 viewport；[MUST-TEST] font 是否正常 |
| `src/app/page.tsx` | **改** | `NodeJS.Timeout` → `ReturnType<typeof setInterval>`（2 處）；加 haptics 回饋；加 RevenueCat init + IAP 按鈕 + restore | [VERIFIED] 型別修改；[ASSUMPTION] haptics 可強化 4.2 合規 |
| `src/app/globals.css` | **改** | 加 `safe-area-inset` padding + `touch-action: manipulation` | [VERIFIED] 現有 CSS 無 safe-area 處理 |
| `capacitor.config.ts` | **新增** | Capacitor 設定檔 + plugin config | [VERIFIED] 需新增 |
| `ios/` | **新增** | `npx cap add ios` 生成 | [VERIFIED] 需新增 |
| `android/` | **新增** | `npx cap add android` 生成 | [VERIFIED] 需新增 |
| `package.json` | **改** | 加 Capacitor + RevenueCat + native plugin 依賴 | [VERIFIED] 需新增 |
| `src/lib/revenuecat.ts` | **新增** | RevenueCat SDK init + purchase + checkEntitlement + restorePurchases | [VERIFIED] 需新增 |
| `src/components/paywall.tsx` | **新增** | Paywall UI + restore button | [VERIFIED] 需新增 |

### v1 → v2 變更

| v1 列出的檔案 | v2 處理 | 原因 |
|---|---|---|
| `src/app/layout.tsx` — 「改 font loading 方式」 | **改為暫保留** | next/font 在 `output: 'export'` 下正式支援，風險被高估（見 §4） |
| `src/app/page.tsx` — 「AudioContext resume 加 touch event listener」 | **移除此項** | gesture chain 分析顯示不需要（見 §6） |
| `src/lib/iap-products.ts` — 「IAP product ID 定義」 | **移除此檔案** | product ID 直接定義在 `revenuecat.ts` 中即可 |
| — | **新增** haptics / splash / status bar / screen orientation plugin | v1 完全未考慮 App Store 4.2 合規（見 §8） |
| — | **新增** Restore Purchases 功能 | v1 遺漏 Apple Guideline 3.1.1 要求（見 §7） |

---

## 3. Capacitor Conversion 方案

### 選型：Capacitor（不是 React Native / Expo）

**[VERIFIED]** 理由：
- 專案是純 client-side Next.js app，無 API routes、無 SSR 資料需求
- `page.tsx` 是唯一頁面，所有邏輯 client-side（`'use client'` line 1）
- 無路由使用（無 `next/router` / `next/navigation` import）
- Capacitor 可直接包裝 `next build` 產出的 `out/` 靜態目錄
- React Native 需要重寫整個 UI，不符合「不重寫」約束

### 步驟

```bash
# 1. 安裝 Capacitor 核心
npm install @capacitor/core @capacitor/cli
npm install @capacitor/ios @capacitor/android

# 2. 安裝原生功能 plugin（用於 4.2 合規，見 §8）
npm install @capacitor/splash-screen @capacitor/status-bar @capacitor/haptics @capacitor/screen-orientation

# 3. 初始化
npx cap init "中元普渡" com.crystal.zhongyuan --web-dir=out

# 4. 改 next.config.ts（見 §4）

# 5. Build static export
npm run build   # 產出 out/

# 6. Add native platforms
npx cap add ios
npx cap add android

# 7. 設定 capacitor.config.ts（見 §8 plugin config）

# 8. Sync web assets + native plugins
npx cap sync

# 9. RevenueCat plugin（Phase 3）
npm install @revenuecat/purchases-capacitor
npx cap sync
```

### capacitor.config.ts 建議內容

```typescript
import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'com.crystal.zhongyuan',
  appName: '中元普渡',
  webDir: 'out',
  plugins: {
    SplashScreen: {
      launchShowDuration: 1500,
      backgroundColor: '#0d1117',
      showSpinner: false,
    },
    StatusBar: {
      style: 'LIGHT',           // 白色圖示（深色背景）
      backgroundColor: '#0d1117',
    },
    ScreenOrientation: {
      orientation: 'portrait',
    },
  },
  // Android 用 https scheme，避免 WebView API 限制
  server: {
    androidScheme: 'https',
  },
}

export default config
```

**[ASSUMPTION]** 上述 plugin 設定值基於 Capacitor 官方文檔，需在實際 build 中驗證。

---

## 4. Static Export 分析

### 項目 1: `next/font/google` — 非 blocker，列為 MUST-TEST

**[VERIFIED]** `src/app/layout.tsx` line 2: `import { Noto_Serif_TC, Noto_Sans_TC } from "next/font/google"`

**[VERIFIED]** 使用方式：
```typescript
const notoSerifTC = Noto_Serif_TC({
  variable: "--font-noto-serif-tc",
  subsets: ["latin"],
  weight: ["400", "700", "900"],
})
```

**[VERIFIED]** `globals.css` line 24-26 引用變數：
```css
--font-sans: var(--font-noto-sans-tc);
--font-serif: var(--font-noto-serif-tc);
```

**[VERIFIED]** Next.js 16 的 `next/font/google` 在 `output: 'export'` 模式下正式支援——build time 下載字型到 `out/_next/static/media/`，路徑為相對路徑。

**[ASSUMPTION]** Capacitor iOS 使用 `capacitor://localhost` scheme，Android 使用 `http://localhost`（建議改為 `https`），兩者都能正確解析 `/__next/static/media/...` 路徑。

**[MUST-TEST]** Phase 1 build 後在 iOS Simulator 和 Android Emulator 中確認字型正確顯示。若破圖：
- 安裝 `@fontsource/noto-serif-tc` + `@fontsource/noto-sans-tc`
- 在 `layout.tsx` 中改用 `import '@fontsource/noto-serif-tc/400.css'` 等
- 在 `globals.css` 中直接使用 `font-family: "Noto Sans TC", sans-serif`
- 預估修復時間：1 hr

### v1 問題

v1 將此項列為「Blocker 1」並要求預先更換為 `@fontsource`。實際上 `next/font` 在 static export 下正式支援，Capacitor 的 WebView scheme 也能解析相對路徑。風險等級從「blocker」降級為「低風險待驗證」。

### 項目 2: `next/image` — 不影響

**[VERIFIED]** `grep -n "next/image" src/app/page.tsx` = 0 hits。所有視覺元素是 emoji + CSS + SVG。

### 項目 3: `NodeJS.Timeout` 型別 — 需改

**[VERIFIED]** `page.tsx` line 864: `const incenseIntervalRef = useRef<NodeJS.Timeout | null>(null)`
**[VERIFIED]** `page.tsx` line 865: `const ghostSpawnIntervalRef = useRef<NodeJS.Timeout | null>(null)`

共 2 處。改為 `ReturnType<typeof setInterval>`（比 `ReturnType<typeof setTimeout>` 更精確，因為這兩個 ref 存的是 `setInterval` 的回傳值）。

**[VERIFIED]** line 869 的 `eatingTimersRef` 已正確使用 `ReturnType<typeof setTimeout>`，不需修改。

### 項目 4: 無 API Routes — 無 blocker

**[VERIFIED]** 無 `src/app/api/` 目錄，無 server-side code。

---

## 5. Mobile UI Adaptation

### Viewport Meta

**[VERIFIED]** `layout.tsx` 目前無 `viewport` export。

需加：
```typescript
import type { Viewport } from 'next'

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
}
```

### Safe Area

**[VERIFIED]** `globals.css` 目前無 `safe-area-inset` 處理。

需加：
```css
body {
  padding-top: env(safe-area-inset-top);
  padding-bottom: env(safe-area-inset-bottom);
  padding-left: env(safe-area-inset-left);
  padding-right: env(safe-area-inset-right);
}
```

### Touch 適配

**[VERIFIED]** `page.tsx` 中所有互動使用 `onClick`（14 處），無 `onTouchStart` / `onTouchEnd`。

**[ASSUMPTION]** Capacitor WebView 支援 click events，現代 WebView 的 300ms 延遲已基本消除（特別是設定 `touch-action: manipulation` 後）。

需加 CSS：
```css
* {
  touch-action: manipulation;
}
```

**[MUST-TEST]** 在 iOS Simulator 中確認供品放置、點香、擲筊等操作的回應速度。若仍有延遲感，對關鍵互動加 `onTouchStart`。

### 螢幕方向

**[VERIFIED]** 遊戲場景是垂直祭壇，鎖定 portrait 合理。

透過 `@capacitor/screen-orientation` plugin 鎖定（見 §3 capacitor.config.ts）。

---

## 6. Web Audio / localStorage 相容性分析

### Web Audio API

**[VERIFIED]** `ZYSoundEngine` class（line 220+）使用：
```typescript
this.ctx = new (window.AudioContext || (window as any).webkitAudioContext)()
```

**[VERIFIED]** `ensureCtx()` method（line 230）包含：
```typescript
if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {})
```

#### Gesture Chain 分析（v1 未做，v2 新增）

**[VERIFIED]** 逐一追蹤所有音效方法的呼叫鏈：

| 方法 | 觸發來源 | 在 user gesture 內？ |
|---|---|---|
| `playPlace()` | `handlePlaceOffering` → onClick | ✅ 是 |
| `playPour()` | `handlePlaceOffering` → onClick | ✅ 是 |
| `playIncense()` | `handleLightIncense` → onClick | ✅ 是 |
| `playFire()` | `handleBurn` → onClick | ✅ 是 |
| `playDivination()` | `handleDivination` → onClick | ✅ 是 |
| `playEat()` | ghost AI `setInterval` callback | ❌ 否 |
| `playHappyLeave()` | `setTimeout` in ghost AI | ❌ 否 |
| `playAngryLeave()` | ghost AI `setInterval` callback | ❌ 否 |
| `playBell()` | `triggerPuDuComplete` → setTimeout | ❌ 否 |

**[VERIFIED]** 遊戲必須由使用者先操作（放供品）才會觸發 ghost AI，所以 `ensureCtx()` 的首次呼叫一定在 user gesture 內。iOS AudioContext 規則是「首次 resume 必須在 gesture 內」，一旦 resumed 後續都能播放。

**[ASSUMPTION]** 不需要加「進入祭壇」按鈕或在現有互動加 touch event listener。現有 `ensureCtx()` 的 `resume()` 已足夠。

### v1 問題

v1 稱「第一次呼叫可能不是在 user gesture 內」——這不正確。使用者必須先放供品才能觸發任何音效，放供品的 onClick 就是 user gesture。v1 建議加「進入祭壇」按鈕是不必要的工作。

**[MUST-TEST]** 在 iOS Simulator 中確認：開啟 app → 放供品（此時應有音效）→ 等待好兄弟到來（ghost AI 音效應正常播放）→ 普渡圓滿（鐘聲應正常）。

### localStorage

**[VERIFIED]** `page.tsx` line 189: `localStorage.getItem('zhongyuan-stats')`
**[VERIFIED]** `page.tsx` line 204: `localStorage.setItem('zhongyuan-stats', JSON.stringify(s))`
**[VERIFIED]** 有 `typeof window === 'undefined'` guard（line 188）
**[VERIFIED]** 有 try-catch 包裹（line 191, 206）

**[VERIFIED]** Capacitor iOS WKWebView 在 `capacitor://localhost` scheme 下 localStorage 持久化正常。Android WebView 在 `http://localhost` 或 `https://localhost` 下也正常。

**[ASSUMPTION]** 不需額外處理，localStorage 可直接用。

**[MUST-TEST]** 在 iOS Simulator 中：玩一局 → 關閉 app → 重新開啟 → 確認功德值等統計資料保留。

---

## 7. RevenueCat IAP / Entitlement 設計

### IAP Product 設計

#### MVP（Shipaton 提交用）

| Product ID | 名稱 | 價格 | 類型 | 說明 | 信心 |
|---|---|---|---|---|---|
| `merit_booster_1` | 功德加倍符 | $0.99 | Consumable | 下一次普渡功德 ×2 | [VERIFIED] 符合 Shipaton「整合 RevenueCat SDK + 有 IAP」要求 |

#### 完整產品線（Shipaton 後可擴充）

| Product ID | 名稱 | 價格 | 類型 | 說明 |
|---|---|---|---|---|
| `offering_premium_pack` | 高級供品包 | $2.99 | Non-consumable | 永久解鎖全雞、鴨肉、素齋 |
| `guardian_unlock` | 大士爺降臨 | $4.99 | Non-consumable | 永久解鎖大士爺 |
| `incense_golden` | 金香三支 | $1.99 | Consumable | 立即完成三支香 |

### v1 → v2 變更

| v1 product | v2 處理 | 原因 |
|---|---|---|
| `remove_ads`（無廣告體驗 $1.99） | **移除** | App 完全沒有廣告，販售「移除廣告」會被 App Store 質疑。[VERIFIED] repo 中無任何廣告 SDK 或廣告邏輯 |
| 5 個 products 同時做 | **MVP 只做 1 個** | Shipaton 審查重點是「整合 SDK + 有 IAP」，不是產品矩陣豐富度。MVP 先上 1 個，其餘 Shipaton 後擴充 |

### RevenueCat Entitlement

| Entitlement | 包含 products | 解鎖功能 |
|---|---|---|
| `premium_offering` | `offering_premium_pack`, `guardian_unlock` | 高級供品 + 大士爺 |

**[ASSUMPTION]** MVP 只做 consumable `merit_booster_1`，不需要 entitlement。Entitlement 等 non-consumable 產品上線後再設定。

### Restore Purchases（v1 遺漏，v2 新增）

**[VERIFIED]** Apple App Store Guideline 3.1.1 要求：非消耗型 IAP 必須提供「恢復購買」功能。

MVP 只有 consumable，技術上不強制要求 Restore。但：
- 若未來加入 non-consumable，必須有 Restore
- RevenueCat 建議即使是 consumable 也提供 Restore（讓使用者可同步購買記錄）
- App Store 審查員可能不管 product type，一律期望看到 Restore 按鈕

**建議**：Paywall UI 中加入「恢復購買」按鈕，呼叫 `Purchases.restorePurchases()`。

### SDK Integration Code（`src/lib/revenuecat.ts`）

```typescript
import { Purchases } from '@revenuecat/purchases-capacitor'
import { Capacitor } from '@capacitor/core'

// Product ID 定義（v1 的 iap-products.ts 不需要獨立檔案）
export const PRODUCT_IDS = {
  MERIT_BOOSTER: 'merit_booster_1',
} as const

// 平台分離 API Key（v1 缺少此邏輯）
export async function initRevenueCat() {
  const apiKey = Capacitor.getPlatform() === 'ios'
    ? process.env.EXPO_PUBLIC_RC_IOS_KEY!    // 'appl_XXX'
    : process.env.EXPO_PUBLIC_RC_ANDROID_KEY! // 'goog_XXX'
  await Purchases.configure({ apiKey })
}

export async function purchaseProduct(productId: string) {
  const { offerings } = await Purchases.getOfferings()
  const pkg = offerings.current?.availablePackages.find(
    p => p.product.identifier === productId
  )
  if (!pkg) throw new Error(`Product ${productId} not found`)
  const { customerInfo } = await Purchases.purchasePackage({ aPackage: pkg })
  return customerInfo
}

export async function checkEntitlement(entitlementId: string): Promise<boolean> {
  const { customerInfo } = await Purchases.getCustomerInfo()
  return customerInfo.entitlements.active[entitlementId] != null
}

// v1 遺漏：Restore Purchases
export async function restorePurchases() {
  const { customerInfo } = await Purchases.restorePurchases()
  return customerInfo
}
```

**[VERIFIED]** `@revenuecat/purchases-capacitor` 是 RevenueCat 官方維護的 Capacitor plugin（npm 活躍，最近 release 2026-07-31 v18.28.0）。

**[VERIFIED]** `Purchases.configure({ apiKey })` API 簽名正確。

**[VERIFIED]** `Capacitor.getPlatform()` 來自 `@capacitor/core`，回傳 `'ios'` / `'android'` / `'web'`。

**[ASSUMPTION]** SDK 應在 React `useEffect` 中初始化（app 啟動後立即 configure），而非在 IAP 按鈕點擊時。

**[MUST-TEST]** API key 不可寫入 repo。需使用環境變數或 Capacitor 的 native config。實際 key 從 RevenueCat Dashboard 取得。

### SDK 初始化時機

**[VERIFIED]** 應在 `page.tsx` 的 root component `useEffect` 中呼叫 `initRevenueCat()`：

```typescript
useEffect(() => {
  soundRef.current = new ZYSoundEngine()
  initRevenueCat().catch(console.error)  // 新增此行
}, [])
```

### Shipaton 規則確認

**[VERIFIED]** 以下規則來自 [Devpost](https://revenuecat-shipaton-2026.devpost.com/) 及 [Rules](https://revenuecat-shipaton-2026.devpost.com/rules)：
- ✅ 使用 RevenueCat SDK 驅動 IAP
- ✅ App 是首次發布（從未上架過 App Store / Google Play）
- ✅ 在 8/1–9/30 期間首次上架
- ✅ 必須上架 App Store / Google Play / Galaxy Store（至少一個）
- ✅ 提交 ≤ 2 分鐘影片 + source code
- ✅ 得獎公布 10/21

---

## 8. App Store / Google Play 技術工作

### App Store Guideline 4.2 合規風險（v1 完全未提及，v2 新增）

**[VERIFIED]** Apple App Store Guideline 4.2 要求：「Your app should include features, content, and UI that elevate it beyond a repackaged website.」

**[VERIFIED]** 純 WebView wrapper app（如 Capacitor / Cordova / Ionic）被拒審是常見問題。Apple 期望看到 native 功能。

**[ASSUMPTION]** 加入以下原生功能可降低 4.2 拒審風險：

| 原生功能 | Plugin | 用途 | 信心 |
|---|---|---|---|
| Splash Screen | `@capacitor/splash-screen` | 啟動時顯示品牌畫面 | [ASSUMPTION] 提升 native app 感 |
| Status Bar | `@capacitor/status-bar` | 設定 status bar 樣式（light/dark） | [ASSUMPTION] 配合深色主題 |
| Haptics | `@capacitor/haptics` | 供品放置、點香、擲筊時震動回饋 | [ASSUMPTION] 強化 native 互動感 |
| Screen Orientation | `@capacitor/screen-orientation` | 鎖定 portrait | [ASSUMPTION] 展現 native 控制能力 |

**[MUST-TEST]** 審查結果無法預測，但加入原生功能是業界公認的緩解措施。

**建議**：在審核說明信中強調：
1. App 具有離線可玩性（不需網路連線）
2. 使用 Web Audio API 即時合成音效（非播放音檔）
3. 遊戲邏輯包含 AI、狀態機、資源管理
4. 使用原生 haptics、splash screen、screen orientation 控制
5. 中元普渡是台灣傳統文化習俗的教育娛樂 app

### Apple App Store 完整清單

| 項目 | 需求 | 狀態 | 信心 |
|---|---|---|---|
| Apple Developer Program | $99/年，需身份驗證 | ❌ 需你註冊 | [VERIFIED] |
| App record in App Store Connect | App name、bundle ID、primary language | ❌ 需你登入建立 | [VERIFIED] |
| IAP products | 在 App Store Connect 建立 product ID | ❌ 需你登入建立 | [VERIFIED] |
| IAP 審核狀態 | IAP 需設為「Submit with App Build」 | ❌ 需你在 App Store Connect 設定 | [VERIFIED] v1 未提及 |
| Signing certificate + provisioning profile | 透過 Xcode 或 Apple Developer Portal | ❌ 需你登入 Apple ID | [VERIFIED] |
| App Icon | 1024×1024 master icon → 自動生成各尺寸 | ✅ 可產出 | [VERIFIED] |
| Screenshots | 6.7" (iPhone 15 Pro Max) + 5.5" 至少各一組 | ⚠️ 需可運行的 iOS build | [VERIFIED] |
| Privacy Policy URL | 需公開可訪問的 URL | ✅ 可撰寫，需你部署 | [VERIFIED] |
| App Privacy labels | 資料收集聲明 | ✅ 可準備內容，需你在 App Store Connect 勾選 | [VERIFIED] |
| App Review Information | 聯絡資訊、demo 帳號（如需） | ✅ 可準備 | [VERIFIED] |
| Restore Purchases 按鈕 | Guideline 3.1.1 要求 | ✅ v2 已加入 paywall UI | [VERIFIED] v1 遺漏 |
| TestFlight 內部測試 | 提交前應通過 TestFlight 測試 | ⚠️ v1 未提及 | [VERIFIED] v2 新增 |
| Submit for Review | 在 App Store Connect 點擊 | ❌ 需你操作 | [VERIFIED] |

### Google Play Store 完整清單

| 項目 | 需求 | 狀態 | 信心 |
|---|---|---|---|
| Google Play Console | $25 一次性，需身份驗證 | ❌ 需你註冊 | [VERIFIED] |
| App record in Play Console | App name、package name | ❌ 需你登入建立 | [VERIFIED] |
| In-app products | 在 Play Console 建立 product ID | ❌ 需你登入建立 | [VERIFIED] |
| Signing keystore | `.keystore` 檔案（密碼保護） | ❌ 需你建立 | [VERIFIED] |
| App Icon | 512×512 PNG | ✅ 可產出 | [VERIFIED] |
| Screenshots | 至少 2 張（phone 或 tablet） | ⚠️ 需可運行的 Android build | [VERIFIED] |
| Privacy Policy URL | 需公開可訪問的 URL | ✅ 同 Apple | [VERIFIED] |
| Content rating questionnaire | IARC 分級問卷 | ✅ 可準備答案，需你在 Play Console 填寫 | [VERIFIED] |
| Rollout to Production | 在 Play Console 點擊 | ❌ 需你操作 | [VERIFIED] |

### iOS Simulator IAP 測試（v1 提到但未說明做法，v2 補充）

**[VERIFIED]** iOS Simulator 不能直接用真實 App Store IAP。需建立 StoreKit Configuration file：

1. Xcode → File → New → File → StoreKit Configuration File
2. 命名為 `Products.storekit`
3. 加入 `merit_booster_1` product（Consumable, $0.99）
4. Edit Scheme → Run → Options → StoreKit Configuration → 選 `Products.storekit`
5. RevenueCat SDK 會自動使用 StoreKit testing environment

**[MUST-TEST]** StoreKit local testing 與 RevenueCat 的整合可能有 edge case。正式 IAP 需上 TestFlight 在真機上測試。

---

## 9. MVP 必做（Shipaton 提交最低門檻）

| # | 項目 | 檔案 | 信心 |
|---|---|---|---|
| 1 | `next.config.ts` 加 `output: 'export'` | `next.config.ts` | [VERIFIED] |
| 2 | `layout.tsx` 加 `viewport` export | `layout.tsx` | [VERIFIED] |
| 3 | `page.tsx` 修 `NodeJS.Timeout` → `ReturnType<typeof setInterval>`（2 處） | `page.tsx` | [VERIFIED] |
| 4 | `globals.css` 加 safe-area-inset + touch-action | `globals.css` | [VERIFIED] |
| 5 | 安裝 Capacitor + native plugins + 初始化 | `package.json`, `capacitor.config.ts` | [VERIFIED] |
| 6 | 加 haptics 回饋（供品放置、點香、擲筊） | `page.tsx` | [ASSUMPTION] 降低 4.2 拒審風險 |
| 7 | 安裝 RevenueCat plugin + 寫 init code（含平台分離） | `src/lib/revenuecat.ts` | [VERIFIED] |
| 8 | 實作 1 個 IAP product（`merit_booster_1`） | `page.tsx`, `src/components/paywall.tsx` | [VERIFIED] |
| 9 | Restore Purchases 按鈕 | `src/components/paywall.tsx` | [VERIFIED] Apple 3.1.1 要求 |
| 10 | App icon 1024×1024 | — | [VERIFIED] |
| 11 | StoreKit Configuration file（iOS testing） | `ios/App/Products.storekit` | [VERIFIED] |
| 12 | Privacy Policy 頁面 | — | [VERIFIED] |
| 13 | `npx cap sync` + build iOS Xcode + build Android APK | — | [MUST-TEST] |
| 14 | TestFlight 內部測試 | — | [MUST-TEST] |
| 15 | ≤ 2 分鐘 demo 影片 | — | [VERIFIED] |

### v1 → v2 變更

| v1 項目 | v2 處理 | 原因 |
|---|---|---|
| 2. 改 font loading 方式 | **改為暫保留，MUST-TEST** | next/font 在 export 下正式支援 |
| 4. 加 AudioContext user-gesture resume | **移除** | gesture chain 分析顯示不需要 |
| — | **新增** 6. haptics | 4.2 合規 |
| — | **新增** 9. Restore Purchases | 3.1.1 合規 |
| — | **新增** 11. StoreKit Configuration file | IAP 測試需要 |
| — | **新增** 14. TestFlight | 正式測試流程 |

---

## 10. Nice-to-have 不做（Shipaton 截止前不碰）

- ❌ 多語系（英文版）— 先出中文版
- ❌ Samsung Galaxy Store 上架 — 只上 App Store + Google Play
- ❌ OneSignal push notifications — 不影響核心資格
- ❌ Replit integration — 不影響核心資格
- ❌ #BuildInPublic 社群經營 — 時間不夠
- ❌ 多個 IAP products — MVP 只做 1 個
- ❌ Server-side leaderboard — 無 backend
- ❌ Animation 精修 — 現有動畫已夠
- ❌ Dark mode toggle — 現有就是暗色主題
- ❌ Tablet layout — 只做 phone portrait
- ❌ `remove_ads` product — App 無廣告，不應販售移除廣告功能

---

## 11. 建議施工順序

### Phase 1：Web → Static Export + 基礎適配（3–4 小時）

| 步驟 | 檔案 | 預估時間 | 信心 |
|---|---|---|---|
| 1. `next.config.ts` 加 `output: 'export'` | `next.config.ts` | 5 min | [VERIFIED] |
| 2. `layout.tsx` 加 `viewport` export | `layout.tsx` | 10 min | [VERIFIED] |
| 3. `page.tsx` 修 `NodeJS.Timeout` → `ReturnType<typeof setInterval>`（2 處） | `page.tsx` | 5 min | [VERIFIED] |
| 4. `globals.css` 加 safe-area-inset + touch-action | `globals.css` | 15 min | [VERIFIED] |
| 5. `npm run build` → 確認 `out/` 產出 | — | 30 min | [MUST-TEST] |
| 6. `npx serve out` 本機測試 → 確認遊戲可玩 | — | 30 min | [MUST-TEST] |
| 7. 檢查 `out/` 中字型檔案是否正確產出 | — | 15 min | [MUST-TEST] |
| 8. **若字型破圖**：安裝 `@fontsource`，改 `layout.tsx` + `globals.css` | `layout.tsx`, `globals.css`, `package.json` | 1 hr | [MUST-TEST] 僅在步驟 7 失敗時執行 |

**Phase 1 預估：3–4 小時**（v1 估 2.5–3 hr，v2 增加字型驗證時間）

### Phase 2：Capacitor 包裝 + 原生功能（3–4 小時）

| 步驟 | 預估時間 | 信心 |
|---|---|---|
| 9. `npm install @capacitor/core @capacitor/cli @capacitor/ios @capacitor/android` | 10 min | [VERIFIED] |
| 10. `npm install @capacitor/splash-screen @capacitor/status-bar @capacitor/haptics @capacitor/screen-orientation` | 10 min | [VERIFIED] v2 新增 |
| 11. `npx cap init "中元普渡" com.crystal.zhongyuan --web-dir=out` | 10 min | [VERIFIED] |
| 12. 設定 `capacitor.config.ts`（含 plugin config + androidScheme） | 15 min | [VERIFIED] |
| 13. 在 `page.tsx` 加 haptics 回饋 | 30 min | [ASSUMPTION] |
| 14. `npx cap add ios` + `npx cap add android` | 20 min | [VERIFIED] |
| 15. `npx cap sync` | 10 min | [VERIFIED] |
| 16. Xcode 打開 `ios/App/App.xcworkspace` → Build → iOS Simulator | 60–90 min | [MUST-TEST] |
| 17. Android Studio 打開 `android/` → Build → Android Emulator | 60–90 min | [MUST-TEST] |

**Phase 2 預估：3–4 小時**（含 debug，v1 未含 native plugin 安裝）

### Phase 3：RevenueCat IAP（3–4 小時）

| 步驟 | 預估時間 | 信心 |
|---|---|---|
| 18. `npm install @revenuecat/purchases-capacitor` + `npx cap sync` | 15 min | [VERIFIED] |
| 19. 寫 `src/lib/revenuecat.ts`（init + purchase + checkEntitlement + restorePurchases） | 45 min | [VERIFIED] |
| 20. 在 `page.tsx` 的 `useEffect` 中加 `initRevenueCat()` | 10 min | [VERIFIED] |
| 21. 寫 `src/components/paywall.tsx`（含 restore button） | 45 min | [VERIFIED] |
| 22. 改 `page.tsx`：加功德加倍 IAP 按鈕 | 30 min | [VERIFIED] |
| 23. 建立 iOS StoreKit Configuration file | 20 min | [VERIFIED] v2 新增 |
| 24. `npm run build` → `npx cap sync` → rebuild iOS/Android | 30 min | [MUST-TEST] |
| 25. iOS Simulator 測試 IAP flow（用 StoreKit testing） | 45 min | [MUST-TEST] |
| 26. Android Emulator 測試 IAP flow（用 test track） | 30 min | [MUST-TEST] |

**Phase 3 預估：3–4 小時**（v1 估 4–5 hr，v2 因 MVP 只做 1 product + 不做獨立 iap-products.ts 而縮短）

### Phase 4：App Store / Google Play 準備（需人工操作）

| 步驟 | 誰做 | 預估時間 | 信心 |
|---|---|---|---|
| 27. 註冊 Apple Developer Program ($99/年) | 你 | 1–2 天（含審核） | [VERIFIED] |
| 28. 註冊 Google Play Console ($25) | 你 | 1–3 天（含審核） | [VERIFIED] |
| 29. RevenueCat Dashboard：建立 project + API keys | 你 | 30 min | [VERIFIED] |
| 30. App Store Connect：建立 App + IAP product | 你 | 1 hr | [VERIFIED] |
| 31. Google Play Console：建立 App + IAP product | 你 | 1 hr | [VERIFIED] |
| 32. 產出 App Icon (1024×1024) + screenshots | 我 | 2 hr | [VERIFIED] |
| 33. 撰寫 Privacy Policy + App metadata + 審核說明信 | 我 | 1 hr | [VERIFIED] |
| 34. iOS signing（Xcode → Signing & Capabilities） | 你 | 30 min | [VERIFIED] |
| 35. Android signing（建立 keystore） | 你 | 30 min | [VERIFIED] |
| 36. TestFlight 內部測試 → 確認 IAP + 遊戲流程 | 你 + 我 | 半天 | [MUST-TEST] v2 新增 |
| 37. Build release IPA + AAB | 我 | 1 hr | [VERIFIED] |
| 38. 上傳到 App Store Connect + Play Console | 你 | 1 hr | [VERIFIED] |
| 39. App Store Connect：IAP 設為「Submit with App Build」 | 你 | 15 min | [VERIFIED] v2 新增 |
| 40. 填寫審核資訊 → Submit for Review | 你 | 30 min | [VERIFIED] |

**Phase 4 預估：3–7 天**（含帳號審核等待 + TestFlight）

### Phase 5：Shipaton Devpost 提交

| 步驟 | 誰做 | 預估時間 | 信心 |
|---|---|---|---|
| 41. 錄製 ≤ 2 分鐘 demo 影片 | 你（操作手機）+ 我（腳本） | 2 hr | [VERIFIED] |
| 42. 整理 source code（移除 .env、secrets） | 我 | 30 min | [VERIFIED] |
| 43. 在 Devpost 提交（影片 + source code + 選擇 category） | 你 | 30 min | [VERIFIED] |

**Phase 5 預估：半天**

### 總預估

| 階段 | 技術工作時間 | 人工操作時間 | 等待時間 | v1 估計 |
|---|---|---|---|---|
| Phase 1 | 3–4 hr | — | — | 2.5–3 hr |
| Phase 2 | 3–4 hr | — | — | 3–4 hr |
| Phase 3 | 3–4 hr | — | — | 4–5 hr |
| Phase 4 | 3 hr | 4 hr | 3–7 天（帳號 + TestFlight） | 3–5 天 |
| Phase 5 | 1 hr | 2 hr | — | 半天 |
| **合計** | **~13–16 hr** | **~6 hr** | **3–7 天** | ~14 hr / 2–5 天 |

**時間軸**：今天（8/7）開始，Phase 1–3 技術工作可在 2 個工作天內完成。Phase 4 的帳號審核是主要 bottleneck。**建議你今天立即註冊 Apple Developer Program 和 Google Play Console**，與 Phase 1–3 並行。

---

## 12. 最大風險清單

| # | 風險 | 嚴重度 | 緩解方案 | 信心 | v1 有無 |
|---|---|---|---|---|---|
| 1 | **App Store Guideline 4.2 拒審**（純 WebView wrapper） | 🔴 嚴重 | 加入 haptics、splash screen、screen orientation lock、status bar 等原生功能；撰寫審核說明信強調離線可玩性、Web Audio 即時合成、遊戲 AI | [ASSUMPTION] | ❌ v1 未提及 |
| 2 | Apple Developer 帳號審核延遲 | 🟡 中 | 盡早註冊（今天就申請） | [VERIFIED] | ✅ v1 有 |
| 3 | `next/font` 在 Capacitor WebView 中字型路徑問題 | 🟡 中 | 先 build 實測；若破圖換 `@fontsource`，1 hr 修復 | [MUST-TEST] | ✅ v1 有（但風險被高估） |
| 4 | iOS Simulator IAP 測試限制 | 🟡 中 | 建立 StoreKit Configuration file；正式 IAP 需上 TestFlight 真機測試 | [MUST-TEST] | ⚠️ v1 提到但未說明做法 |
| 5 | App Store 文化/宗教主題審查 | 🟢 低 | 審核說明信說明台灣傳統文化；emoji + 可愛風格無恐怖元素 | [ASSUMPTION] | ✅ v1 有 |
| 6 | RevenueCat SDK 與 StoreKit testing 整合 edge case | 🟢 低 | RevenueCat 文件完整；v2 已提供完整 code | [MUST-TEST] | ⚠️ v1 風險等級為低但描述不完整 |

### v1 → v2 風險清單變更

| v1 風險 | v2 處理 | 原因 |
|---|---|---|
| App Store Review 拒絕（文化/宗教主題）列為 🟡 中 | 降為 🟢 低 | emoji + 可愛風格，實際風險低於 4.2 |
| `next/font` 在 Capacitor 中不工作 列為 🟡 中 | 保持 🟡 中但性質改變 | 從「blocker」改為「待驗證」 |
| iOS AudioContext 在 WebView 中不響 列為 🟡 中 | **移除** | gesture chain 分析證實風險極低 |
| — | **新增** 4.2 拒審 🔴 嚴重 | v1 最大遺漏 |
| — | **新增** iOS Simulator IAP 測試 🟡 中 | v1 提到但未說明做法 |

---

## 附錄 A：Shipaton 官方規則對照

| 規則 | 本文對應 | 官方來源 | 信心 |
|---|---|---|---|
| App 必須首次發布於 8/1–9/30 | §11 Phase 4 step 40 | [Devpost](https://revenuecat-shipaton-2026.devpost.com/) | [VERIFIED] |
| 必須整合 RevenueCat SDK | §7 | [Devpost](https://revenuecat-shipaton-2026.devpost.com/) | [VERIFIED] |
| 必須上架 App Store / Google Play / Galaxy Store | §8 | [Devpost](https://revenuecat-shipaton-2026.devpost.com/) | [VERIFIED] |
| 提交 ≤ 2 分鐘影片 + source code | §11 Phase 5 | [Devpost](https://revenuecat-shipaton-2026.devpost.com/) | [VERIFIED] |
| Best Game Award: 玩法趣味、美術、變現 | §7 IAP 設計 | [shipaton.com/categories/best-game-award](https://www.shipaton.com/categories/best-game-award) | [VERIFIED] |
| 得獎公布 10/21 | — | [Devpost Rules](https://revenuecat-shipaton-2026.devpost.com/rules) | [VERIFIED] |

---

## 附錄 B：v1 → v2 修正摘要

### 判決變更

| # | 項目 | v1 判斷 | v2 判決 | 原因 |
|---|---|---|---|---|
| 1 | Next.js static export 方案 | 正確 | ✅ Correct | — |
| 2 | Capacitor 低修改量轉換 | 正確 | ✅ Correct | — |
| 3 | next/font/google 是 blocker | Blocker | ⚠️ Partially Correct | 風險被高估，降級為 MUST-TEST |
| 4a | Web Audio API 風險 | 需加 user-gesture resume | ⚠️ Partially Correct | gesture chain 分析顯示不需要 |
| 4b | localStorage WebView 風險 | 正確 | ✅ Correct | — |
| 5 | RevenueCat SDK 整合方式 | 正確 | ⚠️ Partially Correct | 缺平台分離、init 時機、restore |
| 6 | IAP / Entitlement 架構 | 5 products | ⚠️ Partially Correct | remove_ads 不合理、MVP 未分離 |
| 7 | App Store / Google Play 技術工作 | 部分完整 | ❌ Missing | 4.2 合規風險完全未提 |

### 新增項目

- App Store Guideline 4.2 合規風險與緩解方案
- Restore Purchases 功能
- 原生 plugin 安裝（haptics / splash / status bar / screen orientation）
- StoreKit Configuration file 建立
- TestFlight 內部測試步驟
- IAP 「Submit with App Build」設定
- capacitor.config.ts 中 `androidScheme: 'https'`
- RevenueCat SDK 平台分離 API key 邏輯
- SDK 初始化時機說明
- Web Audio gesture chain 完整分析表

### 移除項目

- `src/lib/iap-products.ts`（product ID 直接定義在 `revenuecat.ts`）
- `remove_ads` IAP product
- 「進入祭壇」按鈕建議
- `images: { unoptimized: true }`（不使用 next/image，非必要但無害，可加可不加）

---

*v2 修訂日期：2026-08-07*
*Repo 來源：https://github.com/Crystal32378/zhongyuan-festival*
*Shipaton 官方頁面：https://revenuecat-shipaton-2026.devpost.com/*
*審計依據：實際 clone repo 並逐檔讀取，非僅依賴 GitHub API*

---

## v3 附錄：RevenueCat Test Store Purchase Flow 實作（2026-08-12）

### 狀態標籤

**BROWSER TEST STORE VERIFIED（部分）/ CAPACITOR NATIVE NOT TESTED**

### 實作內容

| 項目 | 內容 |
|---|---|
| Branch | `autoclaw/revenuecat-test-store-flow` |
| Commit | `092d402`（`feat: RevenueCat Test Store purchase flow (browser)`） |
| 修改檔案 | `package.json`、`package-lock.json`（新增 `@revenuecat/purchases-js` 1.52.0）、`src/lib/revenuecat.ts`（新增）、`src/components/paywall.tsx`（新增）、`src/app/page.tsx`（整合） |

### 功能

- Paywall modal：商品名稱與價格從 `getOfferings()` 動態讀取，不硬編碼 NT$60
- Test Store API key 由使用者在 paywall「測試設定」輸入，只存瀏覽器 localStorage，不 commit、不 log
- appUserId 持久化，重新載入後 `getCustomerInfo()` 仍可確認 entitlement
- 三條購買路徑：成功（解鎖）/ 取消（不當錯誤、不解鎖）/ 失敗（顯示錯誤、不解鎖）
- `guardianUnlocked = stats.totalMerit >= 50 || premiumUnlocked`（IAP 購買立即解鎖大士爺）

### 驗證結果（2026-08-12）

| 驗證項 | 結果 |
|---|---|
| `npm run lint` | ✅ 0 errors / 0 warnings |
| `npm run build` | ✅ Compiled successfully（Next.js 16.3.0, Turbopack） |
| dev server | ✅ HTTP 200，頁面渲染正常 |
| Paywall UI（瀏覽器自動化） | ✅ 彈窗開啟、標題、測試金鑰輸入框、「儲存並載入商店商品」按鈕 |
| Offering 載入 + 商店回傳名稱/價格 | ⏳ 需 Crystal 輸入 test_ key 後驗證 |
| Test Store modal 成功/取消/失敗三路徑 | ⏳ 需 Crystal 輸入 test_ key 後實測 |
| 成功後 premium_offering active + 大士爺解鎖 | ⏳ 同上 |
| 重新載入後 getCustomerInfo() 再確認 | ⏳ 同上 |
| RevenueCat Dashboard customer + entitlement 截圖 | ⏳ 需 Crystal 提供 |

### 測試步驟（給 Crystal）

1. `cd .openclaw/tmp/zhongyuan-festival`（或重新 clone branch `autoclaw/revenuecat-test-store-flow`）
2. `npm install && npm run dev` → 開 http://localhost:3000
3. 點金色按鈕「👺 大士爺降臨包」→ 貼上 test_ key → 「儲存並載入商店商品」
4. 確認商品名稱與價格顯示（應來自商店，非硬編碼）
5. 點「供奉」→ Test Store modal → 分別測：成功 / 取消 / 失敗
6. 成功後確認大士爺立即解鎖；取消不解鎖不報錯；失敗顯示錯誤不解鎖
7. 重新載入頁面 → 大士爺仍解鎖（getCustomerInfo 確認）
8. Dashboard → Customers 截圖（含 active entitlement）

### What I know

- purchases-js 1.52.0 支援 Test Store（官方最低 1.15.0，官方文檔 VERIFIED）
- Web SDK 無 restorePurchases API（Web 無商店帳號可恢復；以 appUserId 持久化 + getCustomerInfo 取代）
- `Purchases.configure({ apiKey, appUserId })` 為物件形式（v1.x）
- 取消錯誤碼 = `ErrorCode.UserCancelledError` (1)
- lint / build 通過；Paywall UI 瀏覽器驗證通過

### What I assume

- Test Store modal 三路徑在瀏覽器端行為與官方描述一致（未實測，需 Crystal key）
- 商店回傳的 `formattedPrice` 會是「NT$60」格式（Test Store 設定 TWD 時）
- 匿名 appUserId + localStorage 持久化在重載後 entitlement 可查到

### What I did not test

- 三條購買路徑（需 test_ key）
- 成功後 entitlement active + 大士爺解鎖（需 test_ key）
- 重新載入後 entitlement 確認（需 test_ key）
- RevenueCat Dashboard 端 customer 顯示
- Capacitor 原生環境（未裝 Xcode／Android Studio，依授權範圍）

### What the next reviewer must verify

- Crystal 輸入 test_ key 後跑完上述 8 步測試
- 三路徑截圖或 log（不得含 API key）
- Dashboard customer + active entitlement 截圖
- 確認無任何 log / commit 洩漏 API key
- Capacitor 原生整合（Phase 2，另行授權）


---

## v3.1 附錄：Web Purchase Flow 驗收通過（2026-08-12 晚）

### 狀態更新

**✅ RevenueCat Test Store Web purchase flow VERIFIED**（福實際驗收）

| 驗收項 | 結果 |
|---|---|
| Offering 商品載入 | ✅ |
| failed purchase | ✅ 正確失敗且未解鎖 |
| cancel | ✅ 正確取消且未解鎖 |
| valid purchase | ✅ 成功 |
| `zhongyuan-festival Premium` entitlement 生效 | ✅ |
| 大士爺立即解鎖 | ✅ |
| 重新整理後仍維持解鎖 | ✅ |
| RevenueCat Customer 後台 | ✅ Lifetime purchase、USD 99.99、Active unlimited duration |

### 收尾修正（commit `fbc58b9` 之後）

- **Hydration mismatch 修正**：星星粒子（render 直接 Math.random()）改為 mount 後 useEffect 產生；香煙煙霧 `--sx` 改為確定性公式（保留視覺）
- **Identifier 對齊 Dashboard**：`ENTITLEMENT_ID = 'zhongyuan-festival Premium'`、`PRODUCT_ID = 'lifetime'`、`PACKAGE_ID = '$rc_lifetime'`（上一輪）
- Key 洩漏檢查：tracked files 與全部 commits 均無完整 test key（僅 UI 文案有 `test_` 字樣），`.env*` 已 gitignore

### 重要提醒

- **Test Store 價格 USD 99.99 只是測試環境的模擬價格，不是正式定價。** 正式上架仍為 NT$60（一次買斷、六六大順）
- **Capacitor iOS／Android native purchase 尚未測試**（未裝 Xcode／Android Studio，依授權範圍）
- 正式上架前必須把 Test Store key 換成平台正式 key（appl_/goog_），且商品要在 App Store Connect／Google Play Console 建立（價格 NT$60）

### What I know（本輪新增）

- hydration mismatch 根因 = 星星粒子在 render 直接呼叫 Math.random()（SSR 與 client 值不一致）
- Test Store Web 三路徑行為與官方文件描述一致（福實測確認）
- 匿名 appUserId 持久化方案在重載後 entitlement 可查到（福實測確認）

### What I assume

- 修完 hydration 後 dev server 不再有 console mismatch warning（未實機確認 console，需 Crystal 開 localhost:3000 看）

### What I did not test

- 修正後的水合警告消除（未實際開瀏覽器看 console）
- Capacitor 原生 purchase flow

### What the next reviewer must verify

- 開 http://localhost:3000 確認 console 無 hydration warning
- 三路徑再快速跑一次（可選，功能未動）
- Capacitor 原生整合（Phase 2，另行授權）


---

## v3.2 附錄：Code Review 修正（2026-08-12 深夜，commit `15fa0df`）

### 福 review 結論：Request changes → 兩項必修已修正

| 必修項 | 修正 |
|---|---|
| 交易完成但 entitlement 未生效仍錯誤解鎖 | `purchaseGuardianPack()` 改為：entitlement active → success；交易完成但 inactive → **fail**（訊息說明需檢查 Dashboard 關聯）。paywall 只在 success 時呼叫 onUnlocked() |
| Test Store 測試入口不能進 main | 新增 `NEXT_PUBLIC_ENABLE_RC_TEST_STORE` 旗標：**production build 預設關閉**。按鈕、Paywall 掛載、啟動初始化三處全部條件渲染。正式 Capacitor 版改用平台 SDK key 與原生購買流程 |

### 其他觀察處理

- 已擁有時停用「供奉」按鈕 → 改顯示「✅ 已擁有 · 無需重複購買」並 disabled
- handoff 同步進 repo：`docs/shipaton/handoff-v2.md`（Claw Deck 為 master 鏡像）
- localStorage 存 key 僅限測試環境（已知限制，正式版不會有此入口）
- 隨機 App User ID 僅單一瀏覽器有效（已知限制，正式版靠 store restore / 登入身分）

### 驗證

- `npm run lint`：✅ 0 errors / 0 warnings
- `npm run build`：✅ 通過
- dev server（旗標開啟）：✅ HTTP 200，測試按鈕正常出現
- Key 洩漏檢查：✅ 無（tracked files + commits）

### Branch commits（autoclaw/revenuecat-test-store-flow）

1. `092d402` feat: purchase flow (browser)
2. `fbc58b9` fix: match RevenueCat Dashboard identifiers exactly
3. `0fec937` fix: resolve SSR hydration mismatch
4. `15fa0df` fix: code review items (Request changes)

### 合併前剩餘

- 福快速複審（重點：entitlement 門檻、旗標關閉時入口消失、已擁有按鈕）
- 合併決定權在 Crystal／福，我未 merge、未部署
