import type { StateStorage } from 'zustand/middleware'

export const files: StateStorage = {
  getItem: (name) => window.api.store.get(name),
  setItem: (name, text) => window.api.store.set(name, text),
  removeItem: () => {}
}
