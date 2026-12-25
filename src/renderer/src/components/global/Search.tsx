import { useEffect, useRef } from 'react'
import { IconSearch } from '@tabler/icons-react'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@renderer/components/ui/input-group'

export default function Search({
  value,
  label,
  onSearch
}: {
  value: string
  label: string
  onSearch: (value: string) => void
}): React.JSX.Element {
  const input = useRef<HTMLInputElement>(null)
  const timer = useRef<number>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  useEffect(() => {
    if (input.current && input.current !== document.activeElement) input.current.value = value
  }, [value])

  return (
    <InputGroup className="max-w-72">
      <InputGroupAddon>
        <IconSearch />
      </InputGroupAddon>
      <InputGroupInput
        ref={input}
        type="search"
        defaultValue={value}
        placeholder={label}
        aria-label={label}
        className="[&::-webkit-search-cancel-button]:grayscale"
        onChange={(e) => {
          const next = e.currentTarget.value.trim()
          window.clearTimeout(timer.current)
          timer.current = window.setTimeout(() => onSearch(next), 300)
        }}
      />
    </InputGroup>
  )
}
