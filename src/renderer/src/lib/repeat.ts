const PAUSES = [5_000, 60_000, 0]

/** Runs one sync at a time and tries again when it fails */
export function repeat(name: string, sync: () => Promise<void>): () => Promise<void> {
  let running = false
  return async () => {
    if (running) return
    running = true
    for (const pause of PAUSES) {
      try {
        await sync()
        break
      } catch (e) {
        console.warn(`${name}: сверить не получилось`, e)
        await new Promise((resolve) => setTimeout(resolve, pause))
      }
    }
    running = false
  }
}
