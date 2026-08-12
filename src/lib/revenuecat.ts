'use client'

/**
 * RevenueCat Test Store 輔助函式（Web / purchases-js）
 *
 * 用途：中元普渡 Test Store 購買流程（瀏覽器端驗證用）
 * - 使用 @revenuecat/purchases-js（v1.52.0，≥1.15.0 支援 Test Store）
 * - Test Store API key 由使用者在 paywall 測試設定中自行輸入，
 *   只存於瀏覽器 localStorage，不會寫入 repo、不會被 log。
 * - appUserId 也持久化於 localStorage，讓重新載入後 entitlement 仍然可查。
 *
 * 狀態：PROTOTYPE → BROWSER TEST STORE 驗證中
 * 目標：BROWSER TEST STORE VERIFIED / CAPACITOR NATIVE NOT TESTED
 */

import { Purchases, ErrorCode } from '@revenuecat/purchases-js'

const KEY_STORAGE = 'zhongyuan-rc-test-key'
const USER_STORAGE = 'zhongyuan-rc-user-id'

export const ENTITLEMENT_ID = 'zhongyuan-festival Premium'
export const PRODUCT_ID = 'lifetime'
export const PACKAGE_ID = '$rc_lifetime'

/**
 * 測試入口旗標：只有 NEXT_PUBLIC_ENABLE_RC_TEST_STORE=true 才顯示 Test Store 測試入口。
 * production build 預設關閉；正式 Capacitor 版改用平台 SDK key 與原生購買流程。
 */
export const RC_TEST_STORE_ENABLED =
  typeof process !== 'undefined' && process.env.NEXT_PUBLIC_ENABLE_RC_TEST_STORE === 'true'

export type PurchaseOutcome =
  | { status: 'success'; message: string }
  | { status: 'cancel'; message: string }
  | { status: 'fail'; message: string }

export interface OfferingInfo {
  productId: string
  packageId: string
  title: string
  description: string
  formattedPrice: string
  currency: string
}

/* ---------------- 金鑰與使用者 ID 管理（都不進 repo / log） ---------------- */

export function getStoredApiKey(): string {
  if (typeof window === 'undefined') return ''
  return window.localStorage.getItem(KEY_STORAGE) ?? ''
}

export function storeApiKey(key: string): void {
  if (typeof window === 'undefined') return
  window.localStorage.setItem(KEY_STORAGE, key.trim())
}

export function clearStoredApiKey(): void {
  if (typeof window === 'undefined') return
  window.localStorage.removeItem(KEY_STORAGE)
}

function getOrCreateUserId(): string {
  if (typeof window === 'undefined') return 'anonymous-web-user'
  let uid = window.localStorage.getItem(USER_STORAGE)
  if (!uid) {
    uid = `zhongyuan-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
    window.localStorage.setItem(USER_STORAGE, uid)
  }
  return uid
}

/* ---------------- 初始化 ---------------- */

/**
 * 用 Test Store API key 初始化 SDK。
 * key 由使用者自行輸入（見 paywall 測試設定），此處不讀取、不 log、不 commit。
 */
export async function initRevenueCat(apiKey: string): Promise<boolean> {
  try {
    const uid = getOrCreateUserId()
    Purchases.configure({ apiKey: apiKey.trim(), appUserId: uid })
    return true
  } catch (e) {
    console.error('[revenuecat] 初始化失敗（API key 可能無效）', e instanceof Error ? e.message : e)
    return false
  }
}

/* ---------------- Offerings ---------------- */

/**
 * 讀取 Default Offering 中的大士爺降臨包（$rc_lifetime Package）。
 * 名稱與價格一律取自商店回傳，不硬編碼。
 */
export async function loadGuardianPack(): Promise<OfferingInfo | null> {
  try {
    const offerings = await Purchases.getSharedInstance().getOfferings()
    const current = offerings.current
    if (!current) {
      console.error('[revenuecat] getOfferings 回傳的 current 為 null（Offering 可能未設為 Default）')
      return null
    }
    const pkg =
      current.availablePackages.find(p => p.identifier === PACKAGE_ID) ??
      current.availablePackages.find(p => p.webBillingProduct.identifier === PRODUCT_ID) ??
      current.availablePackages.find(p => p.rcBillingProduct.identifier === PRODUCT_ID) ??
      null
    if (!pkg) {
      console.error(`[revenuecat] 找不到 product ${PRODUCT_ID}`)
      return null
    }
    const product = pkg.webBillingProduct ?? pkg.rcBillingProduct
    return {
      productId: product.identifier,
      packageId: pkg.identifier,
      title: product.title || product.displayName || product.identifier,
      description: product.description ?? '',
      formattedPrice: product.price?.formattedPrice ?? '',
      currency: product.price?.currency ?? '',
    }
  } catch (e) {
    console.error('[revenuecat] 載入 Offering 失敗', e instanceof Error ? e.message : e)
    return null
  }
}

/* ---------------- 購買（三路徑） ---------------- */

/**
 * 購買大士爺降臨包（$rc_lifetime Package）。
 * Test Store 會顯示 modal（成功／失敗／取消），SDK 依選擇 resolve 或 reject。
 * - 成功 → status: 'success'
 * - 取消 → ErrorCode.UserCancelledError (1) → status: 'cancel'
 * - 失敗 → 其他錯誤 → status: 'fail'
 */
export async function purchaseGuardianPack(): Promise<PurchaseOutcome> {
  try {
    const offerings = await Purchases.getSharedInstance().getOfferings()
    const current = offerings.current
    if (!current) return { status: 'fail', message: 'Offering 載入失敗（current 為 null）' }
    const pkg =
      current.availablePackages.find(p => p.identifier === PACKAGE_ID) ??
      current.availablePackages.find(p => p.webBillingProduct.identifier === PRODUCT_ID) ??
      current.availablePackages.find(p => p.rcBillingProduct.identifier === PRODUCT_ID)
    if (!pkg) return { status: 'fail', message: `找不到可購買商品（${PACKAGE_ID} / ${PRODUCT_ID}）` }

    const result = await Purchases.getSharedInstance().purchasePackage(pkg)
    const entitled = result.customerInfo.entitlements.active[ENTITLEMENT_ID] != null
    if (entitled) {
      return { status: 'success', message: `購買成功，${ENTITLEMENT_ID} 已生效，大士爺降臨！` }
    }
    // 交易完成但 entitlement 未生效 → 絕不可視為成功（避免權益未生效卻錯誤放行）
    return {
      status: 'fail',
      message: `交易已完成，但 ${ENTITLEMENT_ID} 未生效（請檢查 Dashboard 的 Entitlement 關聯），權益未解鎖`,
    }
  } catch (e) {
    const err = e as { errorCode?: number; message?: string }
    if (err.errorCode === ErrorCode.UserCancelledError || err.errorCode === 1) {
      return { status: 'cancel', message: '已取消購買，未解鎖任何內容' }
    }
    console.error('[revenuecat] 購買失敗', err.message ?? e)
    return { status: 'fail', message: `購買失敗：${err.message ?? '未知錯誤'}` }
  }
}

/* ---------------- Entitlement 檢查 ---------------- */

/**
 * 檢查 entitlement（zhongyuan-festival Premium）是否 active（重新載入後也用這個確認）。
 */
export async function checkPremiumEntitlement(): Promise<boolean> {
  try {
    const info = await Purchases.getSharedInstance().getCustomerInfo()
    return info.entitlements.active[ENTITLEMENT_ID] != null
  } catch (e) {
    console.error('[revenuecat] 查詢 entitlement 失敗', e instanceof Error ? e.message : e)
    return false
  }
}

/* ---------------- 除錯 ---------------- */

/** 清除本地測試狀態（金鑰 + 使用者 ID），方便重新測試 */
export function resetLocalTestState(): void {
  clearStoredApiKey()
  if (typeof window !== 'undefined') {
    window.localStorage.removeItem(USER_STORAGE)
  }
}
