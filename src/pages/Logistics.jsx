import { useState } from 'react'
import { useLocation } from 'react-router-dom'
import { AlertTriangle, CheckCircle, ClipboardList, Clock, Package, PackageCheck, Truck, Wallet } from 'lucide-react'
import { useBusiness } from '../context/useBusiness.js'
import { deliveryMethods, orderStages, shipmentStages } from '../data/operations.js'
import { offsetDate, today } from '../data/seed.js'
import { dateLabel, fold, money, nameOf, optionsOf, total } from '../utils/business.js'
import { customerLabel, percent } from '../utils/commerce.js'
import { logisticsStats, overdue, reference } from '../utils/operations.js'
import { Badge, Empty, Modal, PageHeading, Panel, RecordForm, Stat } from '../components/ui.jsx'
import { employeesFor, moneyField } from '../components/commerceFields.js'
import { SectionTabs, TableFilters } from '../components/OperationsUI.jsx'
import CommerceChart from '../components/CommerceCharts.jsx'

const tabs = ['Genel bakış', 'Sipariş panosu', 'Sipariş listesi', 'Sevkiyatlar']
const numberOf = row => reference('SİP', row.id)
const shipmentNumber = row => reference('SVK', row.id)
const series = (key, label) => [{ key, label, color: '#3b82f6' }]
const who = (data, row) => row.employeeName ?? nameOf(data.employees.find(person => person.id === row.employeeId))
const customer = (data, row) => customerLabel(data.customers.find(person => person.id === row.customerId))

function OrderBadge({ row }) {
  return <div className="actions"><Badge>{row.status}</Badge>{overdue(row) && <span className="badge red">Gecikmiş</span>}</div>
}

function OrderBoard({ data, onOpen, onMove }) {
  const [dragged, setDragged] = useState('')
  const [over, setOver] = useState('')
  return <div className="kanban" tabIndex={0} aria-label="Operasyon sipariş sütunları">{orderStages.map((status, index) => {
    const orders = data.orders.filter(row => row.status === status)
    return <section key={status} aria-label={status} className={'lane lane-' + index + (over === status ? ' drag-over' : '')}
      onDragOver={event => { if (dragged) { event.preventDefault(); event.dataTransfer.dropEffect = 'move'; setOver(status) } }}
      onDragLeave={event => { if (!(event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget))) setOver('') }}
      onDrop={event => {
        event.preventDefault()
        const id = event.dataTransfer.getData('application/x-kargobox-order') || dragged
        setDragged(''); setOver('')
        if (id) onMove(id, status)
      }}>
      <header><div><h3>{status}</h3><span>{orders.length}</span></div><small>{money(total(orders, 'amount'))}</small></header>
      {orders.length ? orders.map(row => <button key={row.id} data-order={row.id} className={'deal-card' + (dragged === row.id ? ' dragging' : '')}
        draggable={row.status !== orderStages[5]} onClick={() => onOpen(row.id)}
        onDragStart={event => { event.dataTransfer.setData('application/x-kargobox-order', row.id); event.dataTransfer.effectAllowed = 'move'; setDragged(row.id) }}
        onDragEnd={() => { setDragged(''); setOver('') }}>
        <small>{numberOf(row)}</small><div className="deal-name">{customer(data, row)}</div><strong className="deal-value">{money(row.amount)}</strong>
        <div className="deal-meta">{who(data, row)}{overdue(row) && <span className="badge red">Gecikmiş</span>}</div>
        <div className="deal-footer"><span>Planlanan teslim</span><time dateTime={row.plannedDate}>{dateLabel(row.plannedDate)}</time></div>
      </button>) : <p className="lane-empty">Sipariş yok</p>}
    </section>
  })}</div>
}

export default function Logistics() {
  const { data, run } = useBusiness()
  const search = new URLSearchParams(useLocation().search)
  const [tab, setTab] = useState(() => search.get('gorunum') === 'pano' ? tabs[1] : tabs[0])
  const [modal, setModal] = useState(null)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('')
  const [error, setError] = useState('')
  const stats = logisticsStats(data)
  const staff = employeesFor(data, 4)
  const order = data.orders.find(row => row.id === modal?.orderId)
  const shipment = data.shipments.find(row => row.orderId === order?.id)
  const editableShipment = shipment && [shipmentStages[0], shipmentStages[3]].includes(shipment.status)
  const stageIndex = orderStages.indexOf(order?.status)
  const findOrder = id => data.orders.find(row => row.id === id)
  const matches = (...values) => fold(values.join(' ')).includes(fold(query.trim()))
  const orders = [...data.orders].reverse().filter(row => (!filter || (filter === 'Gecikmiş' ? overdue(row) : row.status === filter)) &&
    matches(numberOf(row), reference('SAT', row.saleId), customer(data, row), row.address, who(data, row)))
  const shipments = [...data.shipments].reverse().filter(row => (!filter || row.status === filter) &&
    matches(shipmentNumber(row), row.tracking, row.carrier, numberOf(findOrder(row.orderId)), customer(data, findOrder(row.orderId))))
  const counts = stats.distribution.map(row => row.count)

  function select(label) { setTab(label); setQuery(''); setFilter(''); setError('') }
  function open(kind, orderId, status) { setError(''); setModal({ kind, orderId, status }) }
  function close() { setModal(null); setError('') }
  function openOrder(id) { open('order', id) }
  async function save(command, values, id) {
    await run(command, values)
    openOrder(id)
  }
  function move(id, status) {
    const current = findOrder(id)
    const nextIndex = orderStages.indexOf(status)
    if (!current || current.status === status) return
    if (nextIndex !== orderStages.indexOf(current.status) + 1) {
      setError('Siparişi yalnızca sıradaki aşamaya taşıyabilirsiniz.')
      return
    }
    if (nextIndex < 4) open('move', id, status)
    else {
      const linked = data.shipments.find(row => row.orderId === id)
      if (nextIndex === 4 && (!linked || linked.status === shipmentStages[3])) open('shipmentForm', id)
      else open('shipMove', id, nextIndex === 4 ? shipmentStages[1] : shipmentStages[2])
    }
  }
  const planFields = [
    { key: 'employeeId', label: 'Sorumlu çalışan', options: staff },
    { key: 'plannedDate', label: 'Planlanan teslim tarihi', type: 'date' },
    { key: 'address', label: 'Teslimat adresi', type: 'textarea', wide: true },
  ]

  return <>
    <PageHeading section="Departmanlar" title="Operasyon ve Lojistik" description="CRM siparişlerinin hazırlığını, sevkiyatını ve teslimatını izleyin." />
    <SectionTabs labels={tabs} selected={tab} onSelect={select} label="Operasyon ve lojistik bölümleri" />
    {error && <p className="form-error" role="alert">{error}</p>}
    {tab === tabs[0] && <>
      <div className="stats four">
        <Stat icon={ClipboardList} label="Toplam sipariş" value={data.orders.length} />
        <Stat icon={Package} label="Hazırlık bekleyen" value={counts[0]} />
        <Stat icon={PackageCheck} label="Hazırlanan siparişler" value={counts[1] + counts[2] + counts[3]} note="Hazırlanıyor, paketlendi veya sevkiyata hazır" />
        <Stat icon={Truck} label="Sevkiyattaki siparişler" value={counts[4]} tone="violet" />
        <Stat icon={CheckCircle} label="Teslim edilen" value={stats.delivered} tone="green" />
        <Stat icon={AlertTriangle} label="Geciken sipariş" value={stats.delayed.length} tone="red" />
        <Stat icon={CheckCircle} label="Zamanında teslimat oranı" value={percent(stats.measured ? stats.onTime / stats.measured : null)} note={stats.measured ? stats.measured + ' tarihli teslimat' : 'Plan ve gerçekleşen tarih bilgisi yok'} />
        <Stat icon={Clock} label="Ortalama teslimat süresi" value={stats.average == null ? '—' : stats.average.toLocaleString('tr-TR', { maximumFractionDigits: 1 }) + ' gün'} note={stats.average == null ? 'Gerçek teslim tarihi bulunmuyor' : undefined} />
        <Stat icon={Wallet} label="Toplam lojistik maliyeti" value={money(stats.cost)} note="Gerçekleşen teslimat giderleri" tone="amber" />
      </div>
      <div className="commerce-chart-grid">
        <CommerceChart title="Sipariş durumları" rows={stats.distribution} series={series('count', 'Sipariş')} />
        <CommerceChart title="Aylık teslimat sayıları" rows={stats.months} series={series('delivered', 'Teslimat')} />
        <CommerceChart title="Zamanında ve geciken teslimatlar" rows={stats.measured ? [{ name: 'Tarihi kayıtlı teslimatlar', short: 'Teslimatlar', onTime: stats.onTime, late: stats.late }] : []}
          series={[{ key: 'onTime', label: 'Zamanında', color: '#0d9488' }, { key: 'late', label: 'Geciken', color: '#d37966' }]} />
        <CommerceChart title="Aylık lojistik maliyetleri" rows={stats.months} series={series('cost', 'Gerçekleşen gider')} currency />
      </div>
      <Panel title="Geciken siparişler">{stats.delayed.length ? <ul className="detail-list ops-list">{stats.delayed.map(row => <li key={row.id}><button className="text-button" onClick={() => openOrder(row.id)}>{numberOf(row)} · {customer(data, row)}</button><small>Planlanan teslim {dateLabel(row.plannedDate)}</small></li>)}</ul> : <Empty>Geciken açık sipariş yok.</Empty>}</Panel>
    </>}
    {tab === tabs[1] && <Panel title="Operasyon sipariş panosu" subtitle="Kartı bir sonraki sütuna sürükleyin veya kart detayından aşamayı güncelleyin."><OrderBoard data={data} onOpen={openOrder} onMove={move} /></Panel>}
    {tab === tabs[2] && <Panel title="Sipariş listesi" subtitle={orders.length + ' sipariş'}>
      <TableFilters query={query} setQuery={setQuery} filter={filter} setFilter={setFilter} options={[...orderStages, 'Gecikmiş', 'İptal']} label="Sipariş" />
      {orders.length ? <div className="table-scroll"><table><thead><tr><th>Sipariş / satış</th><th>Müşteri</th><th>Tutar</th><th>Sipariş tarihi</th><th>Planlanan teslim</th><th>Sorumlu</th><th>Durum</th></tr></thead>
        <tbody>{orders.map(row => <tr key={row.id}><td><button className="text-button" onClick={() => openOrder(row.id)}>{numberOf(row)}</button><small>{reference('SAT', row.saleId)}</small></td>
          <td>{customer(data, row)}</td><td>{money(row.amount)}</td><td>{dateLabel(row.date)}</td><td>{dateLabel(row.plannedDate)}</td><td>{who(data, row)}</td><td><OrderBadge row={row} /></td></tr>)}</tbody></table></div> : <Empty>Sipariş bulunamadı.</Empty>}
    </Panel>}
    {tab === tabs[3] && <Panel title="Sevkiyat kayıtları" subtitle={shipments.length + ' sevkiyat'}>
      <TableFilters query={query} setQuery={setQuery} filter={filter} setFilter={setFilter} options={shipmentStages} label="Sevkiyat" />
      {shipments.length ? <div className="table-scroll"><table><thead><tr><th>Sevkiyat / sipariş</th><th>Müşteri</th><th>Taşıyıcı / takip</th><th>Sevk / teslim</th><th>Maliyet</th><th>Durum</th></tr></thead>
        <tbody>{shipments.map(row => <tr key={row.id}><td><button className="text-button" onClick={() => open('shipment', row.orderId)}>{shipmentNumber(row)}</button><small>{numberOf(findOrder(row.orderId))}</small></td>
          <td>{customer(data, findOrder(row.orderId))}</td><td>{row.carrier}<small>{row.tracking}</small></td><td>{dateLabel(row.dispatchedAt ?? row.dispatchDate)}<small>{dateLabel(row.deliveredAt ?? row.plannedDate)}</small></td>
          <td>{money(row.cost)}</td><td><Badge>{row.status}</Badge></td></tr>)}</tbody></table></div> : <Empty>Sevkiyat bulunamadı.</Empty>}
    </Panel>}
    {modal?.kind === 'order' && order && <Modal title={numberOf(order)} onClose={close} className="wide-dialog">
      <div className="detail-top"><OrderBadge row={order} /><div className="actions">
        {!shipment && stageIndex >= 0 && stageIndex <= 3 && <button className="button secondary" disabled={!staff.length} onClick={() => open('plan', order.id)}>Teslimatı planla</button>}
        {shipment && <button className="button secondary" onClick={() => open('shipment', order.id)}>Sevkiyat detayı</button>}
        {!shipment && stageIndex === 3 && <button className="button primary" disabled={!staff.length} onClick={() => open('shipmentForm', order.id)}>Sevkiyat oluştur</button>}
      </div></div>
      <dl className="details">{[['Müşteri', customer(data, order)], ['Satış numarası', reference('SAT', order.saleId)], ['Sipariş tutarı', money(order.amount)],
        ['Sipariş tarihi', dateLabel(order.date)], ['Planlanan teslim', dateLabel(order.plannedDate)], ['Gerçekleşen teslim', dateLabel(order.deliveredAt)],
        ['Teslimat adresi', order.address || '—'], ['Operasyon sorumlusu', who(data, order)], ['Lojistik maliyeti', order.logisticsCost == null ? '—' : money(order.logisticsCost)]
      ].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      <h3 className="section-title">Sipariş kalemleri</h3>
      {order.lines.length ? <ul className="detail-list">{order.lines.map((line, index) => <li key={index}><strong>{line.productName}</strong><small>{line.quantity == null ? 'Miktar kayıtta yok' : line.quantity + ' adet'}</small></li>)}</ul> : <Empty>Sipariş kalemi bulunmuyor.</Empty>}
      {stageIndex >= 0 && stageIndex < 5 && <label className="stage-label">Sipariş aşamasını değiştir
        <select value={order.status} disabled={!staff.length} onChange={event => move(order.id, event.target.value)}><option>{order.status}</option><option>{orderStages[stageIndex + 1]}</option></select></label>}
      <h3 className="section-title">Durum geçmişi</h3><ul className="detail-list">{order.history.map(row => <li key={row.id}><strong>{row.status}</strong><small>{[dateLabel(row.date), row.employeeName, row.note].filter(Boolean).join(' · ')}</small></li>)}</ul>
    </Modal>}
    {modal?.kind === 'plan' && order && <Modal title="Teslimatı planla" onClose={close}><RecordForm
      initial={{ employeeId: order.employeeId ?? '', plannedDate: order.plannedDate ?? offsetDate(2), address: order.address ?? '' }}
      fields={planFields} onClose={close} onSave={values => save('planOrder', { ...values, id: order.id }, order.id)} /></Modal>}
    {modal?.kind === 'move' && order && <Modal title={modal.status + ' aşamasına taşı'} onClose={close}><RecordForm
      initial={{ employeeId: order.employeeId ?? '' }} fields={[planFields[0]]} onClose={close}
      onSave={values => save('moveOrder', { ...values, id: order.id, status: modal.status }, order.id)} /></Modal>}
    {modal?.kind === 'shipmentForm' && order && <Modal title={shipment ? 'Sevkiyatı planla' : 'Sevkiyat oluştur'} onClose={close}><RecordForm
      initial={{ method: deliveryMethods[0], carrier: '', tracking: '', cost: '', ...shipment, employeeId: order.employeeId ?? '',
        dispatchDate: shipment?.status === shipmentStages[3] ? today() : shipment?.dispatchDate ?? today(),
        plannedDate: order.plannedDate && order.plannedDate >= today() ? order.plannedDate : offsetDate(2), address: order.address ?? '' }}
      fields={[{ key: 'method', label: 'Teslimat yöntemi', options: optionsOf(deliveryMethods) }, { key: 'carrier', label: 'Taşıyıcı firma' },
        { key: 'tracking', label: 'Takip numarası' }, moneyField('cost', 'Lojistik maliyeti (₺)'), { key: 'dispatchDate', label: 'Sevk tarihi', type: 'date' }, ...planFields]}
      onClose={close} onSave={values => save('saveShipment', { ...values, orderId: order.id }, order.id)} /></Modal>}
    {modal?.kind === 'shipment' && shipment && <Modal title={shipmentNumber(shipment)} onClose={close} className="wide-dialog">
      <div className="detail-top"><Badge>{shipment.status}</Badge><div className="actions">
        {editableShipment && <button className="button secondary" onClick={() => open('shipmentForm', order.id)}>{shipment.status === shipmentStages[3] ? 'Yeniden planla' : 'Planı düzenle'}</button>}
        {shipment.status === shipmentStages[0] && <button className="button primary" onClick={() => open('shipMove', order.id, shipmentStages[1])}>Sevki başlat</button>}
        {shipment.status === shipmentStages[1] && <><button className="button secondary" onClick={() => open('shipMove', order.id, shipmentStages[3])}>Teslimat başarısız</button>
          <button className="button primary" onClick={() => open('shipMove', order.id, shipmentStages[2])}>Teslimatı tamamla</button></>}
        <button className="button secondary" onClick={() => openOrder(order.id)}>Sipariş detayı</button>
      </div></div>
      <dl className="details">{[['Sipariş', numberOf(order)], ['Teslimat yöntemi', shipment.method], ['Taşıyıcı', shipment.carrier], ['Takip numarası', shipment.tracking],
        ['Teslimat adresi', shipment.address], ['Planlanan sevk', dateLabel(shipment.dispatchDate)], ['Gerçekleşen sevk', dateLabel(shipment.dispatchedAt)],
        ['Planlanan teslim', dateLabel(shipment.plannedDate)], ['Gerçekleşen teslim', dateLabel(shipment.deliveredAt)],
        ['Teslimat sorumlusu', who(data, shipment)], ['Lojistik maliyeti', money(shipment.cost)]
      ].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      <h3 className="section-title">Sevkiyat geçmişi</h3><ul className="detail-list">{shipment.history.map(row => <li key={row.id}><strong>{row.status}</strong><small>{dateLabel(row.date)}{row.note && ' · ' + row.note}</small></li>)}</ul>
    </Modal>}
    {modal?.kind === 'shipMove' && shipment && <Modal title={modal.status === shipmentStages[3] ? 'Teslimat başarısız' : modal.status === shipmentStages[1] ? 'Sevki başlat' : 'Teslimatı tamamla'} onClose={close}>
      <RecordForm initial={{ actualDate: today(), reason: '', employeeId: staff.some(row => row.value === shipment.employeeId) ? shipment.employeeId : '' }} fields={[
        { key: 'actualDate', label: 'Gerçekleşen tarih', type: 'date' },
        { key: 'employeeId', label: 'Teslimat sorumlusu', options: staff },
        ...(modal.status === shipmentStages[3] ? [{ key: 'reason', label: 'Başarısızlık açıklaması', type: 'textarea', wide: true }] : []),
      ]} onClose={close} onSave={values => save('moveShipment', { ...values, id: shipment.id, status: modal.status }, order.id)} />
    </Modal>}
  </>
}

