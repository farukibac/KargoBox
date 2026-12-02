import { activeProducts } from '../utils/operations.js'
import { useState } from 'react'
import { Box, Plus, Printer, Trash2 } from 'lucide-react'
import { quoteStatuses } from '../data/commerce.js'
import { offsetDate, today } from '../data/seed.js'
import { dateLabel, money, nameOf } from '../utils/business.js'
import { customerLabel, isOpen, quoteNumber, quoteTotals } from '../utils/commerce.js'
import { Badge, Modal } from './ui.jsx'
import { employeesFor } from './commerceFields.js'

const blankLine = () => ({ productId: '', quantity: '1', unitPrice: '', discount: '0' })

export function QuoteEditor({ data, row, opportunityId, onClose, onSave }) {
  const [values, setValues] = useState(() => ({
    opportunityId: opportunityId ?? '', employeeId: data.opportunities.find(item => item.id === opportunityId)?.employeeId ?? '',
    date: today(), validUntil: offsetDate(14), status: 'Taslak', description: '', lines: [blankLine()], ...row,
  }))
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const opportunities = data.opportunities.filter(isOpen)
  const opportunity = opportunities.find(item => item.id === values.opportunityId)
  const customer = data.customers.find(item => item.id === opportunity?.customerId)
  const totals = quoteTotals(values.lines)
  const change = (key, value) => setValues(current => ({ ...current, [key]: value }))
  const updateLine = (index, patch) => change('lines', values.lines.map((line, position) => index === position ? { ...line, ...patch } : line))

  async function submit(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try { await onSave({ ...values, description: values.description.trim() }) }
    catch (failure) { setError(failure.message) }
    finally { setBusy(false) }
  }

  return <Modal title={row ? 'Teklifi düzenle' : 'Yeni teklif'} onClose={onClose} className="wide-dialog"><form onSubmit={submit}>
    <div className="form-grid">
      <label className="wide">Satış fırsatı<select required name="opportunityId" value={values.opportunityId} disabled={Boolean(row || opportunityId)}
        onChange={event => { const selected = opportunities.find(item => item.id === event.target.value); setValues({ ...values, opportunityId: selected.id, employeeId: selected.employeeId ?? '' }) }}>
        <option value="" disabled>Seçiniz</option>{opportunities.map(item => <option key={item.id} value={item.id}>{customerLabel(data.customers.find(person => person.id === item.customerId))} · {data.products.find(product => product.id === item.productId)?.name} · {item.stage}</option>)}
      </select></label>
      <label>Satış temsilcisi<select name="employeeId" required value={values.employeeId} onChange={event => change('employeeId', event.target.value)}><option value="" disabled>Seçiniz</option>{employeesFor(data, 2, values.employeeId).map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
      <label>Teklif durumu<select name="status" value={values.status} onChange={event => change('status', event.target.value)}>{quoteStatuses.map(status => <option key={status}>{status}</option>)}</select></label>
      <label>Teklif tarihi<input name="date" type="date" required max={today()} value={values.date} onChange={event => change('date', event.target.value)} /></label>
      <label>Geçerlilik tarihi<input name="validUntil" type="date" required min={values.date} value={values.validUntil} onChange={event => change('validUntil', event.target.value)} /></label>
    </div>
    <div className="quote-line-header"><h3>Ürün kalemleri</h3><button className="button secondary" type="button" disabled={values.lines.length >= 30} onClick={() => change('lines', [...values.lines, blankLine()])}><Plus size={16} />Ürün ekle</button></div>
    {values.lines.map((line, index) => <div className="quote-line" key={index}>
      <label>Ürün<select name={'product-' + index} required value={line.productId} onChange={event => {
        const product = data.products.find(item => item.id === event.target.value)
        updateLine(index, { productId: product.id, unitPrice: product.unitPrice })
      }}><option value="" disabled>Seçiniz</option>{activeProducts(data.products).map(product => <option key={product.id} value={product.id}>{product.name} ({product.stock} stok)</option>)}</select></label>
      <label>Miktar<input required name={'quantity-' + index} type="number" min="1" max="1000000" step="1" value={line.quantity} onChange={event => updateLine(index, { quantity: event.target.value })} /></label>
      <label>Birim fiyat (₺)<input required name={'price-' + index} type="number" min="0" max="1000000000" step=".01" value={line.unitPrice} onChange={event => updateLine(index, { unitPrice: event.target.value })} /></label>
      <label>İndirim (%)<input required name={'discount-' + index} type="number" min="0" max="100" step=".01" value={line.discount} onChange={event => updateLine(index, { discount: event.target.value })} /></label>
      <button type="button" className="icon-button delete" disabled={values.lines.length <= 1} aria-label={index + 1 + '. ürün satırını kaldır'} onClick={() => change('lines', values.lines.filter((_, position) => position !== index))}><Trash2 size={17} /></button>
    </div>)}
    <div className="form-grid"><label className="wide">Açıklama<textarea name="description" rows={2} maxLength={500} value={values.description} onChange={event => change('description', event.target.value)} /></label></div>
    <div className="quote-totals"><span>Müşteri <strong>{customer ? customerLabel(customer) : '—'}</strong></span><span>Ara toplam <strong>{money(totals.subtotal)}</strong></span><span>İndirim <strong>{money(totals.discount)}</strong></span><span>Toplam <strong>{money(totals.total)}</strong></span></div>
    {error && <p className="form-error" role="alert">{error}</p>}
    <div className="dialog-actions"><button type="button" className="button secondary" onClick={onClose}>Vazgeç</button><button type="submit" className="button primary" disabled={busy}>Teklifi kaydet</button></div>
  </form></Modal>
}

export function QuotePreview({ quote, data, onClose }) {
  return <Modal title="Teklif önizleme" className="wide-dialog quote-preview" onClose={onClose}>
    <article className="print-quote">
      <header className="print-header"><div className="department-title"><span className="brand-icon"><Box size={24} /></span><div><h2>{data.settings.company.name}</h2><small>{data.settings.company.slogan}</small></div></div>
        <div><strong>Satış teklifi</strong><small>{quoteNumber(quote.number)}</small></div></header>
      <dl className="details"><div><dt>Müşteri</dt><dd>{quote.customerName}</dd></div>
        <div><dt>Satış temsilcisi</dt><dd>{quote.employeeName ?? nameOf(data.employees.find(row => row.id === quote.employeeId))}</dd></div>
        <div><dt>Teklif tarihi</dt><dd>{dateLabel(quote.date)}</dd></div><div><dt>Geçerlilik tarihi</dt><dd>{dateLabel(quote.validUntil)}</dd></div>
        <div><dt>Durum</dt><dd><Badge>{quote.status}</Badge></dd></div></dl>
      <div className="table-scroll"><table><thead><tr><th>Ürün</th><th>Miktar</th><th>Birim fiyat</th><th>İndirim</th><th>Tutar</th></tr></thead><tbody>
        {quote.lines.map((line, index) => <tr key={index}><td>{line.productName}</td><td>{line.quantity}</td><td>{money(line.unitPrice)}</td><td>%{line.discount}</td><td>{money(quoteTotals([line]).total)}</td></tr>)}
      </tbody></table></div>
      <div className="quote-totals"><span>Ara toplam <strong>{money(quote.subtotal)}</strong></span><span>İndirim <strong>{money(quote.discount)}</strong></span><span>Teklif tutarı <strong>{money(quote.total)}</strong></span></div>
      {quote.description && <p className="modal-context">{quote.description}</p>}
    </article>
    <div className="dialog-actions"><button className="button secondary" onClick={onClose}>Kapat</button><button className="button primary" onClick={() => window.print()}><Printer size={17} />Yazdır</button></div>
  </Modal>
}

