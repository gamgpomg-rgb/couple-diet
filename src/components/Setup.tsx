import { useState } from 'react'
import type { Person } from '../types'
import { PERSON_EMOJI, PERSON_LABEL } from '../types'
import { createRoom, fetchRoom } from '../api'
import type { DeviceConfig } from '../storage'

interface Props {
  onDone: (config: DeviceConfig) => void
}

type Mode = 'select' | 'create' | 'join'

export default function Setup({ onDone }: Props) {
  const [mode, setMode] = useState<Mode>('select')
  const [person, setPerson] = useState<Person>('husband')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const doCreate = async () => {
    setBusy(true)
    setError('')
    try {
      const roomId = await createRoom()
      onDone({ roomId, person })
    } catch {
      setError('ペアの作成に失敗しました。通信環境を確認してもう一度お試しください。')
      setBusy(false)
    }
  }

  const doJoin = async () => {
    const roomId = code.trim().toLowerCase()
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(roomId)) {
      setError('ペアコードの形式が正しくありません。コピーしたものをそのまま貼り付けてください。')
      return
    }
    setBusy(true)
    setError('')
    try {
      const data = await fetchRoom(roomId)
      if (!data.exists) {
        setError('このペアコードは見つかりませんでした。')
        setBusy(false)
        return
      }
      onDone({ roomId, person })
    } catch {
      setError('確認に失敗しました。通信環境を確認してもう一度お試しください。')
      setBusy(false)
    }
  }

  return (
    <main className="setup">
      <section className="card setup-card">
        <h2>はじめに設定してください</h2>
        <p className="setup-lead">
          このアプリは夫婦2人だけで体重を見せ合うアプリです。
          最初の1人が「ペアを作る」、もう1人が届いたペアコードで「参加する」を選んでください。
        </p>

        <div className="field">
          <label>あなたはどちらですか？</label>
          <div className="setup-person" role="group" aria-label="あなたの役割">
            {(['husband', 'wife'] as Person[]).map((p) => (
              <button
                key={p}
                className={`person-btn ${person === p ? 'active' : ''}`}
                data-person={p}
                onClick={() => setPerson(p)}
              >
                {PERSON_EMOJI[p]} {PERSON_LABEL[p]}
              </button>
            ))}
          </div>
        </div>

        {mode === 'select' && (
          <div className="setup-actions">
            <button
              className="primary-btn"
              data-person={person}
              onClick={() => setMode('create')}
            >
              🆕 新しくペアを作る
            </button>
            <button className="ghost-btn" onClick={() => setMode('join')}>
              🔑 ペアコードで参加する
            </button>
          </div>
        )}

        {mode === 'create' && (
          <div className="setup-actions">
            <p className="setup-note">
              ペアを作ると「ペアコード」が発行されます。あとで画面下の「ペア設定」からいつでも確認して、パートナーに送れます。
            </p>
            <button
              className="primary-btn"
              data-person={person}
              onClick={doCreate}
              disabled={busy}
            >
              {busy ? '作成中…' : 'ペアを作ってはじめる'}
            </button>
            <button className="ghost-btn" onClick={() => setMode('select')} disabled={busy}>
              もどる
            </button>
          </div>
        )}

        {mode === 'join' && (
          <div className="setup-actions">
            <div className="field">
              <label htmlFor="pair-code">ペアコード</label>
              <input
                id="pair-code"
                type="text"
                placeholder="例: 1a2b3c4d-…（送られてきたコードを貼り付け）"
                value={code}
                onChange={(e) => setCode(e.target.value)}
              />
            </div>
            <button
              className="primary-btn"
              data-person={person}
              onClick={doJoin}
              disabled={busy || !code.trim()}
            >
              {busy ? '確認中…' : '参加する'}
            </button>
            <button className="ghost-btn" onClick={() => setMode('select')} disabled={busy}>
              もどる
            </button>
          </div>
        )}

        {error && <p className="error-msg">{error}</p>}
      </section>
    </main>
  )
}
