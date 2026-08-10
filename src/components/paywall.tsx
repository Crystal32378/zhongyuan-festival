/**
 * Paywall Component — 大士爺降臨包
 *
 * 沿用遊戲的復古台味視覺風格：
 * - 深夜墨藍背景 + 暖橘燈籠 + 金黃招牌色
 * - 霓虹標題 + 噪點紋理 + 星空
 * - 燈籠搖晃動畫
 *
 * 使用方式：
 * 在 page.tsx 中加入：
 *
 *   import { PaywallModal } from '@/components/paywall'
 *
 *   const [paywallOpen, setPaywallOpen] = useState(false)
 *
 *   <PaywallModal open={paywallOpen} onClose={() => setPaywallOpen(false)} onPurchased={() => {}} />
 */

'use client'

import { useState, useEffect, useCallback } from 'react'

// === 載入 RevenueCat helper ===
// 實際使用時取消註解：
// import {
//   purchaseGuardianPack,
//   checkGuardianEntitlement,
//   restorePurchases,
// } from '@/lib/revenuecat'

interface PaywallModalProps {
  open: boolean
  onClose: () => void
  onPurchased?: () => void
}

// === 內容定義 ===

const PACK_ITEMS = [
  {
    emoji: '👺',
    name: '大士爺降臨',
    detail: '普渡場守護神現身祭壇，無需 50 功德累積',
  },
  {
    emoji: '🍗',
    name: '全雞上桌',
    detail: '祭品之首，誠意十足，好兄弟最愛的高級供品',
  },
  {
    emoji: '🦆',
    name: '鴨肉',
    detail: '油嫩鴨肉，高級供品，大士爺指定好物',
  },
  {
    emoji: '🥬',
    name: '素齋',
    detail: '齋食供養，功德加倍，慈悲普渡',
  },
] as const

// === 元件 ===

export function PaywallModal({ open, onClose, onPurchased }: PaywallModalProps) {
  const [owned, setOwned] = useState(false)
  const [purchasing, setPurchasing] = useState(false)
  const [restoring, setRestoring] = useState(false)
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' | '' }>({ msg: '', type: '' })

  useEffect(() => {
    if (!open) return
    // 實際使用時取消註解：
    // checkGuardianEntitlement().then(setOwned)
  }, [open])

  useEffect(() => {
    if (!toast.msg) return
    const t = setTimeout(() => setToast({ msg: '', type: '' }), 3000)
    return () => clearTimeout(t)
  }, [toast])

  const handlePurchase = useCallback(async () => {
    if (purchasing || owned) return
    setPurchasing(true)
    try {
      // const success = await purchaseGuardianPack()
      const success = true // demo
      if (success) {
        setOwned(true)
        setToast({ msg: '大士爺已降臨！普渡圓滿，功德無量 🎉', type: 'success' })
        onPurchased?.()
      } else {
        setToast({ msg: '購買未完成', type: 'error' })
      }
    } catch {
      setToast({ msg: '購買失敗，請稍後再試', type: 'error' })
    } finally {
      setPurchasing(false)
    }
  }, [purchasing, owned, onPurchased])

  const handleRestore = useCallback(async () => {
    if (restoring) return
    setRestoring(true)
    try {
      // const success = await restorePurchases()
      const success = false // demo
      if (success) {
        setOwned(true)
        setToast({ msg: '已恢復大士爺降臨包', type: 'success' })
        onPurchased?.()
      } else {
        setToast({ msg: '未找到可恢復的購買記錄', type: 'error' })
      }
    } catch {
      setToast({ msg: '恢復失敗，請稍後再試', type: 'error' })
    } finally {
      setRestoring(false)
    }
  }, [restoring, onPurchased])

  if (!open) return null

  return (
    <>
      <div onClick={onClose} style={{ position: 'fixed', inset: 0, zIndex: 50, background: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}>
        <div onClick={(e) => e.stopPropagation()} style={{ maxWidth: '440px', width: '100%', background: 'linear-gradient(to bottom, #1a1410 0%, #0d1117 100%)', border: '2px solid #d4a017', borderRadius: '16px', padding: '24px 20px', boxShadow: '0 8px 32px rgba(0,0,0,0.6)', position: 'relative', maxHeight: '90vh', overflowY: 'auto' }}>
          {['12px 12px 0 0', '0 12px 0 0', '0 0 12px 0', '12px 0 0 0'].map((pos, i) => (
            <span key={i} style={{ position: 'absolute', top: pos.includes('12px 12px') || pos.includes('0 12px') ? '8px' : 'auto', bottom: pos.includes('0 0') || pos.includes('12px 0') ? '8px' : 'auto', left: pos.includes('12px 12px') || pos.includes('12px 0') ? '8px' : 'auto', right: pos.includes('0 12px') || pos.includes('0 0') ? '8px' : 'auto', color: '#ff6b35', fontSize: '10px' }}>◆</span>
          ))}
          <div style={{ display: 'flex', justifyContent: 'center', gap: '12px', marginBottom: '8px' }}>
            {['普', '渡', '滿'].map((ch, i) => (
              <div key={i} className="animate-lantern-sway" style={{ animationDelay: `${i * 0.4}s`, transformOrigin: 'top center' }}>
                <div style={{ width: '20px', height: '4px', background: '#5c4a10', margin: '0 auto' }} />
                <div style={{ width: '28px', height: '36px', margin: '0 auto', borderRadius: '50%', background: 'linear-gradient(to bottom, #c41e3a 0%, #ff6b35 50%, #c41e3a 100%)', border: '1.5px solid #d4a017', boxShadow: 'inset 0 0 8px rgba(255,200,100,0.5), 0 0 12px rgba(255,107,53,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#f5e6c8', fontWeight: 900, fontSize: '9px' }}>{ch}</div>
                <div style={{ width: '1.5px', height: '8px', background: '#d4a017', margin: '0 auto' }} />
              </div>
            ))}
          </div>
          <div style={{ textAlign: 'center', marginBottom: '16px' }}>
            <div style={{ fontSize: '0.65rem', letterSpacing: '0.25em', color: '#a89878', marginBottom: '4px' }}>
              <span style={{ color: '#ff6b35' }}>◆</span> 農曆七月 · 限定供奉 <span style={{ color: '#ff6b35' }}>◆</span>
            </div>
            <h2 className="neon-text" style={{ fontSize: '1.4rem', fontWeight: 900, letterSpacing: '0.1em' }}>大士爺降臨包</h2>
          </div>
          <div style={{ textAlign: 'center', marginBottom: '16px' }}>
            <div style={{ fontSize: '4rem', lineHeight: 1, filter: 'drop-shadow(0 0 16px rgba(212,160,23,0.5))' }}>👺</div>
            <div style={{ fontSize: '0.85rem', color: '#d4a017', fontWeight: 700, marginTop: '4px' }}>大士爺</div>
            <div style={{ fontSize: '0.7rem', color: '#a89878' }}>普渡場守護神，需高級供品才會現身</div>
          </div>
          <div style={{ background: 'rgba(40,28,20,0.7)', border: '1px solid rgba(212,160,23,0.25)', borderRadius: '10px', padding: '12px 16px', marginBottom: '16px' }}>
            <div style={{ fontSize: '0.65rem', color: '#a89878', letterSpacing: '0.15em', textTransform: 'uppercase', textAlign: 'center', marginBottom: '8px' }}>── 永久解鎖內容 ──</div>
            {PACK_ITEMS.map((item, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '8px 0', borderBottom: i < PACK_ITEMS.length - 1 ? '1px solid rgba(212,160,23,0.1)' : 'none' }}>
                <span style={{ fontSize: '1.4rem', flexShrink: 0 }}>{item.emoji}</span>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 700, fontSize: '0.85rem', color: '#f5e6c8' }}>{item.name}</div>
                  <div style={{ fontSize: '0.7rem', color: '#a89878' }}>{item.detail}</div>
                </div>
                <span style={{ padding: '2px 6px', borderRadius: '3px', fontSize: '0.6rem', fontWeight: 600, whiteSpace: 'nowrap', background: 'rgba(212,160,23,0.15)', color: '#d4a017', border: '1px solid rgba(212,160,23,0.3)' }}>解鎖</span>
              </div>
            ))}
          </div>
          <div style={{ textAlign: 'center', marginBottom: '16px' }}>
            <div style={{ fontSize: '0.65rem', color: '#a89878' }}>一次購買 · 永久擁有</div>
            <div style={{ fontSize: '2rem', fontWeight: 900, color: '#d4a017', textShadow: '0 0 10px rgba(212,160,23,0.3)' }}>NT$60</div>
            <div style={{ fontSize: '0.6rem', color: '#a89878' }}>六六大順 · 應景吉利價</div>
          </div>
          {owned ? (
            <div style={{ width: '100%', padding: '14px', borderRadius: '10px', background: 'rgba(63,185,80,0.1)', border: '1px solid rgba(63,185,80,0.3)', color: '#3fb950', textAlign: 'center', fontWeight: 700, fontSize: '0.9rem' }}>✅ 大士爺已降臨你的祭壇</div>
          ) : (
            <button onClick={handlePurchase} disabled={purchasing} style={{ width: '100%', padding: '14px', borderRadius: '10px', border: 'none', background: purchasing ? 'rgba(100,100,100,0.3)' : 'linear-gradient(to bottom, #d4a017 0%, #8b6914 100%)', color: purchasing ? '#a89878' : '#1a1410', fontSize: '0.95rem', fontWeight: 800, letterSpacing: '0.05em', cursor: purchasing ? 'default' : 'pointer', boxShadow: purchasing ? 'none' : '0 4px 12px rgba(212,160,23,0.3)', transition: 'transform 0.15s' }}>{purchasing ? '連接商店中…' : '供奉 NT$60 解鎖大士爺'}</button>
          )}
          <button onClick={handleRestore} disabled={restoring} style={{ width: '100%', padding: '10px', marginTop: '8px', background: 'transparent', border: '1px solid rgba(212,160,23,0.25)', borderRadius: '8px', color: '#a89878', fontSize: '0.75rem', cursor: 'pointer' }}>{restoring ? '恢復中…' : '恢復購買'}</button>
          <button onClick={onClose} style={{ width: '100%', padding: '8px', marginTop: '8px', background: 'transparent', border: 'none', color: '#5c4a30', fontSize: '0.7rem', cursor: 'pointer' }}>稍後再說</button>
          <div style={{ textAlign: 'center', marginTop: '8px', fontSize: '0.6rem', color: '#5c4a30' }}>
            <p>購買後永久綁定你的帳號，換機可恢復</p>
          </div>
        </div>
      </div>
      {toast.msg && (
        <div style={{ position: 'fixed', bottom: '80px', left: '50%', transform: 'translateX(-50%)', background: '#1a1410', border: `1px solid ${toast.type === 'success' ? 'rgba(63,185,80,0.4)' : 'rgba(248,81,73,0.4)'}`, borderRadius: '8px', padding: '10px 16px', color: toast.type === 'success' ? '#3fb950' : '#f85149', fontSize: '0.8rem', zIndex: 100, pointerEvents: 'none', maxWidth: '90%', textAlign: 'center' }}>{toast.msg}</div>
      )}
    </>
  )
}
