import { critical, logisticsStats } from '../utils/operations.js'
import { Activity, AlertTriangle, CalendarCheck, CircleDollarSign, PackageCheck, ShoppingBag, TrendingUp, Users, Wallet } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useBusiness } from '../context/useBusiness.js'
import { Empty, PageHeading, Panel, Stat } from '../components/ui.jsx'
import { byDue, dateLabel, money, monthly, summarize } from '../utils/business.js'
import { today } from '../data/seed.js'
import { campaignMetrics, repMetrics } from '../utils/commerce.js'

const compactMoney = new Intl.NumberFormat('tr-TR', { notation: 'compact', maximumFractionDigits: 1 })
const axis = { fontSize: 12, fill: '#64748b' }
const grid = '#e8eef6'

function Chart({ children, label }) {
  return <div className="chart" role="img" aria-label={label}><ResponsiveContainer width="100%" height="100%" minWidth={0}>{children}</ResponsiveContainer></div>
}

function Feed({ rows, empty }) {
  if (!rows.length) return <Empty>{empty}</Empty>
  return <ul className="feed">{rows.map(({ id, icon: Icon, title, detail, value, tone }) => <li key={id}><span className={'icon-tile ' + tone}><Icon size={17} /></span><div><strong>{title}</strong><small>{detail}</small></div>{value && <span className="feed-value">{value}</span>}</li>)}</ul>
}

export default function Dashboard() {
  const { data } = useBusiness()
  const stats = summarize(data)
  const marketing = campaignMetrics(data)
  const crm = repMetrics(data)
  const timeline = monthly(data)
  const upcoming = data.tasks.filter(row => row.status !== 'Tamamlandı' && row.dueDate >= today()).sort(byDue)
  const criticalProducts = data.products.filter(critical)
  const logistics = logisticsStats(data)
  const departmentChart = stats.departments.map((row, index) => ({ ...row, short: ['İK', 'Paz.', 'Satış', 'Stok', 'Loj.', 'Finans', 'Yönt.'][index] }))

  return <>
    <PageHeading section="Genel Bakış" title="Ana Panel" description="Şirketin finansal durumunu, ekiplerini ve günlük operasyonlarını takip edin."
      actions={<Link className="button primary" to="/yonetim"><BriefIcon />Yönetim ekranı</Link>} />
    <div className="stats dashboard-stats">
      <Stat icon={CircleDollarSign} label="Toplam satış geliri" value={money(stats.revenue)} note="Tahakkuk eden ürün, hizmet ve destek satışları" />
      <Stat icon={Wallet} label="Toplam gider" value={money(stats.expense)} note="Satılan ürün maliyeti ve faaliyet giderleri" tone="amber" />
      <Stat icon={TrendingUp} label="Faaliyet kârı" value={money(stats.profit)} note="Brüt kâr eksi faaliyet giderleri" tone="green" />
      <Stat icon={Users} label="Aktif müşteri" value={stats.customers} note="Aktif müşteri portföyü" tone="violet" />
      <Stat icon={Users} label="Toplam çalışan" value={data.employees.length} note={'Aylık personel maliyeti ' + money(stats.payroll)} />
      <Stat icon={ShoppingBag} label="Aktif sipariş" value={stats.orders} note="Açık siparişler" tone="green" />
    </div>
    <div className="chart-grid">
      <Panel title="Aylık satış ve gelir" subtitle="Son 6 kayıtlı ay">
        {timeline.length ? <Chart label="Aylık işlem adedi ve gelir çizelgesi"><AreaChart data={timeline} margin={{ top: 10, right: 3, left: 0, bottom: 0 }}>
          <defs><linearGradient id="revenue-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#3b82f6" stopOpacity={0.23} /><stop offset="100%" stopColor="#3b82f6" stopOpacity={0.02} /></linearGradient></defs>
          <CartesianGrid vertical={false} stroke={grid} strokeDasharray="4 4" /><XAxis dataKey="month" tick={axis} axisLine={false} tickLine={false} />
          <YAxis yAxisId="money" tick={axis} width={54} tickFormatter={value => '₺' + compactMoney.format(value)} axisLine={false} tickLine={false} />
          <YAxis yAxisId="count" orientation="right" tick={axis} width={25} allowDecimals={false} axisLine={false} tickLine={false} />
          <Tooltip formatter={(value, name) => name === 'Gelir' ? money(value) : value + ' adet'} /><Legend />
          <Area yAxisId="money" type="monotone" dataKey="revenue" name="Gelir" stroke="#2563eb" strokeWidth={3} fill="url(#revenue-fill)" isAnimationActive={false} />
          <Area yAxisId="count" type="monotone" dataKey="sales" name="Satış adedi" stroke="#0d9488" strokeDasharray="5 4" strokeWidth={2} fill="none" isAnimationActive={false} />
        </AreaChart></Chart> : <Empty>Grafik için finans veya satış kaydı bulunmuyor.</Empty>}
      </Panel>
      <Panel title="Gelir ve gider" subtitle="Aylık finansal karşılaştırma">
        {timeline.length ? <Chart label="Aylık gelir ve gider sütun grafiği"><BarChart data={timeline} barGap={4}>
          <CartesianGrid vertical={false} stroke={grid} strokeDasharray="4 4" /><XAxis dataKey="month" tick={axis} axisLine={false} tickLine={false} />
          <YAxis tick={axis} width={54} tickFormatter={value => '₺' + compactMoney.format(value)} axisLine={false} tickLine={false} /><Tooltip formatter={money} /><Legend />
          <Bar dataKey="revenue" name="Gelir" fill="#3b82f6" radius={[4, 4, 0, 0]} maxBarSize={22} isAnimationActive={false} />
          <Bar dataKey="expense" name="Gider" fill="#a8b9d2" radius={[4, 4, 0, 0]} maxBarSize={22} isAnimationActive={false} />
        </BarChart></Chart> : <Empty>Finansal işlem bulunmuyor.</Empty>}
      </Panel>
    </div>
    <Panel title="Pazarlama ve satış">
      <div className="dashboard-commerce">
        <Link to="/pazarlama"><small>Kampanya kaynaklı müşteri</small><strong>{marketing.leads}</strong></Link>
        <Link to="/pazarlama"><small>Kampanya satış geliri</small><strong>{money(marketing.revenue)}</strong></Link>
        <Link to="/satis-crm"><small>Açık satış fırsatı</small><strong>{crm.open}</strong></Link>
        <Link to="/satis-crm"><small>Potansiyel satış değeri</small><strong>{money(crm.potential)}</strong></Link>
      </div>
    </Panel>
    <Panel title="Stok ve operasyon">
      <div className="dashboard-commerce">
        <Link to="/urun-stok"><small>Kritik stok</small><strong>{criticalProducts.length} ürün</strong></Link>
        <Link to="/operasyon-lojistik"><small>Sevkiyattaki sipariş</small><strong>{logistics.distribution[4].count}</strong></Link>
        <Link to="/operasyon-lojistik"><small>Geciken sipariş</small><strong>{logistics.delayed.length}</strong></Link>
        <Link to="/operasyon-lojistik"><small>Gerçekleşen lojistik gideri</small><strong>{money(logistics.cost)}</strong></Link>
      </div>
    </Panel>
    <div className="dashboard-lower">
      <Panel title="Departman performansı" subtitle="Çalışan performansı ortalaması">
        <Chart label="Departmanlara göre ortalama performans"><BarChart data={departmentChart}>
          <CartesianGrid vertical={false} stroke={grid} strokeDasharray="4 4" /><XAxis dataKey="short" tick={axis} axisLine={false} tickLine={false} />
          <YAxis width={33} tick={axis} domain={[0, 100]} axisLine={false} tickLine={false} /><Tooltip labelFormatter={(_, payload) => payload[0]?.payload.name} />
          <Bar dataKey="performance" name="Performans" fill="#3b82f6" radius={[4, 4, 0, 0]} maxBarSize={30} isAnimationActive={false} />
        </BarChart></Chart>
      </Panel>
      <Panel title="Son işlemler" subtitle="Çalışma alanındaki son güncellemeler"><Feed empty="Henüz işlem kaydı bulunmuyor." rows={data.notifications.slice(0, 4).map(row => ({ ...row, icon: Activity, tone: 'blue', detail: row.detail + ' · ' + dateLabel(row.date) }))} /></Panel>
      <div className="stack">
        <Panel title="Yaklaşan görevler"><Feed empty="Yaklaşan görev bulunmuyor." rows={upcoming.slice(0, 3).map(row => ({ ...row, icon: CalendarCheck, tone: 'violet', detail: dateLabel(row.dueDate) }))} /></Panel>
        <Panel title="Kritik stok"><Feed empty="Kritik seviyede ürün bulunmuyor." rows={criticalProducts.map(row => ({ ...row, title: row.name, detail: row.sku + ' · Eşik ' + row.reorderAt, value: row.stock + ' adet', icon: AlertTriangle, tone: 'amber' }))} /></Panel>
      </div>
    </div>
  </>
}

function BriefIcon() { return <PackageCheck size={17} /> }

