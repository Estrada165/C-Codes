// StreamPanel · Tarjeta «Tienda StreamVault» en Configuración (solo proveedores)
import { useEffect, useState } from 'react'
import { Store, KeyRound, Copy, Check, RefreshCw, Unplug, ShieldCheck, Clock, ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Notice, ConfirmDialog } from './ui'
import { toast } from './Toaster'
import { TourButton, useAutoTour } from './Tour'
import { timeAgo, fDate } from '../lib/dates'

const API = import.meta.env.VITE_API_URL || 'http://localhost:3001/api'
const headers = () => ({ 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('sp_token')}` })

export default function StreamVaultConnect({ user }) {
  const [info, setInfo]       = useState(null)     // { connected, hint, createdAt, lastUsedAt }
  const [error, setError]     = useState('')
  const [newKey, setNewKey]   = useState('')       // la clave completa (solo justo después de generarla)
  const [copied, setCopied]   = useState(false)
  const [busy, setBusy]       = useState(false)
  const [confirm, setConfirm] = useState(null)     // 'regen' | 'off'
  useAutoTour('sv-connect', user, { ready: info !== null })

  const load = async () => {
    try {
      const r = await fetch(`${API}/integration/token`, { headers: headers() })
      const d = await r.json().catch(() => ({}))
      if (!r.ok) { setError(d.message || 'No se pudo consultar la conexión'); setInfo({ connected: false }); return }
      setError(''); setInfo(d)
    } catch { setError('Error de conexión'); setInfo({ connected: false }) }
  }
  useEffect(() => { load() }, [])

  const generate = async () => {
    setBusy(true)
    try {
      const r = await fetch(`${API}/integration/token`, { method: 'POST', headers: headers() })
      const d = await r.json().catch(() => ({}))
      if (!r.ok) { toast(d.message || 'No se pudo generar la clave', 'error'); return }
      setNewKey(d.token); setCopied(false)
      await load()
    } finally { setBusy(false); setConfirm(null) }
  }

  const disconnect = async () => {
    setBusy(true)
    try {
      const r = await fetch(`${API}/integration/token`, { method: 'DELETE', headers: headers() })
      if (r.ok) { setNewKey(''); toast('Tienda desconectada', 'warn'); await load() }
      else toast('No se pudo desconectar', 'error')
    } finally { setBusy(false); setConfirm(null) }
  }

  const copy = () => {
    navigator.clipboard.writeText(newKey).catch(() => {})
    setCopied(true); toast('Clave copiada'); setTimeout(() => setCopied(false), 2500)
  }

  const connected = info?.connected
  return (
    <div className="card anim-fade-up-1" data-tour="sv-card" style={{ padding: 24, marginBottom: 16 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
        <h2 style={{ fontSize: '0.92rem', fontWeight: 700, color: 'var(--text-primary)', margin: 0, display: 'flex', alignItems: 'center', gap: 8, flex: 1, minWidth: 0 }}>
          <Store size={17} /> Tienda StreamVault
        </h2>
        <TourButton id="sv-connect" user={user} label="Ver guía de conexión" />
      </div>
      <p style={{ margin: '0 0 18px', fontSize: '0.78rem', color: 'var(--text-muted)', lineHeight: 1.55 }}>
        Conecta tu tienda y cada cuenta que vendas allá le dará al comprador su <b style={{ color: 'var(--text-primary)' }}>propio acceso</b> a este bot, solo para ese correo y por los días del pedido.
      </p>

      {info === null ? (
        <div style={{ padding: 18, textAlign: 'center' }}><span className="spinner" /></div>
      ) : (
        <>
          {error && <Notice tone="warn" style={{ marginBottom: 14 }}>{error}</Notice>}

          <div className="sv-status" data-on={connected ? '1' : '0'}>
            <span className="sv-status-dot" />
            <div style={{ minWidth: 0, flex: 1 }}>
              <p className="sv-status-t">{connected ? 'Conectada' : 'Sin conectar'}</p>
              <p className="sv-status-d">
                {connected
                  ? <>Clave terminada en <span className="mono">…{info.hint}</span> · creada {fDate(info.createdAt)} · {info.lastUsedAt ? <>último uso {timeAgo(info.lastUsedAt, true)}</> : 'aún sin usar'}</>
                  : 'Genera una clave y pégala en StreamVault → Configuración → Bot de códigos.'}
              </p>
            </div>
          </div>

          {newKey && (
            <div className="sv-key anim-pop" data-tour="sv-key">
              <p className="section-cap" style={{ margin: '0 0 8px', display: 'flex', alignItems: 'center', gap: 6 }}><KeyRound size={12} /> Tu clave · cópiala ahora</p>
              <div style={{ display: 'flex', gap: 8, alignItems: 'stretch' }}>
                <code className="sv-key-val mono">{newKey}</code>
                <button type="button" className={copied ? 'btn-ghost' : 'btn-primary'} onClick={copy} style={{ flexShrink: 0 }}>
                  {copied ? <><Check size={15} /> Copiada</> : <><Copy size={15} /> Copiar</>}
                </button>
              </div>
              <p className="sv-key-warn"><ShieldCheck size={13} /> Por seguridad no se vuelve a mostrar. Trátala como una contraseña.</p>
            </div>
          )}

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 16 }}>
            {!connected ? (
              <button type="button" className="btn-primary" data-tour="sv-generate" onClick={generate} disabled={busy || !!error}>
                {busy ? <><span className="spinner" /> Generando...</> : <><KeyRound size={15} /> Generar clave</>}
              </button>
            ) : (
              <>
                <button type="button" className="btn-ghost" data-tour="sv-generate" onClick={() => setConfirm('regen')} disabled={busy}><RefreshCw size={15} /> Generar nueva clave</button>
                <button type="button" className="btn-ghost" onClick={() => setConfirm('off')} disabled={busy} style={{ color: 'var(--color-danger)' }}><Unplug size={15} /> Desconectar</button>
                <Link to="/app/streamvault" className="btn-primary" style={{ textDecoration: 'none', marginLeft: 'auto' }}>Ver ventas <ArrowRight size={14} /></Link>
              </>
            )}
          </div>
        </>
      )}

      {confirm && (
        <ConfirmDialog loading={busy} onCancel={() => setConfirm(null)}
          onConfirm={confirm === 'regen' ? generate : disconnect}
          tone={confirm === 'regen' ? 'brand' : 'danger'}
          icon={confirm === 'regen' ? RefreshCw : Unplug}
          title={confirm === 'regen' ? 'Generar nueva clave' : 'Desconectar tienda'}
          confirmLabel={confirm === 'regen' ? 'Generar' : 'Desconectar'}
          message={confirm === 'regen'
            ? 'La clave actual dejará de funcionar. Tendrás que pegar la nueva en StreamVault.'
            : 'Tu tienda ya no podrá crear accesos nuevos. Los accesos que ya existen siguen funcionando hasta su fecha.'} />
      )}

      <style>{`
        .sv-status { display: flex; align-items: center; gap: 12px; padding: 14px 16px; border-radius: 14px; border: 1px solid var(--border); background: var(--bg-elevated, transparent); }
        .sv-status[data-on="1"] { border-color: var(--color-success-border, rgba(34,197,94,.35)); background: var(--color-success-bg, rgba(34,197,94,.06)); }
        .sv-status-dot { width: 10px; height: 10px; border-radius: 99px; flex-shrink: 0; background: var(--text-muted); }
        .sv-status[data-on="1"] .sv-status-dot { background: var(--color-success, #22c55e); box-shadow: 0 0 10px var(--color-success, #22c55e); }
        .sv-status-t { margin: 0 0 2px; font-size: .86rem; font-weight: 700; color: var(--text-primary); }
        .sv-status-d { margin: 0; font-size: .74rem; color: var(--text-muted); line-height: 1.5; }
        .sv-key { margin-top: 14px; padding: 14px; border-radius: 14px; border: 1px dashed var(--brand-line, rgba(139,92,246,.45)); background: var(--brand-softer, rgba(139,92,246,.05)); }
        .sv-key-val { flex: 1; min-width: 0; padding: 10px 12px; border-radius: 11px; font-size: .78rem; word-break: break-all; color: var(--text-primary); background: var(--input-bg, rgba(0,0,0,.2)); border: 1px solid var(--border); user-select: all; }
        .sv-key-warn { margin: 10px 0 0; display: flex; align-items: center; gap: 6px; font-size: .72rem; color: var(--color-warn, #f59e0b); }
        @media (max-width: 480px) { .sv-key > div { flex-direction: column; } }
      `}</style>
    </div>
  )
}
