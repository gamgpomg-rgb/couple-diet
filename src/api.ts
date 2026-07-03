import { createClient } from '@supabase/supabase-js'
import type { Comment, Entry, Person } from './types'

const url = import.meta.env.VITE_SUPABASE_URL
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

export const configured = Boolean(url && anonKey)

const supabase = configured ? createClient(url, anonKey) : null

function client() {
  if (!supabase) throw new Error('Supabase未設定です（環境変数を確認してください）')
  return supabase
}

interface RawEntry {
  id: string
  person: Person
  date: string
  weight: number | string
  note: string | null
  createdAt: string
}

interface RawComment {
  id: string
  entryId: string
  from: Person
  text: string
  createdAt: string
}

export interface RoomData {
  exists: boolean
  entries: Entry[]
  comments: Comment[]
}

export async function createRoom(): Promise<string> {
  const { data, error } = await client().rpc('create_room')
  if (error) throw error
  return data as string
}

export async function fetchRoom(roomId: string): Promise<RoomData> {
  const { data, error } = await client().rpc('get_room_data', { p_room: roomId })
  if (error) throw error
  const raw = data as {
    exists: boolean
    entries: RawEntry[]
    comments: RawComment[]
  }
  return {
    exists: raw.exists,
    entries: raw.entries.map((e) => ({
      id: e.id,
      person: e.person,
      date: e.date,
      weight: Number(e.weight),
      note: e.note ?? undefined,
      createdAt: Date.parse(e.createdAt),
    })),
    comments: raw.comments.map((c) => ({
      id: c.id,
      entryId: c.entryId,
      from: c.from,
      text: c.text,
      createdAt: Date.parse(c.createdAt),
    })),
  }
}

export async function upsertEntry(
  roomId: string,
  person: Person,
  date: string,
  weight: number,
  note: string,
): Promise<void> {
  const { error } = await client().rpc('upsert_entry', {
    p_room: roomId,
    p_person: person,
    p_date: date,
    p_weight: weight,
    p_note: note,
  })
  if (error) throw error
}

export async function addComment(
  roomId: string,
  entryId: string,
  from: Person,
  body: string,
): Promise<void> {
  const { error } = await client().rpc('add_comment', {
    p_room: roomId,
    p_entry: entryId,
    p_from: from,
    p_body: body,
  })
  if (error) throw error
}
