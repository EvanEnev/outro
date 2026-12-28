import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { isAndroid } from '@renderer/lib/platform'
import { ARROWS, nearest } from '@renderer/lib/spatial'

const FOCUSABLE = ':is(header, main) :is(a[href], button, input):not([tabindex="-1"], :disabled)'
const EDITING = 'input, textarea, [role=combobox], [role=listbox], [role=dialog]'

const TITLE = /^#\/(movie|tv)\/\d/
const TYPING = 'input, textarea, [role=listbox], [role=dialog]'

function flip(e: KeyboardEvent): void {
  if (e.repeat || document.activeElement?.closest(TYPING)) return
  document.querySelector<HTMLElement>(`[data-flip=${e.key}]`)?.click()
}

/** A remote gets to the flip buttons past the last button of the first screen */
function orFlipButton(
  active: HTMLElement,
  key: string,
  found: HTMLElement | undefined
): HTMLElement | undefined {
  if (!active.closest('main') || window.scrollY > 0) return found
  const shown = found?.closest('main') && found.getBoundingClientRect().top < window.innerHeight
  return shown ? found : (document.querySelector<HTMLElement>(`[data-flip=${key}]`) ?? found)
}

function moveFocus(e: KeyboardEvent): void {
  const active = document.activeElement as HTMLElement
  const leavingSearch = active.matches('[type=search]') && e.key === 'ArrowDown'
  if (active.closest(EDITING) && !leavingSearch) return

  const items = [...document.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) =>
    el.checkVisibility()
  )
  const found =
    active === document.body
      ? items.find((el) => el.closest('main') && el.getBoundingClientRect().top >= 0)
      : items[
          nearest(
            active.getBoundingClientRect(),
            items.map((el) => el.getBoundingClientRect()),
            ARROWS[e.key]
          )
        ]
  const next = orFlipButton(active, e.key, found)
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
      } else if (!e.altKey && !e.ctrlKey && !e.shiftKey && !e.metaKey) {
        // On a title page arrows flip titles and scroll, Tab moves the focus; a remote has no Tab
        if (!isAndroid && TITLE.test(window.location.hash)) flip(e)
        else moveFocus(e)
      }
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
