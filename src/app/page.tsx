'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Paywall from '@/components/paywall'
import { checkPremiumEntitlement, getStoredApiKey, initRevenueCat, RC_TEST_STORE_ENABLED } from '@/lib/revenuecat'

/* =========================================================================
   資料常量
   ========================================================================= */

// 供品型別
interface OfferingType {
  id: string
  name: string
  emoji: string
  fillValue: number       // 飽足值
  likedBy: string[]       // 喜歡這個供品的好兄弟型別
  unlockMerit: number     // 解鎖所需功德
  desc: string
  category: '主食' | '零食' | '飲品' | '水果' | '三牲' | '金紙'
}

// 供品清單（18 種，按功德解鎖）
const OFFERINGS: OfferingType[] = [
  { id: 'rice', name: '白米', emoji: '🍚', fillValue: 3, likedBy: ['hungry-ghost', 'wandering-soul', 'ancestor'], unlockMerit: 0, desc: '主食品，普渡必備', category: '主食' },
  { id: 'noodle', name: '泡麵', emoji: '🍜', fillValue: 2, likedBy: ['hungry-ghost', 'wandering-soul'], unlockMerit: 0, desc: '速食麵，方便又香', category: '主食' },
  { id: 'canned', name: '罐頭', emoji: '🥫', fillValue: 2, likedBy: ['wandering-soul', 'wild-ghost'], unlockMerit: 0, desc: '五香肉醬罐頭', category: '主食' },
  { id: 'cookie', name: '餅乾', emoji: '🍪', fillValue: 1, likedBy: ['hungry-ghost', 'beautiful-ghost'], unlockMerit: 0, desc: '夾心餅乾，甜甜的', category: '零食' },
  { id: 'fruit', name: '蘋果', emoji: '🍎', fillValue: 2, likedBy: ['wandering-soul', 'beautiful-ghost', 'ancestor', 'guardian'], unlockMerit: 0, desc: '蘋果保平安', category: '水果' },
  { id: 'candy', name: '糖果', emoji: '🍬', fillValue: 1, likedBy: ['hungry-ghost', 'beautiful-ghost'], unlockMerit: 5, desc: '甜甜的，女鬼也愛', category: '零食' },
  { id: 'drink', name: '汽水', emoji: '🥤', fillValue: 1, likedBy: ['wandering-soul', 'beautiful-ghost'], unlockMerit: 5, desc: '蘋果西打，古早味', category: '飲品' },
  { id: 'tea', name: '冬瓜茶', emoji: '🧋', fillValue: 1, likedBy: ['beautiful-ghost', 'wandering-soul', 'ancestor'], unlockMerit: 5, desc: '古早味冬瓜茶，清涼退火', category: '飲品' },
  { id: 'banana', name: '香蕉', emoji: '🍌', fillValue: 2, likedBy: ['hungry-ghost', 'beautiful-ghost', 'guardian'], unlockMerit: 10, desc: '招好兄弟的甜果', category: '水果' },
  { id: 'longan', name: '龍眼', emoji: '🍇', fillValue: 2, likedBy: ['beautiful-ghost', 'ancestor', 'wandering-soul'], unlockMerit: 10, desc: '龍眼乾，拜拜常見', category: '水果' },
  { id: 'pineapple-cake', name: '鳳梨酥', emoji: '🥮', fillValue: 2, likedBy: ['beautiful-ghost', 'wandering-soul', 'ancestor'], unlockMerit: 10, desc: '台灣味伴手禮，香濃', category: '零食' },
  { id: 'wine', name: '米酒', emoji: '🍶', fillValue: 2, likedBy: ['wild-ghost', 'ancestor', 'guardian'], unlockMerit: 15, desc: '太白米酒，敬祖先', category: '飲品' },
  { id: 'mochi', name: '麻糬', emoji: '🍡', fillValue: 2, likedBy: ['beautiful-ghost', 'ancestor'], unlockMerit: 15, desc: '軟Q麻糬，討喜的甜點', category: '零食' },
  { id: 'fish', name: '鮮魚', emoji: '🐟', fillValue: 4, likedBy: ['wild-ghost', 'ancestor', 'guardian'], unlockMerit: 20, desc: '全魚上桌，年年有餘', category: '三牲' },
  { id: 'meat', name: '三層肉', emoji: '🥩', fillValue: 4, likedBy: ['hungry-ghost', 'wild-ghost', 'ancestor', 'guardian'], unlockMerit: 20, desc: '祭品之首，大滿足', category: '三牲' },
  { id: 'vegetarian', name: '素齋', emoji: '🥬', fillValue: 3, likedBy: ['wandering-soul', 'beautiful-ghost', 'guardian'], unlockMerit: 25, desc: '齋食供養，功德加倍', category: '三牲' },
  { id: 'duck', name: '鴨肉', emoji: '🦆', fillValue: 4, likedBy: ['wild-ghost', 'ancestor', 'guardian'], unlockMerit: 25, desc: '油嫩鴨肉，高級供品', category: '三牲' },
  { id: 'chicken', name: '全雞', emoji: '🍗', fillValue: 5, likedBy: ['wild-ghost', 'ancestor', 'guardian'], unlockMerit: 30, desc: '全雞上桌，誠意十足', category: '三牲' },
]

// 好兄弟型別
interface GhostType {
  id: string
  name: string
  emoji: string
  color: string
  speed: number          // 移動速度（秒）
  fillNeed: number       // 需要的飽足值
  meritReward: number    // 滿意離開給的功德
  rageOnLeave: number    // 生氣離開加的怨氣
  desc: string
  rarity: number         // 出現機率權重
}

// 好兄弟清單（5 種）
const GHOSTS: GhostType[] = [
  {
    id: 'hungry-ghost', name: '餓鬼', emoji: '👻', color: '#a8b5d6',
    speed: 1.2, fillNeed: 4, meritReward: 3, rageOnLeave: 2,
    desc: '肚子永遠填不滿，看見食物就撲過去', rarity: 5,
  },
  {
    id: 'wandering-soul', name: '孤魂', emoji: '🧑‍👻', color: '#d6c5a8',
    speed: 1.0, fillNeed: 3, meritReward: 5, rageOnLeave: 3,
    desc: '四處遊蕩的孤單亡魂，溫和地接受供品', rarity: 4,
  },
  {
    id: 'wild-ghost', name: '野鬼', emoji: '👹', color: '#d6a8a8',
    speed: 0.8, fillNeed: 6, meritReward: 8, rageOnLeave: 5,
    desc: '凶悍的野鬼，只吃肉類供品，沒得吃就搗亂', rarity: 3,
  },
  {
    id: 'beautiful-ghost', name: '美豔女鬼', emoji: '💃', color: '#e8a8c8',
    speed: 1.3, fillNeed: 3, meritReward: 9, rageOnLeave: 4,
    desc: '嬌豔的女鬼，偏愛精緻甜點與水果', rarity: 2,
  },
  {
    id: 'ancestor', name: '老祖先', emoji: '👴', color: '#c8d6a8',
    speed: 0.7, fillNeed: 5, meritReward: 10, rageOnLeave: 5,
    desc: '家族老祖先，只吃傳統三牲與米酒', rarity: 2,
  },
]

// 大士爺（特殊好兄弟，功德 50+ 解鎖）
const GUARDIAN_GHOST: GhostType = {
  id: 'guardian', name: '大士爺', emoji: '👺', color: '#d4a017',
  speed: 0.5, fillNeed: 10, meritReward: 20, rageOnLeave: 10,
  desc: '普渡場的守護神，需高級供品才會現身', rarity: 1,
}

// 擲筊結果
type DivinationResult = 'sheng' | 'xiao' | 'yin'
const DIVINATION_LABELS: Record<DivinationResult, { label: string; emoji: string; desc: string; color: string }> = {
  sheng: { label: '聖筊', emoji: '🟢', desc: '好兄弟笑著答應了', color: '#4ade80' },
  xiao: { label: '笑筊', emoji: '🟡', desc: '好兄弟笑而不答，再問一次吧', color: '#fbbf24' },
  yin: { label: '陰筊', emoji: '🔴', desc: '好兄弟搖頭拒絕了', color: '#ef4444' },
}

// 普渡祝詞
const BLESSINGS = [
  '普渡圓滿，功德無量',
  '好兄弟得飽，孤魂得超渡',
  '中元施食，普濟幽冥',
  '一炷清香，遍十方界',
  '金銀衣紙，化作福田',
  '慈悲普渡，孤魂超生',
]

/* =========================================================================
   型別
   ========================================================================= */

interface OfferingOnTable {
  id: number
  typeId: string
  x: number  // 桌上的位置 %
  y: number
}

interface VisitingGhost {
  id: number
  typeId: string
  state: 'arriving' | 'eating' | 'leaving-happy' | 'leaving-angry'
  fillLevel: number
  position: number  // 0-100 從底部走到桌前
  targetOfferingId: number | null
  leaveX: number
  mood: 'happy' | 'neutral' | 'angry'
}

interface IncenseStick {
  id: number
  progress: number  // 0-100，100 = 燒完
  lit: boolean
}

interface FloatingMerit {
  id: number
  x: number
  y: number
  text: string
  color: string
}

interface AshParticle {
  id: number
  x: number
  y: number
  ax: number
  ay: number
}

interface Stats {
  totalMerit: number
  todayMerit: number
  todayDate: string
  ghostsFed: number
  ghostsAngry: number
  jossBurned: number
  offeringsPlaced: Record<string, number>  // 供品圖鑑
  puDuCount: number  // 完成普渡次數
}

/* =========================================================================
   工具函式
   ========================================================================= */

const todayStr = () => {
  const d = new Date()
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`
}

const defaultStats: Stats = {
  totalMerit: 0,
  todayMerit: 0,
  todayDate: todayStr(),
  ghostsFed: 0,
  ghostsAngry: 0,
  jossBurned: 0,
  offeringsPlaced: {},
  puDuCount: 0,
}

const loadStats = (): Stats => {
  if (typeof window === 'undefined') return defaultStats
  try {
    const raw = localStorage.getItem('zhongyuan-stats')
    if (!raw) return defaultStats
    const parsed = JSON.parse(raw) as Stats
    if (parsed.todayDate !== todayStr()) {
      parsed.todayMerit = 0
      parsed.todayDate = todayStr()
    }
    return { ...defaultStats, ...parsed }
  } catch {
    return defaultStats
  }
}

const saveStats = (s: Stats) => {
  try {
    localStorage.setItem('zhongyuan-stats', JSON.stringify(s))
  } catch {}
}

const pickRandom = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)]

const weightedPick = (items: { id: string; rarity: number }[]): string => {
  const total = items.reduce((s, i) => s + i.rarity, 0)
  let r = Math.random() * total
  for (const item of items) {
    r -= item.rarity
    if (r <= 0) return item.id
  }
  return items[0].id
}

/* =========================================================================
   音效引擎
   ========================================================================= */

class ZYSoundEngine {
  private ctx: AudioContext | null = null
  private enabled = true

  setEnabled(v: boolean) { this.enabled = v }

  private ensureCtx() {
    if (typeof window === 'undefined') return null
    if (!this.ctx) {
      try { this.ctx = new (window.AudioContext || (window as any).webkitAudioContext)() } catch { return null }
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {})
    return this.ctx
  }

  // 供品上桌（碗盤聲）
  playPlace() {
    if (!this.enabled) return
    const ctx = this.ensureCtx()
    if (!ctx) return
    const t = ctx.currentTime
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.type = 'sine'
    o.frequency.setValueAtTime(800, t)
    o.frequency.exponentialRampToValueAtTime(400, t + 0.1)
    g.gain.setValueAtTime(0.2, t)
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.15)
    o.connect(g).connect(ctx.destination)
    o.start(t); o.stop(t + 0.18)
  }

  // 倒酒聲
  playPour() {
    if (!this.enabled) return
    const ctx = this.ensureCtx()
    if (!ctx) return
    const t = ctx.currentTime
    const bufferSize = Math.floor(ctx.sampleRate * 0.4)
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < bufferSize; i++) data[i] = (Math.random() * 2 - 1) * 0.3 * Math.sin(i / 100)
    const src = ctx.createBufferSource()
    src.buffer = buffer
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = 2000
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.4, t)
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.4)
    src.connect(filter).connect(g).connect(ctx.destination)
    src.start(t); src.stop(t + 0.4)
  }

  // 點香聲
  playIncense() {
    if (!this.enabled) return
    const ctx = this.ensureCtx()
    if (!ctx) return
    const t = ctx.currentTime
    // 火柴劃過
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.type = 'sawtooth'
    o.frequency.setValueAtTime(2000, t)
    o.frequency.exponentialRampToValueAtTime(600, t + 0.15)
    g.gain.setValueAtTime(0.15, t)
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.2)
    o.connect(g).connect(ctx.destination)
    o.start(t); o.stop(t + 0.22)
    // 點燃的滋聲
    setTimeout(() => {
      if (!this.ctx) return
      const t2 = this.ctx.currentTime
      const bs = Math.floor(this.ctx.sampleRate * 0.3)
      const buf = this.ctx.createBuffer(1, bs, this.ctx.sampleRate)
      const d = buf.getChannelData(0)
      for (let i = 0; i < bs; i++) d[i] = (Math.random() * 2 - 1) * 0.15
      const s = this.ctx.createBufferSource()
      s.buffer = buf
      const f = this.ctx.createBiquadFilter()
      f.type = 'highpass'
      f.frequency.value = 4000
      const gg = this.ctx.createGain()
      gg.gain.setValueAtTime(0.2, t2)
      gg.gain.exponentialRampToValueAtTime(0.001, t2 + 0.3)
      s.connect(f).connect(gg).connect(this.ctx.destination)
      s.start(t2); s.stop(t2 + 0.3)
    }, 200)
  }

  // 好兄弟吃供品（吞嚥聲）
  playEat() {
    if (!this.enabled) return
    const ctx = this.ensureCtx()
    if (!ctx) return
    const t = ctx.currentTime
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.type = 'sine'
    o.frequency.setValueAtTime(150, t)
    o.frequency.exponentialRampToValueAtTime(80, t + 0.15)
    g.gain.setValueAtTime(0.3, t)
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.2)
    o.connect(g).connect(ctx.destination)
    o.start(t); o.stop(t + 0.22)
  }

  // 好兄弟滿意離開（清脆叮一聲）
  playHappyLeave() {
    if (!this.enabled) return
    const ctx = this.ensureCtx()
    if (!ctx) return
    const t = ctx.currentTime
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.type = 'sine'
    o.frequency.setValueAtTime(880, t)
    o.frequency.setValueAtTime(1320, t + 0.1)
    g.gain.setValueAtTime(0.15, t)
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.4)
    o.connect(g).connect(ctx.destination)
    o.start(t); o.stop(t + 0.45)
  }

  // 好兄弟生氣（悶哼）
  playAngryLeave() {
    if (!this.enabled) return
    const ctx = this.ensureCtx()
    if (!ctx) return
    const t = ctx.currentTime
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.type = 'sawtooth'
    o.frequency.setValueAtTime(90, t)
    o.frequency.exponentialRampToValueAtTime(50, t + 0.3)
    g.gain.setValueAtTime(0.25, t)
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.35)
    o.connect(g).connect(ctx.destination)
    o.start(t); o.stop(t + 0.4)
  }

  // 燒紙錢（火焰轟聲）
  playFire() {
    if (!this.enabled) return
    const ctx = this.ensureCtx()
    if (!ctx) return
    const t = ctx.currentTime
    // 火焰噪音
    const bs = Math.floor(ctx.sampleRate * 1.2)
    const buf = ctx.createBuffer(1, bs, ctx.sampleRate)
    const d = buf.getChannelData(0)
    for (let i = 0; i < bs; i++) {
      d[i] = (Math.random() * 2 - 1) * (1 - i / bs) * 0.4
    }
    const src = ctx.createBufferSource()
    src.buffer = buf
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = 600
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.5, t)
    g.gain.exponentialRampToValueAtTime(0.001, t + 1.2)
    src.connect(filter).connect(g).connect(ctx.destination)
    src.start(t); src.stop(t + 1.2)
  }

  // 擲筊聲
  playDivination() {
    if (!this.enabled) return
    const ctx = this.ensureCtx()
    if (!ctx) return
    const t = ctx.currentTime
    // 兩個筊杯落地聲
    for (let i = 0; i < 2; i++) {
      const to = t + i * 0.15
      const o = ctx.createOscillator()
      const g = ctx.createGain()
      o.type = 'triangle'
      o.frequency.setValueAtTime(300, to)
      o.frequency.exponentialRampToValueAtTime(80, to + 0.1)
      g.gain.setValueAtTime(0.3, to)
      g.gain.exponentialRampToValueAtTime(0.001, to + 0.15)
      o.connect(g).connect(ctx.destination)
      o.start(to); o.stop(to + 0.18)
    }
  }

  // 普渡圓滿（鐘聲）
  playBell() {
    if (!this.enabled) return
    const ctx = this.ensureCtx()
    if (!ctx) return
    const t = ctx.currentTime
    const freqs = [523, 659, 784]  // C E G
    freqs.forEach((f, i) => {
      const o = ctx.createOscillator()
      const g = ctx.createGain()
      o.type = 'sine'
      o.frequency.setValueAtTime(f, t + i * 0.1)
      g.gain.setValueAtTime(0.2, t + i * 0.1)
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.1 + 1.5)
      o.connect(g).connect(ctx.destination)
      o.start(t + i * 0.1); o.stop(t + i * 0.1 + 1.6)
    })
  }
}

/* =========================================================================
   元件：燈籠
   ========================================================================= */

function Lantern({ delay = 0, scale = 1 }: { delay?: number; scale?: number }) {
  return (
    <div
      className="animate-lantern-sway"
      style={{ transform: `scale(${scale})`, transformOrigin: 'top center', animationDelay: `${delay}s` }}
    >
      {/* 吊繩 */}
      <div className="w-0.5 h-3 bg-[#5c4a10] mx-auto" />
      {/* 燈籠光暈 */}
      <div
        className="animate-lantern-glow rounded-full -mb-12 mx-auto"
        style={{
          width: '60px',
          height: '60px',
          background: 'radial-gradient(circle, rgba(255,107,53,0.6) 0%, rgba(212,160,23,0.3) 50%, transparent 80%)',
        }}
      />
      {/* 燈籠主體 */}
      <div
        className="relative mx-auto"
        style={{
          width: '38px',
          height: '48px',
          borderRadius: '50%',
          background: 'linear-gradient(to bottom, #c41e3a 0%, #ff6b35 50%, #c41e3a 100%)',
          boxShadow: 'inset 0 0 12px rgba(255,200,100,0.6), 0 0 16px rgba(255,107,53,0.5)',
          border: '2px solid #d4a017',
        }}
      >
        {/* 燈籠字 */}
        <div className="absolute inset-0 flex items-center justify-center text-[#f5e6c8] font-black text-sm">
          普
        </div>
        {/* 上下蓋 */}
        <div className="absolute -top-1 left-1/2 -translate-x-1/2 w-8 h-1.5 bg-[#5c4a10] rounded-sm" />
        <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-8 h-1.5 bg-[#5c4a10] rounded-sm" />
      </div>
      {/* 流蘇 */}
      <div className="w-0.5 h-4 bg-[#d4a017] mx-auto" />
      <div className="w-2 h-3 bg-[#c41e3a] rounded-b-full mx-auto" />
    </div>
  )
}

/* =========================================================================
   元件：月亮
   ========================================================================= */

function Moon() {
  return (
    <div className="relative">
      <div
        className="animate-moon-glow rounded-full"
        style={{
          width: '70px',
          height: '70px',
          background: 'radial-gradient(circle at 35% 35%, #f5e6c8 0%, #d4b896 80%, #a89878 100%)',
          borderRadius: '50%',
        }}
      >
        {/* 月球紋路 */}
        <div className="absolute top-3 left-4 w-3 h-3 rounded-full bg-[#a89878] opacity-40" />
        <div className="absolute top-8 left-2 w-2 h-2 rounded-full bg-[#a89878] opacity-40" />
        <div className="absolute bottom-3 right-3 w-4 h-4 rounded-full bg-[#a89878] opacity-30" />
      </div>
    </div>
  )
}

/* =========================================================================
   元件：普渡桌
   ========================================================================= */

function PuDuTable({
  offerings,
  onRemoveOffering,
  ghostEatingId,
}: {
  offerings: OfferingOnTable[]
  onRemoveOffering: (id: number) => void
  ghostEatingId: number | null
}) {
  return (
    <div className="relative" style={{ width: '100%', height: '160px' }}>
      {/* 桌面 */}
      <div
        className="absolute bottom-0 left-0 right-0 rounded-t-lg"
        style={{
          height: '90px',
          background: 'linear-gradient(to bottom, #8b4513 0%, #5c2e0a 100%)',
          borderTop: '4px solid #d4a017',
          boxShadow: '0 4px 16px rgba(0,0,0,0.6), inset 0 2px 4px rgba(212,160,23,0.3)',
        }}
      >
        {/* 桌布紋路 */}
        <div className="absolute inset-0 flex">
          {Array.from({ length: 10 }).map((_, i) => (
            <div key={i} className="flex-1 border-r border-[rgba(212,160,23,0.15)]" />
          ))}
        </div>
      </div>
      {/* 桌腳 */}
      <div className="absolute bottom-0 left-4 w-3 h-12 bg-[#5c2e0a] rounded-b" />
      <div className="absolute bottom-0 right-4 w-3 h-12 bg-[#5c2e0a] rounded-b" />
      {/* 桌面供品 */}
      {offerings.map((o) => {
        const type = OFFERINGS.find(t => t.id === o.typeId)!
        const isBeingEaten = ghostEatingId !== null
        return (
          <button
            key={o.id}
            onClick={() => onRemoveOffering(o.id)}
            className={`absolute animate-offering-place hover:scale-110 transition active:scale-95 ${isBeingEaten ? '' : ''}`}
            style={{
              left: `${o.x}%`,
              bottom: `${80 + o.y}px`,
              transform: 'translateX(-50%)',
              fontSize: '32px',
              filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.5))',
              zIndex: 5,
            }}
            title={`${type.name}（點擊收回）`}
          >
            {type.emoji}
          </button>
        )
      })}
    </div>
  )
}

/* =========================================================================
   元件：香爐
   ========================================================================= */

function IncenseBurner({
  sticks,
  onLightIncense,
}: {
  sticks: IncenseStick[]
  onLightIncense: () => void
}) {
  const litCount = sticks.filter(s => s.lit).length
  return (
    <div className="flex flex-col items-center" style={{ width: '70px' }}>
      {/* 香煙 */}
      {litCount > 0 && (
        <div className="relative" style={{ width: '40px', height: '80px' }}>
          {Array.from({ length: litCount * 2 }).map((_, i) => (
            <div
              key={i}
              className="animate-incense-smoke absolute rounded-full"
              style={{
                left: `${20 + (i % 3) * 8}px`,
                bottom: '60px',
                width: '16px',
                height: '16px',
                background: 'radial-gradient(circle, rgba(245,230,200,0.5) 0%, transparent 70%)',
                ['--sx' as any]: `${(i % 2 === 0 ? 1 : -1) * (10 + ((i * 5) % 15))}px`,
                animationDelay: `${i * 0.6}s`,
              }}
            />
          ))}
        </div>
      )}
      {/* 三支香 */}
      <div className="relative flex gap-1.5 mb-1" style={{ height: '70px' }}>
        {sticks.map((s) => (
          <div
            key={s.id}
            className="relative"
            style={{
              width: '2px',
              height: s.lit ? `${70 - (s.progress / 100) * 50}px` : '70px',
              background: s.lit ? 'linear-gradient(to top, #5c2e0a 0%, #8b4513 80%, #ff6b35 100%)' : '#3a2a1a',
              transition: 'height 1s linear',
            }}
          >
            {/* 香頭火光 */}
            {s.lit && (
              <div
                className="absolute -top-1 left-1/2 -translate-x-1/2 rounded-full"
                style={{
                  width: '6px',
                  height: '6px',
                  background: 'radial-gradient(circle, #ffd700 0%, #ff6b35 60%, transparent 100%)',
                  boxShadow: '0 0 8px #ff6b35',
                }}
              />
            )}
          </div>
        ))}
      </div>
      {/* 香爐本體 */}
      <button
        onClick={onLightIncense}
        disabled={litCount >= 3}
        className={`relative ${litCount < 3 ? 'hover:scale-105 active:scale-95' : ''} transition`}
        style={{ cursor: litCount < 3 ? 'pointer' : 'default' }}
        title={litCount < 3 ? '點擊插一支香' : '三支香已滿'}
      >
        <div
          style={{
            width: '50px',
            height: '24px',
            background: 'linear-gradient(to bottom, #d4a017 0%, #8b6914 60%, #5c4a10 100%)',
            borderRadius: '50% 50% 30% 30%',
            boxShadow: '0 2px 6px rgba(0,0,0,0.6), inset 0 2px 4px rgba(255,200,100,0.3)',
          }}
        />
        {/* 香灰 */}
        <div className="absolute top-1 left-1/2 -translate-x-1/2 w-8 h-1.5 bg-[#a89878] rounded-full opacity-60" />
      </button>
      <div className="text-[10px] text-[#a89878] mt-1">{litCount}/3</div>
    </div>
  )
}

/* =========================================================================
   元件：金爐（燒紙錢）
   ========================================================================= */

function JinLu({
  burning,
  ashes,
  onBurn,
  canBurn,
}: {
  burning: boolean
  ashes: AshParticle[]
  onBurn: () => void
  canBurn: boolean
}) {
  return (
    <div className="relative flex flex-col items-center" style={{ width: '80px' }}>
      {/* 紙灰飛舞 */}
      {ashes.map(a => (
        <div
          key={a.id}
          className="animate-ash absolute rounded-sm pointer-events-none z-20"
          style={{
            left: `${a.x}%`,
            top: `${a.y}%`,
            width: '4px',
            height: '6px',
            background: 'rgba(245,230,200,0.7)',
            ['--ax' as any]: `${a.ax}px`,
            ['--ay' as any]: `${a.ay}px`,
          }}
        />
      ))}
      {/* 金爐 */}
      <button
        onClick={onBurn}
        disabled={!canBurn || burning}
        className={`relative transition ${(canBurn && !burning) ? 'hover:scale-105 active:scale-95' : ''}`}
        style={{ cursor: (canBurn && !burning) ? 'pointer' : 'default' }}
        title={burning ? '燃燒中...' : canBurn ? '點擊燒一疊紙錢' : '需要功德才能燒紙錢'}
      >
        {/* 爐身 */}
        <div
          style={{
            width: '60px',
            height: '56px',
            background: 'linear-gradient(to bottom, #5c2e0a 0%, #3a1a05 100%)',
            borderRadius: '8px 8px 20% 20%',
            border: '2px solid #8b4513',
            boxShadow: '0 2px 8px rgba(0,0,0,0.6)',
            position: 'relative',
            overflow: 'hidden',
          }}
        >
          {/* 爐口裝飾 */}
          <div className="absolute top-0 left-0 right-0 h-2 bg-[#8b4513]" />
          {/* 通風孔 */}
          <div className="absolute top-3 left-2 w-1 h-1 bg-[#1a0a00] rounded-full" />
          <div className="absolute top-3 right-2 w-1 h-1 bg-[#1a0a00] rounded-full" />
          {/* 火焰 */}
          {burning && (
            <>
              <div
                className="animate-flame absolute bottom-0 left-1/2 -translate-x-1/2"
                style={{
                  width: '32px',
                  height: '40px',
                  background: 'radial-gradient(ellipse at bottom, #ffd700 0%, #ff6b35 40%, #c41e3a 80%, transparent 100%)',
                  borderRadius: '50% 50% 20% 20%',
                  filter: 'blur(1px)',
                }}
              />
              <div
                className="animate-flame absolute bottom-2 left-1/2 -translate-x-1/2"
                style={{
                  width: '20px',
                  height: '30px',
                  background: 'radial-gradient(ellipse at bottom, #ffff80 0%, #ffd700 50%, transparent 100%)',
                  borderRadius: '50% 50% 20% 20%',
                  animationDelay: '0.1s',
                }}
              />
            </>
          )}
          {/* 餘燼 */}
          {!burning && (
            <div className="absolute bottom-1 left-2 right-2 h-2 bg-gradient-to-t from-[#ff6b35] to-[#5c2e0a] rounded-full opacity-50" />
          )}
        </div>
        {/* 爐腳 */}
        <div className="absolute -bottom-1 left-1 w-2 h-2 bg-[#3a1a05] rounded-b" />
        <div className="absolute -bottom-1 right-1 w-2 h-2 bg-[#3a1a05] rounded-b" />
      </button>
      <div className="text-[10px] text-[#a89878] mt-1">金爐</div>
    </div>
  )
}

/* =========================================================================
   元件：好兄弟
   ========================================================================= */

function VisitingGhost({
  ghost,
  ghostType,
  targetOffering,
}: {
  ghost: VisitingGhost
  ghostType: GhostType
  targetOffering: OfferingOnTable | null
}) {
  const animClass =
    ghost.state === 'leaving-happy' ? 'animate-ghost-leave-happy'
    : ghost.state === 'leaving-angry' ? 'animate-ghost-leave-angry'
    : ghost.state === 'eating' ? 'animate-ghost-eat'
    : 'animate-ghost-hover'

  const moodEmoji = ghost.mood === 'happy' ? '😊' : ghost.mood === 'angry' ? '😠' : '😐'

  return (
    <div
      className={`absolute ${animClass} no-select`}
      style={{
        left: `${ghost.position}%`,
        bottom: '180px',
        transform: 'translateX(-50%)',
        transition: 'left 2s linear',
        zIndex: 10,
      }}
    >
      {/* 心情泡泡 */}
      <div className="absolute -top-6 left-1/2 -translate-x-1/2 text-lg whitespace-nowrap">
        {ghost.state === 'eating' && targetOffering ? '😋' : moodEmoji}
      </div>
      {/* 好兄弟本體 */}
      <div
        className="relative rounded-full flex items-center justify-center"
        style={{
          width: '44px',
          height: '52px',
          background: `radial-gradient(circle at 50% 35%, ${ghostType.color}cc 0%, ${ghostType.color}66 70%, transparent 100%)`,
          fontSize: '28px',
          filter: 'drop-shadow(0 0 8px rgba(168,181,214,0.5))',
        }}
      >
        {ghostType.emoji}
      </div>
      {/* 飽足進度 */}
      {ghost.state === 'eating' && (
        <div className="absolute -bottom-3 left-1/2 -translate-x-1/2 w-10 h-1 bg-[rgba(0,0,0,0.5)] rounded-full overflow-hidden">
          <div
            className="h-full bg-[#4ade80] transition-all duration-300"
            style={{ width: `${Math.min(100, (ghost.fillLevel / ghostType.fillNeed) * 100)}%` }}
          />
        </div>
      )}
    </div>
  )
}

/* =========================================================================
   主頁面
   ========================================================================= */

export default function Home() {
  // 供品狀態
  const [offerings, setOfferings] = useState<OfferingOnTable[]>([])
  const [selectedOfferingType, setSelectedOfferingType] = useState<string | null>(null)

  // 好兄弟
  const [ghosts, setGhosts] = useState<VisitingGhost[]>([])
  const ghostsRef = useRef<VisitingGhost[]>([])
  const offeringsRef = useRef<OfferingOnTable[]>([])

  // 香爐
  const [incenseSticks, setIncenseSticks] = useState<IncenseStick[]>([
    { id: 1, progress: 0, lit: false },
    { id: 2, progress: 0, lit: false },
    { id: 3, progress: 0, lit: false },
  ])
  const incenseRef = useRef(incenseSticks)

  // 金爐
  const [burning, setBurning] = useState(false)
  const [ashes, setAshes] = useState<AshParticle[]>([])

  // 浮動功德
  const [floatingMerits, setFloatingMerits] = useState<FloatingMerit[]>([])

  // 擲筊
  const [divinationResult, setDivinationResult] = useState<{ result: DivinationResult; ts: number } | null>(null)
  const [divinationAnim, setDivinationAnim] = useState(false)

  // 統計
  const [stats, setStats] = useState<Stats>(defaultStats)
  const [soundOn, setSoundOn] = useState(true)

  // UI
  const [blessingOpen, setBlessingOpen] = useState(false)
  const [puduSummary, setPuduSummary] = useState<{ fed: number; angry: number; merit: number; joss: number } | null>(null)
  const [showDex, setShowDex] = useState(false)
  const [paywallOpen, setPaywallOpen] = useState(false)
  const [premiumUnlocked, setPremiumUnlocked] = useState(false)
  const [todayGhostCount, setTodayGhostCount] = useState(0)

  // 星星粒子（mount 後才產生隨機值，避免 SSR hydration mismatch）
  const [stars, setStars] = useState<Array<{ width: string; height: string; left: string; top: string; opacity: number; animation: string; delay: string }>>([])
  const todayFedRef = useRef(0)
  const todayAngryRef = useRef(0)
  const todayJossRef = useRef(0)

  // refs
  const soundRef = useRef<ZYSoundEngine | null>(null)
  const idCounter = useRef(0)
  const tableRef = useRef<HTMLDivElement | null>(null)
  const incenseIntervalRef = useRef<NodeJS.Timeout | null>(null)
  const ghostSpawnIntervalRef = useRef<NodeJS.Timeout | null>(null)
  const incenseCompletedRef = useRef(false) // 追蹤本次三支香是否已完成（避免重置後誤觸發）
  const puDuCompletingRef = useRef(false)   // 普渡圓滿進行中，避免重複觸發
  const lockedOfferingsRef = useRef<Set<number>>(new Set()) // 已被好兄弟鎖定的供品 id，防止重複消費
  const eatingTimersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set())    // 進食中的 timers，供 reset/卸載時取消

  // 初始化
  useEffect(() => {
    soundRef.current = new ZYSoundEngine()
  }, [])

  // 卸載時取消所有進食 timers，避免舊事件在元件已卸載後繼續執行
  useEffect(() => {
    return () => {
      eatingTimersRef.current.forEach((id) => clearTimeout(id))
      eatingTimersRef.current.clear()
    }
  }, [])

  useEffect(() => {
    soundRef.current?.setEnabled(soundOn)
  }, [soundOn])

  // 同步 refs（避免在 render 階段直接寫 ref）
  useEffect(() => {
    ghostsRef.current = ghosts
  }, [ghosts])
  useEffect(() => {
    offeringsRef.current = offerings
  }, [offerings])
  useEffect(() => {
    incenseRef.current = incenseSticks
  }, [incenseSticks])

  // 載入統計
  useEffect(() => {
    const loaded = loadStats()
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setStats((prev) => (prev.totalMerit === loaded.totalMerit ? prev : loaded))
  }, [])

  // 生成星星粒子（僅 client：SSR 與首次 render 皆為空陣列，避免 hydration mismatch）
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setStars(
      Array.from({ length: 30 }).map(() => ({
        width: Math.random() > 0.7 ? '2px' : '1px',
        height: Math.random() > 0.7 ? '2px' : '1px',
        left: `${Math.random() * 100}%`,
        top: `${Math.random() * 50}%`,
        opacity: 0.3 + Math.random() * 0.5,
        animation: `neon-flicker ${2 + Math.random() * 3}s ease-in-out infinite`,
        delay: `${Math.random() * 3}s`,
      })),
    )
  }, [])

  // 啟動時：若測試旗標開啟且已存 Test Store key → 初始化並確認 entitlement（重新載入後仍有效）
  useEffect(() => {
    if (!RC_TEST_STORE_ENABLED) return
    const stored = getStoredApiKey()
    if (!stored) return
    let cancelled = false
    void (async () => {
      const ok = await initRevenueCat(stored)
      if (!ok || cancelled) return
      const has = await checkPremiumEntitlement()
      if (!cancelled && has) setPremiumUnlocked(true)
    })()
    return () => {
      cancelled = true
    }
  }, [])

  // 計算解鎖的供品
  const unlockedOfferings = useMemo(
    () => OFFERINGS.filter(o => stats.totalMerit >= o.unlockMerit),
    [stats.totalMerit]
  )

  // 是否能燒紙錢（需功德 ≥ 10）
  const canBurn = stats.totalMerit >= 10

  // 大士爺是否解鎖（功德 50 或 IAP 購買）
  const guardianUnlocked = stats.totalMerit >= 50 || premiumUnlocked

  /* ============ 點香 ============ */
  const handleLightIncense = useCallback(() => {
    // 用同步 ref 原子地選取可點燃的香，避免快速連點選中同一支。
    const available = incenseRef.current.find(s => !s.lit && s.progress < 100)
    if (!available) return

    const next = incenseRef.current.map(s =>
      s.id === available.id ? { ...s, lit: true, progress: 0 } : s
    )
    incenseRef.current = next
    setIncenseSticks(next)
    soundRef.current?.playIncense()
  }, [])

  /* ============ 普渡圓滿儀式（提前宣告，供下方香爐 effect 使用）============ */
  const triggerPuDuComplete = useCallback(() => {
    // 防重複觸發
    if (puDuCompletingRef.current) return
    puDuCompletingRef.current = true

    if (soundRef.current) soundRef.current.playBell()
    // 所有好兄弟滿意離開
    setGhosts(prev => prev.map(g => ({
      ...g,
      state: g.state === 'eating' || g.state === 'arriving' ? 'leaving-happy' as const : g.state,
      mood: 'happy' as const,
    })))
    setTimeout(() => setGhosts([]), 2000)

    // 結算
    const meritGained = 15 + todayFedRef.current * 2
    setStats(prev => {
      const next: Stats = {
        ...prev,
        totalMerit: prev.totalMerit + meritGained,
        todayMerit: prev.todayMerit + meritGained,
        todayDate: todayStr(),
        puDuCount: prev.puDuCount + 1,
      }
      saveStats(next)
      return next
    })

    setPuduSummary({
      fed: todayFedRef.current,
      angry: todayAngryRef.current,
      merit: meritGained,
      joss: todayJossRef.current,
    })
    setBlessingOpen(true)

    // 重置香爐 + 完成標記
    incenseCompletedRef.current = false
    setIncenseSticks([
      { id: 1, progress: 0, lit: false },
      { id: 2, progress: 0, lit: false },
      { id: 3, progress: 0, lit: false },
    ])
    // 重置今日計數
    todayFedRef.current = 0
    todayAngryRef.current = 0
    todayJossRef.current = 0
    // 解除普渡進行中標記
    setTimeout(() => { puDuCompletingRef.current = false }, 3000)
  }, [])

  // 香燃燒倒數
  useEffect(() => {
    if (incenseIntervalRef.current) clearInterval(incenseIntervalRef.current)
    incenseIntervalRef.current = setInterval(() => {
      setIncenseSticks(prev => {
        const anyLit = prev.some(s => s.lit && s.progress < 100)
        if (!anyLit) return prev
        const next = prev.map(s => {
          if (s.lit && s.progress < 100) {
            const newProgress = s.progress + 1.5
            if (newProgress >= 100) {
              return { ...s, progress: 100, lit: false }
            }
            return { ...s, progress: newProgress }
          }
          return s
        })
        // 只有「本次有點燃過且全部燒盡」且「尚未完成過」才觸發普渡圓滿
        // 避免重置後（progress 全 0）誤觸發
        const allBurnedOut = incenseCompletedRef.current === false
          && prev.some(s => s.lit)
          && !next.some(s => s.lit)
          && next.every(s => s.progress >= 100)
        if (allBurnedOut) {
          incenseCompletedRef.current = true
          setTimeout(() => triggerPuDuComplete(), 800)
        }
        return next
      })
    }, 1000)
    return () => {
      if (incenseIntervalRef.current) clearInterval(incenseIntervalRef.current)
    }
  }, [triggerPuDuComplete])

  /* ============ 燒紙錢 ============ */
  const handleBurn = useCallback(() => {
    if (!canBurn || burning) return
    setBurning(true)
    if (soundRef.current) soundRef.current.playFire()

    // 產生紙灰
    const newAshes: AshParticle[] = []
    for (let i = 0; i < 12; i++) {
      const id = ++idCounter.current
      newAshes.push({
        id,
        x: 30 + Math.random() * 40,
        y: 50 + Math.random() * 20,
        ax: (Math.random() - 0.5) * 120,
        ay: -150 - Math.random() * 100,
      })
    }
    setAshes(prev => [...prev, ...newAshes])

    // 燒 2 秒後
    setTimeout(() => {
      setAshes(prev => prev.filter(a => !newAshes.some(na => na.id === a.id)))
    }, 3000)

    // 2 秒後熄滅
    setTimeout(() => {
      setBurning(false)
      // +功德
      const meritGained = 5
      const meritId = ++idCounter.current
      setFloatingMerits(prev => [...prev, {
        id: meritId,
        x: 85,
        y: 40,
        text: `+${meritGained} 功德`,
        color: '#d4a017',
      }])
      setTimeout(() => {
        setFloatingMerits(prev => prev.filter(m => m.id !== meritId))
      }, 1500)

      todayJossRef.current += 1
      setStats(prev => {
        const next: Stats = {
          ...prev,
          totalMerit: prev.totalMerit + meritGained,
          todayMerit: prev.todayMerit + meritGained,
          todayDate: todayStr(),
          jossBurned: prev.jossBurned + 1,
        }
        saveStats(next)
        return next
      })
    }, 2000)
  }, [canBurn, burning])

  /* ============ 供品上桌 ============ */
  const handlePlaceOffering = useCallback((typeId: string, x?: number, y?: number) => {
    const type = OFFERINGS.find(t => t.id === typeId)
    if (!type) return
    // 限制桌上最多 12 個供品
    setOfferings(prev => {
      if (prev.length >= 12) return prev
      const id = ++idCounter.current
      const newX = x ?? 15 + Math.random() * 70
      const newY = y ?? Math.random() * 20
      if (soundRef.current) {
        if (type.category === '飲品') soundRef.current.playPour()
        else soundRef.current.playPlace()
      }
      // 記錄到圖鑑
      setStats(prev => {
        const next: Stats = {
          ...prev,
          offeringsPlaced: {
            ...prev.offeringsPlaced,
            [typeId]: (prev.offeringsPlaced[typeId] || 0) + 1,
          },
        }
        saveStats(next)
        return next
      })
      return [...prev, { id, typeId, x: newX, y: newY }]
    })
  }, [])

  const handleRemoveOffering = useCallback((id: number) => {
    // 清除鎖定，讓正在吃這個供品的好兄弟在 timeout 時知道供品已不存在
    lockedOfferingsRef.current.delete(id)
    setOfferings(prev => prev.filter(o => o.id !== id))
  }, [])

  // 點擊桌面放供品
  const handleTableClick = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (!selectedOfferingType) return
    const rect = e.currentTarget.getBoundingClientRect()
    const x = ((e.clientX - rect.left) / rect.width) * 100
    const y = 0  // 都放在桌面頂部
    handlePlaceOffering(selectedOfferingType, x, y)
    setSelectedOfferingType(null)
  }, [selectedOfferingType, handlePlaceOffering])

  /* ============ 好兄弟生成 AI ============ */
  useEffect(() => {
    if (ghostSpawnIntervalRef.current) clearInterval(ghostSpawnIntervalRef.current)
    ghostSpawnIntervalRef.current = setInterval(() => {
      // 桌上要有供品才會來
      if (offeringsRef.current.length === 0) return
      // 最多 4 個同時
      if (ghostsRef.current.filter(g => g.state === 'arriving' || g.state === 'eating').length >= 4) return
      // 隨機決定好兄弟型別
      const availableGhosts = guardianUnlocked ? [...GHOSTS, GUARDIAN_GHOST] : GHOSTS
      const typeId = weightedPick(availableGhosts.map(g => ({ id: g.id, rarity: g.rarity })))
      const id = ++idCounter.current
      const startPos = Math.random() > 0.5 ? 5 : 95
      const newGhost: VisitingGhost = {
        id,
        typeId,
        state: 'arriving',
        fillLevel: 0,
        position: startPos,
        targetOfferingId: null,
        leaveX: startPos > 50 ? 100 : 0,
        mood: 'neutral',
      }
      setGhosts(prev => [...prev, newGhost])
    }, 9000 + Math.random() * 6000)  // 9-15 秒來一個
    return () => {
      if (ghostSpawnIntervalRef.current) clearInterval(ghostSpawnIntervalRef.current)
    }
  }, [guardianUnlocked])

  /* ============ 好兄弟行為 AI ============ */
  // 所有邏輯在 updater 外用 refs 處理，避免在 state updater 內做副作用
  useEffect(() => {
    const interval = setInterval(() => {
      const currentGhosts = ghostsRef.current
      const next: VisitingGhost[] = []
      const locksToApply: number[] = []      // 待鎖定的供品 id（updater 外執行）
      const eatSoundsToPlay: boolean[] = []   // 待播放的吃聲
      // 同一輪內即時保留選中的供品，避免多隻鬼在 locksToApply 套用前選到同一份。
      const reservedOfferingIds = new Set(lockedOfferingsRef.current)

      for (const g of currentGhosts) {
        const ghostType = (g.typeId === 'guardian' ? GUARDIAN_GHOST : GHOSTS.find(gt => gt.id === g.typeId))
        if (!ghostType) continue

        if (g.state === 'arriving') {
          // 走到桌前中央位置
          const newPos = g.position + (50 - g.position) * 0.3 * ghostType.speed
          const closeEnough = Math.abs(newPos - 50) < 5
          if (closeEnough) {
            // 找喜歡的供品（排除已被其他好兄弟鎖定的，避免重複消費）
            const liked = offeringsRef.current.filter(o => {
              if (reservedOfferingIds.has(o.id)) return false
              const t = OFFERINGS.find(ot => ot.id === o.typeId)
              return t && t.likedBy.includes(g.typeId)
            })
            if (liked.length > 0) {
              // 選一個吃，記錄待鎖定（在 updater 外執行）
              const target = pickRandom(liked)
              reservedOfferingIds.add(target.id)
              locksToApply.push(target.id)
              eatSoundsToPlay.push(true)
              next.push({ ...g, position: 50, state: 'eating', targetOfferingId: target.id, mood: 'happy' })

              // 1.5 秒後吃掉（timer 存入 eatingTimersRef 供 reset/卸載取消）
              const eatTimer = setTimeout(() => {
                eatingTimersRef.current.delete(eatTimer)
                // 檢查供品是否仍存在（玩家可能在期間移除）
                const offeringStillExists = offeringsRef.current.find(o => o.id === target.id)
                if (!offeringStillExists) {
                  // 供品已被玩家移除，鬼沒吃到，清空目標但不獲得飽足/功德
                  setGhosts(prevG => prevG.map(gg =>
                    gg.id === g.id ? { ...gg, targetOfferingId: null } : gg
                  ))
                  lockedOfferingsRef.current.delete(target.id)
                  return
                }
                // 供品存在，吃掉它
                setOfferings(prevO => prevO.filter(o => o.id !== target.id))
                lockedOfferingsRef.current.delete(target.id)
                setGhosts(prevG => prevG.map(gg => {
                  if (gg.id !== g.id) return gg
                  const newFill = gg.fillLevel + (OFFERINGS.find(t => t.id === target.typeId)?.fillValue || 1)
                  if (newFill >= ghostType.fillNeed) {
                    // 吃飽滿意離開
                    if (soundRef.current) soundRef.current.playHappyLeave()
                    todayFedRef.current += 1
                    setTodayGhostCount(c => c + 1)
                    const meritId = ++idCounter.current
                    setFloatingMerits(prevM => [...prevM, {
                      id: meritId,
                      x: 50,
                      y: 60,
                      text: `+${ghostType.meritReward} 功德`,
                      color: '#4ade80',
                    }])
                    setTimeout(() => setFloatingMerits(prevM => prevM.filter(m => m.id !== meritId)), 1500)
                    setStats(prevS => {
                      const nextS: Stats = {
                        ...prevS,
                        totalMerit: prevS.totalMerit + ghostType.meritReward,
                        todayMerit: prevS.todayMerit + ghostType.meritReward,
                        todayDate: todayStr(),
                        ghostsFed: prevS.ghostsFed + 1,
                      }
                      saveStats(nextS)
                      return nextS
                    })
                    return { ...gg, fillLevel: newFill, state: 'leaving-happy' as const, mood: 'happy' as const, leaveX: 50 + (Math.random() > 0.5 ? 50 : -50) }
                  }
                  return { ...gg, fillLevel: newFill, targetOfferingId: null }
                }))
              }, 1500)
              eatingTimersRef.current.add(eatTimer)
            } else {
              // 沒有喜歡的，生氣
              if (soundRef.current) soundRef.current.playAngryLeave()
              todayAngryRef.current += 1
              setStats(prevS => {
                const nextS: Stats = {
                  ...prevS,
                  ghostsAngry: prevS.ghostsAngry + 1,
                }
                saveStats(nextS)
                return nextS
              })
              next.push({ ...g, state: 'leaving-angry' as const, mood: 'angry' as const })
            }
          } else {
            next.push({ ...g, position: newPos })
          }
        } else if (g.state === 'eating') {
          // 等待 setTimeout 處理，這裡不動
          next.push(g)
        } else if (g.state === 'leaving-happy' || g.state === 'leaving-angry') {
          // 保留讓動畫播完（leavingCount effect 會清理）
          next.push(g)
        }
      }

      // 副作用在 updater 外執行
      locksToApply.forEach(id => lockedOfferingsRef.current.add(id))
      if (eatSoundsToPlay.length > 0 && soundRef.current) {
        soundRef.current.playEat()
      }

      setGhosts(next)
    }, 1500)

    return () => {
      clearInterval(interval)
    }
  }, [])

  // 移除完成離開動畫的好兄弟（leaving 狀態的超過 2.5 秒後清除）
  const leavingCount = useMemo(
    () => ghosts.filter(g => g.state === 'leaving-happy' || g.state === 'leaving-angry').length,
    [ghosts]
  )
  useEffect(() => {
    if (leavingCount === 0) return
    const t = setTimeout(() => {
      setGhosts(prev => prev.filter(g => g.state !== 'leaving-happy' && g.state !== 'leaving-angry'))
    }, 2500)
    return () => clearTimeout(t)
  }, [leavingCount])

  /* ============ 擲筊 ============ */
  const handleDivination = useCallback(() => {
    setDivinationAnim(true)
    if (soundRef.current) soundRef.current.playDivination()
    setTimeout(() => {
      const r = Math.random()
      const result: DivinationResult = r < 0.5 ? 'sheng' : r < 0.8 ? 'xiao' : 'yin'
      setDivinationResult({ result, ts: Date.now() })
      setDivinationAnim(false)
    }, 1000)
  }, [])

  /* ============ 重置祭壇 ============ */
  const handleReset = useCallback(() => {
    // 取消所有等待中的進食 timers，避免舊事件在重設後繼續執行
    eatingTimersRef.current.forEach((id) => clearTimeout(id))
    eatingTimersRef.current.clear()
    // 清除供品鎖定
    lockedOfferingsRef.current.clear()
    // 重置普渡完成標記
    incenseCompletedRef.current = false
    puDuCompletingRef.current = false

    setOfferings([])
    setGhosts([])
    setAshes([])
    setFloatingMerits([])
    setIncenseSticks([
      { id: 1, progress: 0, lit: false },
      { id: 2, progress: 0, lit: false },
      { id: 3, progress: 0, lit: false },
    ])
    todayFedRef.current = 0
    todayAngryRef.current = 0
    todayJossRef.current = 0
  }, [])

  // 圖鑑統計
  const dexStats = useMemo(() => {
    return OFFERINGS.map(o => ({
      ...o,
      count: stats.offeringsPlaced[o.id] || 0,
      unlocked: stats.totalMerit >= o.unlockMerit,
    }))
  }, [stats])

  const litIncenseCount = incenseSticks.filter(s => s.lit).length
  const allIncenseOut = incenseSticks.every(s => !s.lit && s.progress >= 100)

  return (
    <main className="relative min-h-screen flex flex-col overflow-x-hidden">
      {/* 夜空背景 */}
      <div
        className="fixed inset-0 pointer-events-none z-0"
        style={{
          background: 'linear-gradient(to bottom, #0a0f1a 0%, #0d1117 40%, #1a1410 100%)',
        }}
      />
      {/* 星星 */}
      <div className="fixed inset-0 pointer-events-none z-0 opacity-60">
        {stars.map((s, i) => (
          <div
            key={i}
            className="absolute rounded-full bg-[#f5e6c8]"
            style={{
              width: s.width,
              height: s.height,
              left: s.left,
              top: s.top,
              opacity: s.opacity,
              animation: s.animation,
              animationDelay: s.delay,
            }}
          />
        ))}
      </div>
      {/* 噪點 */}
      <div
        className="fixed inset-0 pointer-events-none z-0"
        style={{
          opacity: 0.04,
          backgroundImage: "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")",
        }}
      />

      <div className="relative z-10 w-full max-w-2xl mx-auto px-4 py-5 flex-1 flex flex-col">
        {/* ====== 頂部：月亮 + 燈籠 + 標題 ====== */}
        <header className="relative mb-4 animate-fade-in-up">
          {/* 燈籠與月亮（絕對定位） */}
          <div className="absolute -top-2 left-0 right-0 flex justify-between items-start px-2 pointer-events-none">
            <div className="flex gap-3">
              <Lantern delay={0} scale={0.9} />
              <Lantern delay={0.5} scale={0.7} />
            </div>
            <Moon />
            <div className="flex gap-3">
              <Lantern delay={0.3} scale={0.7} />
              <Lantern delay={0.8} scale={0.9} />
            </div>
          </div>
          {/* 標題（中間，下方） */}
          <div className="text-center pt-16">
            <div className="flex items-center justify-center gap-2 mb-1.5">
              <span className="text-[#ff6b35]" style={{ textShadow: '0 0 8px rgba(255,107,53,0.6)' }}>◆</span>
              <span className="text-xs tracking-[0.3em] text-[#a89878]">農曆七月 · 線上祭壇</span>
              <span className="text-[#ff6b35]" style={{ textShadow: '0 0 8px rgba(255,107,53,0.6)' }}>◆</span>
            </div>
            <h1 className="animate-neon-flicker text-3xl sm:text-4xl font-black tracking-[0.15em] neon-text">
              中元普渡線上祭壇
            </h1>
            <p className="mt-2 text-sm text-[#a89878]">
              擺供品 · 點香 · 燒紙錢 · 招待好兄弟，累積功德超渡孤魂
            </p>
          </div>
        </header>

        {/* ====== 功德值 ====== */}
        <section className="mb-3 grid grid-cols-4 gap-2 animate-fade-in-up" style={{ animationDelay: '0.1s' }}>
          <div className="bg-[rgba(40,28,20,0.7)] border border-[rgba(212,160,23,0.25)] rounded-lg p-2 text-center">
            <div className="text-[9px] text-[#a89878] tracking-wider">今日功德</div>
            <div className="text-xl font-black text-[#d4a017] leading-tight">{stats.todayMerit}</div>
          </div>
          <div className="bg-[rgba(40,28,20,0.7)] border border-[rgba(212,160,23,0.25)] rounded-lg p-2 text-center">
            <div className="text-[9px] text-[#a89878] tracking-wider">累計功德</div>
            <div className="text-xl font-black text-[#d4a017] leading-tight">{stats.totalMerit}</div>
          </div>
          <div className="bg-[rgba(40,28,20,0.7)] border border-[rgba(212,160,23,0.25)] rounded-lg p-2 text-center">
            <div className="text-[9px] text-[#a89878] tracking-wider">招待好兄弟</div>
            <div className="text-xl font-black text-[#4ade80] leading-tight">{stats.ghostsFed}</div>
          </div>
          <div className="bg-[rgba(40,28,20,0.7)] border border-[rgba(212,160,23,0.25)] rounded-lg p-2 text-center">
            <div className="text-[9px] text-[#a89878] tracking-wider">惹怒好兄弟</div>
            <div className="text-xl font-black text-[#ef4444] leading-tight">{stats.ghostsAngry}</div>
          </div>
        </section>

        {/* ====== 主祭壇場景 ====== */}
        <section
          ref={tableRef}
          className="relative noise-overlay rounded-2xl border border-[rgba(212,160,23,0.3)] overflow-hidden mb-3"
          style={{
            background: 'linear-gradient(to bottom, rgba(20,16,12,0.6) 0%, rgba(40,28,20,0.8) 60%, rgba(60,40,20,0.9) 100%)',
            minHeight: '320px',
          }}
        >
          {/* 場景中的好兄弟 */}
          {ghosts.map(g => {
            const ghostType = g.typeId === 'guardian' ? GUARDIAN_GHOST : GHOSTS.find(gt => gt.id === g.typeId)!
            if (!ghostType) return null
            const target: OfferingOnTable | null = g.targetOfferingId ? (offerings.find(o => o.id === g.targetOfferingId) ?? null) : null
            return (
              <VisitingGhost key={g.id} ghost={g} ghostType={ghostType} targetOffering={target} />
            )
          })}

          {/* 浮動功德 */}
          {floatingMerits.map(m => (
            <div
              key={m.id}
              className="animate-merit absolute z-30 pointer-events-none font-bold whitespace-nowrap"
              style={{
                left: `${m.x}%`,
                top: `${m.y}%`,
                color: m.color,
                fontSize: '16px',
                textShadow: '0 2px 4px rgba(0,0,0,0.8)',
              }}
            >
              {m.text}
            </div>
          ))}

          {/* 香爐（左）+ 普渡桌（中）+ 金爐（右） */}
          <div className="absolute bottom-0 left-0 right-0 flex items-end justify-between px-3 pb-2">
            <IncenseBurner sticks={incenseSticks} onLightIncense={handleLightIncense} />

            {/* 普渡桌 */}
            <div className="flex-1 mx-2" onClick={handleTableClick} style={{ cursor: selectedOfferingType ? 'crosshair' : 'default' }}>
              <PuDuTable
                offerings={offerings}
                onRemoveOffering={handleRemoveOffering}
                ghostEatingId={ghosts.find(g => g.state === 'eating')?.id ?? null}
              />
            </div>

            <JinLu burning={burning} ashes={ashes} onBurn={handleBurn} canBurn={canBurn} />
          </div>

          {/* 提示 */}
          {selectedOfferingType && (
            <div className="absolute top-2 left-1/2 -translate-x-1/2 bg-[rgba(40,28,20,0.9)] border border-[#d4a017] rounded-full px-3 py-1 text-xs text-[#f5e6c8] z-30">
              點擊桌面放置「{OFFERINGS.find(o => o.id === selectedOfferingType)?.name}」
            </div>
          )}

          {/* 香爐狀態提示 */}
          {litIncenseCount > 0 && (
            <div className="absolute top-2 left-2 bg-[rgba(40,28,20,0.8)] border border-[rgba(212,160,23,0.3)] rounded px-2 py-1 text-[10px] text-[#a89878] z-30">
              {litIncenseCount} 支香燃燒中，燒完觸發普渡圓滿
            </div>
          )}

          {/* 大士爺解鎖提示 */}
          {guardianUnlocked && (
            <div className="absolute top-2 right-2 bg-[rgba(212,160,23,0.2)] border border-[#d4a017] rounded px-2 py-1 text-[10px] text-[#d4a017] z-30">
              👺 大士爺已解鎖
            </div>
          )}
        </section>

        {/* ====== 供品選擇區 ====== */}
        <section className="mb-3 animate-fade-in-up" style={{ animationDelay: '0.2s' }}>
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs text-[#a89878] tracking-wider">供品（{unlockedOfferings.length}/{OFFERINGS.length} 已解鎖）</span>
            <button
              onClick={() => setShowDex(!showDex)}
              className="text-xs text-[#d4a017] hover:text-[#ff6b35] transition"
            >
              {showDex ? '收起圖鑑' : '📚 供品圖鑑'}
            </button>
          </div>
          <div className="grid grid-cols-6 gap-1.5">
            {OFFERINGS.map(o => {
              const unlocked = stats.totalMerit >= o.unlockMerit
              return (
                <button
                  key={o.id}
                  onClick={() => unlocked && setSelectedOfferingType(o.id)}
                  disabled={!unlocked}
                  className={`relative rounded-lg p-1.5 border transition ${
                    !unlocked
                      ? 'bg-[rgba(0,0,0,0.4)] border-[rgba(100,100,100,0.2)] opacity-40 cursor-not-allowed'
                      : selectedOfferingType === o.id
                      ? 'bg-[rgba(255,107,53,0.25)] border-[#ff6b35] scale-105'
                      : 'bg-[rgba(40,28,20,0.7)] border-[rgba(212,160,23,0.25)] hover:border-[#d4a017] active:scale-95'
                  }`}
                  title={unlocked ? `${o.name}（${o.desc}）` : `需 ${o.unlockMerit} 功德解鎖`}
                >
                  <div className="text-xl text-center">{unlocked ? o.emoji : '🔒'}</div>
                  <div className="text-[9px] text-center text-[#f5e6c8] leading-tight mt-0.5">{o.name}</div>
                  {!unlocked && (
                    <div className="text-[8px] text-center text-[#a89878]">{o.unlockMerit}</div>
                  )}
                </button>
              )
            })}
          </div>
          {selectedOfferingType && (
            <div className="mt-2 text-[11px] text-[#a89878] text-center">
              已選「{OFFERINGS.find(o => o.id === selectedOfferingType)?.name}」，點擊桌面放置 ·
              <button onClick={() => setSelectedOfferingType(null)} className="text-[#d4a017] ml-1 hover:underline">取消</button>
            </div>
          )}
        </section>

        {/* ====== 供品圖鑑（可折疊）====== */}
        {showDex && (
          <section className="mb-3 animate-fade-in-up">
            <div className="bg-[rgba(40,28,20,0.7)] border border-[rgba(212,160,23,0.25)] rounded-lg p-3">
              <div className="text-xs font-bold text-[#d4a017] mb-2">📜 供品圖鑑</div>
              <div className="grid grid-cols-3 gap-2 max-h-48 overflow-y-auto custom-scrollbar">
                {dexStats.map(d => (
                  <div
                    key={d.id}
                    className={`rounded p-2 border ${
                      d.unlocked ? 'bg-[rgba(40,28,20,0.5)] border-[rgba(212,160,23,0.2)]' : 'bg-[rgba(0,0,0,0.3)] border-[rgba(100,100,100,0.2)] opacity-50'
                    }`}
                  >
                    <div className="text-lg text-center">{d.unlocked ? d.emoji : '🔒'}</div>
                    <div className="text-[10px] text-center text-[#f5e6c8]">{d.name}</div>
                    <div className="text-[9px] text-center text-[#a89878]">
                      {d.unlocked ? `供過 ${d.count} 次` : `需 ${d.unlockMerit} 功德`}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* ====== 擲筊區 ====== */}
        <section className="mb-3 animate-fade-in-up" style={{ animationDelay: '0.3s' }}>
          <div className="bg-[rgba(40,28,20,0.7)] border border-[rgba(212,160,23,0.25)] rounded-lg p-3">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs font-bold text-[#d4a017] mb-0.5">擲筊問事</div>
                <div className="text-[10px] text-[#a89878]">向好兄弟請示，看牠們怎麼回應</div>
              </div>
              <button
                onClick={handleDivination}
                disabled={divinationAnim}
                className={`px-4 py-2 rounded-lg font-bold text-sm transition ${
                  divinationAnim
                    ? 'bg-[rgba(100,100,100,0.3)] text-[#a89878] cursor-wait'
                    : 'bg-gradient-to-b from-[#d4a017] to-[#8b6914] text-[#1a1410] hover:brightness-110 active:scale-95'
                }`}
              >
                {divinationAnim ? '擲筊中...' : '擲筊'}
              </button>
            </div>
            {divinationAnim && (
              <div className="mt-3 flex justify-center">
                <div className="animate-divination text-4xl">🟡🟡</div>
              </div>
            )}
            {divinationResult && !divinationAnim && (
              <div className="mt-3 p-2 rounded-lg bg-[rgba(0,0,0,0.3)] text-center">
                <div className="text-2xl mb-1">{DIVINATION_LABELS[divinationResult.result].emoji}</div>
                <div className="text-sm font-bold" style={{ color: DIVINATION_LABELS[divinationResult.result].color }}>
                  {DIVINATION_LABELS[divinationResult.result].label}
                </div>
                <div className="text-[11px] text-[#a89878] mt-0.5">
                  {DIVINATION_LABELS[divinationResult.result].desc}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* ====== 操作列 ====== */}
        <section className="flex gap-2 mb-3 animate-fade-in-up" style={{ animationDelay: '0.4s' }}>
          {RC_TEST_STORE_ENABLED && (
            <button
              onClick={() => setPaywallOpen(true)}
              className="flex-1 py-2 rounded-lg bg-gradient-to-b from-[#d4a017] to-[#8b6914] text-[#1a1410] font-bold text-xs hover:brightness-110 transition active:scale-95"
            >
              👺 大士爺降臨包{premiumUnlocked ? '（已供奉）' : ''}
            </button>
          )}
          <button
            onClick={handleReset}
            className="flex-1 py-2 rounded-lg bg-[rgba(40,28,20,0.7)] border border-[rgba(212,160,23,0.25)] text-[#a89878] text-xs hover:border-[#d4a017] hover:text-[#f5e6c8] transition active:scale-95"
          >
            🔄 收壇重置
          </button>
          <button
            onClick={() => setSoundOn(v => !v)}
            className="px-4 py-2 rounded-lg bg-[rgba(40,28,20,0.7)] border border-[rgba(212,160,23,0.25)] text-[#a89878] text-xs hover:border-[#d4a017] hover:text-[#f5e6c8] transition active:scale-95"
          >
            {soundOn ? '🔊 音效' : '🔇 靜音'}
          </button>
        </section>

        {/* ====== 玩法說明 ====== */}
        <section className="mb-3">
          <details className="bg-[rgba(40,28,20,0.7)] border border-[rgba(212,160,23,0.25)] rounded-lg overflow-hidden">
            <summary className="px-4 py-2.5 cursor-pointer text-sm font-bold text-[#d4a017]">
              📖 玩法說明（點擊展開）
            </summary>
            <div className="px-4 pb-3 text-[12px] text-[#a89878] leading-relaxed space-y-1.5">
              <div>1. <span className="text-[#f5e6c8]">選供品</span>：點下方供品圖示選取，再點桌面放置（最多 12 個）</div>
              <div>2. <span className="text-[#f5e6c8]">好兄弟會自動來訪</span>：每 9-15 秒來一個，走到桌前找喜歡的供品吃</div>
              <div>3. <span className="text-[#f5e6c8]">點香</span>：點香爐插香（最多 3 支），香燒完觸發「普渡圓滿」</div>
              <div>4. <span className="text-[#f5e6c8]">燒紙錢</span>：累積 10 功德後可燒紙錢，每次 +5 功德</div>
              <div>5. <span className="text-[#f5e6c8]">擲筊</span>：向好兄弟請示問題，聖筊/笑筊/陰筊隨機回應</div>
              <div>6. <span className="text-[#f5e6c8]">解鎖</span>：累積功德可解鎖更多供品，50 功德解鎖大士爺</div>
              <div className="pt-1.5 text-[#d4a017]">不同好兄弟喜歡不同供品，擺對了才會滿意離開（+功德），擺錯會生氣離開（+怨氣）</div>
            </div>
          </details>
        </section>

        {/* ====== 頁尾 ====== */}
        <footer className="mt-auto pt-2 pb-2 text-center">
          <p className="text-[11px] text-[#a89878] leading-relaxed">
            中元普渡是華人傳統習俗，農曆七月十五日祭祀孤魂野鬼，
            以供品、香燭、紙錢招待好兄弟，體現慈悲普渡的精神。
          </p>
          <p className="text-[10px] text-[#5c4a30] mt-1.5">
            ※ 本網站純娛樂用途 · 統計資料僅儲存於本機瀏覽器
          </p>
        </footer>
      </div>

      {/* ====== 普渡圓滿彈窗 ====== */}
      {blessingOpen && puduSummary && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm"
          onClick={() => setBlessingOpen(false)}
        >
          <div
            className="relative max-w-md w-full bg-gradient-to-b from-[#1a1410] to-[#0d1117] border-2 border-[#d4a017] rounded-2xl p-6 text-center shadow-2xl animate-fade-in-up"
            onClick={e => e.stopPropagation()}
          >
            <div className="absolute top-2 left-2 text-[#ff6b35] text-xs">◆</div>
            <div className="absolute top-2 right-2 text-[#ff6b35] text-xs">◆</div>
            <div className="absolute bottom-2 left-2 text-[#ff6b35] text-xs">◆</div>
            <div className="absolute bottom-2 right-2 text-[#ff6b35] text-xs">◆</div>

            <div className="text-5xl mb-2">🙏</div>
            <h2 className="text-2xl font-black text-[#d4a017] mb-2 tracking-wider neon-text-gold">
              普渡圓滿
            </h2>
            <p className="text-sm text-[#f5e6c8] mb-3">
              {pickRandom(BLESSINGS)}
            </p>

            <div className="bg-[rgba(212,160,23,0.1)] border border-[rgba(212,160,23,0.3)] rounded-lg p-3 mb-3">
              <div className="text-xs text-[#a89878] mb-2">本次普渡統計</div>
              <div className="grid grid-cols-2 gap-2 text-left">
                <div className="flex justify-between">
                  <span className="text-[#a89878] text-xs">招待好兄弟</span>
                  <span className="text-[#4ade80] font-bold text-sm">{puduSummary.fed} 位</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#a89878] text-xs">惹怒好兄弟</span>
                  <span className="text-[#ef4444] font-bold text-sm">{puduSummary.angry} 位</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#a89878] text-xs">燒紙錢</span>
                  <span className="text-[#f5e6c8] font-bold text-sm">{puduSummary.joss} 疊</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#a89878] text-xs">獲得功德</span>
                  <span className="text-[#d4a017] font-bold text-sm">+{puduSummary.merit}</span>
                </div>
              </div>
            </div>

            <div className="flex gap-2">
              <button
                onClick={() => {
                  setBlessingOpen(false)
                  handleReset()
                }}
                className="flex-1 py-2.5 rounded-lg bg-gradient-to-b from-[#d4a017] to-[#8b6914] text-[#1a1410] font-bold hover:brightness-110 active:scale-95 transition"
              >
                再普渡一次
              </button>
              <button
                onClick={() => setBlessingOpen(false)}
                className="flex-1 py-2.5 rounded-lg bg-[rgba(40,28,20,0.7)] border border-[rgba(212,160,23,0.25)] text-[#a89878] hover:text-[#f5e6c8] transition active:scale-95"
              >
                收壇
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ====== 大士爺降臨包 Paywall（僅測試旗標開啟時掛載）====== */}
      {RC_TEST_STORE_ENABLED && (
        <Paywall
          open={paywallOpen}
          onClose={() => setPaywallOpen(false)}
          onUnlocked={() => setPremiumUnlocked(true)}
        />
      )}
    </main>
  )
}
