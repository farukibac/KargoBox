import { useState } from 'react'
import { Building2, CalendarDays, Eye, Pencil, Plus, Search, Trash2, UserCheck, Users, Wallet } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { useBusiness } from '../context/useBusiness.js'
import { Badge, Confirm, Empty, Modal, PageHeading, Panel, RecordForm, Stat } from '../components/ui.jsx'
import { departments, employeeStatuses, today } from '../data/seed.js'
import { optionsOf, dateLabel, employeeStatus, fold, money, nameOf, summarize } from '../utils/business.js'

const blank = { firstName: '', lastName: '', position: '', department: '', salary: '', startDate: '', status: 'Aktif', performance: '' }
const employeeFields = [
  { key: 'firstName', label: 'Ad' }, { key: 'lastName', label: 'Soyad' },
  { key: 'position', label: 'Pozisyon' }, { key: 'department', label: 'Departman', options: departments.map((label, value) => ({ label, value })) },
  { key: 'salary', label: 'Aylık maaş (₺)', type: 'number', min: 0, step: 0.01 },
  { key: 'startDate', label: 'İşe giriş tarihi', type: 'date' },
  { key: 'status', label: 'Çalışma durumu', options: optionsOf(employeeStatuses) },
  { key: 'performance', label: 'Performans puanı', type: 'number', min: 0, max: 100, step: 1 },
]

export default function HumanResources() {
  const { data, save, remove } = useBusiness()
  const [params, setParams] = useSearchParams()
  const [query, setQuery] = useState('')
  const [department, setDepartment] = useState('')
  const [status, setStatus] = useState('')
  const [modal, setModal] = useState(null)
  const detail = data.employees.find(row => row.id === params.get('personel'))
  const getStatus = employee => employeeStatus(employee, data.leaves)
  const people = data.employees.filter(row => (
    (department === '' || row.department === Number(department)) &&
    (!status || getStatus(row) === status) &&
    fold(nameOf(row) + ' ' + row.position).includes(fold(query.trim()))
  ))
  const active = data.employees.filter(row => getStatus(row) === 'Aktif').length
  const onLeave = data.employees.filter(row => getStatus(row) === 'İzinli').length
  const leaveFields = [
    { key: 'employeeId', label: 'Çalışan', options: data.employees.filter(row => row.status !== 'Pasif').map(row => ({ value: row.id, label: nameOf(row) })), wide: true },
    { key: 'startDate', label: 'İzin başlangıcı', type: 'date' },
    { key: 'endDate', label: 'İzin bitişi', type: 'date' },
    { key: 'reason', label: 'İzin nedeni', type: 'textarea', wide: true },
  ]
  const close = () => setModal(null)

  function saveEmployee(values) {
    const employee = { ...values, department: Number(values.department), salary: Number(values.salary), performance: Number(values.performance) }
    save('employees', employee, employee.id ? 'Çalışan bilgileri güncellendi' : 'Yeni çalışan eklendi', nameOf(employee))
    close()
  }

  function checkLeave(leave) {
    const employee = data.employees.find(row => row.id === leave.employeeId && row.status !== 'Pasif')
    if (!employee) return 'Güncel bir çalışan seçin.'
    if (leave.startDate > leave.endDate) return 'İzin bitişi başlangıç tarihinden önce olamaz.'
    if (leave.startDate < employee.startDate) return 'İzin, işe giriş tarihinden önce başlayamaz.'
    if (data.leaves.some(row => row.employeeId === leave.employeeId && row.status !== 'Reddedildi' && row.startDate <= leave.endDate && row.endDate >= leave.startDate)) return 'Bu tarihlerde çalışan için başka bir izin talebi var.'
  }

  function decide(leave, decision) {
    save('leaves', { ...leave, status: decision }, 'İzin talebi ' + decision.toLocaleLowerCase('tr-TR'), nameOf(data.employees.find(row => row.id === leave.employeeId)))
  }

  return <>
    <PageHeading section="Departmanlar" title="İnsan Kaynakları" description="Çalışan kayıtlarını, izin taleplerini ve personel maliyetlerini yönetin." actions={<button className="button primary" onClick={() => setModal({ kind: 'employee', row: blank })}><Plus size={18} />Yeni çalışan</button>} />
    <div className="stats four">
      <Stat icon={Users} label="Toplam çalışan" value={data.employees.length} />
      <Stat icon={UserCheck} label="Aktif çalışan" value={active} tone="green" />
      <Stat icon={CalendarDays} label="İzinli çalışan" value={onLeave} tone="amber" />
      <Stat icon={Wallet} label="Aylık personel maliyeti" value={money(summarize(data).payroll)} tone="violet" />
    </div>
    <Panel title="Çalışan listesi" subtitle={people.length + ' kayıt gösteriliyor'}>
      <div className="filters"><label className="filter-search"><Search size={17} /><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Ad, soyad veya pozisyon" aria-label="Çalışan ara" /></label>
        <select aria-label="Departmana göre filtrele" value={department} onChange={event => setDepartment(event.target.value)}><option value="">Tüm departmanlar</option>{departments.map((label, index) => <option key={label} value={index}>{label}</option>)}</select>
        <select aria-label="Duruma göre filtrele" value={status} onChange={event => setStatus(event.target.value)}><option value="">Tüm durumlar</option>{employeeStatuses.map(label => <option key={label}>{label}</option>)}</select>
      </div>
      {people.length ? <div className="table-scroll"><table><thead><tr><th>Çalışan</th><th>Departman</th><th>Aylık maaş</th><th>İşe giriş</th><th>Durum</th><th>Performans</th><th>İşlemler</th></tr></thead><tbody>
        {people.map(row => <tr key={row.id}><td><div className="person"><span className="avatar">{row.firstName[0]}{row.lastName[0]}</span><div><button className="text-button person-name" onClick={() => setParams({ personel: row.id })}>{nameOf(row)}</button><small>{row.position}</small></div></div></td><td>{departments[row.department]}</td><td>{money(row.salary)}</td><td>{dateLabel(row.startDate)}</td><td><Badge>{getStatus(row)}</Badge></td><td>{row.performance} / 100</td>
          <td><div className="row-actions"><button className="icon-button" aria-label={nameOf(row) + ' detay'} onClick={() => setParams({ personel: row.id })}><Eye size={17} /></button><button className="icon-button" aria-label={nameOf(row) + ' düzenle'} onClick={() => setModal({ kind: 'employee', row })}><Pencil size={16} /></button><button className="icon-button delete" aria-label={nameOf(row) + ' sil'} onClick={() => setModal({ kind: 'delete', row })}><Trash2 size={16} /></button></div></td></tr>)}
      </tbody></table></div> : <Empty>{data.employees.length ? 'Filtrelerle eşleşen çalışan bulunamadı.' : 'Henüz çalışan kaydı yok.'}</Empty>}
    </Panel>
    <div className="split-grid">
      <Panel title="İzin talepleri" subtitle="Çalışan izinlerini değerlendirin" action={<button className="button secondary" disabled={!leaveFields[0].options.length} onClick={() => setModal({ kind: 'leave' })}><Plus size={17} />İzin talebi</button>}>
        {data.leaves.length ? <div className="table-scroll"><table><thead><tr><th>Çalışan ve izin</th><th>Tarih</th><th>Durum</th><th>Karar</th></tr></thead><tbody>{data.leaves.map(row => <tr key={row.id}>
          <td><strong>{nameOf(data.employees.find(person => person.id === row.employeeId))}</strong><small>{row.reason}</small></td><td>{dateLabel(row.startDate)} – {dateLabel(row.endDate)}</td><td><Badge>{row.status}</Badge></td>
          <td>{row.status === 'Bekliyor' ? <div className="row-actions"><button className="text-button" onClick={() => decide(row, 'Onaylandı')}>Onayla</button><button className="text-button delete" onClick={() => decide(row, 'Reddedildi')}>Reddet</button></div> : '—'}</td>
        </tr>)}</tbody></table></div> : <Empty>Henüz izin talebi yok.</Empty>}
      </Panel>
      <Panel title="Departman dağılımı" subtitle="Departmanlara göre çalışan sayısı">
        <div className="distribution">{departments.map((label, index) => {
          const count = data.employees.filter(row => row.department === index).length
          return <div key={label}><div><span><Building2 size={15} />{label}</span><strong>{count}</strong></div><progress aria-label={label} max={data.employees.length || 1} value={count} /></div>
        })}</div>
      </Panel>
    </div>
    {detail && <Modal title={nameOf(detail)} onClose={() => setParams({})}>
      <dl className="details">{[['Pozisyon', detail.position], ['Departman', departments[detail.department]], ['Aylık maaş', money(detail.salary)], ['İşe giriş', dateLabel(detail.startDate)], ['Durum', getStatus(detail)], ['Performans', detail.performance + ' / 100']].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
    </Modal>}
    {modal?.kind === 'employee' && <Modal title={modal.row.id ? 'Çalışanı düzenle' : 'Yeni çalışan'} onClose={close}><RecordForm initial={modal.row} fields={employeeFields} onClose={close} onSave={saveEmployee}
      check={values => values.startDate > today() ? 'İşe giriş tarihi bugünden sonra olamaz.' : Number.isInteger(Number(values.performance)) ? '' : 'Performans puanı tam sayı olmalıdır.'} /></Modal>}
    {modal?.kind === 'leave' && <Modal title="İzin talebi oluştur" onClose={close}><RecordForm initial={{ employeeId: '', startDate: today(), endDate: today(), reason: '' }} fields={leaveFields} check={checkLeave} onClose={close}
      onSave={values => { save('leaves', { ...values, status: 'Bekliyor' }, 'Yeni izin talebi', nameOf(data.employees.find(row => row.id === values.employeeId))); close() }} /></Modal>}
    {modal?.kind === 'delete' && <Confirm title="Çalışan kaydı silinsin mi?" onClose={close} onConfirm={() => { remove('employees', modal.row.id, 'Çalışan kaydı silindi', nameOf(modal.row)); close() }}>
      {nameOf(modal.row)} kaydı ve izin talepleri silinecek. Bu çalışanın görevleri atanmamış duruma geçecek.
    </Confirm>}
  </>
}
