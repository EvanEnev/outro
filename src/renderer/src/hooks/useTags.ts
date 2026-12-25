import { useTranslation } from 'react-i18next'
import type { Tag } from '@renderer/components/details/SourceRow'
import { VOICE_KINDS, type ReleaseInfo } from '@renderer/lib/releases'

const MAX_VOICES = 6

export function useTags(): (info: ReleaseInfo, voice?: string | null) => Tag[] {
  const { t } = useTranslation()
  const voiceLabel = useVoiceLabel()
  return ({ seasons, episodes, hdr, hevc, voices }, voice) => {
    const sorted = voices.toSorted((a, b) => Number(b === voice) - Number(a === voice))
    const hidden = sorted.length - MAX_VOICES
    const from = seasons[0]
    const to = seasons.at(-1)
    return [
      from !== undefined && {
        label:
          from === to
            ? t('details.season-number', { number: from })
            : t('release.seasons', { from, to })
      },
      episodes && {
        label:
          episodes.first === 1 && episodes.last === episodes.total
            ? t('release.episodes', { count: episodes.total })
            : t(episodes.total ? 'release.episodes-of' : 'release.episodes-range', episodes)
      },
      hdr && { label: 'HDR' },
      hevc && { label: 'HEVC' },
      ...sorted.slice(0, MAX_VOICES).map((v) => ({ label: voiceLabel(v), active: v === voice })),
      hidden > 0 && { label: t('release.more', { count: hidden }) }
    ].filter((tag) => tag !== false && tag !== undefined)
  }
}

export function useVoiceLabel(): (voice: string) => string {
  const { t } = useTranslation()
  return (voice) =>
    VOICE_KINDS.includes(voice) ? t(`release.voices.${voice}` as 'release.voices.dub') : voice
}
