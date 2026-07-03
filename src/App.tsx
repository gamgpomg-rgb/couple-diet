import { useCallback, useEffect, useMemo, useState } from 'react'
import type { Entry, Person } from './types'
import { PERSON_COLOR, PERSON_EMOJI, PERSON_LABEL } from './types'
import { addComment, configured, fetchRoom, upsertEntry } from './api'
import type { RoomData } from './api'
import { clearConfig, loadConfig, saveConfig } from './storage'
import type { DeviceConfig } from './storage'
import Setup from './components/Setup'
import WeightChart from './components/WeightChart'

type Tab = 'input' | 'dashboard'

function today(): string {
  const d = new Date()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${m}-${day}`
}

function formatDate(date: string): string {
  const [, m, d] = date.split('-')
  return `${Number(m)}/${Number(d)}`
}

function personEntriesAsc(entries: Entry[], person: Person): Entry[] {
  return entries
    .filter((e) => e.person === person)
    .sort((a, b) => (a.date > b.date ? 1 : -1))
}

export default function App() {
  const [config, setConfig] = useState<DeviceConfig | null>(loadConfig)
  const [data, setData] = useState<RoomData | null>(null)
  const [loading, setLoading] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [me, setMe] = useState<Person>(config?.person ?? 'husband')
  const [tab, setTab] = useState<Tab>('input')

  // 入力フォーム
  const [date, setDate] = useState(today())
  const [weight, setWeight] = useState('')
  const [note, setNote] = useState('')
  const [saved, setSaved] = useState(false)
  const [busy, setBusy] = useState(false)

  // コメント入力（entryIdごと）
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({})
  const [showPair, setShowPair] = useState(false)
  const [copied, setCopied] = useState(false)

  const refresh = useCallback(async () => {
    if (!config) return
    setLoading(true)
    setLoadError('')
    try {
      const next = await fetchRoom(config.roomId)
      setData(next)
    } catch {
      setLoadError('データの読み込みに失敗しました。通信環境を確認してください。')
    } finally {
      setLoading(false)
    }
  }, [config])

  useEffect(() => {
    refresh()
  }, [refresh])

  useEffect(() => {
    const onFocus = () => refresh()
    window.addEventListener('focus', onFocus)
    return () => window.removeEventListener('focus', onFocus)
  }, [refresh])

  const finishSetup = (next: DeviceConfig) => {
    saveConfig(next)
    setConfig(next)
    setMe(next.person)
  }

  const resetDevice = () => {
    if (!window.confirm('この端末のペア設定を解除しますか？（記録は消えません。同じペアコードで再参加できます）')) return
    clearConfig()
    setConfig(null)
    setData(null)
    setShowPair(false)
  }

  const copyPairCode = async () => {
    if (!config) return
    try {
      await navigator.clipboard.writeText(config.roomId)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // クリップボード不可の環境では手動コピーしてもらう
    }
  }

  if (!configured) {
    return (
      <div className="app">
        <main className="setup">
          <section className="card setup-card">
            <h2>設定エラー</h2>
            <p className="setup-lead">
              サーバー接続情報（VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY）が設定されていません。
            </p>
          </section>
        </main>
      </div>
    )
  }

  const addEntryAction = async () => {
    if (!config) return
    const w = parseFloat(weight)
    if (!date || isNaN(w) || w <= 0 || w > 300) return
    setBusy(true)
    try {
      await upsertEntry(config.roomId, me, date, Math.round(w * 10) / 10, note)
      setWeight('')
      setNote('')
      setSaved(true)
      setTimeout(() => setSaved(false), 2500)
      await refresh()
    } catch {
      setLoadError('記録の保存に失敗しました。通信環境を確認してください。')
    } finally {
      setBusy(false)
    }
  }

  const addCommentAction = async (entryId: string) => {
    if (!config) return
    const text = (commentDrafts[entryId] ?? '').trim()
    if (!text) return
    setBusy(true)
    try {
      await addComment(config.roomId, entryId, me, text)
      setCommentDrafts({ ...commentDrafts, [entryId]: '' })
      await refresh()
    } catch {
      setLoadError('コメントの送信に失敗しました。通信環境を確認してください。')
    } finally {
      setBusy(false)
    }
  }

  const entries = data?.entries ?? []
  const comments = data?.comments ?? []

  const feed = useMemo(
    () =>
      [...entries].sort((a, b) =>
        a.date === b.date ? b.createdAt - a.createdAt : a.date < b.date ? 1 : -1,
      ),
    [entries],
  )

  const partner: Person = me === 'husband' ? 'wife' : 'husband'

  return (
    <div className="app">
      <header className="header">
        <div className="brand">
          <span className="brand-mark">⚖️</span>
          <div>
            <h1>ふたりダイエット</h1>
            <p className="tagline">夫婦で見せ合う、続く記録</p>
          </div>
        </div>
        {config && (
          <div className="person-switch" role="group" aria-label="入力する人">
            {(['husband', 'wife'] as Person[]).map((p) => (
              <button
                key={p}
                className={`person-btn ${me === p ? 'active' : ''}`}
                data-person={p}
                onClick={() => setMe(p)}
              >
                {PERSON_EMOJI[p]} {PERSON_LABEL[p]}
              </button>
            ))}
          </div>
        )}
      </header>

      {!config ? (
        <Setup onDone={finishSetup} />
      ) : (
        <>
          <nav className="tabs">
            <button
              className={tab === 'input' ? 'active' : ''}
              onClick={() => setTab('input')}
            >
              ✏️ 記録する
            </button>
            <button
              className={tab === 'dashboard' ? 'active' : ''}
              onClick={() => {
                setTab('dashboard')
                refresh()
              }}
            >
              📊 ダッシュボード
            </button>
          </nav>

          {loadError && (
            <div className="error-banner">
              <span>{loadError}</span>
              <button onClick={refresh}>再読み込み</button>
            </div>
          )}

          {tab === 'input' && (
            <main className="input-screen">
              <section className="card input-card">
                <h2>
                  {PERSON_EMOJI[me]} {PERSON_LABEL[me]}の今日の記録
                </h2>
                <div className="field">
                  <label htmlFor="date">日付</label>
                  <input
                    id="date"
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="weight">体重 (kg)</label>
                  <input
                    id="weight"
                    type="number"
                    inputMode="decimal"
                    step="0.1"
                    min="20"
                    max="300"
                    placeholder="例: 65.5"
                    value={weight}
                    onChange={(e) => setWeight(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="note">ひとこと（任意）</label>
                  <input
                    id="note"
                    type="text"
                    maxLength={60}
                    placeholder="例: 今日はよく歩いた！"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                  />
                </div>
                <button
                  className="primary-btn"
                  data-person={me}
                  onClick={addEntryAction}
                  disabled={!weight || busy}
                >
                  {busy ? '保存中…' : '記録する'}
                </button>
                {saved && <p className="saved-msg">✅ 記録しました！</p>}
              </section>
            </main>
          )}

          {tab === 'dashboard' && (
            <main className="dashboard">
              {loading && !data && <p className="feed-empty">読み込み中…</p>}
              <section className="stats-grid">
                {(['husband', 'wife'] as Person[]).map((p) => {
                  const asc = personEntriesAsc(entries, p)
                  const latest = asc[asc.length - 1]
                  const prev = asc.length >= 2 ? asc[asc.length - 2] : undefined
                  const first = asc[0]
                  const diffPrev =
                    latest && prev ? latest.weight - prev.weight : undefined
                  const diffStart =
                    latest && first && first.id !== latest.id
                      ? latest.weight - first.weight
                      : undefined
                  return (
                    <div className="card stat-card" key={p} data-person={p}>
                      <div className="stat-head">
                        <span className="stat-emoji">{PERSON_EMOJI[p]}</span>
                        <span
                          className="stat-name"
                          style={{ color: PERSON_COLOR[p] }}
                        >
                          {PERSON_LABEL[p]}
                        </span>
                      </div>
                      {latest ? (
                        <>
                          <div className="stat-weight">
                            {latest.weight.toFixed(1)}
                            <span className="unit">kg</span>
                          </div>
                          <div className="stat-diffs">
                            <span
                              className={
                                diffPrev === undefined
                                  ? ''
                                  : diffPrev <= 0
                                    ? 'down'
                                    : 'up'
                              }
                            >
                              前回比{' '}
                              {diffPrev === undefined
                                ? '—'
                                : `${diffPrev > 0 ? '+' : ''}${diffPrev.toFixed(1)}kg`}
                            </span>
                            <span
                              className={
                                diffStart === undefined
                                  ? ''
                                  : diffStart <= 0
                                    ? 'down'
                                    : 'up'
                              }
                            >
                              開始比{' '}
                              {diffStart === undefined
                                ? '—'
                                : `${diffStart > 0 ? '+' : ''}${diffStart.toFixed(1)}kg`}
                            </span>
                          </div>
                          <div className="stat-date">
                            最終記録 {formatDate(latest.date)}
                          </div>
                        </>
                      ) : (
                        <div className="stat-empty">記録なし</div>
                      )}
                    </div>
                  )
                })}
              </section>

              <section className="card chart-card">
                <h2>📈 ふたりの体重推移</h2>
                <WeightChart entries={entries} />
              </section>

              <section className="card feed-card">
                <h2>🗒️ 記録とコメント</h2>
                {feed.length === 0 && !loading && (
                  <p className="feed-empty">
                    まだ記録がありません。「記録する」タブから入力してみてください。
                  </p>
                )}
                <ul className="feed">
                  {feed.map((entry) => {
                    const entryComments = comments
                      .filter((c) => c.entryId === entry.id)
                      .sort((a, b) => a.createdAt - b.createdAt)
                    return (
                      <li
                        className="feed-item"
                        key={entry.id}
                        data-person={entry.person}
                      >
                        <div className="feed-head">
                          <span className="feed-person">
                            {PERSON_EMOJI[entry.person]}{' '}
                            {PERSON_LABEL[entry.person]}
                          </span>
                          <span className="feed-date">
                            {formatDate(entry.date)}
                          </span>
                          <span className="feed-weight">
                            {entry.weight.toFixed(1)} kg
                          </span>
                        </div>
                        {entry.note && <p className="feed-note">{entry.note}</p>}
                        {entryComments.length > 0 && (
                          <ul className="comments">
                            {entryComments.map((c) => (
                              <li
                                key={c.id}
                                className="comment"
                                data-person={c.from}
                              >
                                <span className="comment-from">
                                  {PERSON_EMOJI[c.from]} {PERSON_LABEL[c.from]}
                                </span>
                                <span className="comment-text">{c.text}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                        {entry.person === partner && (
                          <div className="comment-input">
                            <input
                              type="text"
                              maxLength={100}
                              placeholder={`${PERSON_LABEL[partner]}にコメントする…`}
                              value={commentDrafts[entry.id] ?? ''}
                              onChange={(e) =>
                                setCommentDrafts({
                                  ...commentDrafts,
                                  [entry.id]: e.target.value,
                                })
                              }
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') addCommentAction(entry.id)
                              }}
                            />
                            <button
                              className="comment-btn"
                              onClick={() => addCommentAction(entry.id)}
                              disabled={
                                busy || !(commentDrafts[entry.id] ?? '').trim()
                              }
                            >
                              送信
                            </button>
                          </div>
                        )}
                      </li>
                    )
                  })}
                </ul>
              </section>
            </main>
          )}

          <footer className="footer">
            <button className="link-btn" onClick={() => setShowPair(!showPair)}>
              ⚙️ ペア設定
            </button>
            {showPair && (
              <div className="pair-panel card">
                <p className="pair-label">ペアコード（パートナーに送ると同じ記録が見られます）</p>
                <code className="pair-code">{config.roomId}</code>
                <div className="pair-actions">
                  <button className="comment-btn" onClick={copyPairCode}>
                    {copied ? '✅ コピーしました' : 'コピー'}
                  </button>
                  <button className="ghost-btn" onClick={resetDevice}>
                    この端末の設定を解除
                  </button>
                </div>
              </div>
            )}
            <p>記録はペアコードを知っている2人だけが見られます</p>
          </footer>
        </>
      )}
    </div>
  )
}
