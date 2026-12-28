import { z } from 'zod'
import { source } from './player'

export const dubRequestSchema = z.object({
  video: source,
  /** Unlike the stream link, it stays the same, so the finished track is found by it */
  page: z.string(),
  stream: z.url({ protocol: /^https$/ }),
  name: z.string()
})

export const saveRequestSchema = z.object({
  id: z.string(),
  /** From `files:target`; its unfinished part continues from where it stopped */
  file: z.string().min(1),
  size: z.number().positive(),
  source,
  audio: source.optional(),
  subtitles: source.optional()
})

export type DubRequest = z.infer<typeof dubRequestSchema>
export type SaveRequest = z.infer<typeof saveRequestSchema>
/** Loading the sound, matching it with the video and making the track; the share is of all of it */
export interface DubProgress {
  stage: 'sound' | 'match' | 'track'
  share: number
}

export type DubProblem = 'no-ffmpeg' | 'no-match'
