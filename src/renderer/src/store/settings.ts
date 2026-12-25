import { create } from 'zustand'
import { defaultConfig, type Config } from '../../../shared/config'

export const useSettings = create<Config>()(() => defaultConfig)

export const useSaved = create<Record<string, number>>()(() => ({}))
export const markSaved = (field: string): void => useSaved.setState({ [field]: Date.now() })

export async function updateSettings(patch: Partial<Config>): Promise<void> {
  useSettings.setState(patch)
  await window.api.config.set(patch)
  Object.keys(patch).forEach(markSaved)
}
