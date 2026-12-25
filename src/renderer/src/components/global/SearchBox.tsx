import { useEffect, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { IconSearch } from '@tabler/icons-react'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@renderer/components/ui/input-group'

const shortcut = window.electron.process.platform === 'darwin' ? '⌘K' : 'Ctrl K'

export default function SearchBox(): React.JSX.Element {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { pathname, search } = useLocation()
  const q = pathname === '/search' ? (new URLSearchParams(search).get('q') ?? '') : ''
  const input = useRef<HTMLInputElement>(null)
  const timer = useRef<number>(undefined)

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (!(e.ctrlKey || e.metaKey) || e.code !== 'KeyK') return
      e.preventDefault()
      input.current?.focus()
      input.current?.select()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => () => window.clearTimeout(timer.current), [pathname])

  useEffect(() => {
    if (input.current && input.current !== document.activeElement) input.current.value = q
  }, [q, pathname])

  const run = (): void => {
    window.clearTimeout(timer.current)
    const value = input.current?.value.trim()
    if (value) {
      navigate(`/search?q=${encodeURIComponent(value)}`, { replace: pathname === '/search' })
    } else if (pathname === '/search') {
      if (window.history.state?.idx) navigate(-1)
      else navigate('/')
    }
  }

  return (
    <form
      role="search"
      className="ml-auto w-full max-w-72"
      onSubmit={(e) => {
        e.preventDefault()
        run()
      }}
    >
      <InputGroup className="bg-foreground/10 rounded-full border-transparent">
        <InputGroupAddon className="pl-3">
          <IconSearch />
        </InputGroupAddon>
        <InputGroupInput
          ref={input}
          type="search"
          placeholder={t('search.placeholder')}
          aria-label={t('search.placeholder')}
          className="placeholder:text-foreground/70 mr-2 [&::-webkit-search-cancel-button]:grayscale"
          onChange={(e) => {
            window.clearTimeout(timer.current)
            if (e.currentTarget.value.trim()) timer.current = window.setTimeout(run, 300)
            else run()
          }}
        />
        <InputGroupAddon
          align="inline-end"
          className="text-foreground/70 hidden pr-3 font-normal group-has-[input:not(:placeholder-shown)]/input-group:hidden min-[1200px]:flex"
        >
          {shortcut}
        </InputGroupAddon>
      </InputGroup>
    </form>
  )
}
