import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

/**
 * Titolo grande della pagina. Quando scorre fuori vista, compare in alto una barra
 * traslucida compatta con il titolo (come nelle app Apple): sai sempre dove sei.
 */
export function PageHeader({ title, eyebrow, actions }: { title: string; eyebrow?: string; actions?: ReactNode }) {
  const titleRef = useRef<HTMLHeadingElement>(null)
  const [collapsed, setCollapsed] = useState(false)
  const [slot, setSlot] = useState<HTMLElement | null>(null)

  useEffect(() => {
    setSlot(document.getElementById('nav-bar-slot'))
    const el = titleRef.current
    const root = document.querySelector<HTMLElement>('.content')
    if (!el || !root) return
    const io = new IntersectionObserver(([entry]) => setCollapsed(!entry.isIntersecting), {
      root,
      rootMargin: '-44px 0px 0px 0px',
      threshold: 0,
    })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  return (
    <>
      {slot &&
        createPortal(
          <div className="nav-bar" data-visible={collapsed} aria-hidden={!collapsed}>
            <span className="nav-bar-title">{title}</span>
          </div>,
          slot,
        )}
      <header className="page-header">
        <div>
          {eyebrow && <p className="eyebrow">{eyebrow}</p>}
          <h1 ref={titleRef}>{title}</h1>
        </div>
        {actions && <div className="header-actions">{actions}</div>}
      </header>
    </>
  )
}
