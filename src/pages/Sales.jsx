import { activeProducts } from '../utils/operations.js'
import { useState } from 'react'
import { BriefcaseBusiness, CircleDollarSign, Eye, Pencil, Plus, Target, TrendingUp, Trash2, UserPlus, Users, Wallet } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { useBusiness } from '../context/useBusiness.js'
import { customerStatuses, customerTypes, lost, stages, won } from '../data/commerce.js'
import { priorities, today } from '../data/seed.js'
import { dateLabel, fold, money, nameOf, optionsOf, total } from '../utils/business.js'
import { customerLabel, isOpen, metricMoney, percent, quoteNumber, repMetrics } from '../utils/commerce.js'
import { Badge, Confirm, Empty, Modal, PageHeading, Panel, RecordForm, Stat } from '../components/ui.jsx'
import { blankCustomer, customerFields, employeesFor, moneyField, selectRows } from '../components/commerceFields.js'
import CustomerDetail from '../components/CustomerDetail.jsx'
import { QuoteEditor, QuotePreview } from '../components/Quotes.jsx'

const tabs = ['Satış hattı', 'Müşteriler', 'Teklifler', 'Temsilci performansı']
const blankOpportunity = { customerId: '', employeeId: '', productId: '', estimate: '', priority: 'Normal', description: '' }

function Kanban({ data, onOpen, onMove }) {
  const [dragged, setDragged] = useState('')
  const [over, setOver] = useState('')
  return <div className="kanban" tabIndex={0} aria-label="Satış hattı sütunları">{stages.map((stage, index) => {
    const rows = data.opportunities.filter(row => row.stage === stage)
    return <section key={stage} className={'lane lane-' + index + (over === stage ? ' drag-over' : '')} aria-label={stage}
      onDragOver={event => { if (dragged) { event.preventDefault(); event.dataTransfer.dropEffect = 'move'; setOver(stage) } }}
      onDragLeave={event => { if (!(event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget))) setOver('') }}
      onDrop={event => { event.preventDefault(); const id = event.dataTransfer.getData('application/x-kargobox-opportunity') || dragged
        setDragged(''); setOver(''); if (id) onMove(id, stage) }}>
      <header><div><h3>{stage}</h3><span>{rows.length}</span></div><small>{money(total(rows, 'estimate'))}</small></header>
      {rows.length ? rows.map(row => <button key={row.id} className={'deal-card' + (dragged === row.id ? ' dragging' : '')} draggable={row.stage !== won}
        data-opportunity={row.id} onDragStart={event => { event.dataTransfer.setData('application/x-kargobox-opportunity', row.id); event.dataTransfer.effectAllowed = 'move'; setDragged(row.id) }}
        onDragEnd={() => { setDragged(''); setOver('') }} onClick={() => onOpen(row.id)}>
        <div className="deal-name">{customerLabel(data.customers.find(item => item.id === row.customerId))}</div>
        <small>{data.products.find(item => item.id === row.productId)?.name ?? '—'}</small>
        <strong className="deal-value">{money(row.estimate)}</strong>
        <div className="deal-meta"><span>{nameOf(data.employees.find(item => item.id === row.employeeId))}</span><Badge>{row.priority}</Badge></div>
        <div className="deal-footer"><span>{row.source || '—'}</span><time dateTime={row.updatedAt}>{dateLabel(row.updatedAt)}</time></div>
      </button>) : <p className="lane-empty">Fırsat yok</p>}
    </section>
  })}</div>
}

function QuoteTable({ rows, data, onPreview, onEdit, onComplete }) {
  if (!rows.length) return <Empty>Teklif kaydı bulunmuyor.</Empty>
  return <div className="table-scroll"><table><thead><tr><th>Teklif</th><th>Müşteri / temsilci</th><th>Tutar</th><th>Geçerlilik</th><th>Durum</th><th>İşlemler</th></tr></thead><tbody>{rows.map(row => {
    const opportunity = data.opportunities.find(item => item.id === row.opportunityId)
    const editable = !row.saleId && opportunity && isOpen(opportunity)
    return <tr key={row.id}><td><button className="text-button" onClick={() => onPreview(row.id)}>{quoteNumber(row.number)}</button><small>{dateLabel(row.date)}</small></td>
      <td><strong>{row.customerName}</strong><small>{row.employeeName ?? nameOf(data.employees.find(item => item.id === row.employeeId))}</small></td>
      <td>{money(row.total)}</td><td>{dateLabel(row.validUntil)}</td><td><Badge>{row.saleId ? 'Tamamlandı' : row.status}</Badge></td>
      <td><div className="row-actions"><button className="icon-button" title="Önizle" aria-label={quoteNumber(row.number) + ' önizle'} onClick={() => onPreview(row.id)}><Eye size={17} /></button>
        {editable && <button className="icon-button" title="Düzenle" aria-label={quoteNumber(row.number) + ' düzenle'} onClick={() => onEdit(row.id)}><Pencil size={16} /></button>}
        {editable && row.status === 'Onaylandı' && <button className="text-button" onClick={() => onComplete(opportunity.id, row.id)}>Satışı tamamla</button>}</div></td></tr>
  })}</tbody></table></div>
}

export default function Sales() {
  const { data, run } = useBusiness()
  const [params, setParams] = useSearchParams()
  const [tab, setTab] = useState(tabs[0])
  const [modal, setModal] = useState(null)
  const [query, setQuery] = useState('')
  const [type, setType] = useState('')
  const [status, setStatus] = useState('')
  const [pageError, setPageError] = useState('')
  const [notice, setNotice] = useState('')
  const stats = repMetrics(data)
  const staff = employeesFor(data, 2, modal?.row?.employeeId)
  const activeStaff = employeesFor(data, 2)
  const openOpportunities = data.opportunities.filter(isOpen)
  const opportunitiesAvailable = Boolean(data.customers.length && activeStaff.length && activeProducts(data.products).length)
  const customer = data.customers.find(row => row.id === (modal?.kind === 'customer-detail' ? modal.id : params.get('musteri')))
  const opportunity = data.opportunities.find(row => row.id === modal?.opportunityId)
  const associated = data.customers.find(row => row.id === opportunity?.customerId)
  const selectedQuote = data.quotes.find(row => row.id === modal?.quoteId)
  const relatedQuotes = opportunity ? data.quotes.filter(row => row.opportunityId === opportunity.id) : []
  const approved = relatedQuotes.filter(row => row.status === 'Onaylandı' && !row.saleId && row.validUntil >= today())
  const filteredCustomers = data.customers.filter(row => (!type || row.type === type) && (!status || row.status === status)
    && fold([row.name, row.company, row.email, row.phone, row.source].join(' ')).includes(fold(query.trim())))
  const reps = data.employees.filter(row => row.department === 2 || data.opportunities.some(deal => deal.employeeId === row.id) || data.sales.some(sale => sale.employeeId === row.id))

  function close() { setModal(null); if (params.has('musteri')) setParams({}) }
  function open(value) { setPageError(''); setNotice(''); setModal(value); if (params.has('musteri')) setParams({}) }
  async function save(command, values, message) {
    await run(command, values)
    close()
    if (message) setNotice(message)
  }
  const openDeal = id => open({ kind: 'deal', opportunityId: id })
  const preview = id => open({ kind: 'preview', quoteId: id })
  const editQuote = id => open({ kind: 'quote', quoteId: id })
  const complete = (opportunityId, quoteId) => open({ kind: 'complete', opportunityId, quoteId })

  async function move(id, stage) {
    const row = data.opportunities.find(item => item.id === id)
    if (!row || row.stage === stage || row.stage === won) return
    setPageError('')
    setNotice('')
    if (stage === won) { complete(id); return }
    if (stage === lost) { open({ kind: 'lost', opportunityId: id }); return }
    try { await save('moveOpportunity', { opportunityId: id, stage }, 'Satış aşaması güncellendi.') }
    catch (failure) { setPageError(failure.message) }
  }

  return <>
    <PageHeading section="Departmanlar" title="Satış ve CRM" description="Müşterileri, satış fırsatlarını ve teklifleri tek çalışma alanında yönetin."
      actions={<><button className="button secondary" onClick={() => open({ kind: 'customer', row: blankCustomer() })}><UserPlus size={18} />Yeni müşteri</button>
        <button className="button primary" disabled={!opportunitiesAvailable} onClick={() => open({ kind: 'opportunity', row: blankOpportunity })}><Plus size={18} />Yeni fırsat</button></>} />
    <div className="stats four">
      <Stat icon={Wallet} label="Toplam satış geliri" value={money(stats.revenue)} />
      <Stat icon={BriefcaseBusiness} label="Aktif satış fırsatları" value={stats.open} />
      <Stat icon={CircleDollarSign} label="Potansiyel satış değeri" value={money(stats.potential)} tone="violet" />
      <Stat icon={Target} label="Kazanılan satışlar" value={stats.wins} note="Satış hattında tamamlanan" tone="green" />
      <Stat icon={Target} label="Kaybedilen satışlar" value={stats.losses} note="Satış hattında kaybedilen" tone="red" />
      <Stat icon={TrendingUp} label="Satış başarı oranı" value={percent(stats.rate)} note={stats.rate == null ? 'Kapanan fırsat bulunmuyor' : 'Kazanılan / kapanan fırsatlar'} tone="green" />
      <Stat icon={CircleDollarSign} label="Ortalama satış tutarı" value={metricMoney(stats.average)} note={stats.average == null ? 'Tamamlanan satış bulunmuyor' : undefined} tone="amber" />
      <Stat icon={Users} label="Satış temsilcisi" value={reps.length} note="Performans sekmesinden izleyin" />
    </div>
    <div className="section-tabs page-tabs" aria-label="Satış ve CRM bölümleri">{tabs.map(label => <button key={label} aria-pressed={tab === label} onClick={() => { setTab(label); setPageError(''); setNotice('') }}>{label}</button>)}</div>
    {pageError && <p className="form-error" role="alert">{pageError}</p>}
    {notice && <p className="commerce-notice" role="status">{notice}</p>}
    {tab === tabs[0] && <Panel title="Satış hattı" subtitle="Bir kartı sürükleyin veya kart detayından aşamasını değiştirin.">
      <Kanban data={data} onOpen={openDeal} onMove={move} />
    </Panel>}
    {tab === tabs[1] && <Panel title="Müşteri listesi" subtitle={filteredCustomers.length + ' kayıt gösteriliyor'}>
      <div className="filters"><input aria-label="Müşteri ara" placeholder="Müşteri, şirket veya e-posta" value={query} onChange={event => setQuery(event.target.value)} />
        <select aria-label="Müşteri türüne göre filtrele" value={type} onChange={event => setType(event.target.value)}><option value="">Tüm müşteri türleri</option>{customerTypes.map(label => <option key={label}>{label}</option>)}</select>
        <select aria-label="Müşteri durumuna göre filtrele" value={status} onChange={event => setStatus(event.target.value)}><option value="">Tüm durumlar</option>{customerStatuses.map(label => <option key={label}>{label}</option>)}</select></div>
      {filteredCustomers.length ? <div className="table-scroll"><table><thead><tr><th>Müşteri</th><th>İletişim</th><th>Tür</th><th>Kaynak</th><th>Durum</th><th>İşlemler</th></tr></thead>
        <tbody>{filteredCustomers.map(row => <tr key={row.id}><td><button className="text-button person-name" onClick={() => open({ kind: 'customer-detail', id: row.id })}>{customerLabel(row)}</button>{row.company && row.company !== row.name && <small>{row.name}</small>}</td>
          <td>{row.email}<small>{row.phone}</small></td><td>{row.type}</td><td>{row.source}<small>{data.campaigns.find(item => item.id === row.campaignId)?.name}</small></td><td><Badge>{row.status}</Badge></td>
          <td><div className="row-actions"><button className="icon-button" aria-label={row.name + ' detay'} onClick={() => open({ kind: 'customer-detail', id: row.id })}><Eye size={17} /></button>
            <button className="icon-button" aria-label={row.name + ' düzenle'} onClick={() => open({ kind: 'customer', row })}><Pencil size={16} /></button>
            <button className="icon-button delete" aria-label={row.name + ' sil'} onClick={() => open({ kind: 'delete', row })}><Trash2 size={16} /></button></div></td></tr>)}</tbody></table></div> : <Empty>Eşleşen müşteri bulunamadı.</Empty>}
    </Panel>}
    {tab === tabs[2] && <Panel title="Satış teklifleri" subtitle={data.quotes.length + ' teklif'} action={<button className="button primary" disabled={!openOpportunities.length || !activeStaff.length} onClick={() => open({ kind: 'quote' })}><Plus size={17} />Yeni teklif</button>}>
      <QuoteTable rows={[...data.quotes].sort((a, b) => b.number - a.number)} data={data} onPreview={preview} onEdit={editQuote} onComplete={complete} />
    </Panel>}
    {tab === tabs[3] && <Panel title="Satış temsilcisi performansı" subtitle="Temsilci ataması bulunan fırsatlar ve tamamlanan satışlar">
      {reps.length ? <div className="table-scroll"><table><thead><tr><th>Temsilci</th><th>Aktif fırsat</th><th>Potansiyel tutar</th><th>Kazanılan</th><th>Kaybedilen</th><th>Başarı oranı</th><th>Satış geliri</th></tr></thead>
        <tbody>{reps.map(row => { const rep = repMetrics(data, row.id); return <tr key={row.id}><td><strong>{nameOf(row)}</strong><small>{row.position}</small></td><td>{rep.open}</td><td>{money(rep.potential)}</td><td>{rep.wins}</td><td>{rep.losses}</td><td>{percent(rep.rate)}</td><td>{money(rep.revenue)}</td></tr> })}</tbody></table></div> : <Empty>Satış temsilcisi bulunmuyor.</Empty>}
    </Panel>}
    {customer && !modal?.row && (modal?.kind === 'customer-detail' || !modal) && <CustomerDetail key={customer.id} customer={customer} data={data} run={run} onClose={close} onEdit={() => open({ kind: 'customer', row: customer })} />}
    {modal?.kind === 'customer' && <Modal title={modal.row.id ? 'Müşteriyi düzenle' : 'Yeni müşteri'} onClose={close}>
      <RecordForm initial={modal.row} fields={customerFields(data, { selected: modal.row.campaignId })} onClose={close} onSave={values => save('saveCustomer', values, 'Müşteri kaydedildi.')} />
    </Modal>}
    {modal?.kind === 'delete' && <Confirm title="Müşteri silinsin mi?" onClose={close} onConfirm={() => save('deleteCustomer', { id: modal.row.id }, 'Müşteri silindi.')}>
      “{customerLabel(modal.row)}” ile ilişkili açık veya kaybedilmiş fırsatlar ve teklifler silinir. Satış veya sipariş geçmişi olan müşteriler korunur.
    </Confirm>}
    {modal?.kind === 'opportunity' && <Modal title={modal.row.id ? 'Fırsatı düzenle' : 'Yeni fırsat'} onClose={close}><RecordForm initial={modal.row} onClose={close}
      fields={[
        ...(!modal.row.id ? [{ key: 'customerId', label: 'Müşteri', options: selectRows(data.customers, customerLabel) }] : []),
        { key: 'employeeId', label: 'Satış temsilcisi', options: staff },
        { key: 'productId', label: 'İlgilenilen ürün', options: selectRows(activeProducts(data.products)) }, moneyField('estimate', 'Tahmini satış değeri (₺)'),
        { key: 'priority', label: 'Öncelik', options: optionsOf(priorities) },
        { key: 'description', label: 'Açıklama', type: 'textarea', wide: true, required: false },
      ]} onSave={values => save('saveOpportunity', values, 'Satış fırsatı kaydedildi.')} /></Modal>}
    {modal?.kind === 'deal' && opportunity && <Modal title={customerLabel(associated)} onClose={close} className="wide-dialog"><div className="detail-top"><Badge>{opportunity.stage}</Badge>
      <div className="actions"><button className="button secondary" onClick={() => open({ kind: 'customer-detail', id: opportunity.customerId })}>Müşteri detayı</button>
        {opportunity.stage !== won && <button className="button secondary" onClick={() => open({ kind: 'opportunity', row: opportunity })}><Pencil size={16} />Fırsatı düzenle</button>}
        {isOpen(opportunity) && <button className="button primary" disabled={!activeStaff.length} onClick={() => open({ kind: 'quote', opportunityId: opportunity.id })}><Plus size={17} />Yeni teklif</button>}</div></div>
      <dl className="details">{[
        ['Satış temsilcisi', nameOf(data.employees.find(row => row.id === opportunity.employeeId))], ['Tahmini değer', money(opportunity.estimate)],
        ['Ürün', data.products.find(row => row.id === opportunity.productId)?.name ?? '—'], ['Öncelik', opportunity.priority],
        ['Pazarlama kaynağı', opportunity.source ?? '—'], ['Son işlem', dateLabel(opportunity.updatedAt)],
        ...(opportunity.lossReason ? [['Kayıp nedeni', opportunity.lossReason]] : []),
      ].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      {opportunity.description && <p className="modal-context">{opportunity.description}</p>}
      {opportunity.stage !== won && <label className="stage-label">Satış aşamasını değiştir<select value={opportunity.stage} onChange={event => { void move(opportunity.id, event.target.value) }}>{stages.map(stage => <option key={stage}>{stage}</option>)}</select></label>}
      {relatedQuotes.length > 0 && <><h3 className="section-title">İlgili teklifler</h3><QuoteTable rows={relatedQuotes} data={data} onPreview={preview} onEdit={editQuote} onComplete={complete} /></>}
      {pageError && <p className="form-error" role="alert">{pageError}</p>}
    </Modal>}
    {modal?.kind === 'lost' && opportunity && <Modal title="Fırsatı kaybedildi olarak işaretle" onClose={close}><RecordForm initial={{ lossReason: opportunity.lossReason ?? '' }}
      fields={[{ key: 'lossReason', label: 'Kayıp nedeni', type: 'textarea', wide: true }]} onClose={close}
      onSave={values => save('moveOpportunity', { ...values, opportunityId: opportunity.id, stage: lost }, 'Kayıp nedeni kaydedildi.')} /></Modal>}
    {modal?.kind === 'quote' && <QuoteEditor key={selectedQuote?.id ?? modal.opportunityId ?? 'new'} data={data} row={selectedQuote} opportunityId={modal.opportunityId} onClose={close}
      onSave={values => save('saveQuote', values, 'Teklif kaydedildi.')} />}
    {modal?.kind === 'preview' && selectedQuote && <QuotePreview quote={selectedQuote} data={data} onClose={close} />}
    {modal?.kind === 'complete' && opportunity && <Modal title="Satışı tamamla" onClose={close}>
      {!isOpen(opportunity) ? <Empty>Satışı tamamlamak için fırsatı tekrar açık bir aşamaya alın.</Empty> : !approved.length ? <>
        <Empty>Bu fırsat için geçerlilik süresi dolmamış, onaylı bir teklif gerekiyor.</Empty>
        <div className="dialog-actions"><button className="button secondary" onClick={() => openDeal(opportunity.id)}>Fırsata dön</button></div>
      </> : <><p className="modal-context">Satış onayı stokları günceller, siparişi oluşturur ve gelir ile ürün maliyetini kaydeder.</p>
        <RecordForm initial={{ quoteId: approved.find(row => row.id === modal.quoteId)?.id ?? approved[0].id }}
          fields={[{ key: 'quoteId', label: 'Onaylı teklif', options: selectRows(approved, row => quoteNumber(row.number) + ' · ' + money(row.total)), wide: true }]}
          onClose={close} onSave={values => save('completeSale', { ...values, opportunityId: opportunity.id }, 'Satış tamamlandı. Sipariş, stok ve finans kayıtları güncellendi.')} /></>}
    </Modal>}
  </>
}

