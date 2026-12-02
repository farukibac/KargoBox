import { useState } from 'react'
import { useLocation } from 'react-router-dom'
import { Plus, Pencil, Trash2, Users, Wallet } from 'lucide-react'
import { useBusiness } from '../context/useBusiness.js'
import { departments, today } from '../data/seed.js'
import { costCoverage } from '../data/finalMigration.js'
import { expenseCategories, financeCategories, financeTypes, incomeCategories, paymentMethods, paymentStatuses } from '../data/finance.js'
import { dateLabel, fold, money, optionsOf, validDate } from '../utils/business.js'
import { asMonth, balances, budgetRows, categoryOf, financeMonths, financeTotals, isOperating, monthNow, payrollRows, productReturns, sumMoney } from '../utils/finance.js'
import { customerLabel, metricMoney, percent } from '../utils/commerce.js'
import { reference } from '../utils/operations.js'
import { Badge, Confirm, Modal, PageHeading, Panel, RecordForm, Stat } from '../components/ui.jsx'
import { employeesFor, moneyField } from '../components/commerceFields.js'
import { SectionTabs } from '../components/OperationsUI.jsx'
import { FinanceCards, FinanceTable } from '../components/FinanceUI.jsx'
import CommerceChart from '../components/CommerceCharts.jsx'

const tabs = ['Genel Bakış', 'Gelir ve Giderler', 'Tahsilatlar ve Ödemeler', 'Personel Maliyetleri', 'Bütçe Yönetimi']
const blankFilters = { from: '', to: '', category: '', department: '', status: '', query: '', kind: '' }
const departmentOptions = departments.map((label, value) => ({ label, value }))
const series = (key, label, color = '#3b82f6') => ({ key, label, color })
const transactionRef = row => reference('FİN', row.id)
const budgetHeadings = ['Departman', 'Dönem', 'Planlanan', 'Gerçekleşen', 'Kalan', 'Kullanım', 'Aşım', 'İşlem']

function SelectFilter({ label, value, options, change }) {
  return <label>{label}<select value={value} onChange={event => change(event.target.value)}><option value="">Tümü</option>
    {options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
}

function ManualEditor({ row, onClose, onSave }) {
  const [type, setType] = useState(row.type === 'income' ? 'income' : 'expense')
  const [settlement, setSettlement] = useState(row.method ? 'paid' : row.settlement)
  return <RecordForm initial={{ ...row, type, settlement }} onClose={onClose} onSave={onSave}
    onChange={(key, value) => { if (key === 'type') setType(value); if (key === 'settlement') setSettlement(value) }}
    fields={[
      { key: 'type', label: 'İşlem türü', options: [{ value: 'income', label: 'Gelir' }, { value: 'expense', label: 'Gider / stok alımı' }] },
      { key: 'category', label: 'Kategori', options: (type === 'income' ? incomeCategories : expenseCategories).map(value => ({ value, label: financeCategories[value] })) },
      moneyField('amount', 'Tutar (₺)'), { key: 'date', label: 'İşlem tarihi', type: 'date' },
      { key: 'department', label: 'Departman', options: departmentOptions }, { key: 'settlement', label: 'Ödeme durumu', options: [{ value: 'open', label: paymentStatuses[0] }, { value: 'paid', label: paymentStatuses[2] }] },
      ...(settlement === 'paid' ? [{ key: 'method', label: 'Ödeme yöntemi', options: optionsOf(paymentMethods) }] : []),
      { key: 'description', label: 'Açıklama', type: 'textarea', wide: true },
    ]} />
}

export default function Finance() {
  const { data, run } = useBusiness()
  const search = new URLSearchParams(useLocation().search)
  const [tab, setTab] = useState(() => search.get('gorunum') === 'islemler' ? tabs[1] : tabs[0])
  const [filter, setFilter] = useState(blankFilters)
  const [period, setPeriod] = useState(monthNow)
  const [modal, setModal] = useState(null)
  const totals = financeTotals(data.transactions, data.openingCash)
  const coverage = costCoverage(data.sales)
  const openBalances = balances(data)
  const payroll = payrollRows(data)
  const staff = employeesFor(data, 0)
  const bonuses = budgetRows(data)
  const balanceMap = new Map(openBalances.map(row => [row.kind + ':' + row.id, row]))
  const validRange = (!filter.from || validDate(filter.from)) && (!filter.to || validDate(filter.to)) && (!filter.from || !filter.to || filter.from <= filter.to)
  const paymentFor = row => {
    if (row.type === 'cash-in' || row.type === 'cash-out' || row.payrollKey) return paymentStatuses[2]
    if (row.manual) return row.method ? paymentStatuses[2] : paymentStatuses[0]
    if (row.type === 'income' && row.saleId) return balanceMap.get('sale:' + row.saleId)?.status
    if (row.purchaseId) return balanceMap.get('purchase:' + row.purchaseId)?.status
    return null
  }
  const links = row => [row.saleId && reference('SAT', row.saleId), row.orderId && reference('SİP', row.orderId), row.purchaseId && reference('SA', row.purchaseId)].filter(Boolean).join(' · ')
  const counterparty = row => row.kind === 'sale' ? customerLabel(data.customers.find(item => item.id === row.counterpartyId)) : data.suppliers.find(item => item.id === row.counterpartyId)?.name ?? '—'
  const rows = [...data.transactions].reverse().sort((a, b) => b.date.localeCompare(a.date)).filter(row => validRange &&
    (!filter.from || row.date >= filter.from) && (!filter.to || row.date <= filter.to) && (!filter.category || filter.category === categoryOf(row)) &&
    (!filter.department || Number(filter.department) === row.department) && (!filter.status || filter.status === paymentFor(row)) &&
    fold([transactionRef(row), row.description, links(row)].join(' ')).includes(fold(filter.query.trim())))
  const selectedBalances = openBalances.filter(row => (!filter.kind || row.kind === filter.kind) && (!filter.status || row.status === filter.status) &&
    fold([reference(row.kind === 'sale' ? 'SAT' : 'SA', row.id), counterparty(row)].join(' ')).includes(fold(filter.query.trim())))
    .sort((a, b) => Number(Boolean(b.remaining)) - Number(Boolean(a.remaining)) || b.date.localeCompare(a.date))
  const chartMonths = financeMonths(data.transactions).slice(-6)
  const deptSpend = departments.map((name, index) => ({ name, short: ['İK', 'Paz.', 'Satış', 'Stok', 'Loj.', 'Finans', 'Yönt.'][index],
    amount: sumMoney(data.transactions.filter(row => row.department === index && isOperating(row))) }))
  const profitable = productReturns(data.sales, data.products).filter(row => row.gross != null).slice(0, 8).map(row => ({ ...row, short: row.name.replace('KargoBox ', '').slice(0, 13) }))
  const periodBudgets = bonuses.filter(row => !period || row.month === period)
  const chartBudgets = periodBudgets.map(row => ({ ...row, name: row.name + ' · ' + row.month, short: row.name.split(' ')[0] + (!period ? ' ' + row.month : '') }))
  const change = (key, value) => setFilter(current => ({ ...current, [key]: value }))
  const close = () => setModal(null)
  async function save(command, values) { await run(command, values); close() }
  const current = modal?.row

  return <>
    <PageHeading section="Departmanlar" title="Finans" description="Tahakkuk esaslı kârlılığı, gerçekleşen nakit hareketlerini ve departman bütçelerini takip edin."
      actions={<button className="button primary" onClick={() => setModal({ kind: 'manual', row: { type: 'expense', category: '', amount: '', date: today(), department: '', settlement: 'open', method: '', description: '' } })}><Plus size={17} />Yeni finans işlemi</button>} />
    <SectionTabs labels={tabs} selected={tab} label="Finans bölümleri" onSelect={value => { setTab(value); setFilter(blankFilters); setPeriod(monthNow()) }} />
    {tab === tabs[0] && <>
      <FinanceCards totals={totals} opening={data.openingCash} payroll={sumMoney(payroll, 'salary')}
        receivables={sumMoney(openBalances.filter(row => row.kind === 'sale'), 'remaining')} payables={sumMoney(openBalances.filter(row => row.kind === 'purchase'), 'remaining')} />
      <Panel title="Satış maliyeti kapsamı" subtitle="Brüt kâr ve marj, finans defterindeki satılan ürün maliyetini kullanır.">
        <div className="settings-form">
          <p className="modal-context">{coverage.demo.length} başlangıç demo satışında örnek maliyet kullanıldı. Bu kayıtlar finans tablosunda açıklamayla etiketlidir.</p>
          {coverage.unresolved.length > 0
            ? <p className="modal-context">{coverage.unresolved.length} satışın maliyeti doğrulanamadı. Var olan defter kayıtları korundu. Maliyet kaydı bulunmayan satışların geliri kâr ve marj hesabına girer.</p>
            : <p className="modal-context">Maliyeti doğrulanamayan satış bulunmuyor.</p>}
        </div>
        {!!coverage.unresolved.length && <FinanceTable headings={['Satış', 'Tarih', 'Gelir', 'Maliyet durumu']} rows={coverage.unresolved.map(row => ({
          id: row.id, cells: [reference('SAT', row.id), dateLabel(row.date), money(row.amount), row.costBasis === 'conflict' ? 'Çelişkili geçmiş kayıt' : 'Geçmiş maliyet verisi eksik'],
        }))} />}
      </Panel>
      <div className="commerce-chart-grid">
        <CommerceChart title="Aylık satış geliri ve gider" rows={chartMonths} currency series={[series('revenue', 'Satış geliri'), series('expense', 'Ürün maliyeti ve faaliyet gideri', '#a8b9d2')]} />
        <CommerceChart title="Aylık faaliyet kârı" rows={chartMonths} currency series={[series('profit', 'Faaliyet kârı', '#0d9488')]} />
        <CommerceChart title="Departman faaliyet giderleri" rows={deptSpend} currency series={[series('amount', 'Faaliyet gideri')]} />
        <CommerceChart title="Aylık nakit giriş ve çıkışları" rows={chartMonths} currency series={[series('cashIn', 'Giriş', '#0d9488'), series('cashOut', 'Çıkış', '#a8b9d2')]} />
        <CommerceChart title="Ürün bazlı brüt kâr · Maliyeti kayıtlı satışlar" rows={profitable} currency series={[series('gross', 'Brüt kâr', '#0d9488')]} />
        <CommerceChart title={'Bütçe ve gerçekleşen · ' + asMonth(monthNow())} rows={chartBudgets} currency series={[series('amount', 'Bütçe', '#a8b9d2'), series('spent', 'Faaliyet gideri')]} />
      </div>
    </>}
    {tab === tabs[1] && <Panel title="Finansal işlemler" subtitle={rows.length + ' kayıt · Sistem kayıtları kaynak işlem üzerinden yönetilir.'}>
      <div className="filters labeled-filters">
        <label>Başlangıç<input type="date" value={filter.from} onChange={event => change('from', event.target.value)} /></label>
        <label>Bitiş<input type="date" value={filter.to} onChange={event => change('to', event.target.value)} /></label>
        <SelectFilter label="Kategori" value={filter.category} change={value => change('category', value)} options={Object.entries(financeCategories).map(([value, label]) => ({ value, label }))} />
        <SelectFilter label="Departman" value={filter.department} change={value => change('department', value)} options={departmentOptions} />
        <SelectFilter label="Ödeme durumu" value={filter.status} change={value => change('status', value)} options={optionsOf(paymentStatuses)} />
        <label>İşlem ara<input value={filter.query} onChange={event => change('query', event.target.value)} placeholder="Numara veya açıklama" /></label>
      </div>
      {!validRange && <p className="form-error" role="alert">Geçerli bir tarih aralığı seçin.</p>}
      <FinanceTable headings={['İşlem', 'Tarih', 'Tür / kategori', 'Tutar', 'Departman', 'Ödeme yöntemi / durumu', 'Bağlantı / açıklama', 'İşlem kaynağı']}
        rows={rows.map(row => ({ id: row.id, cells: [
          transactionRef(row), dateLabel(row.date), <>{financeTypes[row.type]}<small>{financeCategories[categoryOf(row)]}</small></>, money(row.amount), departments[row.department],
          <>{row.method ?? '—'}<small>{paymentFor(row) ?? 'Durum kaydı yok'}</small></>, <>{links(row) || '—'}<small>{row.description}</small></>,
          row.manual ? <div key="actions" className="row-actions"><button className="icon-button" title="Düzenle" aria-label={transactionRef(row) + ' düzenle'} onClick={() => setModal({ kind: 'manual', row: { ...row, settlement: row.method ? 'paid' : 'open' } })}><Pencil size={16} /></button>
            <button className="icon-button delete" title="Sil" aria-label={transactionRef(row) + ' sil'} onClick={() => setModal({ kind: 'delete', row })}><Trash2 size={16} /></button></div> : 'Otomatik',
        ] }))} />
    </Panel>}
    {tab === tabs[2] && <Panel title="Satış alacakları ve tedarikçi borçları" subtitle="Vade, işlem tarihinden 30 gün sonra. Borçlar satın alma tesliminde açılır.">
      <div className="filters labeled-filters"><label>Alacak veya borç ara<input value={filter.query} onChange={event => change('query', event.target.value)} /></label>
        <SelectFilter label="Kayıt türü" value={filter.kind} change={value => change('kind', value)} options={[{ value: 'sale', label: 'Satış alacağı' }, { value: 'purchase', label: 'Tedarikçi borcu' }]} />
        <SelectFilter label="Ödeme durumu" value={filter.status} change={value => change('status', value)} options={optionsOf(paymentStatuses)} />
      </div>
      <FinanceTable headings={['Referans', 'Karşı taraf', 'Vade', 'Toplam', 'Ödenen', 'Kalan', 'Durum', 'İşlem']}
        rows={selectedBalances.map(row => ({ id: row.kind + row.id, cells: [reference(row.kind === 'sale' ? 'SAT' : 'SA', row.id), counterparty(row), dateLabel(row.dueDate),
          money(row.total), money(row.paid), money(row.remaining), <Badge key="status">{row.status}</Badge>,
          row.remaining > 0 ? <button key="settle" className="text-button" onClick={() => setModal({ kind: 'payment', row })}>{row.kind === 'sale' ? 'Tahsilat kaydet' : 'Ödeme kaydet'}</button> : '—',
        ] }))} />
    </Panel>}
    {tab === tabs[3] && <>
      <div className="stats four"><Stat icon={Wallet} label="Aylık maaş yükü" value={money(sumMoney(payroll, 'salary'))} />
        <Stat icon={Users} label="Ortalama maaş" value={metricMoney(staff.length ? sumMoney(payroll, 'salary') / staff.length : null)} note="Aktif ve izinli çalışanlar" /></div>
      <Panel title="Departmana göre personel maliyeti" subtitle="İnsan Kaynakları güncel maaş kayıtları" action={<button className="button primary" disabled={!staff.length} onClick={() => setModal({ kind: 'payroll' })}><Plus size={17} />Maaş öde</button>}>
        <FinanceTable headings={['Departman', 'Çalışan', 'Aylık maaş yükü', 'Ortalama maaş']}
          rows={payroll.map(row => ({ id: row.department, cells: [row.name, row.people, money(row.salary), metricMoney(row.average)] }))} />
      </Panel>
      <Panel title="Kayıtlı maaş ödemeleri"><FinanceTable headings={['Dönem', 'Çalışan', 'Departman', 'Ödeme tarihi', 'Tutar', 'Yöntem']}
        rows={data.transactions.filter(row => row.type === 'cash-out' && row.payrollKey).sort((a, b) => b.date.localeCompare(a.date)).map(row => ({
          id: row.id, cells: [asMonth(row.period), row.employeeName, departments[row.department], dateLabel(row.date), money(row.amount), row.method],
        }))} /></Panel>
    </>}
    {tab === tabs[4] && <Panel title="Departman bütçeleri" subtitle="Gerçekleşme, ilgili ayın faaliyet giderlerinden hesaplanır."
      action={<button className="button primary" onClick={() => setModal({ kind: 'budget', row: { month: period || monthNow(), department: '', amount: '' } })}><Plus size={17} />Bütçe tanımla</button>}>
      <div className="filters labeled-filters"><label>Bütçe dönemi<input type="month" value={period} onChange={event => setPeriod(event.target.value)} /></label>
        <button className="button secondary" onClick={() => setPeriod('')}>Tüm dönemler</button></div>
      <FinanceTable headings={budgetHeadings} rows={periodBudgets.map(row => ({ id: row.id, cells: [row.name, asMonth(row.month), money(row.amount), money(row.spent),
        money(row.remaining), percent(row.usage), row.excess ? <span className="badge red">{money(row.excess)}</span> : '—',
        <button key="edit" className="icon-button" aria-label={row.name + ' bütçesini düzenle'} onClick={() => setModal({ kind: 'budget', row })}><Pencil size={16} /></button>,
      ] }))} />
    </Panel>}
    {modal?.kind === 'manual' && <Modal title={current.id ? 'Finans işlemini düzenle' : 'Yeni finans işlemi'} onClose={close}><ManualEditor row={current} onClose={close} onSave={values => save('saveManualFinance', values)} /></Modal>}
    {modal?.kind === 'delete' && <Confirm title="Finans kaydı silinsin mi?" onClose={close} onConfirm={() => save('deleteManualFinance', { id: current.id })}>
      Bu manuel işlem ve varsa ona bağlı nakit hareketi kaldırılacak.
    </Confirm>}
    {modal?.kind === 'payment' && <Modal title={current.kind === 'sale' ? 'Satış tahsilatı' : 'Tedarikçi ödemesi'} onClose={close}>
      <p className="modal-context">{counterparty(current)} · Kalan {money(current.remaining)}</p>
      <RecordForm initial={{ amount: current.remaining, method: '', date: today(), description: '' }} fields={[
        { ...moneyField('amount', 'Ödeme tutarı (₺)'), min: .01, max: current.remaining }, { key: 'date', label: 'Ödeme tarihi', type: 'date' },
        { key: 'method', label: 'Ödeme yöntemi', options: optionsOf(paymentMethods) }, { key: 'description', label: 'Açıklama', type: 'textarea', wide: true, required: false },
      ]} onClose={close} onSave={values => save('settleBalance', { ...values, id: current.id, kind: current.kind, expectedPaid: current.paid })} />
    </Modal>}
    {modal?.kind === 'payroll' && <Modal title="Dönem maaşı öde" onClose={close}>
      <p className="modal-context">Ödeme, çalışanın o anda kayıtlı maaşı üzerinden gider ve nakit çıkışı oluşturur.</p>
      <RecordForm initial={{ employeeId: '', period: monthNow(), date: today(), method: '' }} fields={[
        { key: 'employeeId', label: 'Çalışan', options: staff }, { key: 'period', label: 'Maaş dönemi', type: 'month' },
        { key: 'date', label: 'Ödeme tarihi', type: 'date' }, { key: 'method', label: 'Ödeme yöntemi', options: optionsOf(paymentMethods) },
      ]} onClose={close} onSave={values => save('paySalary', values)} />
    </Modal>}
    {modal?.kind === 'budget' && <Modal title={current.id ? 'Departman bütçesini düzenle' : 'Departman bütçesi tanımla'} onClose={close}>
      <RecordForm initial={current} fields={[{ key: 'department', label: 'Departman', options: departmentOptions }, { key: 'month', label: 'Bütçe dönemi', type: 'month' },
        { ...moneyField('amount', 'Planlanan bütçe (₺)'), min: .01 }]} onClose={close}
        check={values => current.id && (Number(values.department) !== current.department || values.month !== current.month) ? 'Düzenleme için mevcut departman ve dönemi koruyun.' : ''}
        onSave={async values => { await save('saveBudget', values); setPeriod(values.month) }} />
    </Modal>}
  </>
}

