import { useEffect, useRef, useState } from 'react'
import { Inbox, X } from 'lucide-react'
import { validate } from '../utils/business.js'

export function PageHeading({ section, title, description, actions }) {
  return <header className="page-heading"><div><div className="eyebrow">{section}</div><h1>{title}</h1><p>{description}</p></div>{actions && <div className="actions">{actions}</div>}</header>
}

export function Stat({ icon: Icon, label, value, note, tone = 'blue' }) {
  return <article className="panel stat"><div className="stat-top"><span>{label}</span><span className={'icon-tile ' + tone}><Icon size={19} /></span></div><strong>{value}</strong>{note && <small>{note}</small>}</article>
}

export function Panel({ title, subtitle, action, children, className = '' }) {
  return <section className={'panel ' + className}><header className="panel-heading"><div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>{action}</header>{children}</section>
}

export function Empty({ children }) {
  return <div className="empty"><Inbox size={23} /><p>{children}</p></div>
}

export function Badge({ children }) {
  const tone = ['Aktif', 'Onaylandı', 'Tamamlandı', 'Kazanıldı', 'Teslim Edildi', 'Teslim Alındı'].includes(children) ? 'green'
    : ['İzinli', 'Bekliyor', 'Yüksek'].includes(children) ? 'amber'
      : ['Reddedildi', 'Kaybedildi', 'Teslimat Başarısız', 'İptal Edildi'].includes(children) ? 'red' : children === 'Devam Ediyor' ? 'blue' : 'muted'
  return <span className={'badge ' + tone}>{children}</span>
}

export function Modal({ title, onClose, children, className }) {
  const ref = useRef(null)
  useEffect(() => {
    const dialog = ref.current
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return <dialog className={className} ref={ref} aria-labelledby="dialog-title" onCancel={event => { event.preventDefault(); onClose() }}>
    <div className="dialog-heading"><h2 id="dialog-title">{title}</h2><button className="icon-button" aria-label="Pencereyi kapat" onClick={onClose}><X size={20} /></button></div>
    {children}
  </dialog>
}

export function Confirm({ title, children, onClose, onConfirm }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function confirm() {
    setBusy(true)
    try { await onConfirm() } catch (failure) { setError(failure.message) } finally { setBusy(false) }
  }
  return <Modal title={title} onClose={onClose}><p>{children}</p>{error && <p className="form-error" role="alert">{error}</p>}<div className="dialog-actions"><button autoFocus className="button secondary" onClick={onClose}>Vazgeç</button><button className="button danger" disabled={busy} onClick={confirm}>Sil</button></div></Modal>
}

export function RecordForm({ initial, fields, onClose, onSave, check, onChange, submitLabel = 'Kaydet' }) {
  const [values, setValues] = useState(initial)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function submit(event) {
    event.preventDefault()
    const cleaned = Object.fromEntries(Object.entries(values).map(([key, value]) => [key, typeof value === 'string' ? value.trim() : value]))
    const message = validate(cleaned, fields.filter(field => field.required !== false || cleaned[field.key]).map(field => [field.key, field.label, field.type, field.min, field.max])) || check?.(cleaned)
    if (message) { setError(message); return }
    setBusy(true)
    try { await onSave(cleaned) } catch (failure) { setError(failure.message) } finally { setBusy(false) }
  }
  return <form onSubmit={submit}>
    <div className="form-grid">{fields.map(({ key, label, type = 'text', options, min, max, step, wide, required = true }) => {
      const props = { name: key, value: values[key] ?? '', required, onChange: event => { setError(''); setValues({ ...values, [key]: event.target.value }); onChange?.(key, event.target.value) } }
      return <label key={key} className={wide ? 'wide' : ''}>{label}
        {options ? <select {...props}><option value="" disabled={required}>{required ? 'Seçiniz' : 'Yok'}</option>{options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select>
          : type === 'textarea' ? <textarea {...props} maxLength={500} rows={3} />
            : <input {...props} type={type} min={min} max={max} step={step} maxLength={type === 'text' ? 120 : undefined} />}
      </label>
    })}</div>
    {error && <p className="form-error" role="alert">{error}</p>}
    <div className="dialog-actions">{onClose && <button type="button" className="button secondary" onClick={onClose}>Vazgeç</button>}<button type="submit" className="button primary" disabled={busy}>{submitLabel}</button></div>
  </form>
}

