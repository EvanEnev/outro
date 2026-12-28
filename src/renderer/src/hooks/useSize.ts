import { useTranslation } from 'react-i18next'

export function formatSize(language: string, bytes = 0): string {
  const big = bytes >= 1e9
  return new Intl.NumberFormat(language, {
    style: 'unit',
    unit: big ? 'gigabyte' : 'megabyte',
    maximumFractionDigits: big ? 1 : 0
  }).format(bytes / (big ? 1e9 : 1e6))
}

export function useSize(): (bytes?: number) => string {
  const { i18n } = useTranslation()
  return (bytes) => formatSize(i18n.language, bytes)
}
