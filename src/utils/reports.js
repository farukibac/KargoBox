import { departments, today } from '../data/seed.js'
import { lost, won } from '../data/commerce.js'
import { movementTypes } from '../data/operations.js'
import { costCoverage } from '../data/finalMigration.js'
import { categoryOf, addDays, asMonth, balances, budgetRows, financeMonths, financeTotals, fits, fraction, productReturns, sumMoney } from './finance.js'
import { dateLabel, employeeStatus, money, nameOf } from './business.js'
import { customerLabel, metricMoney, percent, repMetrics } from './commerce.js'
import { critical, inventoryStats, logisticsStats, overdue, reference } from './operations.js'

const group = (title, headings, rows) => ({ title, headings, rows })
const count = value => value == null ? '—' : value.toLocaleString('tr-TR', { maximumFractionDigits: 1 })
const idSet = rows => new Set(rows.map(row => row.id))
const hasProduct = (row, id) => row.productId === id || row.lines?.some(line => line.productId === id)
const paired = (item, key, amount) => ({ ...item, [key]: amount })

export function reportScope(data, filters) {
  const { from, to, department, employee, product, campaign } = filters
  const hasDept = department !== '' && department != null
  const matchesDepartment = value => !hasDept || Number(department) === Number(value)
  const date = today()
  const cutoff = to && to < date ? to : date
  const after = from && from > cutoff
  const inRange = value => fits(value, from, to)
  const datesSelected = Boolean(from || to)
  const employeesById = new Map(data.employees.map(row => [row.id, row]))
  const matchingCampaigns = data.campaigns.filter(row => (!campaign || row.id === campaign) &&
    (!employee || row.employeeId === employee || data.sales.some(sale => sale.campaignId === row.id && sale.employeeId === employee)))
  const campaignIds = idSet(matchingCampaigns)
  const matchSale = row => (!employee || row.employeeId === employee) && (!campaign || row.campaignId === campaign) && (!product || hasProduct(row, product))
  const eligibleSales = data.sales.filter(matchSale)
  const saleIds = idSet(eligibleSales)
  const saleById = new Map(data.sales.map(row => [row.id, row]))
  const marketingSales = data.sales.filter(row => inRange(row.date) && campaignIds.has(row.campaignId) &&
    (!employee || row.employeeId === employee || matchingCampaigns.some(item => item.id === row.campaignId && item.employeeId === employee)) &&
    (!product || hasProduct(row, product)) && (!hasDept || [1, 2].includes(Number(department))))
  const saleScope = eligibleSales.filter(row => inRange(row.date) && matchesDepartment(row.department))
  const sales = product ? saleScope.map(row => ({ ...row, lines: row.lines?.filter(line => line.productId === product) })).map(row => ({
    ...row, amount: productReturns([row], data.products).find(item => item.id === product)?.revenue ?? 0,
  })) : saleScope
  const opportunityScope = data.opportunities.filter(row => matchesDepartment(2) && matchSale(row))
  const opportunities = opportunityScope.filter(row => inRange(row.updatedAt))
  const rawOrders = data.orders.filter(row => row.date <= cutoff && (!employee || row.employeeId === employee || saleById.get(row.saleId)?.employeeId === employee) &&
    (!product && !campaign || saleIds.has(row.saleId))).map(row => {
    if (cutoff === date) return row
    const past = row.history.find(item => item.date && item.date <= cutoff)
    const futureEvents = row.history.some(item => item.date && item.date > cutoff)
    return futureEvents ? { ...row, status: past?.status ?? 'Sipariş Alındı', deliveredAt: row.deliveredAt <= cutoff ? row.deliveredAt : null } : row
  })
  const orders = rawOrders.filter(row => matchesDepartment(4) && (
    row.status === 'Teslim Edildi' ? row.deliveredAt ? inRange(row.deliveredAt) : !datesSelected : inRange(row.date)
  ))
  const orderIds = idSet(rawOrders)
  const purchases = data.purchases.filter(row => (!product || row.productId === product) && (!employee || row.receivedBy === employee) && !campaign && matchesDepartment(3))
  const purchaseIds = idSet(purchases)
  const transactions = data.transactions.filter(row => {
    if (!inRange(row.date) || !matchesDepartment(row.department)) return false
    if (row.orderId && row.category === 'logistics') return orderIds.has(row.orderId)
    if (row.saleId) return saleIds.has(row.saleId)
    if (row.purchaseId) return purchaseIds.has(row.purchaseId)
    if (row.campaignId) return campaignIds.has(row.campaignId) && !product
    if (employee || campaign || product) return Boolean(employee && !campaign && !product && row.employeeId === employee)
    return true
  }).map(row => {
    if (!product || !row.saleId || row.category === 'logistics' || (!['income', 'cash-in'].includes(row.type) && row.category !== 'cogs')) return row
    const sale = saleById.get(row.saleId)
    if (!sale?.lines?.length) return row
    const line = productReturns([sale], data.products).find(item => item.id === product)
    if (!line) return paired(row, 'amount', 0)
    const amount = row.category === 'cogs' ? line.cost : row.type === 'cash-in'
      ? sale.amount ? Math.round(row.amount * line.revenue / sale.amount * 100) / 100 : 0
      : line.revenue
    return paired(row, 'amount', amount)
  })
  const employees = after || product || campaign ? [] : data.employees.filter(row => matchesDepartment(row.department) && (!employee || row.id === employee) && row.startDate <= cutoff)
  const employeeIds = idSet(employees)
  const tasks = data.tasks.filter(row => inRange(row.dueDate) && matchesDepartment(row.department) && (!employee || row.employeeId === employee) && !product && !campaign)
  const leaves = data.leaves.filter(row => employeeIds.has(row.employeeId) && (!from || row.endDate >= from) && (!to || row.startDate <= to))
  const eligibleCustomers = new Set([...eligibleSales.map(row => row.customerId), ...data.opportunities.filter(matchSale).map(row => row.customerId)])
  const customers = after || (hasDept && ![1, 2].includes(Number(department))) ? [] : data.customers.filter(row => row.createdAt <= cutoff && (
    !(employee || product || campaign) || eligibleCustomers.has(row.id) || (campaign && !employee && !product && (row.originCampaignId ?? row.campaignId) === campaign)
  ))
  const movements = data.stockMovements.filter(row => (!product || row.productId === product) && (!employee || row.employeeId === employee) &&
    (!campaign || saleIds.has(row.saleId)) && matchesDepartment(3))
  const stockProducts = after || (hasDept && !matchesDepartment(3)) ? [] : data.products.filter(row => (
    (!row.createdAt || row.createdAt <= cutoff) && (!product || row.id === product) && (!campaign || eligibleSales.some(sale => hasProduct(sale, row.id))) &&
    (!employee || movements.some(item => item.productId === row.id))
  )).map(row => cutoff >= date ? row : paired(row, 'stock', data.stockMovements.filter(item => item.productId === row.id && item.date <= cutoff).reduce((sum, item) => sum + item.quantity, 0)))
  const budgets = employee || product || campaign ? [] : budgetRows(data).filter(row => matchesDepartment(row.department) &&
    (!from || row.month >= from.slice(0, 7)) && (!to || row.month <= to.slice(0, 7)))
  const scopedBalances = after ? [] : balances(data, cutoff).filter(row => (!from || row.date >= from) &&
    (row.kind === 'sale' ? matchesDepartment(2) && saleIds.has(row.id) : purchaseIds.has(row.id)))
  if (product) for (const row of scopedBalances) {
    const sale = saleById.get(row.id)
    if (!sale?.lines?.length || !sale.amount) continue
    const share = (productReturns([sale], data.products).find(item => item.id === product)?.revenue ?? 0) / sale.amount
    row.total = Math.round(row.total * share * 100) / 100
    row.paid = Math.round(row.paid * share * 100) / 100
    row.remaining = Math.round((row.total - row.paid) * 100) / 100
  }
  const marketing = hasDept && ![1, 2].includes(Number(department)) ? [] : matchingCampaigns.filter(row => (
    ((!from || row.endDate >= from) && (!to || row.startDate <= to)) || marketingSales.some(sale => sale.campaignId === row.id)
  ) && (!product || marketingSales.some(sale => sale.campaignId === row.id) || data.customers.some(lead => (lead.originCampaignId ?? lead.campaignId) === row.id && lead.productId === product))).map(row => {
    const attributed = marketingSales.filter(sale => sale.campaignId === row.id)
    const ownsCampaign = !employee || row.employeeId === employee
    const leads = data.customers.filter(lead => (lead.originCampaignId ?? lead.campaignId) === row.id && inRange(lead.createdAt) &&
      (!product || lead.productId === product) && (ownsCampaign || data.opportunities.some(deal => deal.customerId === lead.id && deal.employeeId === employee)))
    const buyers = new Set(attributed.map(sale => sale.customerId))
    // Campaign-level spending is available by posting date. It has no per-product allocation.
    const spend = product || !ownsCampaign ? null : sumMoney(data.transactions.filter(item => item.campaignId === row.id && categoryOf(item) === 'marketing' && item.type === 'expense' && inRange(item.date)))
    const revenue = product ? productReturns(attributed, data.products).find(item => item.id === product)?.revenue ?? 0 : sumMoney(attributed)
    const roi = product || !spend || attributed.some(sale => !Number.isFinite(sale.cost)) ? null : (revenue - sumMoney(attributed, 'cost') - spend) / spend
    return { id: row.id, name: row.name, spend, revenue, leads: leads.length, buyers: buyers.size,
      conversion: fraction(leads.filter(lead => buyers.has(lead.id)).length, leads.length), cac: spend == null ? null : fraction(spend, buyers.size), roi }
  })
  const scope = { ...data, cutoff, employees, leaves, tasks, sales, opportunities, orders, customers, products: stockProducts,
    purchases: purchases.filter(row => inRange(row.date)), transactions, stockMovements: movements.filter(row => inRange(row.date)),
    marketing, budgetResults: budgets, balanceResults: scopedBalances, opportunityScope, employeesById,
  }
  return scope
}

function budgetTable(rows) {
  return group('Bütçe gerçekleşmesi', ['Departman', 'Dönem', 'Bütçe', 'Gerçekleşen', 'Kalan', 'Kullanım', 'Aşım'],
    rows.map(row => [row.name, asMonth(row.month), money(row.amount), money(row.spent), money(row.remaining), percent(row.usage), money(row.excess)]))
}

function financeReport(scope, totals, limits) {
  const coverage = costCoverage(scope.sales)
  return {
    metrics: [
      ['Satış geliri', money(totals.revenue)], ['Satılan ürün maliyeti', money(totals.cogs)], ['Brüt kâr', money(totals.gross)],
      ['Brüt kâr marjı', percent(totals.grossMargin)], ['Faaliyet giderleri', money(totals.operating)], ['Faaliyet kârı', money(totals.profit)],
      ['Faaliyet kâr marjı', percent(totals.operatingMargin)], ['Nakit girişi', money(totals.cashIn)], ['Nakit çıkışı', money(totals.cashOut)],
      ['Net nakit akışı', money(totals.cashIn - totals.cashOut)], ['Bekleyen alacak', money(limits.receivable)], ['Bekleyen borç', money(limits.payable)],
      ['Örnek maliyetli demo satış', coverage.demo.length], ['Doğrulanamayan satış maliyeti', coverage.unresolved.length],
    ],
    tables: [
      group('Aylık finans hareketleri', ['Dönem', 'Satış geliri', 'Ürün maliyeti', 'Faaliyet gideri', 'Faaliyet kârı', 'Nakit girişi', 'Nakit çıkışı'],
        financeMonths(scope.transactions).map(row => [row.name, money(row.revenue), money(row.cogs), money(row.operating), money(row.profit), money(row.cashIn), money(row.cashOut)])),
      group('Alacaklar ve borçlar', ['Referans', 'Vade', 'Toplam', 'Ödenen', 'Kalan', 'Durum'],
        scope.balanceResults.map(row => [reference(row.kind === 'sale' ? 'SAT' : 'SA', row.id), dateLabel(row.dueDate), money(row.total), money(row.paid), money(row.remaining), row.status])),
      budgetTable(scope.budgetResults),
    ],
  }
}

function salesReport(scope, products, crm) {
  const ordersByRep = [...new Set([...scope.opportunities.map(row => row.employeeId), ...scope.sales.map(row => row.employeeId)].filter(Boolean))]
    .map(id => ({ id, ...repMetrics(scope, id) })).sort((a, b) => b.wins - a.wins || b.revenue - a.revenue)
  const byCustomer = [...new Set(scope.sales.map(row => row.customerId))].map(id => ({ id, amount: sumMoney(scope.sales.filter(row => row.customerId === id)) })).sort((a, b) => b.amount - a.amount)
  return {
    metrics: [['Satış geliri', money(crm.revenue)], ['Kazanılan satışlar', crm.wins], ['Kaybedilen satışlar', crm.losses], ['Satış başarı oranı', percent(crm.rate)], ['Ortalama satış tutarı', metricMoney(crm.average)]],
    tables: [
      productTable([...products].sort((a, b) => b.quantity - a.quantity || b.revenue - a.revenue)),
      group('Temsilci performansı', ['Temsilci', 'Kazanılan', 'Kaybedilen', 'Başarı oranı', 'Satış geliri'], ordersByRep.map(row => [nameOf(scope.employeesById.get(row.id)), row.wins, row.losses, percent(row.rate), money(row.revenue)])),
      group('Müşteri bazlı satış geliri', ['Müşteri', 'Gelir'], byCustomer.map(row => [customerLabel(scope.customers.find(item => item.id === row.id)), money(row.amount)])),
    ],
  }
}

function productTable(rows) {
  return group('Ürün satışları ve brüt kâr', ['Ürün', 'Kayıtlı adet', 'Satış geliri', 'Maliyeti bilinen satış geliri', 'Brüt kâr', 'Brüt marj'],
    rows.map(row => [row.name, row.quantity || '—', money(row.revenue), row.measured ? money(row.matchedRevenue) : '—', metricMoney(row.gross), percent(row.margin)]))
}

function marketingReport(scope) {
  const rows = [...scope.marketing].sort((a, b) => (b.roi ?? -Infinity) - (a.roi ?? -Infinity) || b.revenue - a.revenue)
  const leads = rows.reduce((total, row) => total + row.leads, 0)
  return {
    metrics: [['Kampanya', rows.length], ['Kayıtlı potansiyel müşteri', leads], ['Kampanya geliri', money(sumMoney(rows, 'revenue'))]],
    tables: [group('Kampanya performansı', ['Kampanya', 'Kayıtlı harcama', 'Potansiyel müşteri', 'Alıcı', 'Satış geliri', 'CAC', 'Dönüşüm', 'ROI'],
      rows.map(row => [row.name, metricMoney(row.spend), row.leads, row.buyers, money(row.revenue), metricMoney(row.cac), percent(row.conversion), percent(row.roi)]))],
  }
}

function peopleReport(scope) {
  const complete = tasks => fraction(tasks.filter(row => row.status === 'Tamamlandı').length, tasks.length)
  const staff = scope.employees.filter(row => row.status !== 'Pasif')
  return {
    metrics: [['Çalışan sayısı', scope.employees.length], ['Aylık maaş yükü', money(sumMoney(staff, 'salary'))], ['Görev tamamlama oranı', percent(complete(scope.tasks))]],
    tables: [
      group('Departman bazlı personel', ['Departman', 'Çalışan', 'Aylık maliyet', 'Ortalama performans', 'Görev tamamlama'], departments.flatMap((name, index) => {
        const employees = scope.employees.filter(row => row.department === index)
        if (!employees.length) return []
        const active = employees.filter(row => row.status !== 'Pasif')
        const scores = active.map(row => row.performance).filter(Number.isFinite)
        return [[name, employees.length, money(sumMoney(active, 'salary')), count(fraction(scores.reduce((sum, score) => sum + score, 0), scores.length)),
          percent(complete(scope.tasks.filter(row => row.department === index)))]]
      })),
      group('Çalışan ayrıntıları', ['Çalışan', 'Departman', 'Durum', 'Performans', 'Görev tamamlama'], scope.employees.map(row => [
        nameOf(row), departments[row.department], employeeStatus(row, scope.leaves, scope.cutoff), count(row.performance), percent(complete(scope.tasks.filter(item => item.employeeId === row.id))),
      ])),
      group('İzin kayıtları', ['Çalışan', 'Başlangıç', 'Bitiş', 'Durum'], scope.leaves.map(row => [nameOf(scope.employeesById.get(row.employeeId)), dateLabel(row.startDate), dateLabel(row.endDate), row.status])),
    ],
  }
}

function stockReport(scope, allData) {
  const stats = inventoryStats(scope)
  const products = productReturns(scope.sales, allData.products)
  const moves = scope.stockMovements
  const suppliers = allData.suppliers.map(row => ({ ...row, spend: sumMoney(scope.purchases.filter(item => item.supplierId === row.id && item.status !== 'İptal Edildi'), 'total') })).filter(row => row.spend > 0)
  return {
    metrics: [
      ['Kritik ürün', stats.critical.length], ['Stok maliyet değeri', money(stats.valuation)],
      ['Stok girişi', moves.reduce((sum, row) => sum + (row.type !== 'opening' && row.quantity > 0 ? row.quantity : 0), 0)], ['Stok çıkışı', moves.reduce((sum, row) => sum + (row.quantity < 0 ? -row.quantity : 0), 0)],
    ],
    tables: [
      group('Kritik stok seviyeleri', ['Ürün', 'SKU', 'Stok', 'Minimum'], stats.critical.map(row => [row.name, row.sku, row.stock, row.reorderAt])),
      productTable([...products].sort((a, b) => b.quantity - a.quantity)),
      group('Brüt kâra göre ürünler', ['Ürün', 'Brüt kâr', 'Brüt marj'], products.filter(row => row.gross != null).sort((a, b) => b.gross - a.gross).map(row => [row.name, money(row.gross), percent(row.margin)])),
      group('Stok hareketleri', ['Tarih', 'Ürün', 'Tür', 'Miktar', 'İşlem sonrası stok'],
        [...moves].sort((a, b) => b.date.localeCompare(a.date)).map(row => [dateLabel(row.date), allData.products.find(item => item.id === row.productId)?.name ?? '—', movementTypes[row.type], row.quantity, row.after])),
      group('Tedarikçi bazlı satın alma', ['Tedarikçi', 'Sipariş toplamı'], suppliers.sort((a, b) => b.spend - a.spend).map(row => [row.name, money(row.spend)])),
    ],
  }
}

function operationsReport(scope, ops, allData) {
  return {
    metrics: [['Tamamlanan teslimatlar', ops.delivered], ['Bekleyen siparişler', scope.orders.filter(row => !['Teslim Edildi', 'İptal'].includes(row.status)).length],
      ['Geciken siparişler', ops.delayed.length], ['Zamanında teslimat', percent(fraction(ops.onTime, ops.measured))],
      ['Ortalama teslimat süresi', ops.average == null ? '—' : count(ops.average) + ' gün'], ['Lojistik maliyeti', money(ops.cost)]],
    tables: [group('Sipariş ve teslimat durumu', ['Sipariş', 'Müşteri', 'Tarih', 'Planlanan', 'Gerçekleşen', 'Durum'], scope.orders.map(row => [
      reference('SİP', row.id), customerLabel(allData.customers.find(item => item.id === row.customerId)), dateLabel(row.date), dateLabel(row.plannedDate),
      dateLabel(row.deliveredAt), row.status + (overdue(row, scope.cutoff) ? ' · Gecikmiş' : ''),
    ]))],
  }
}

function priorComparison(scope, filters) {
  const to = scope.cutoff
  const from = filters.from || addDays(to, -29)
  if (from > to) return null
  const days = Math.round((Date.parse(to) - Date.parse(from)) / 86400000) + 1
  const closed = scope.opportunityScope.filter(row => [won, lost].includes(row.stage))
  const previous = closed.filter(row => fits(row.updatedAt, addDays(from, -days), addDays(from, -1)))
  const current = closed.filter(row => fits(row.updatedAt, from, to))
  if (previous.length < 3 || current.length < 3) return null
  return { before: previous.filter(row => row.stage === won).length / previous.length, after: current.filter(row => row.stage === won).length / current.length }
}

function insights(scope, filters, products, ops) {
  const result = []
  function add(department, situation, evidence, action, priority) { result.push({ department, situation, evidence, action, priority }) }
  for (const row of scope.products.filter(item => critical(item) && item.stock < item.reorderAt)) add('Ürün ve Stok', row.name + ' minimum stok altında',
    row.stock + ' adet stok · minimum ' + row.reorderAt, 'Tedarik süresini ve açık satın alma siparişlerini kontrol edin.', row.stock ? 'Normal' : 'Yüksek')
  for (const row of scope.marketing.filter(item => item.roi != null && item.roi < 0)) add('Pazarlama', row.name + ' negatif yatırım getirisi gösteriyor',
    'ROI ' + percent(row.roi) + ' · harcama ' + money(row.spend), 'Kampanya maliyetini ve hedef kitle performansını değerlendirin.', 'Normal')
  for (const row of scope.budgetResults.filter(item => item.excess > 0)) add(row.name, asMonth(row.month) + ' bütçesi aşıldı',
    money(row.spent) + ' gerçekleşen · ' + money(row.excess) + ' aşım', 'Aşımı oluşturan gider kalemlerini inceleyin.', 'Yüksek')
  if (ops.delayed.length) add('Operasyon ve Lojistik', 'Açık siparişlerde teslimat gecikmesi var',
    ops.delayed.length + ' geciken sipariş', 'Operasyon sorumlusuyla sevkiyat ve yeniden planlama listesini inceleyin.', 'Yüksek')
  for (const row of products.filter(item => item.margin != null && item.margin < .2)) add('Ürün ve Stok', row.name + ' brüt kâr marjı eşik altında',
    percent(row.margin) + ' · inceleme eşiği %20', 'Kayıtlı birim maliyetleri ve teklif indirimlerini kontrol edin.', 'Normal')
  const comparison = priorComparison(scope, filters)
  if (comparison && comparison.after < comparison.before) add('Satış ve CRM', 'Satış başarı oranı önceki eşit uzunluktaki dönemin altında',
    percent(comparison.before) + ' → ' + percent(comparison.after), 'Kayıp nedenlerini ve tekliften onaya geçişleri inceleyin.', 'Normal')
  const receivables = scope.balanceResults.filter(row => row.kind === 'sale' && row.status === 'Vadesi geçti')
  if (receivables.length) add('Finans', 'Vadesi geçen satış alacakları var', receivables.length + ' kayıt · ' + money(sumMoney(receivables, 'remaining')),
    'Açık alacakları tutar ve vade tarihine göre sıralayıp tahsilat planı oluşturun.', 'Yüksek')
  return result.sort((a, b) => Number(b.priority === 'Yüksek') - Number(a.priority === 'Yüksek'))
}

export function buildReport(data, filters, type) {
  const scope = reportScope(data, filters)
  const totals = financeTotals(scope.transactions)
  const crm = repMetrics(scope)
  const ops = logisticsStats(scope, scope.cutoff)
  const stock = inventoryStats(scope)
  const products = productReturns(scope.sales, data.products)
  const limits = { receivable: sumMoney(scope.balanceResults.filter(row => row.kind === 'sale'), 'remaining'),
    payable: sumMoney(scope.balanceResults.filter(row => row.kind === 'purchase'), 'remaining') }
  if (type === 'finance') return financeReport(scope, totals, limits)
  if (type === 'sales') return salesReport(scope, products, crm)
  if (type === 'marketing') return marketingReport(scope)
  if (type === 'hr') return peopleReport(scope)
  if (type === 'stock') return stockReport({ ...scope, sales: filters.department === '3' ? reportScope(data, { ...filters, department: '' }).sales : scope.sales }, data)
  if (type === 'ops') return operationsReport(scope, ops, data)
  if (type === 'insights') {
    const rows = insights(scope, filters, products, ops)
    return { metrics: [['Tespit', rows.length], ['Yüksek öncelik', rows.filter(row => row.priority === 'Yüksek').length]],
      tables: [group('Yönetim İçgörüleri', ['Departman', 'Tespit', 'Dayanak', 'Önerilen aksiyon', 'Öncelik'],
        rows.map(row => [row.department, row.situation, row.evidence, row.action, row.priority]))] }
  }
  return {
    metrics: [['Satış geliri', money(totals.revenue)], ['Faaliyet kârı', money(totals.profit)], ['Çalışan sayısı', scope.employees.length],
      ['Aktif müşteri', scope.customers.filter(row => row.status === 'Aktif').length], ['Tamamlanan sipariş', ops.delivered],
      ['Satış başarı oranı', percent(crm.rate)], ['Stok maliyet değeri', money(stock.valuation)],
      ['Kampanya satış geliri', money(sumMoney(scope.marketing, 'revenue'))], ['Zamanında teslimat', percent(fraction(ops.onTime, ops.measured))],
      ['Bütçe kullanımı', percent(fraction(sumMoney(scope.budgetResults, 'spent'), sumMoney(scope.budgetResults)))]],
    tables: [budgetTable(scope.budgetResults), group('Aylık şirket performansı', ['Dönem', 'Satış geliri', 'Faaliyet gideri', 'Faaliyet kârı'],
      financeMonths(scope.transactions).map(row => [row.name, money(row.revenue), money(row.operating), money(row.profit)]))],
  }
}

function csvCell(input) {
  const value = String(input ?? '')
  const safe = typeof input === 'string' && /^[\s]*[=+@-]/.test(value) ? "'" + value : value
  return '"' + safe.replaceAll('"', '""') + '"'
}

export function reportCsv(title, date, filters, report, method, company) {
  const lines = [[company?.name ?? 'KargoBox', title], ['Rapor tarihi', date], ...(company ? [['Faaliyet alanı', company.industry], ['Şirket e-postası', company.email]] : []),
    ...filters, ...(method ? [['Hesaplama yöntemi', method]] : []), [], ['Gösterge', 'Değer'], ...report.metrics]
  for (const table of report.tables) lines.push([], [table.title], table.headings, ...table.rows)
  return '\uFEFF' + lines.map(line => line.map(csvCell).join(';')).join('\r\n') + '\r\n'
}

