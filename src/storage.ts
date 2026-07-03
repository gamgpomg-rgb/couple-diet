import type { Person } from './types'

const KEY = 'futari-diet-config-v1'

export interface DeviceConfig {
  roomId: string
  person: Person
}

export function loadConfig(): DeviceConfig | null {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as DeviceConfig
    if (parsed.roomId && (parsed.person === 'husband' || parsed.person === 'wife')) {
      return parsed
    }
  } catch {
    // 壊れたデータは無視して未設定扱い
  }
  return null
}

export function saveConfig(config: DeviceConfig): void {
  localStorage.setItem(KEY, JSON.stringify(config))
}

export function clearConfig(): void {
  localStorage.removeItem(KEY)
}
