'use client'

/**
 * 大士爺降臨包 Paywall（瀏覽器 Test Store 驗證版）
 *
 * - 商品名稱與價格一律從 RevenueCat getOfferings() 動態讀取，不硬編碼。
 * - Test Store API key 由使用者在「測試設定」輸入，只存 localStorage。
 * - 三條購買路徑：成功（解鎖）/ 取消（不解鎖、不當錯誤）/ 失敗（顯示錯誤、不解鎖）。
 */

import { useEffect, useState } from 'react'
import {
  ENTITLEMENT_ID,
  OfferingInfo,
  checkPremiumEntitlement,
  getStoredApiKey,
  initRevenueCat,
  loadGuardianPack,
  purchaseGuardianPack,
  resetLocalTestState,
  storeApiKey,
} from '@/lib/revenuecat'

interface PaywallProps {
  open: boolean
  onClose: () => void
  onUnlocked: () => void
}

type Phase =
  | 'key-input'        // 尚未輸入測試金鑰
  | 'loading'          // 載入 offering
  | 'ready'            // 顯示商店商品（名稱＋價格）
  | 'purchasing'       // 購買中（Test Store modal 顯示中）
  | 'result'           // 顯示結果
  | 'checking'         // 檢查 entitlement

interface ResultState {
  kind: 'success' | 'cancel' | 'fail'
  message: string
}

export default function Paywall({ open, onClose, onUnlocked }: PaywallProps) {
  const [phase, setPhase] = useState<Phase>('key-input')
  const [keyInput, setKeyInput] = useState('')
  const [offering, setOffering] = useState<OfferingInfo | null>(null)
  const [result, setResult] = useState<ResultState | null>(null)
  const [entitled, setEntitled] = useState<boolean | null>(null)
  const [error, setError] = useState('')

  // 開啟時：若有存 key → 初始化並載入 offering（無 key 時維持預設 key-input 狀態）
  useEffect(() => {
    if (!open) return
    const stored = getStoredApiKey()
    if (!stored) return
    void bootstrap(stored)
  }, [open])

  async function bootstrap(key: string) {
    setPhase('loading')
    setError('')
    const ok = await initRevenueCat(key)
    if (!ok) {
      setPhase('key-input')
      setError('初始化失敗，請確認金鑰以 test_ 開頭且有效')
      return
    }
    // 先查 entitlement（可能先前已購買）
    const hasEntitlement = await checkPremiumEntitlement()
    setEntitled(hasEntitlement)
    const info = await loadGuardianPack()
    if (!info) {
      setPhase('key-input')
      setError('Offering 載入失敗：請確認 Dashboard 的 Default Offering 含 $rc_lifetime Package')
      return
    }
    setOffering(info)
    setPhase('ready')
  }

  function handleSaveKey() {
    const key = keyInput.trim()
    if (!key) {
      setError('請貼上 RevenueCat Test Store API key（test_ 開頭）')
      return
    }
    storeApiKey(key)
    setKeyInput('')
    void bootstrap(key)
  }

  async function handlePurchase() {
    setPhase('purchasing')
    setResult(null)
    const outcome = await purchaseGuardianPack()
    if (outcome.status === 'success') {
      setResult({ kind: 'success', message: outcome.message })
      setEntitled(true)
      onUnlocked()
    } else if (outcome.status === 'cancel') {
      setResult({ kind: 'cancel', message: outcome.message })
    } else {
      setResult({ kind: 'fail', message: outcome.message })
    }
    setPhase('result')
  }

  async function handleRecheck() {
    setPhase('checking')
    const has = await checkPremiumEntitlement()
    setEntitled(has)
    if (has) onUnlocked()
    setResult({
      kind: has ? 'success' : 'fail',
      message: has
        ? `getCustomerInfo() 確認 ${ENTITLEMENT_ID} 為 active ✅`
        : `${ENTITLEMENT_ID} 目前不是 active`,
    })
    setPhase('result')
  }

  function handleResetKey() {
    resetLocalTestState()
    setKeyInput('')
    setOffering(null)
    setEntitled(null)
    setResult(null)
    setError('')
    setPhase('key-input')
  }

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="relative max-w-md w-full bg-gradient-to-b from-[#1a1410] to-[#0d1117] border-2 border-[#d4a017] rounded-2xl p-6 text-center shadow-2xl animate-fade-in-up max-h-[90vh] overflow-y-auto custom-scrollbar"
        onClick={e => e.stopPropagation()}
      >
        <div className="absolute top-2 left-2 text-[#ff6b35] text-xs">◆</div>
        <div className="absolute top-2 right-2 text-[#ff6b35] text-xs">◆</div>
        <div className="absolute bottom-2 left-2 text-[#ff6b35] text-xs">◆</div>
        <div className="absolute bottom-2 right-2 text-[#ff6b35] text-xs">◆</div>

        <div className="text-5xl mb-2">👺</div>
        <h2 className="text-2xl font-black text-[#d4a017] mb-1 tracking-wider neon-text-gold">
          大士爺降臨包
        </h2>
        <p className="text-xs text-[#a89878] mb-4">普渡場守護神 · 降臨你的祭壇</p>

        {/* ====== 測試設定（金鑰輸入）====== */}
        {phase === 'key-input' && (
          <div className="text-left">
            <div className="bg-[rgba(212,160,23,0.1)] border border-[rgba(212,160,23,0.3)] rounded-lg p-3 mb-3">
              <div className="text-xs font-bold text-[#d4a017] mb-1">🔧 測試設定</div>
              <p className="text-[11px] text-[#a89878] mb-2">
                貼上 RevenueCat <strong className="text-[#f5e6c8]">Test Store API key</strong>
                （test_ 開頭）。金鑰只存在此瀏覽器，不會上傳或寫入 repo。
              </p>
              <input
                type="password"
                value={keyInput}
                onChange={e => setKeyInput(e.target.value)}
                placeholder="test_xxxxxxxxxxxxxxxx"
                autoComplete="off"
                className="w-full rounded-lg bg-[rgba(0,0,0,0.4)] border border-[rgba(212,160,23,0.3)] px-3 py-2 text-sm text-[#f5e6c8] placeholder-[#5c4a30] focus:outline-none focus:border-[#d4a017]"
              />
              {error && <p className="text-[11px] text-[#ff6b35] mt-2">{error}</p>}
              <button
                onClick={handleSaveKey}
                className="mt-3 w-full py-2.5 rounded-lg bg-gradient-to-b from-[#d4a017] to-[#8b6914] text-[#1a1410] font-bold hover:brightness-110 active:scale-95 transition"
              >
                儲存並載入商店商品
              </button>
            </div>
          </div>
        )}

        {/* ====== 載入中 ====== */}
        {(phase === 'loading' || phase === 'checking' || phase === 'purchasing') && (
          <div className="py-8 text-[#a89878]">
            <div className="text-3xl mb-2 animate-pulse">
              {phase === 'purchasing' ? '🧧' : '🪔'}
            </div>
            <div className="text-sm">
              {phase === 'loading' && '正在向商店查詢商品…'}
              {phase === 'purchasing' && '等待 Test Store modal 操作…'}
              {phase === 'checking' && '正在向 RevenueCat 確認 entitlement…'}
            </div>
          </div>
        )}

        {/* ====== 商店商品（動態名稱＋價格）====== */}
        {phase === 'ready' && offering && (
          <div className="text-left">
            <div className="bg-[rgba(212,160,23,0.1)] border border-[rgba(212,160,23,0.3)] rounded-lg p-4 mb-3">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-sm font-bold text-[#f5e6c8]">{offering.title}</div>
                  <div className="text-[11px] text-[#a89878] mt-0.5">
                    {offering.description || `Product: ${offering.productId}`}
                  </div>
                </div>
                <div className="text-xl font-black text-[#d4a017]">{offering.formattedPrice}</div>
              </div>
              <div className="mt-2 text-[10px] text-[#5c4a30] border-t border-[rgba(212,160,23,0.15)] pt-2">
                商店回傳 · {offering.productId} · {offering.currency}
              </div>
            </div>

            {entitled && (
              <div className="bg-[rgba(63,185,80,0.1)] border border-[rgba(63,185,80,0.3)] rounded-lg p-3 mb-3 text-center">
                <div className="text-sm font-bold text-[#4ade80]">✅ {ENTITLEMENT_ID} 已 active</div>
                <div className="text-[11px] text-[#a89878]">大士爺已降臨，無需重複購買</div>
              </div>
            )}

            <button
              onClick={handlePurchase}
              disabled={entitled ?? false}
              className={`w-full py-3 rounded-lg font-black text-base transition ${
                entitled
                  ? 'bg-[rgba(100,100,100,0.3)] text-[#a89878] cursor-not-allowed'
                  : 'bg-gradient-to-b from-[#d4a017] to-[#8b6914] text-[#1a1410] hover:brightness-110 active:scale-95'
              }`}
            >
              {entitled ? '✅ 已擁有 · 無需重複購買' : `供奉 ${offering.formattedPrice} 解鎖大士爺`}
            </button>
            <div className="text-[10px] text-[#5c4a30] mt-2 text-center">
              一次購買 · 永久擁有 · 重新載入後仍有效
            </div>
            <div className="mt-3 flex gap-2">
              <button
                onClick={handleRecheck}
                className="flex-1 py-2 rounded-lg bg-[rgba(40,28,20,0.7)] border border-[rgba(212,160,23,0.25)] text-[#a89878] text-xs hover:text-[#f5e6c8] transition active:scale-95"
              >
                🔄 重新確認 entitlement
              </button>
              <button
                onClick={handleResetKey}
                className="flex-1 py-2 rounded-lg bg-[rgba(40,28,20,0.7)] border border-[rgba(212,160,23,0.25)] text-[#a89878] text-xs hover:text-[#ff6b35] transition active:scale-95"
              >
                🗑 清除測試設定
              </button>
            </div>
          </div>
        )}

        {/* ====== 結果 ====== */}
        {phase === 'result' && result && (
          <div className="text-left">
            <div
              className={`rounded-lg p-4 mb-3 border ${
                result.kind === 'success'
                  ? 'bg-[rgba(63,185,80,0.1)] border-[rgba(63,185,80,0.3)]'
                  : result.kind === 'cancel'
                    ? 'bg-[rgba(210,153,34,0.1)] border-[rgba(210,153,34,0.3)]'
                    : 'bg-[rgba(248,81,73,0.1)] border-[rgba(248,81,73,0.3)]'
              }`}
            >
              <div className="text-sm font-bold mb-1">
                {result.kind === 'success' && <span className="text-[#4ade80]">✅ 成功</span>}
                {result.kind === 'cancel' && <span className="text-[#d29922]">🚫 已取消</span>}
                {result.kind === 'fail' && <span className="text-[#f85149]">❌ 失敗</span>}
              </div>
              <div className="text-xs text-[#a89878] leading-relaxed">{result.message}</div>
            </div>
            {result.kind === 'cancel' && (
              <p className="text-[11px] text-[#a89878] mb-3 text-center">
                取消是正常路徑，不會解鎖任何內容，也不算錯誤。
              </p>
            )}
            <div className="flex gap-2">
              <button
                onClick={() => {
                  setResult(null)
                  if (offering) setPhase('ready')
                  else void bootstrap(getStoredApiKey())
                }}
                className="flex-1 py-2.5 rounded-lg bg-gradient-to-b from-[#d4a017] to-[#8b6914] text-[#1a1410] font-bold hover:brightness-110 active:scale-95 transition"
              >
                {result.kind === 'success' ? '完成' : '再試一次'}
              </button>
              <button
                onClick={onClose}
                className="flex-1 py-2.5 rounded-lg bg-[rgba(40,28,20,0.7)] border border-[rgba(212,160,23,0.25)] text-[#a89878] hover:text-[#f5e6c8] transition active:scale-95"
              >
                關閉
              </button>
            </div>
          </div>
        )}

        <button
          onClick={onClose}
          className="absolute top-3 right-3 w-8 h-8 rounded-full bg-[rgba(40,28,20,0.7)] border border-[rgba(212,160,23,0.25)] text-[#a89878] hover:text-[#ff6b35] transition text-sm"
          aria-label="關閉"
        >
          ✕
        </button>
      </div>
    </div>
  )
}
