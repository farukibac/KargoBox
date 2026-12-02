import { useState } from 'react'
import { Pencil, Plus } from 'lucide-react'
import { priorities, taskStatuses, today } from '../data/seed.js'
import { dateLabel, money, nameOf, optionsOf } from '../utils/business.js'
import { customerLabel } from '../utils/commerce.js'
import { Badge, Empty, Modal, RecordForm } from './ui.jsx'
import { employeesFor } from './commerceFields.js'

export default function CustomerDetail({ customer, data, run, onClose, onEdit }) {
  const [section, setSection] = useState('İşlem geçmişi')
  const [adding, setAdding] = useState(false)
  const sales = data.sales.filter(row => row.customerId === customer.id).sort((a, b) => b.date.localeCompare(a.date))
  const tasks = data.tasks.filter(row => row.customerId === customer.id)
  const campaign = data.campaigns.find(row => row.id === customer.campaignId)
  const staff = employeesFor(data, 2)

  async function add(type, values) {
    await run(type, { ...values, customerId: customer.id })
    setAdding(false)
  }

  return <Modal title={customerLabel(customer)} onClose={onClose} className="wide-dialog">
    <div className="detail-top"><Badge>{customer.status}</Badge><button className="button secondary" onClick={onEdit}><Pencil size={15} />Müşteriyi düzenle</button></div>
    <dl className="details">
      {[
        ['Ad soyad', customer.name], ['Müşteri türü', customer.type], ['E-posta', customer.email], ['Telefon', customer.phone],
        ['Kaynak', customer.source], ['Kampanya', campaign?.name ?? '—'], ['Oluşturulma', dateLabel(customer.createdAt)],
        ['İlgilendiği ürün', data.products.find(row => row.id === customer.productId)?.name ?? '—'],
      ].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
    </dl>
    {customer.description && <p className="modal-context">{customer.description}</p>}
    <div className="section-tabs" aria-label="Müşteri ayrıntıları">{['İşlem geçmişi', 'Satış geçmişi', 'Görüşme notları', 'Görevler'].map(label =>
      <button key={label} aria-pressed={section === label} onClick={() => { setSection(label); setAdding(false) }}>{label}</button>)}</div>
    {section === 'İşlem geçmişi' && (customer.history.length ? <ul className="detail-list">{customer.history.map(row => <li key={row.id}><strong>{row.message}</strong><small>{dateLabel(row.date)}</small></li>)}</ul> : <Empty>İşlem geçmişi bulunmuyor.</Empty>)}
    {section === 'Satış geçmişi' && (sales.length ? <ul className="detail-list">{sales.map(row => <li key={row.id}><strong>{money(row.amount)}</strong><small>{dateLabel(row.date)} · {row.lines?.map(line => line.productName).join(', ') ?? data.products.find(product => product.id === row.productId)?.name}</small></li>)}</ul> : <Empty>Satış kaydı bulunmuyor.</Empty>)}
    {section === 'Görüşme notları' && <>
      {!adding && <button className="button secondary inline-action" onClick={() => setAdding(true)}><Plus size={16} />Görüşme notu ekle</button>}
      {adding && <RecordForm fields={[{ key: 'body', label: 'Görüşme notu', type: 'textarea', wide: true }]} initial={{ body: '' }} onClose={() => setAdding(false)} onSave={values => add('addNote', values)} />}
      {customer.notes.length ? <ul className="detail-list">{customer.notes.map(row => <li key={row.id}><strong>{row.body}</strong><small>{dateLabel(row.date)}</small></li>)}</ul> : <Empty>Görüşme notu bulunmuyor.</Empty>}
    </>}
    {section === 'Görevler' && <>
      {!adding && <button className="button secondary inline-action" disabled={!staff.length} onClick={() => setAdding(true)}><Plus size={16} />Müşteri görevi ekle</button>}
      {adding && <RecordForm fields={[
        { key: 'title', label: 'Görev başlığı', wide: true }, { key: 'employeeId', label: 'Sorumlu çalışan', options: staff },
        { key: 'dueDate', label: 'Teslim tarihi', type: 'date' }, { key: 'priority', label: 'Öncelik', options: optionsOf(priorities) },
        { key: 'status', label: 'Durum', options: optionsOf(taskStatuses) },
      ]} initial={{ title: '', employeeId: '', dueDate: today(), priority: 'Normal', status: 'Bekliyor' }} onClose={() => setAdding(false)} onSave={values => add('addTask', values)} />}
      {tasks.length ? <ul className="detail-list">{tasks.map(row => <li key={row.id}><strong>{row.title}</strong><small>{nameOf(data.employees.find(employee => employee.id === row.employeeId))} · {dateLabel(row.dueDate)} · {row.status}</small></li>)}</ul> : <Empty>Bu müşteriye ait görev bulunmuyor.</Empty>}
    </>}
  </Modal>
}
