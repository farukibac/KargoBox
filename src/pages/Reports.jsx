import { useState } from 'react'
import { useLocation } from 'react-router-dom'
import { Box, Download, Printer } from 'lucide-react'
import { useBusiness } from '../context/useBusiness.js'
import { departments, today } from '../data/seed.js'
import { dateLabel, nameOf, validDate } from '../utils/business.js'
import { buildReport, reportCsv } from '../utils/reports.js'
import { PageHeading, Panel } from '../components/ui.jsx'
import { SectionTabs } from '../components/OperationsUI.jsx'
import { FinanceTable } from '../components/FinanceUI.jsx'

const tabs = ['Genel Şirket Raporu', 'Departman Raporları', 'Finansal Raporlar', 'Yönetim İçgörüleri']
const departmentsReports = [['sales', 'Satış performansı'], ['marketing', 'Pazarlama performansı'], ['hr', 'İnsan kaynakları'], ['stock', 'Stok ve ürünler'], ['ops', 'Operasyon ve lojistik']]
const initial = { from: '', to: '', department: '', employee: '', product: '', campaign: '' }
const any = 'Tümü'
const notes = {
  general: 'Finans göstergeleri tahakkuk kayıtlarından hesaplanır. İnsan kaynakları, müşteri ve stok kartları seçilen dönem bitişindeki mevcut kayıtlara dayanır.',
  sales: 'Başarı oranı kazanılan / kapanan fırsatlardır. Tarih, satış kaydı ve fırsatın son durum tarihine uygulanır. Ürün kârı yalnızca maliyeti kayıtlı satırlardan hesaplanır.',
  marketing: 'Harcama, satış ve potansiyel müşteri kendi kayıt tarihine göre süzülür. ROI, satış geliri eksi ürün maliyeti ve harcamanın harcamaya oranıdır. Kampanya harcaması ürünlere veya satış temsilcilerine dağıtılmadığı için bu kırılımlarda CAC ve ROI hesaplanmayabilir.',
  hr: 'Maaş yükü ve performans güncel personel kartlarından alınır. İzinlerde dönem çakışması, görevlerde teslim tarihi esas alınır.',
  stock: 'Hareketler işlem tarihine göre süzülür. Geçmiş stok miktarı kayıtlı hareketlerden, değeri güncel birim maliyetten hesaplanır. Satın alma tutarı, iptal dışındaki siparişlerin toplamıdır.',
  ops: 'Teslimatlar gerçekleşen tarihe, açık siparişler sipariş tarihine göre süzülür. Zamanında teslim oranı plan ve gerçekleşen tarihi bilinen siparişleri kapsar.',
  finance: 'Kâr ve marj, kayıtlı ürün maliyetlerini kullanır. Demo maliyetleri ve doğrulanamayan satışlar ayrıca gösterilir. Nakit, gerçekleşme tarihine göre gösterilir. Çok kalemli tahsilat ürün gelirine göre paylaştırılır. Bütçe gerçekleşmesi seçilen ayların tamamını kapsar.',
  insights: 'Kural tabanlı karar desteği. Satış başarı karşılaştırması için başlangıç seçilmediyse son 30 gün alınır. Eşit uzunluktaki iki dönemde en az üçer kapanan fırsat gerekir. Brüt marj eşiği %20’dir.',
}

function Choice({ label, value, options, change }) {
  return <label>{label}<select value={value} onChange={event => change(event.target.value)}><option value="">{any}</option>
    {options.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
}

export default function Reports() {
  const { data } = useBusiness()
  const { company } = data.settings
  const search = new URLSearchParams(useLocation().search)
  const [tab, setTab] = useState(() => search.get('gorunum') === 'icgoruler' ? tabs[3] : tabs[0])
  const [kind, setKind] = useState('sales')
  const [filters, setFilters] = useState(initial)
  const valid = (!filters.from || validDate(filters.from)) && (!filters.to || validDate(filters.to)) && (!filters.from || !filters.to || filters.from <= filters.to)
  const reportType = tab === tabs[0] ? 'general' : tab === tabs[1] ? kind : tab === tabs[2] ? 'finance' : 'insights'
  const title = reportType === kind && tab === tabs[1] ? departmentsReports.find(([key]) => key === kind)[1] : tab
  const report = valid ? buildReport(data, filters, reportType) : null
  const date = dateLabel(today())
  const names = [
    ['Tarih aralığı', (filters.from ? dateLabel(filters.from) : 'Başlangıçtan') + ' – ' + (filters.to ? dateLabel(filters.to) : 'Bugüne')],
    ['Departman', departments[filters.department] ?? any],
    ['Çalışan', filters.employee ? nameOf(data.employees.find(row => row.id === filters.employee)) : any],
    ['Ürün', data.products.find(row => row.id === filters.product)?.name ?? any],
    ['Kampanya', data.campaigns.find(row => row.id === filters.campaign)?.name ?? any],
  ]
  const set = (key, value) => setFilters(current => ({ ...current, [key]: value }))

  function download() {
    const blob = new Blob([reportCsv(title, date, names, report, notes[reportType], company)], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'KargoBox-' + reportType + '-' + today() + '.csv'
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return <>
    <PageHeading section="Çalışma Alanı" title="Raporlar" description="Departman sonuçlarını karşılaştırın ve filtrelenmiş raporları paylaşın." actions={
      <><button className="button secondary" disabled={!report} onClick={download}><Download size={17} />CSV indir</button>
        <button className="button primary" disabled={!report} onClick={() => window.print()}><Printer size={17} />Yazdır / PDF</button></>
    } />
    <SectionTabs labels={tabs} selected={tab} onSelect={setTab} label="Rapor bölümleri" />
    <Panel title="Rapor filtreleri">
      <div className="filters labeled-filters">
        {tab === tabs[1] && <label>Rapor türü<select value={kind} onChange={event => setKind(event.target.value)}>{departmentsReports.map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>}
        <label>Başlangıç<input type="date" value={filters.from} onChange={event => set('from', event.target.value)} /></label>
        <label>Bitiş<input type="date" value={filters.to} onChange={event => set('to', event.target.value)} /></label>
        <Choice label="Departman" value={filters.department} change={value => set('department', value)} options={departments.map((name, index) => [index, name])} />
        <Choice label="Çalışan" value={filters.employee} change={value => set('employee', value)} options={data.employees.map(row => [row.id, nameOf(row)])} />
        <Choice label="Ürün" value={filters.product} change={value => set('product', value)} options={data.products.map(row => [row.id, row.name])} />
        <Choice label="Kampanya" value={filters.campaign} change={value => set('campaign', value)} options={data.campaigns.map(row => [row.id, row.name])} />
        <button className="button secondary" onClick={() => setFilters(initial)}>Filtreleri temizle</button>
      </div>
      {!valid && <p className="form-error" role="alert">Başlangıç tarihi bitiş tarihini aşamaz. Geçerli bir aralık seçin.</p>}
    </Panel>
    {report && <article className="report-document">
      <header className="report-header"><span className="brand-icon"><Box size={23} /></span><div><small>{company.name} · {date}</small><h2>{title}</h2><small>{company.industry} · {company.email}</small></div></header>
      <dl className="report-filters">{names.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      <p className="report-method">{notes[reportType]}</p>
      <div className="report-metrics">{report.metrics.map(([label, value]) => <div key={label}><span>{label}</span><strong>{value}</strong></div>)}</div>
      {report.tables.map(table => <Panel key={table.title} title={table.title}>
        <FinanceTable headings={table.headings} rows={table.rows.map((cells, index) => ({ id: index, cells }))} />
      </Panel>)}
    </article>}
  </>
}

