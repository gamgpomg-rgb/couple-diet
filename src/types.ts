export type Person = 'husband' | 'wife'

export interface Entry {
  id: string
  person: Person
  date: string // YYYY-MM-DD
  weight: number
  note?: string
  createdAt: number
}

export interface Comment {
  id: string
  entryId: string
  from: Person
  text: string
  createdAt: number
}

export interface Store {
  entries: Entry[]
  comments: Comment[]
}

export const PERSON_LABEL: Record<Person, string> = {
  husband: '旦那',
  wife: '嫁',
}

export const PERSON_EMOJI: Record<Person, string> = {
  husband: '🐻',
  wife: '🐰',
}

export const PERSON_COLOR: Record<Person, string> = {
  husband: '#3b82f6',
  wife: '#f472b6',
}
