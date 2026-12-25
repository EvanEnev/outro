import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { ARROWS, nearest } from '@renderer/lib/spatial'

const FOCUSABLE = ':is(header, main) :is(a[href], button, input):not([tabindex="-1"], :disabled)'
const EDITING = 'input, textarea, [role=combobox], [role=listbox], [role=dialog]'

function moveFocus(e: KeyboardEvent): void {
  const active = document.activeElement as HTMLElement
  const leavingSearch = active.matches('[type=search]') && e.key === 'ArrowDown'
  if (active.closest(EDITING) && !leavingSearch) return

  const items = [...document.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) =>
    el.checkVisibility()
  )
  const next =
    active === document.body
      ? items.find((el) => el.closest('main') && el.getBoundingClientRect().top >= 0)
      : items[
          nearest(
            active.getBoundingClientRect(),
            items.map((el) => el.getBoundingClientRect()),
            ARROWS[e.key]
          )
        ]
  if (!next) return
  e.preventDefault()
  next.focus()
}

export function useHotkeys(): void {
  const navigate = useNavigate()

  useEffect(() => {
    const go = (delta: number): void => {
      ;(document.activeElement as HTMLElement | null)?.blur()
      navigate(delta)
    }
    const onKey = (e: KeyboardEvent): void => {
      if (e.defaultPrevented || !ARROWS[e.key]) return
      if (e.altKey && ARROWS[e.key][0]) {
        e.preventDefault()
        go(ARROWS[e.key][0])
      } else if (!e.altKey && !e.ctrlKey && !e.shiftKey && !e.metaKey) moveFocus(e)
    }
    const onMouse = (e: MouseEvent): void => {
      if (e.button !== 3 && e.button !== 4) return
      e.preventDefault()
      go(e.button === 3 ? -1 : 1)
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('mouseup', onMouse)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('mouseup', onMouse)
    }
  }, [navigate])
}
