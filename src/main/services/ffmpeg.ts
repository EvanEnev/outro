import { execFile, type ExecFileOptions } from 'child_process'
import { promisify } from 'util'
import { locate } from './players'

const run = promisify(execFile)

export class NoFfmpeg extends Error {}

export async function ffmpeg(
  args: string[],
  opts: ExecFileOptions = {},
  onTime?: (seconds: number) => void
): Promise<{ stdout: Buffer; stderr: Buffer }> {
  const path = locate(['ffmpeg', 'ffmpeg/bin/ffmpeg'])
  if (!path) throw new NoFfmpeg('ffmpeg не найден')
  const progress = onTime ? ['-progress', 'pipe:1'] : []
  const job = run(path, ['-nostdin', '-hide_banner', '-y', ...progress, ...args], {
    ...opts,
    encoding: 'buffer',
    maxBuffer: 1024 ** 3
  })
  if (onTime) {
    job.child.stdout?.on('data', (chunk) => {
      const time = /out_time_us=(\d+)/.exec(`${chunk}`)?.[1]
      if (time) onTime(Number(time) / 1e6)
    })
  }
  return job
}

/** ffmpeg gives up on the first broken connection unless told otherwise */
export const input = (source: string): string[] => [
  ...(/^https?:/i.test(source)
    ? ['-reconnect', '1', '-reconnect_streamed', '1', '-reconnect_delay_max', '10']
    : []),
  '-i',
  source
]
