// StreamPanel v3 · Lista desplegable con estilo propio (reemplaza al <select> nativo)
// - Se ve igual en todos los navegadores, en modo claro y oscuro.
// - Teclado: ↑ ↓ para moverse, Enter para elegir, Esc para cerrar. Con muchas opciones, buscador.
// options: [{ value, label, sub? }]
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ChevronDown, Check, Search } from 'lucide-react'

export default function Select({ value, onChange, options, placeholder = 'Selecciona…', active, className = '', style, ariaLabel, searchAt = 7, mono, dataTour }) {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const [hi, setHi] = useState(0)
  const [pos, setPos] = useState(null)
  const btn = useRef(null), pop = useRef(null), list = useRef(null)
  const current = options.find(o => o.value === value)
  const searchable = options.length >= searchAt
  const shown = useMemo(() => {
    const t = q.trim().toLowerCase()
    return t ? options.filter(o => `${o.label} ${o.sub || ''}`.toLowerCase().includes(t)) : options
  }, [q, options])

  const place = () => {
    const r = btn.current?.getBoundingClientRect(); if (!r) return
    const below = window.innerHeight - r.bottom, maxH = 320
    const up = below < Math.min(maxH, 220) && r.top > below
    setPos({ left: r.left, width: Math.max(r.width, 220), top: up ? undefined : r.bottom + 6, bottom: up ? window.innerHeight - r.top + 6 : undefined, maxH: Math.min(maxH, (up ? r.top : below) - 16) })
  }
  useLayoutEffect(() => { if (open) place() }, [open])
  useEffect(() => {
    if (!open) return
    setQ(''); setHi(Math.max(0, options.findIndex(o => o.value === value)))
    const onDown = (e) => { if (!btn.current?.contains(e.target) && !pop.current?.contains(e.target)) setOpen(false) }
    const onMove = () => place()
    document.addEventListener('pointerdown', onDown)
    window.addEventListener('resize', onMove); window.addEventListener('scroll', onMove, true)
    return () => { document.removeEventListener('pointerdown', onDown); window.removeEventListener('resize', onMove); window.removeEventListener('scroll', onMove, true) }
  }, [open])
  useEffect(() => { list.current?.querySelector(`[data-i="${hi}"]`)?.scrollIntoView({ block: 'nearest' }) }, [hi, open])

  const choose = (o) => { onChange(o.value); setOpen(false); btn.current?.focus() }
  const onKey = (e) => {
    if (!open && ['ArrowDown', 'Enter', ' '].includes(e.key)) { e.preventDefault(); setOpen(true); return }
    if (!open) return
    if (e.key === 'Escape') { e.preventDefault(); setOpen(false) }
    else if (e.key === 'ArrowDown') { e.preventDefault(); setHi(i => Math.min(shown.length - 1, i + 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setHi(i => Math.max(0, i - 1)) }
    else if (e.key === 'Enter') { e.preventDefault(); if (shown[hi]) choose(shown[hi]) }
  }

  return (
    <>
      <button ref={btn} type="button" className={`sel-btn input-field${active ? ' is-active' : ''}${open ? ' open' : ''} ${className}`} style={style}
        onClick={() => setOpen(o => !o)} onKeyDown={onKey} aria-haspopup="listbox" aria-expanded={open} aria-label={ariaLabel} data-tour={dataTour}>
        <span className={`sel-val${current ? '' : ' ph'}${mono ? ' mono' : ''}`}>{current ? current.label : placeholder}</span>
        <ChevronDown size={16} className="sel-caret" />
      </button>
      {open && pos && createPortal(
        <div ref={pop} className="sel-pop" role="listbox" onKeyDown={onKey}
          style={{ left: Math.min(pos.left, window.innerWidth - pos.width - 8), width: pos.width, top: pos.top, bottom: pos.bottom, maxHeight: pos.maxH }}>
          {searchable && (
            <div className="sel-search">
              <Search size={14} />
              <input autoFocus value={q} onChange={e => { setQ(e.target.value); setHi(0) }} placeholder="Buscar…" aria-label="Buscar" />
            </div>
          )}
          <div ref={list} className="sel-list">
            {shown.length === 0 && <p className="sel-empty">Sin resultados</p>}
            {shown.map((o, i) => (
              <button key={o.value} type="button" data-i={i} role="option" aria-selected={o.value === value}
                className={`sel-opt${i === hi ? ' hi' : ''}${o.value === value ? ' on' : ''}`}
                onMouseEnter={() => setHi(i)} onClick={() => choose(o)}>
                <span style={{ minWidth: 0, flex: 1 }}>
                  <span className={`sel-opt-l${mono ? ' mono' : ''}`}>{o.label}</span>
                  {o.sub && <span className="sel-opt-s">{o.sub}</span>}
                </span>
                {o.value === value && <Check size={15} className="sel-check" />}
              </button>
            ))}
          </div>
        </div>,
        document.body
      )}
    </>
  )
}
