import { z } from 'zod'
import { AvailableLanguages } from 'tmdb-ts'

export const configSchema = z.object({
  language: z.enum(['ru-RU', 'en-US']).catch('en-US'),
  contentLanguage: z.enum(AvailableLanguages).catch('en-US'),
  playerPath: z.string().catch(''),
  autoNext: z.boolean().catch(true),
  torrServer: z.url({ protocol: /^https?$/ }).catch('http://127.0.0.1:8090'),
  torrServerLogin: z.string().catch(''),
  torrServerPassword: z.string().catch(''),
  parserType: z.enum(['jackett', 'prowlarr']).catch('jackett'),
  parserUrl: z.union([z.literal(''), z.url({ protocol: /^https?$/ })]).catch(''),
  parserKey: z.string().catch(''),
  shikimoriSync: z.boolean().catch(true),
  tmdbApiMirror: z.boolean().catch(false),
  tmdbApiUrl: z.url({ protocol: /^https?$/ }).catch('http://tmdb-api.rootu.top'),
  tmdbImagesMirror: z.boolean().catch(false),
  tmdbImagesUrl: z.url({ protocol: /^https?$/ }).catch('https://imagetmdb.cub.red')
})

export type Config = z.infer<typeof configSchema>
export const defaultConfig: Config = configSchema.parse({})

export function configFor(locale: string): Config {
  const language = /^ru\b/i.test(locale) ? 'ru-RU' : locale
  return configSchema.parse({ language, contentLanguage: language })
}
