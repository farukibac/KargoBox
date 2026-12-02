import { useState } from 'react'
import { CircleDollarSign, Eye, Megaphone, MousePointer2, Pencil, Plus, Target, Trash2, TrendingUp, UserPlus, Users, Wallet } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useBusiness } from '../context/useBusiness.js'
import { campaignStatuses, channels } from '../data/commerce.js'
import { today } from '../data/seed.js'
import { dateLabel, fold, money, nameOf, optionsOf } from '../utils/business.js'
import { campaignMetrics, metricMoney, percent } from '../utils/commerce.js'
import { Badge, Confirm, Empty, Modal, PageHeading, Panel, RecordForm, Stat } from '../components/ui.jsx'
import { blankCustomer, customerFields, employeesFor, moneyField } from '../components/commerceFields.js'
import CommerceChart from '../components/CommerceCharts.jsx'

const shortChannels = ['Google', 'Instagram', 'LinkedIn', 'E-posta', 'Doğrudan', 'Ortaklık']
const blank = () => ({ name: '', channel: '', employeeId: '', audience: '', startDate: today(), endDate: today(), budget: '',
  spend: 0, impressions: 0, clicks: 0, status: 'Planlandı', description: '' })
const countField = (key, label) => ({ key, label, type: 'number', min: 0, max: 1000000000, step: 1 })

export default function Marketing() {
  const { data, run } = useBusiness()
  const [modal, setModal] = useState(null)
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('')
  const campaigns = data.campaigns.filter(row => !row.archived)
  const rows = campaigns.filter(row => (!status || row.status === status) && fold(row.name + ' ' + row.channel).includes(fold(query.trim())))
  const metrics = campaignMetrics(data)
  const analysis = data.campaigns.map((row, index) => ({
    ...row, ...campaignMetrics(data, row.id), short: 'K' + (index + 1),
  }))
  const channelRows = channels.map((name, index) => ({
    name, short: shortChannels[index], spend: analysis.filter(row => row.channel === name).reduce((sum, row) => sum + row.spend, 0),
  }))
  const fields = [
    { key: 'name', label: 'Kampanya adı', wide: true }, { key: 'channel', label: 'Kampanya kanalı', options: optionsOf(channels) },
    { key: 'employeeId', label: 'Sorumlu çalışan', options: employeesFor(data, 1, modal?.row?.employeeId) },
    { key: 'audience', label: 'Hedef kitle' }, { key: 'status', label: 'Kampanya durumu', options: optionsOf(campaignStatuses) },
    { key: 'startDate', label: 'Başlangıç tarihi', type: 'date' }, { key: 'endDate', label: 'Bitiş tarihi', type: 'date' },
    moneyField('budget', 'Planlanan bütçe (₺)'), moneyField('spend', 'Gerçekleşen harcama (₺)'),
    countField('impressions', 'Gösterim sayısı'), countField('clicks', 'Tıklama sayısı'),
    { key: 'description', label: 'Açıklama', type: 'textarea', wide: true },
  ]
  const close = () => setModal(null)
  const save = (type, values) => run(type, values).then(close)
  const detail = modal?.kind === 'detail' && analysis.find(row => row.id === modal.row.id)
  const leads = data.customers.filter(row => row.originCampaignId || row.campaignId)
  return <>
    <PageHeading section="Departmanlar" title="Pazarlama" description="Kampanyaları, müşteri kazanımını ve pazarlama yatırımlarının satışa etkisini takip edin."
      actions={<><button className="button secondary" disabled={!campaigns.length} onClick={() => setModal({ kind: 'lead' })}><UserPlus size={17} />Potansiyel müşteri</button>
        <button className="button primary" disabled={!employeesFor(data, 1).length} onClick={() => setModal({ kind: 'campaign', row: blank() })}><Plus size={18} />Yeni kampanya</button></>} />
    <div className="stats four">
      <Stat icon={Megaphone} label="Toplam kampanya" value={campaigns.length} />
      <Stat icon={Target} label="Aktif kampanya" value={campaigns.filter(row => row.status === 'Aktif').length} tone="green" />
      <Stat icon={Wallet} label="Pazarlama harcaması" value={money(metrics.spend)} note="Arşivlenen kampanyalar dahil" tone="amber" />
      <Stat icon={Users} label="Kazanılan potansiyel müşteri" value={metrics.leads} note={metrics.converted + ' potansiyel müşteri satışa dönüştü'} />
      <Stat icon={CircleDollarSign} label="Müşteri kazanım maliyeti" value={metricMoney(metrics.cac)} note={metrics.cac == null ? 'Henüz müşteri kazanımı yok' : metrics.buyers + ' benzersiz alıcı'} tone="violet" />
      <Stat icon={MousePointer2} label="Satışa dönüşüm oranı" value={percent(metrics.conversion)} note={metrics.conversion == null ? 'Potansiyel müşteri kaydı yok' : 'Satışa dönüşen kayıtların payı'} />
      <Stat icon={TrendingUp} label="Pazarlama yatırım getirisi" value={percent(metrics.roi)} note={metrics.roi == null ? 'Harcama veya maliyet verisi eksik' : 'Satış geliri, ürün maliyeti ve harcama'} tone="green" />
      <Stat icon={CircleDollarSign} label="Kampanya satış geliri" value={money(metrics.revenue)} tone="violet" />
    </div>
    <Panel title="Kampanyalar" subtitle={rows.length + ' kayıt gösteriliyor'}>
      <div className="filters"><input aria-label="Kampanya ara" placeholder="Kampanya veya kanal ara" value={query} onChange={event => setQuery(event.target.value)} />
        <select aria-label="Kampanya durumuna göre filtrele" value={status} onChange={event => setStatus(event.target.value)}><option value="">Tüm durumlar</option>{campaignStatuses.map(value => <option key={value}>{value}</option>)}</select></div>
      {rows.length ? <div className="table-scroll"><table><thead><tr><th>Kampanya</th><th>Sorumlu</th><th>Tarih aralığı</th><th>Harcama / bütçe</th><th>Potansiyel</th><th>Durum</th><th>İşlemler</th></tr></thead><tbody>
        {rows.map(row => <tr key={row.id}><td><button className="text-button person-name" onClick={() => setModal({ kind: 'detail', row })}>{row.name}</button><small>{row.channel}</small></td>
          <td>{nameOf(data.employees.find(employee => employee.id === row.employeeId))}</td><td>{dateLabel(row.startDate)} – {dateLabel(row.endDate)}</td><td>{money(row.spend)} / {money(row.budget)}</td>
          <td>{analysis.find(item => item.id === row.id).leads}</td><td><Badge>{row.status}</Badge></td><td><div className="row-actions">
            <button className="icon-button" title="Detay" aria-label={row.name + ' detay'} onClick={() => setModal({ kind: 'detail', row })}><Eye size={17} /></button>
            <button className="icon-button" title="Potansiyel müşteri ekle" aria-label={row.name + ' potansiyel müşteri ekle'} onClick={() => setModal({ kind: 'lead', row })}><UserPlus size={17} /></button>
            <button className="icon-button" title="Düzenle" aria-label={row.name + ' düzenle'} onClick={() => setModal({ kind: 'campaign', row })}><Pencil size={16} /></button>
            <button className="icon-button delete" title="Sil" aria-label={row.name + ' sil'} onClick={() => setModal({ kind: 'delete', row })}><Trash2 size={16} /></button>
          </div></td></tr>)}
      </tbody></table></div> : <Empty>Kampanya bulunamadı.</Empty>}
    </Panel>
    <div className="commerce-chart-grid">
      <CommerceChart title="Kanallara göre harcama" rows={analysis.length ? channelRows : []} currency series={[{ key: 'spend', label: 'Harcama', color: '#3b82f6' }]} />
      <CommerceChart title="Kampanya bazlı müşteri kazanımı" rows={analysis} series={[{ key: 'leads', label: 'Potansiyel müşteri', color: '#3b82f6' }, { key: 'buyers', label: 'Kazanılan müşteri', color: '#0d9488' }]} />
      <CommerceChart title="Kampanya bazlı satış dönüşümleri" rows={analysis} series={[{ key: 'converted', label: 'Satışa dönüşen müşteri', color: '#0d9488' }, { key: 'sales', label: 'Tamamlanan satış', color: '#3b82f6' }]} />
      <CommerceChart title="Kampanya harcaması ve gelir" rows={analysis} currency series={[{ key: 'spend', label: 'Harcama', color: '#a8b9d2' }, { key: 'revenue', label: 'Gelir', color: '#3b82f6' }]} />
    </div>
    <Panel title="Kampanya kaynaklı müşteriler" subtitle={leads.length + ' bağlantılı CRM kaydı'}>
      {leads.length ? <div className="table-scroll"><table><thead><tr><th>Müşteri</th><th>Kampanya</th><th>Tahmini değer</th><th>Oluşturulma</th><th>Durum</th></tr></thead><tbody>
        {leads.map(row => <tr key={row.id}><td><Link className="text-button" to={'/satis-crm?musteri=' + encodeURIComponent(row.id)}>{row.name}</Link><small>{row.company}</small></td>
          <td>{data.campaigns.find(item => item.id === (row.originCampaignId ?? row.campaignId))?.name ?? '—'}</td>
          <td>{row.estimate == null ? '—' : money(row.estimate)}</td><td>{dateLabel(row.createdAt)}</td><td><Badge>{row.status}</Badge></td></tr>)}
      </tbody></table></div> : <Empty>Henüz kampanya kaynaklı müşteri yok.</Empty>}
    </Panel>
    {modal?.kind === 'campaign' && <Modal title={modal.row.id ? 'Kampanyayı düzenle' : 'Yeni kampanya'} onClose={close}><RecordForm fields={fields} initial={modal.row} onClose={close} onSave={values => save('saveCampaign', values)} /></Modal>}
    {modal?.kind === 'delete' && <Confirm title="Kampanya silinsin mi?" onClose={close} onConfirm={() => save('deleteCampaign', { id: modal.row.id })}>“{modal.row.name}” listeden kaldırılacak. Harcaması veya ilişkili kayıtları varsa kampanya arşivlenerek raporlarda korunacak.</Confirm>}
    {modal?.kind === 'lead' && <Modal title="Potansiyel müşteri oluştur" onClose={close}>
      {modal.row && <p className="modal-context">{modal.row.name} · {modal.row.channel}</p>}
      <RecordForm fields={customerFields(data, { lead: true, campaignId: modal.row?.id })} initial={{ ...blankCustomer(), campaignId: modal.row?.id ?? '', source: modal.row?.channel ?? 'Organik' }} onClose={close} onSave={values => save('createLead', values)} />
    </Modal>}
    {detail && <Modal title={detail.name} onClose={close}><p className="modal-context">{detail.description}</p><dl className="details">
      {[
        ['Kanal', detail.channel], ['Hedef kitle', detail.audience], ['Planlanan bütçe', money(detail.budget)], ['Gerçekleşen harcama', money(detail.spend)],
        ['Gösterim / tıklama', detail.impressions.toLocaleString('tr-TR') + ' / ' + detail.clicks.toLocaleString('tr-TR')], ['CTR', detail.ctr == null ? '— · Gösterim yok' : percent(detail.ctr)],
        ['CPL', detail.cpl == null ? '— · Potansiyel müşteri yok' : metricMoney(detail.cpl)], ['CAC', detail.cac == null ? '— · Kazanılan müşteri yok' : metricMoney(detail.cac)],
        ['Dönüşüm oranı', detail.conversion == null ? '— · Potansiyel müşteri yok' : percent(detail.conversion)], ['ROI', detail.roi == null ? '— · Harcama veya maliyet eksik' : percent(detail.roi)],
        ['Atfedilen satış geliri', money(detail.revenue)], ['Satışa dönüşen kayıt', detail.converted],
      ].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl></Modal>}
  </>
}

