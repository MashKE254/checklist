import React, { useEffect, useState } from 'react'
import confetti from 'canvas-confetti'
import './App.css'

type ChecklistItem = {
  id: string
  text: string
  checked: boolean
}

type JournalEntry = {
  id: string
  date: string
  pair: string
  direction: 'long' | 'short'
  session: string
  strategy: string
  entryPrice: number | null
  exitPrice: number | null
  size: number | null
  rr: number | null
  pnl: number | null
  tags: string[]
  emotions: string
  notes: string
  checklistPassed: boolean
}

type StoredData = {
  items: ChecklistItem[]
  lastReset: string
}

type StoredJournal = {
  entries: JournalEntry[]
}

type AccountConfig = {
  startingBalance: number
  currency: string
  goalType: 'amount' | 'percent'
  goalValue: number
  goalPeriod: 'daily' | 'weekly' | 'monthly' | 'overall'
}

type StoredAccount = {
  account: AccountConfig
}

const STORAGE_KEY = 'trading-checklist-v1'
const JOURNAL_KEY = 'trading-journal-v1'
const ACCOUNT_KEY = 'trading-account-v1'

const DEFAULT_CHECKLIST_ITEMS: ChecklistItem[] = [
  'Market structure aligns with my bias (trend/range)',
  'Key support/resistance level identified',
  'Entry trigger confirmed on lower timeframe',
  'Risk-to-reward ratio is at least 1:2',
  'Stop loss placed at logical level',
  'Position size within risk limits (max 1-2%)',
  'No major news events in the next 30 min',
  'Not revenge trading or FOMO',
  'Trading within my session hours',
  'Journal entry prepared for this setup',
].map((text) => ({
  id: crypto.randomUUID(),
  text,
  checked: false,
}))

function loadInitialData(): ChecklistItem[] {
  if (typeof window === 'undefined') return []

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return DEFAULT_CHECKLIST_ITEMS

    const parsed = JSON.parse(raw) as StoredData
    if (!parsed.lastReset || !Array.isArray(parsed.items)) {
      return DEFAULT_CHECKLIST_ITEMS
    }

    const today = new Date()
    const lastResetDate = new Date(parsed.lastReset)
    const isSameDay =
      today.getFullYear() === lastResetDate.getFullYear() &&
      today.getMonth() === lastResetDate.getMonth() &&
      today.getDate() === lastResetDate.getDate()

    if (!isSameDay) {
      return parsed.items.map((item) => ({ ...item, checked: false }))
    }

    return parsed.items
  } catch {
    return DEFAULT_CHECKLIST_ITEMS
  }
}

function loadJournal(): JournalEntry[] {
  if (typeof window === 'undefined') return []

  try {
    const raw = window.localStorage.getItem(JOURNAL_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as StoredJournal
    if (!Array.isArray(parsed.entries)) return []
    return parsed.entries
  } catch {
    return []
  }
}

function loadAccount(): AccountConfig | null {
  if (typeof window === 'undefined') return null

  try {
    const raw = window.localStorage.getItem(ACCOUNT_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as StoredAccount
    if (!parsed.account) return null
    return parsed.account
  } catch {
    return null
  }
}

function persist(items: ChecklistItem[]) {
  if (typeof window === 'undefined') return

  const now = new Date()
  const payload: StoredData = {
    items,
    lastReset: now.toISOString(),
  }

  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload))
}

function persistJournal(entries: JournalEntry[]) {
  if (typeof window === 'undefined') return
  const payload: StoredJournal = { entries }
  window.localStorage.setItem(JOURNAL_KEY, JSON.stringify(payload))
}

function persistAccount(account: AccountConfig) {
  if (typeof window === 'undefined') return
  const payload: StoredAccount = { account }
  window.localStorage.setItem(ACCOUNT_KEY, JSON.stringify(payload))
}

function App() {
  const [items, setItems] = useState<ChecklistItem[]>(() => loadInitialData())
  const [newRule, setNewRule] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editingText, setEditingText] = useState('')
  const [hasCelebrated, setHasCelebrated] = useState(false)
  const [activeTab, setActiveTab] = useState<'checklist' | 'journal'>('checklist')

  const [entries, setEntries] = useState<JournalEntry[]>(() => loadJournal())
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null)
  const [journalForm, setJournalForm] = useState({
    date: new Date().toISOString().slice(0, 10),
    pair: '',
    direction: 'long' as 'long' | 'short',
    session: '',
    strategy: '',
    entryPrice: '',
    exitPrice: '',
    size: '',
    rr: '',
    pnl: '',
    tags: '',
    emotions: '',
    notes: '',
    checklistPassed: false,
  })

  const [account, setAccount] = useState<AccountConfig>(() => {
    const stored = loadAccount()
    return (
      stored ?? {
        startingBalance: 10000,
        currency: 'USD',
        goalType: 'percent',
        goalValue: 5,
        goalPeriod: 'monthly',
      }
    )
  })

  const [accountDraft, setAccountDraft] = useState({
    startingBalance: String(
      Number.isFinite(account.startingBalance) ? account.startingBalance : 10000,
    ),
    currency: account.currency,
    goalType: account.goalType,
    goalValue: String(
      Number.isFinite(account.goalValue) && account.goalValue !== 0
        ? account.goalValue
        : 5,
    ),
    goalPeriod: account.goalPeriod,
  })

  useEffect(() => {
    persist(items)
  }, [items])

  useEffect(() => {
    persistJournal(entries)
  }, [entries])

  useEffect(() => {
    persistAccount(account)
  }, [account])

  const handleAdd = () => {
    const trimmed = newRule.trim()
    if (!trimmed) return

    const next: ChecklistItem[] = [
      ...items,
      {
        id: crypto.randomUUID(),
        text: trimmed,
        checked: false,
      },
    ]

    setItems(next)
    setNewRule('')
  }

  const handleToggle = (id: string) => {
    const next = items.map((item) =>
      item.id === id ? { ...item, checked: !item.checked } : item,
    )
    setItems(next)
  }

  const handleDelete = (id: string) => {
    const next = items.filter((item) => item.id !== id)
    setItems(next)
  }

  const handleStartEdit = (item: ChecklistItem) => {
    setEditingId(item.id)
    setEditingText(item.text)
  }

  const handleSaveEdit = () => {
    if (!editingId) return
    const trimmed = editingText.trim()
    if (!trimmed) return

    const next = items.map((item) =>
      item.id === editingId ? { ...item, text: trimmed } : item,
    )
    setItems(next)
    setEditingId(null)
    setEditingText('')
  }

  const handleCancelEdit = () => {
    setEditingId(null)
    setEditingText('')
  }

  const handleResetToday = () => {
    const next = items.map((item) => ({ ...item, checked: false }))
    setItems(next)
    setHasCelebrated(false)
  }

  const allChecked = items.length > 0 && items.every((item) => item.checked)

  const handleCelebrateTrade = () => {
    if (!allChecked) return

    setHasCelebrated(true)

    const duration = 1800
    const animationEnd = Date.now() + duration

    const frame = () => {
      const timeLeft = animationEnd - Date.now()
      if (timeLeft <= 0) return

      const particleCount = 80 * (timeLeft / duration)

      confetti({
        particleCount,
        spread: 80,
        startVelocity: 45,
        origin: { x: 0.2, y: 0 },
        angle: 60,
        ticks: 200,
        scalar: 0.9,
      })

      confetti({
        particleCount,
        spread: 80,
        startVelocity: 45,
        origin: { x: 0.8, y: 0 },
        angle: 120,
        ticks: 200,
        scalar: 0.9,
      })

      requestAnimationFrame(frame)
    }

    frame()
  }

  const handleJournalChange = (
    field: keyof typeof journalForm,
    value: string | boolean,
  ) => {
    setJournalForm((prev) => ({
      ...prev,
      [field]: value,
    }))
  }

  const handleJournalSubmit = () => {
    const trimmedPair = journalForm.pair.trim().toUpperCase()
    if (!trimmedPair) return

    const parseNumber = (val: string) => {
      const n = Number(val)
      return Number.isFinite(n) ? n : null
    }

    const base: Omit<JournalEntry, 'id'> = {
      date: journalForm.date,
      pair: trimmedPair,
      direction: journalForm.direction,
      session: journalForm.session.trim(),
      strategy: journalForm.strategy.trim(),
      entryPrice: parseNumber(journalForm.entryPrice),
      exitPrice: parseNumber(journalForm.exitPrice),
      size: parseNumber(journalForm.size),
      rr: parseNumber(journalForm.rr),
      pnl: parseNumber(journalForm.pnl),
      tags: journalForm.tags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
      emotions: journalForm.emotions.trim(),
      notes: journalForm.notes.trim(),
      checklistPassed: journalForm.checklistPassed,
    }

    if (editingEntryId) {
      setEntries((prev) =>
        prev.map((entry) =>
          entry.id === editingEntryId ? { ...entry, ...base } : entry,
        ),
      )
    } else {
      const nextEntry: JournalEntry = {
        id: crypto.randomUUID(),
        ...base,
      }
      setEntries((prev) => [nextEntry, ...prev])
    }

    setEditingEntryId(null)
    setJournalForm((prev) => ({
      ...prev,
      pair: '',
      session: '',
      strategy: '',
      entryPrice: '',
      exitPrice: '',
      size: '',
      rr: '',
      pnl: '',
      tags: '',
      emotions: '',
      notes: '',
      checklistPassed: allChecked,
    }))
  }

  const handleEditEntry = (entry: JournalEntry) => {
    setEditingEntryId(entry.id)
    setJournalForm({
      date: entry.date,
      pair: entry.pair,
      direction: entry.direction,
      session: entry.session,
      strategy: entry.strategy,
      entryPrice: entry.entryPrice !== null ? String(entry.entryPrice) : '',
      exitPrice: entry.exitPrice !== null ? String(entry.exitPrice) : '',
      size: entry.size !== null ? String(entry.size) : '',
      rr: entry.rr !== null ? String(entry.rr) : '',
      pnl: entry.pnl !== null ? String(entry.pnl) : '',
      tags: entry.tags.join(', '),
      emotions: entry.emotions,
      notes: entry.notes,
      checklistPassed: entry.checklistPassed,
    })
  }

  const handleDeleteEntry = (id: string) => {
    setEntries((prev) => prev.filter((entry) => entry.id !== id))
    if (editingEntryId === id) {
      setEditingEntryId(null)
    }
  }

  const totalPnL = entries.reduce((sum, e) => sum + (e.pnl ?? 0), 0)
  const winCount = entries.filter((e) => (e.pnl ?? 0) > 0).length
  const lossCount = entries.filter((e) => (e.pnl ?? 0) < 0).length

  const todayIso = new Date().toISOString().slice(0, 10)
  const startOfWeek = (() => {
    const d = new Date()
    const day = d.getDay() || 7
    if (day !== 1) {
      d.setHours(-24 * (day - 1))
    }
    return d.toISOString().slice(0, 10)
  })()
  const startOfMonth = (() => {
    const d = new Date()
    d.setDate(1)
    return d.toISOString().slice(0, 10)
  })()

  const dateWithinRange = (date: string, fromInclusive: string) => {
    return date >= fromInclusive
  }

  const dailyPnL = entries
    .filter((e) => e.date === todayIso)
    .reduce((sum, e) => sum + (e.pnl ?? 0), 0)

  const weeklyPnL = entries
    .filter((e) => dateWithinRange(e.date, startOfWeek))
    .reduce((sum, e) => sum + (e.pnl ?? 0), 0)

  const monthlyPnL = entries
    .filter((e) => dateWithinRange(e.date, startOfMonth))
    .reduce((sum, e) => sum + (e.pnl ?? 0), 0)

  const currentBalance = account.startingBalance + totalPnL

  const getGoalBaseValue = () => {
    switch (account.goalPeriod) {
      case 'daily':
        return dailyPnL
      case 'weekly':
        return weeklyPnL
      case 'monthly':
        return monthlyPnL
      default:
        return totalPnL
    }
  }

  const realizedForGoal = getGoalBaseValue()

  const goalTarget = account.goalType === 'amount'
    ? account.goalValue
    : (account.startingBalance * account.goalValue) / 100

  const goalProgressRaw =
    goalTarget === 0 ? 0 : Math.max(0, Math.min(1, realizedForGoal / goalTarget))

  const goalProgressPct = goalProgressRaw * 100

  const handleAccountDraftChange = (
    field: keyof typeof accountDraft,
    value: string,
  ) => {
    setAccountDraft((prev) => ({
      ...prev,
      [field]: value,
    }))
  }

  const handleAccountSave = () => {
    const parsedStarting = Number(accountDraft.startingBalance)
    const parsedGoal = Number(accountDraft.goalValue)

    const next: AccountConfig = {
      startingBalance: Number.isFinite(parsedStarting) ? parsedStarting : 0,
      currency: accountDraft.currency || 'USD',
      goalType:
        accountDraft.goalType === 'amount' || accountDraft.goalType === 'percent'
          ? accountDraft.goalType
          : 'percent',
      goalValue: Number.isFinite(parsedGoal) ? parsedGoal : 0,
      goalPeriod:
        accountDraft.goalPeriod === 'daily' ||
        accountDraft.goalPeriod === 'weekly' ||
        accountDraft.goalPeriod === 'monthly' ||
        accountDraft.goalPeriod === 'overall'
          ? accountDraft.goalPeriod
          : 'monthly',
    }

    setAccount(next)
  }

  return (
    <div className="app animate-fade-in-up">
      <header className="header">
        <h1 className="font-mono">FX Command</h1>
        <p className="subtitle">
          Checklist and journal to keep your forex trading process accountable.
        </p>
        <div className="tabs">
          <button
            type="button"
            className={`tab ${activeTab === 'checklist' ? 'tab-active' : ''}`}
            onClick={() => setActiveTab('checklist')}
          >
            Checklist
          </button>
          <button
            type="button"
            className={`tab ${activeTab === 'journal' ? 'tab-active' : ''}`}
            onClick={() => setActiveTab('journal')}
          >
            Journal
          </button>
        </div>
      </header>

      {activeTab === 'checklist' ? (
        <main>
          <section className="card">
            <div className="card-header">
              <h2>Your rules</h2>
              <button
                type="button"
                className="ghost-button"
                onClick={handleResetToday}
                disabled={items.length === 0 || items.every((i) => !i.checked)}
              >
                Clear checks for today
              </button>
            </div>

            <div className="add-row">
              <input
                type="text"
                placeholder="Add a trading rule (e.g. risk 1% max)..."
                value={newRule}
                onChange={(e) => setNewRule(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    handleAdd()
                  }
                }}
              />
              <button type="button" onClick={handleAdd} disabled={!newRule.trim()}>
                Add rule
              </button>
            </div>

            {items.length === 0 ? (
              <p className="empty">No rules yet. Add your first trading rule above.</p>
            ) : (
              <ul className="list">
                {items.map((item) => {
                  const isEditing = editingId === item.id
                  return (
                    <li key={item.id} className="list-item">
                      <label className="checkbox-row">
                        <input
                          type="checkbox"
                          checked={item.checked}
                          onChange={() => handleToggle(item.id)}
                        />
                        {isEditing ? (
                          <input
                            className="edit-input"
                            value={editingText}
                            onChange={(e) => setEditingText(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault()
                                handleSaveEdit()
                              }
                              if (e.key === 'Escape') {
                                e.preventDefault()
                                handleCancelEdit()
                              }
                            }}
                            autoFocus
                          />
                        ) : (
                          <span className={item.checked ? 'checked' : ''}>{item.text}</span>
                        )}
                      </label>
                      <div className="item-actions">
                        {isEditing ? (
                          <>
                            <button
                              type="button"
                              className="small-button"
                              onClick={handleSaveEdit}
                              disabled={!editingText.trim()}
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              className="small-button ghost"
                              onClick={handleCancelEdit}
                            >
                              Cancel
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              className="small-button ghost"
                              onClick={() => handleStartEdit(item)}
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              className="small-button danger"
                              onClick={() => handleDelete(item.id)}
                            >
                              Delete
                            </button>
                          </>
                        )}
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>

          <section className={`card status-card ${allChecked ? 'glow-success' : ''}`}>
            <h2>Trade readiness</h2>
            <p className="status-text">
              {items.length === 0
                ? 'Create your checklist rules first.'
                : allChecked
                  ? hasCelebrated
                    ? 'Checklist passed. Trade logged for today.'
                    : 'All rules are satisfied. You can take the trade (according to your checklist).'
                  : 'Not all rules are checked. Review before taking the trade.'}
            </p>
            <button
              type="button"
              className="primary-button"
              disabled={!allChecked}
              onClick={handleCelebrateTrade}
            >
              All rules met – take trade
            </button>
          </section>
        </main>
      ) : (
        <main className="journal-layout">
          <section className="card journal-form">
            <div className="card-header">
              <h2>Account & goal</h2>
            </div>
            <div className="account-grid">
              <label className="field">
                <span>Starting balance</span>
                <input
                  type="number"
                  step="0.01"
                  value={accountDraft.startingBalance}
                  onChange={(e) =>
                    handleAccountDraftChange('startingBalance', e.target.value)
                  }
                />
              </label>
              <label className="field">
                <span>Currency</span>
                <input
                  type="text"
                  value={accountDraft.currency}
                  onChange={(e) => handleAccountDraftChange('currency', e.target.value)}
                />
              </label>
              <label className="field">
                <span>Goal type</span>
                <select
                  value={accountDraft.goalType}
                  onChange={(e) => handleAccountDraftChange('goalType', e.target.value)}
                >
                  <option value="amount">Amount ({accountDraft.currency})</option>
                  <option value="percent">% of starting balance</option>
                </select>
              </label>
              <label className="field">
                <span>Goal value</span>
                <input
                  type="number"
                  step="0.01"
                  value={accountDraft.goalValue}
                  onChange={(e) => handleAccountDraftChange('goalValue', e.target.value)}
                />
              </label>
              <label className="field">
                <span>Goal period</span>
                <select
                  value={accountDraft.goalPeriod}
                  onChange={(e) => handleAccountDraftChange('goalPeriod', e.target.value)}
                >
                  <option value="daily">Daily</option>
                  <option value="weekly">Weekly</option>
                  <option value="monthly">Monthly</option>
                  <option value="overall">Overall</option>
                </select>
              </label>
            </div>
            <div className="journal-actions">
              <button
                type="button"
                className="primary-button"
                onClick={handleAccountSave}
              >
                Save account & goal
              </button>
            </div>
            <div className="account-stats">
              <div>
                <span className="label">Current balance</span>
                <strong>
                  {account.currency} {currentBalance.toFixed(2)}
                </strong>
              </div>
              <div>
                <span className="label">Today</span>
                <span className={dailyPnL >= 0 ? 'pnl-positive' : 'pnl-negative'}>
                  {account.currency} {dailyPnL.toFixed(2)}
                </span>
              </div>
              <div>
                <span className="label">This week</span>
                <span className={weeklyPnL >= 0 ? 'pnl-positive' : 'pnl-negative'}>
                  {account.currency} {weeklyPnL.toFixed(2)}
                </span>
              </div>
              <div>
                <span className="label">This month</span>
                <span className={monthlyPnL >= 0 ? 'pnl-positive' : 'pnl-negative'}>
                  {account.currency} {monthlyPnL.toFixed(2)}
                </span>
              </div>
              <div className="goal-progress">
                <span className="label">
                  Goal progress ({account.goalPeriod}, {account.goalType})
                </span>
                <div className="progress-bar">
                  <div
                    className="progress-fill"
                    style={{ width: `${goalProgressPct.toFixed(1)}%` }}
                  />
                </div>
                <span className="goal-text">
                  {realizedForGoal.toFixed(2)} / {goalTarget.toFixed(2)} {account.currency}{' '}
                  ({goalProgressPct.toFixed(1)}%)
                </span>
              </div>
            </div>
          </section>

          <section className="card journal-form">
            <div className="card-header">
              <h2>{editingEntryId ? 'Edit journal entry' : 'New journal entry'}</h2>
            </div>
            <div className="journal-grid">
              <label className="field">
                <span>Date</span>
                <input
                  type="date"
                  value={journalForm.date}
                  onChange={(e) => handleJournalChange('date', e.target.value)}
                />
              </label>
              <label className="field">
                <span>Pair</span>
                <input
                  type="text"
                  placeholder="EURUSD"
                  value={journalForm.pair}
                  onChange={(e) => handleJournalChange('pair', e.target.value)}
                />
              </label>
              <label className="field">
                <span>Direction</span>
                <select
                  value={journalForm.direction}
                  onChange={(e) =>
                    handleJournalChange('direction', e.target.value as 'long' | 'short')
                  }
                >
                  <option value="long">Long</option>
                  <option value="short">Short</option>
                </select>
              </label>
              <label className="field">
                <span>Session</span>
                <input
                  type="text"
                  placeholder="London / NY / Asia"
                  value={journalForm.session}
                  onChange={(e) => handleJournalChange('session', e.target.value)}
                />
              </label>
              <label className="field">
                <span>Strategy / setup</span>
                <input
                  type="text"
                  placeholder="e.g. Breakout, pullback, liquidity sweep..."
                  value={journalForm.strategy}
                  onChange={(e) => handleJournalChange('strategy', e.target.value)}
                />
              </label>
              <label className="field">
                <span>Entry price</span>
                <input
                  type="number"
                  step="0.00001"
                  value={journalForm.entryPrice}
                  onChange={(e) => handleJournalChange('entryPrice', e.target.value)}
                />
              </label>
              <label className="field">
                <span>Exit price</span>
                <input
                  type="number"
                  step="0.00001"
                  value={journalForm.exitPrice}
                  onChange={(e) => handleJournalChange('exitPrice', e.target.value)}
                />
              </label>
              <label className="field">
                <span>Position size</span>
                <input
                  type="number"
                  step="0.01"
                  value={journalForm.size}
                  onChange={(e) => handleJournalChange('size', e.target.value)}
                />
              </label>
              <label className="field">
                <span>R multiple</span>
                <input
                  type="number"
                  step="0.1"
                  value={journalForm.rr}
                  onChange={(e) => handleJournalChange('rr', e.target.value)}
                />
              </label>
              <label className="field">
                <span>PnL</span>
                <input
                  type="number"
                  step="0.01"
                  value={journalForm.pnl}
                  onChange={(e) => handleJournalChange('pnl', e.target.value)}
                />
              </label>
              <label className="field field-full">
                <span>Tags</span>
                <input
                  type="text"
                  placeholder="trend-following, news, overtraded..."
                  value={journalForm.tags}
                  onChange={(e) => handleJournalChange('tags', e.target.value)}
                />
              </label>
              <label className="field field-full">
                <span>Emotions / mindset</span>
                <input
                  type="text"
                  placeholder="Calm, anxious, revenge trade, FOMO..."
                  value={journalForm.emotions}
                  onChange={(e) => handleJournalChange('emotions', e.target.value)}
                />
              </label>
              <label className="field field-full">
                <span>Notes</span>
                <textarea
                  rows={3}
                  placeholder="What worked, what didn’t, what to improve next time..."
                  value={journalForm.notes}
                  onChange={(e) => handleJournalChange('notes', e.target.value)}
                />
              </label>
              <label className="field checkbox-field">
                <input
                  type="checkbox"
                  checked={journalForm.checklistPassed}
                  onChange={(e) =>
                    handleJournalChange('checklistPassed', e.target.checked)
                  }
                />
                <span>Checklist was fully respected</span>
              </label>
            </div>
            <div className="journal-actions">
              <button
                type="button"
                className="primary-button"
                onClick={handleJournalSubmit}
                disabled={!journalForm.pair.trim()}
              >
                {editingEntryId ? 'Update entry' : 'Save entry'}
              </button>
              {editingEntryId && (
                <button
                  type="button"
                  className="ghost-button"
                  onClick={() => {
                    setEditingEntryId(null)
                    setJournalForm((prev) => ({
                      ...prev,
                      pair: '',
                      session: '',
                      strategy: '',
                      entryPrice: '',
                      exitPrice: '',
                      size: '',
                      rr: '',
                      pnl: '',
                      tags: '',
                      emotions: '',
                      notes: '',
                      checklistPassed: allChecked,
                    }))
                  }}
                >
                  Cancel edit
                </button>
              )}
            </div>
          </section>

          <section className="card journal-table-card">
            <div className="card-header">
              <h2>Journal overview</h2>
              <div className="journal-stats">
                <span>Total trades: {entries.length}</span>
                <span>
                  Wins: <strong>{winCount}</strong> · Losses: <strong>{lossCount}</strong>
                </span>
                <span>
                  Net PnL:{' '}
                    <strong className={totalPnL >= 0 ? 'pnl-positive' : 'pnl-negative'}>
                      {totalPnL.toFixed(2)}
                    </strong>
                </span>
              </div>
            </div>
            {entries.length === 0 ? (
              <p className="empty">
                No journal entries yet. Log your first trade using the form on the left.
              </p>
            ) : (
              <div className="journal-table-wrapper">
                <table className="journal-table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Pair</th>
                      <th>Dir</th>
                      <th>Strategy</th>
                      <th>R</th>
                      <th>PnL</th>
                      <th>Checklist</th>
                      <th>Tags</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {entries.map((entry) => (
                      <tr key={entry.id}>
                        <td>{entry.date}</td>
                        <td>{entry.pair}</td>
                        <td>
                          <span
                            className={`badge ${
                              entry.direction === 'long' ? 'badge-long' : 'badge-short'
                            }`}
                          >
                            {entry.direction.toUpperCase()}
                          </span>
                        </td>
                        <td>{entry.strategy || '—'}</td>
                        <td>{entry.rr != null ? entry.rr.toFixed(1) : '—'}</td>
                        <td
                          className={
                            entry.pnl != null && entry.pnl !== 0
                              ? entry.pnl > 0
                                ? 'pnl-positive'
                                : 'pnl-negative'
                              : ''
                          }
                        >
                          {entry.pnl != null ? entry.pnl.toFixed(2) : '—'}
                        </td>
                        <td>
                          {entry.checklistPassed ? (
                            <span className="badge badge-checklist">Respected</span>
                          ) : (
                            <span className="badge badge-checklist badge-muted">
                              Broken
                            </span>
                          )}
                        </td>
                        <td className="tags-cell">
                          {entry.tags.length > 0
                            ? entry.tags.map((tag) => (
                                <span key={tag} className="tag">
                                  {tag}
                                </span>
                              ))
                            : '—'}
                        </td>
                        <td className="row-actions">
                          <button
                            type="button"
                            className="small-button ghost"
                            onClick={() => handleEditEntry(entry)}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="small-button danger"
                            onClick={() => handleDeleteEntry(entry.id)}
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </main>
      )}
    </div>
  )
}

export default App
