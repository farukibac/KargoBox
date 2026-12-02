import { budgetRows, monthNow } from '../utils/finance.js'
import { useState } from 'react'
import { Bell, Building2, ClipboardList, Pencil, Plus, Target, Trash2 } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { Badge, Confirm, Empty, Modal, PageHeading, Panel, RecordForm } from '../components/ui.jsx'
import { useBusiness } from '../context/useBusiness.js'
import { departments, priorities, taskStatuses, today } from '../data/seed.js'
import { optionsOf, byDue, dateLabel, money, nameOf, summarize } from '../utils/business.js'

const blankTask = () => ({ title: '', employeeId: '', priority: 'Normal', dueDate: today(), status: 'Bekliyor' })

export default function Management() {
  const { data, save, remove } = useBusiness()
  const stats = summarize(data)
  const [params, setParams] = useSearchParams()
  const [modal, setModal] = useState(null)
  const [filter, setFilter] = useState('')
  const deepTask = data.tasks.find(row => row.id === params.get('gorev'))
  const editor = modal?.kind === 'task' ? modal.row : deepTask
  const tasks = data.tasks.filter(row => !filter || row.status === filter).sort(byDue)
  const staff = data.employees.map(row => ({ label: nameOf(row) + ' · ' + departments[row.department], value: row.id }))
  const taskFields = [
    { key: 'title', label: 'Görev başlığı', wide: true }, { key: 'employeeId', label: 'Sorumlu çalışan', options: staff, wide: true },
    { key: 'priority', label: 'Öncelik', options: optionsOf(priorities) }, { key: 'dueDate', label: 'Teslim tarihi', type: 'date' },
    { key: 'status', label: 'Görev durumu', options: optionsOf(taskStatuses) },
  ]
  const close = () => { setModal(null); if (params.has('gorev')) setParams({}) }
  const overBudget = budgetRows(data).filter(row => row.month === monthNow() && row.excess > 0)
  const updates = data.notifications.filter(row => row.type === 'management')

  function saveTask(values) {
    const assignee = data.employees.find(row => row.id === values.employeeId)
    save('tasks', { ...values, department: assignee.department }, values.id ? 'Görev güncellendi' : 'Yeni görev atandı', values.title, 'management')
    close()
  }

  function decide(row, status) {
    save('approvals', { id: row.id, status }, 'Yönetim talebi ' + status.toLocaleLowerCase('tr-TR'), row.title, 'management')
  }

  return <>
    <PageHeading section="Departmanlar" title="Yönetim" description="Departman performansını, şirket hedeflerini ve ekip görevlerini takip edin." actions={<button className="button primary" disabled={!staff.length} onClick={() => setModal({ kind: 'task', row: blankTask() })}><Plus size={18} />Yeni görev</button>} />
    <Panel title="Departman performansı" subtitle="Aktif ve izinli çalışanların kayıtlı puan ortalaması ile tahakkuk eden giderler">
      <div className="department-grid">{stats.departments.map(row => <article className="department-card" key={row.name}><div className="department-title"><span className="icon-tile blue"><Building2 size={17} /></span><div><h3>{row.name}</h3><small>{nameOf(row.manager)}</small></div></div>
        <div className="metric-line"><span>Performans</span><strong>{row.performance == null ? '—' : '%' + row.performance}</strong></div>{row.performance != null && <progress aria-label={row.name + ' performansı'} max={100} value={row.performance} />}
        <div className="metric-line"><span>Toplam gider</span><strong>{money(row.expense)}</strong></div>
      </article>)}</div>
    </Panel>
    <Panel title="Bütçe aşımları" subtitle="Aylık faaliyet gideri eksi planlanan departman bütçesi">
      {overBudget.length ? <div className="table-scroll"><table><thead><tr><th>Departman</th><th>Bütçe</th><th>Gerçekleşen</th><th>Aşım</th></tr></thead>
        <tbody>{overBudget.map(row => <tr key={row.id}><td>{row.name}</td><td>{money(row.amount)}</td><td>{money(row.spent)}</td><td><span className="badge red">{money(row.excess)}</span></td></tr>)}</tbody></table></div> : <Empty>Bu ay kayıtlı bütçe aşımı yok.</Empty>}
    </Panel>
    <Panel title="Şirket hedefleri" subtitle="Ortak çalışma alanı verilerinden hesaplanan gerçekleşme">
      {data.goals.length ? <div className="goal-grid">{data.goals.map(row => {
        const actual = { sales: stats.revenue, customers: stats.customers, deliveries: stats.deliveries }[row.metric]
        const rate = Math.round(actual / row.target * 100)
        const format = row.unit === 'money' ? money : value => value + ' adet'
        return <article className="department-card" key={row.id}><div className="department-title"><span className="icon-tile violet"><Target size={17} /></span><h3>{row.title}</h3></div>
          <div className="metric-line"><span>{format(actual)} / {format(row.target)}</span><strong>%{rate}</strong></div><progress aria-label={row.title + ' gerçekleşme'} max={100} value={Math.min(rate, 100)} />
        </article>
      })}</div> : <Empty>Henüz hedef kaydı yok.</Empty>}
    </Panel>
    <Panel title="Ekip görevleri" subtitle={staff.length ? tasks.length + ' görev gösteriliyor' : 'Görev atamak için İnsan Kaynakları ekranından çalışan ekleyin.'}
      action={<select aria-label="Görev durumuna göre filtrele" value={filter} onChange={event => setFilter(event.target.value)}><option value="">Tüm durumlar</option>{taskStatuses.map(label => <option key={label}>{label}</option>)}</select>}>
      {tasks.length ? <div className="table-scroll"><table><thead><tr><th>Görev</th><th>Sorumlu</th><th>Öncelik</th><th>Teslim tarihi</th><th>Durum</th><th>İşlemler</th></tr></thead><tbody>{tasks.map(row => <tr key={row.id}>
        <td><div className="task-title"><ClipboardList size={17} /><strong>{row.title}</strong></div></td><td>{nameOf(data.employees.find(person => person.id === row.employeeId))}</td><td><Badge>{row.priority}</Badge></td><td>{dateLabel(row.dueDate)}</td><td><Badge>{row.status}</Badge></td>
        <td><div className="row-actions"><button className="icon-button" aria-label={row.title + ' düzenle'} onClick={() => setModal({ kind: 'task', row })}><Pencil size={16} /></button><button className="icon-button delete" aria-label={row.title + ' sil'} onClick={() => setModal({ kind: 'delete', row })}><Trash2 size={16} /></button></div></td>
      </tr>)}</tbody></table></div> : <Empty>Bu görünümde görev bulunmuyor.</Empty>}
    </Panel>
    <div className="split-grid">
      <Panel title="Yönetici onay talepleri">
        {data.approvals.length ? <div className="table-scroll"><table><thead><tr><th>Talep</th><th>Tutar</th><th>Durum</th><th>Karar</th></tr></thead><tbody>{data.approvals.map(row => <tr key={row.id}><td><strong>{row.title}</strong><small>{departments[row.department]}</small></td><td>{money(row.amount)}</td><td><Badge>{row.status}</Badge></td>
          <td>{row.status === 'Bekliyor' ? <div className="row-actions"><button className="text-button" onClick={() => decide(row, 'Onaylandı')}>Onayla</button><button className="text-button delete" onClick={() => decide(row, 'Reddedildi')}>Reddet</button></div> : '—'}</td></tr>)}</tbody></table></div> : <Empty>Onay talebi bulunmuyor.</Empty>}
      </Panel>
      <Panel title="Yönetim bildirimleri">
        {updates.length ? <ul className="feed">{updates.slice(0, 6).map(row => <li key={row.id}><span className="icon-tile blue"><Bell size={17} /></span><div><strong>{row.title}</strong><small>{row.detail} · {dateLabel(row.date)}</small></div></li>)}</ul> : <Empty>Yönetim bildirimi bulunmuyor.</Empty>}
      </Panel>
    </div>
    {editor && <Modal title={editor.id ? 'Görevi düzenle' : 'Yeni görev'} onClose={close}><RecordForm key={editor.id ?? 'new'} initial={editor} fields={taskFields} onClose={close} onSave={saveTask}
      check={values => staff.some(row => row.value === values.employeeId) ? '' : 'İnsan Kaynakları listesinden bir çalışan seçin.'} /></Modal>}
    {modal?.kind === 'delete' && <Confirm title="Görev silinsin mi?" onClose={close} onConfirm={() => { remove('tasks', modal.row.id, 'Görev silindi', modal.row.title, 'management'); close() }}>
      “{modal.row.title}” görevi silinecek.
    </Confirm>}
  </>
}
