import { useState } from 'react'
import { FieldDescription } from '@renderer/components/ui/field'
import { Input } from '@renderer/components/ui/input'

export default function SavedInput({
  value,
  onSave,
  rule,
  ...props
}: Omit<React.ComponentProps<typeof Input>, 'value' | 'onChange'> & {
  value: string
  onSave: (value: string) => void
  rule?: string
}): React.JSX.Element {
  const [rejected, setRejected] = useState(false)

  return (
    <>
      <Input
        autoComplete="off"
        spellCheck={false}
        {...props}
        defaultValue={value}
        aria-invalid={rejected}
        onBlur={(e) => {
          const next = e.currentTarget.value.trim()
          const valid = e.currentTarget.checkValidity()
          setRejected(!valid)
          if (valid && next !== value) onSave(next)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === 'Escape') e.currentTarget.blur()
        }}
      />
      {rejected && (
        <FieldDescription role="alert" className="text-destructive animate-appear">
          {rule}
        </FieldDescription>
      )}
    </>
  )
}
