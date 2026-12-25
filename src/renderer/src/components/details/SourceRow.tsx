import { cn } from '@renderer/lib/utils'

export interface Tag {
  label: string
  active?: boolean
}

export default function SourceRow({
  lead,
  note,
  tags = [],
  name,
  title,
  disabled,
  onClick,
  children
}: {
  lead?: string
  note?: string
  tags?: Tag[]
  name?: string
  title: string
  disabled: boolean
  onClick: () => void
  children?: React.ReactNode
}): React.JSX.Element {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="hover:bg-accent focus-visible:ring-ring grid w-full grid-cols-[4.5rem_minmax(0,1fr)_auto] items-start gap-x-3 rounded-lg px-3 py-3 text-left text-sm outline-none focus-visible:ring-3 disabled:opacity-50"
    >
      <span className="flex flex-col gap-0.5">
        <span className="font-heading text-lg leading-6 font-semibold tabular-nums">{lead}</span>
        <span className="text-muted-foreground text-xs">{note}</span>
      </span>
      <span className={cn('flex flex-col', tags.length ? 'gap-2' : 'gap-0.5')}>
        {tags.length ? (
          <span className="flex flex-wrap gap-1.5">
            {tags.map(({ label, active }) => (
              <span
                key={label}
                className={cn(
                  'rounded-md px-2 py-0.5 text-xs leading-5 font-medium',
                  active ? 'bg-foreground text-background' : 'bg-secondary'
                )}
              >
                {label}
              </span>
            ))}
          </span>
        ) : null}
        <span className="empty:hidden">{name}</span>
        <span
          title={title}
          className={cn(
            'line-clamp-2 wrap-anywhere',
            tags.length || name ? 'text-muted-foreground text-xs leading-5' : 'leading-6'
          )}
        >
          {title}
        </span>
      </span>
      <span className="text-muted-foreground flex max-w-28 flex-col items-end gap-0.5 text-xs leading-5 tabular-nums *:max-w-full *:truncate">
        {children}
      </span>
    </button>
  )
}
