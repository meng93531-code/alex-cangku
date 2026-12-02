import { useEffect } from 'react'

const SELECTOR = '.card, .btn-primary, .btn-ghost, a[href], button'

export default function InteractionLayer() {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let current: HTMLElement | null = null

    const reset = (el: HTMLElement | null) => {
      if (!el) return
      el.style.setProperty('--rx', '0deg')
      el.style.setProperty('--ry', '0deg')
      el.classList.remove('is-pressed')
      el.classList.remove('is-released')
    }

    const onMove = (event: MouseEvent) => {
      const target = (event.target as Element | null)?.closest?.(SELECTOR)
      const el = target instanceof HTMLElement ? target : null

      if (current && current !== el) reset(current)
      if (!el) {
        current = null
        return
      }

      const rect = el.getBoundingClientRect()
      const px = (event.clientX - rect.left) / rect.width - 0.5
      const py = (event.clientY - rect.top) / rect.height - 0.5
      el.style.setProperty('--rx', `${(-py * 9).toFixed(2)}deg`)
      el.style.setProperty('--ry', `${(px * 11).toFixed(2)}deg`)
      current = el
    }

    const onDown = (event: PointerEvent) => {
      const target = (event.target as Element | null)?.closest?.(SELECTOR)
      if (target instanceof HTMLElement) target.classList.add('is-pressed')
    }
    const onUp = () => {
      document.querySelectorAll('.is-pressed').forEach((el) => {
        el.classList.remove('is-pressed')
        if (el.classList.contains('is-released')) return
        el.classList.add('is-released')
        window.setTimeout(() => el.classList.remove('is-released'), 420)
      })
    }
    const onLeave = () => {
      reset(current)
      current = null
    }

    window.addEventListener('mousemove', onMove, { passive: true })
    window.addEventListener('pointerdown', onDown, { passive: true })
    window.addEventListener('pointerup', onUp, { passive: true })
    window.addEventListener('pointercancel', onUp, { passive: true })
    document.addEventListener('mouseleave', onLeave)

    return () => {
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('pointerdown', onDown)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
      document.removeEventListener('mouseleave', onLeave)
      reset(current)
    }
  }, [])

  return null
}
