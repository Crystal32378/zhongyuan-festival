/*
 * RevenueCat Integration — 中元普渡大士爺降臨包
 *
 * Product: guardian_unlock_pack (Non-consumable, NT$60)
 * Entitlement: premium_offering
 *
 * 整合步驟：
 * 1. npm install @revenuecat/purchases-capacitor
 * 2. npx cap sync
 * 3. 在 page.tsx 的 useEffect 中呼叫 initRevenueCat()
 * 4. 用 checkGuardianEntitlement() 替換 stats.totalMerit >= 50 判斷
 */

import { Purchases } from '@revenuecat/purchases-capacitor'
import { Capacitor } from '@capacitor/core'

// === Product & Entitlement IDs ===
// 這些 ID 需在 App Store Connect / Google Play Console + RevenueCat Dashboard 中建立

export const PRODUCT_ID = 'guardian_unlock_pack' as const
export const ENTITLEMENT_ID = 'premium_offering' as const

// === API Keys ===
// ⚠️ 不可寫入 repo。以下為佔位值，實際 key 從 RevenueCat Dashboard 取得。
// 建議放在 .env（Next.js build time 注入）或 Capacitor native config。

const RC_IOS_API_KEY = 'appl_X…XXXX'
const RC_ANDROID_API_KEY = 'goog_X…XXXX'

// === 初始化 ===
// 在 page.tsx 的 root useEffect 中呼叫一次

export async function initRevenueCat(): Promise<void> {
  try {
    const apiKey = Capacitor.getPlatform() === 'ios'
      ? RC_IOS_API_KEY
      : RC_ANDROID_API_KEY

    await Purchases.configure({ apiKey })

    // 啟動時檢查現有 entitlement
    const { customerInfo } = await Purchases.getCustomerInfo()
    const owned = customerInfo.entitlements.active[ENTITLEMENT_ID] != null
    if (owned) {
      console.log('[RevenueCat] 大士爺降臨包已啟用')
    }
  } catch (err) {
    console.error('[RevenueCat] 初始化失敗:', err)
  }
}

// === 購買 ===

export async function purchaseGuardianPack(): Promise<boolean> {
  try {
    const { offerings } = await Purchases.getOfferings()
    const pkg = offerings.current?.availablePackages.find(
      (p) => p.product.identifier === PRODUCT_ID
    )
    if (!pkg) {
      console.error('[RevenueCat] 找不到產品:', PRODUCT_ID)
      return false
    }

    const { customerInfo } = await Purchases.purchasePackage({ aPackage: pkg })
    const owned = customerInfo.entitlements.active[ENTITLEMENT_ID] != null
    return owned
  } catch (err: any) {
    // 使用者取消購買不是錯誤
    if (err?.code === 'PURCHASE_CANCELLED') {
      console.log('[RevenueCat] 使用者取消購買')
      return false
    }
    console.error('[RevenueCat] 購買失敗:', err)
    return false
  }
}

// === 查詢 Entitlement ===

export async function checkGuardianEntitlement(): Promise<boolean> {
  try {
    const { customerInfo } = await Purchases.getCustomerInfo()
    return customerInfo.entitlements.active[ENTITLEMENT_ID] != null
  } catch (err) {
    console.error('[RevenueCat] 查詢 entitlement 失敗:', err)
    return false
  }
}

// === 恢復購買 ===
// Apple App Store Guideline 3.1.1 要求非消耗型 IAP 必須提供此功能

export async function restorePurchases(): Promise<boolean> {
  try {
    const { customerInfo } = await Purchases.restorePurchases()
    const owned = customerInfo.entitlements.active[ENTITLEMENT_ID] != null
    return owned
  } catch (err) {
    console.error('[RevenueCat] 恢復購買失敗:', err)
    return false
  }
}
