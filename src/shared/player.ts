import { z } from 'zod'

export const VIDEO_EXTENSIONS = ['mkv', 'mp4', 'm4v', 'avi', 'mov', 'webm', 'ts', 'm2ts', 'wmv']

export const playRequestSchema = z.object({
  key: z.string(),
  title: z.string(),
  source: z.string().regex(/^(https?:\/\/|\/|[a-z]:[\\/]|\\\\)/i),
  start: z.number().nonnegative()
})

export interface Player {
  name: string
  path: string
}

export type PlayRequest = z.infer<typeof playRequestSchema>
export type PlayResult = 'ok' | 'no-player' | 'failed' | 'stalled'
