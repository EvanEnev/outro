import { z } from 'zod'

export const VIDEO_EXTENSIONS = ['mkv', 'mp4', 'm4v', 'avi', 'mov', 'webm', 'ts', 'm2ts', 'wmv']

export const source = z.string().regex(/^(https?:\/\/|\/|[a-z]:[\\/]|\\\\)/i)
const track = z.union([z.number(), z.literal(false)])
const tracksSchema = z.object({ audio: track, subtitles: track })

export type Tracks = z.infer<typeof tracksSchema>

export const playRequestSchema = z.object({
  key: z.string(),
  title: z.string(),
  source,
  start: z.number().nonnegative(),
  audio: source.optional(),
  subtitles: source.optional(),
  tracks: tracksSchema.optional()
})

export interface Player {
  name: string
  path: string
}

export type PlayRequest = z.infer<typeof playRequestSchema>
export type PlayResult = 'ok' | 'no-player' | 'failed' | 'stalled'
