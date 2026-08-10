# 中元普渡 — 大士爺降臨包整合指南

## Current Delivery Status

> 此 branch（`autoclaw/shipaton-mobile-paywall`）的 single source of truth。
> 最後更新：2026-08-10

| Artifact | Status | Verified | Remaining |
|---|---|---|---|
| `docs/shipaton/handoff-v2.md` | DRAFT | 技術判斷經 repo 實證，未經 build 驗證 | 實際 Capacitor build 後回頭更新 MUST-TEST 項目 |
| `src/lib/revenuecat.ts` | PROTOTYPE / NOT BUILD-VERIFIED | API 簽名對照 RevenueCat 官方文檔 | API key 為 placeholder；SDK 未安裝；未 build |
| `src/components/paywall.tsx` | PROTOTYPE | UI 可用瀏覽器預覽；RevenueCat 呼叫被註解為 demo | 需安裝 SDK 後取消註解；未在 Capacitor 環境測試 |
| `docs/shipaton/integration-README.md` | DRAFT | 整合步驟邏輯完整 | 未實際執行過整份步驟 |

**沒有任何檔案達到 IMPLEMENTED 或 BUILD-VERIFIED。**

---

## 方案摘要

| 項目 | 內容 |
|------|------|
| App 模式 | 免費下載 |
| 付費商品 | 大士爺降臨包（Non-consumable IAP） |
| 價格 | NT$60（六六大順應景價） |
| Entitlement | `premium_offering`（永久，RevenueCat 管理） |
| 退款/恢復 | 支援 Restore Purchases |
| 訂閱/消耗品 | 暫不做 |

## 目標客群

- **台灣客群**：農曆七月應景，NT$60 親民價格
- **RevenueCat / 美國評審**：展示一次性 IAP + entitlement 整合，文化特色鮮明

## 檔案結構

```
src/
├── lib/
│   └── revenuecat.ts      # RevenueCat SDK 初始化 + 購買 + 查詢 + 恢復
└── components/
    └── paywall.tsx        # Paywall Modal 元件（復古台味風格）
```

## 整合步驟

### 1. 安裝依賴

```bash
npm install @revenuecat/purchases-capacitor
npx cap sync
```

### 2. 修改 page.tsx

#### 初始化 RevenueCat

```typescript
import { initRevenueCat, checkGuardianEntitlement } from '@/lib/revenuecat'

useEffect(() => {
  soundRef.current = new ZYSoundEngine()
  initRevenueCat().catch(console.error)
}, [])
```

#### 替換 guardianUnlocked 判斷

原 code（line 916）：
```typescript
const guardianUnlocked = stats.totalMerit >= 50
```

改為：
```typescript
const [premiumOwned, setPremiumOwned] = useState(false)

useEffect(() => {
  checkGuardianEntitlement().then(setPremiumOwned)
}, [])

const guardianUnlocked = stats.totalMerit >= 50 || premiumOwned
```

#### 加入 Paywall 觸發

```typescript
import { PaywallModal } from '@/components/paywall'

const [paywallOpen, setPaywallOpen] = useState(false)

<PaywallModal
  open={paywallOpen}
  onClose={() => setPaywallOpen(false)}
  onPurchased={() => {
    checkGuardianEntitlement().then(setPremiumOwned)
  }}
/>
```

### 3. RevenueCat Dashboard 設定

1. 建立 Project「中元普渡」
2. 取得 iOS API Key（`appl_XXX`）和 Android API Key（`goog_XXX`）
3. 建立 Entitlement `premium_offering`
4. 設定 Product `guardian_unlock_pack`
5. 將 product 關聯到 entitlement

### 4. App Store Connect / Google Play Console

#### App Store Connect
- 建立 Non-Consumable IAP
- Product ID: `guardian_unlock_pack`
- 價格: NT$60
- 審核時設為「Submit with App Build」

#### Google Play Console
- 建立 In-app product（Non-consumable）
- Product ID: `guardian_unlock_pack`
- 價格: NT$60

## API Key 安全

`revenuecat.ts` 中的 API key 為佔位值。實際整合時：

- **選項 A（推薦）**：在 `.env.local` 中設定 `NEXT_PUBLIC_RC_IOS_KEY` 和 `NEXT_PUBLIC_RC_ANDROID_KEY`
- **選項 B**：在 Capacitor 的 native config 中設定

## 修改指南

| 想改什麼 | 改哪裡 |
|----------|--------|
| 價格 | App Store Connect / Google Play Console 中的 product 定價 |
| 商品名稱 | `revenuecat.ts` 的 `PRODUCT_ID` + RevenueCat Dashboard |
| Entitlement ID | `revenuecat.ts` 的 `ENTITLEMENT_ID` |
| Paywall 視覺 | `paywall.tsx` 中的 inline style |
| 解鎖內容清單 | `paywall.tsx` 中的 `PACK_ITEMS` 陣列 |
| 文案 | `paywall.tsx` 中的標題、說明文字 |
| API Key | `.env.local` 中的環境變數 |

## 驗證

- React 元件需在 Capacitor + RevenueCat SDK 環境中測試
- iOS: 建立 StoreKit Configuration file (.storekit) 在 Simulator 測試
- Android: 使用 Play Console test track
- 正式驗證需透過 TestFlight 真機測試
