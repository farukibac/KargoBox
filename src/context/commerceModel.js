import { stockChange } from './operationsModel.js'
import { orderStages } from '../data/operations.js'
import { campaignStatuses, channels, customerStatuses, customerTypes, lost, quoteStatuses, sources, stages, won } from '../data/commerce.js'
import { priorities, taskStatuses, today } from '../data/seed.js'
import { fold, nameOf, validDate } from '../utils/business.js'
import { amount2, quoteTotals } from '../utils/commerce.js'

const fail = message => { throw new Error(message) }
const find = (data, collection, id) => data[collection].find(row => row.id === id)
const replace = (list, row) => list.some(item => item.id === row.id) ? list.map(item => item.id === row.id ? row : item) : [...list, row]
const without = (list, id) => list.filter(row => row.id !== id)
const text = value => typeof value === 'string' && value.trim().length > 0
const numeric = (value, max = 1000000000) => value !== '' && value != null && Number.isFinite(Number(value)) && Number(value) >= 0 && Number(value) <= max
const integer = (value, max) => numeric(value, max) && Number.isInteger(Number(value))
const moneyValue = value => numeric(value) && amount2(Number(value)) === Number(value)
const employeeExists = (data, id) => data.employees.some(row => row.id === id && row.status !== 'Pasif')
const recordEvent = (data, id, date, title, detail, type = 'activity') => ({
  ...data, notifications: [{ id: 'commerce-event-' + id, date, title, detail, type, read: false }, ...data.notifications],
})
const history = (customer, id, date, message) => ({
  ...customer, history: [{ id, date, message }, ...customer.history],
})

function saveCampaign(data, input, id, date) {
  const previous = find(data, 'campaigns', input.id)
  if (input.id && (!previous || previous.archived)) fail('Kampanya düzenlemeye açık değil.')
  if (!text(input.name) || !text(input.audience) || !text(input.description) || !channels.includes(input.channel) ||
    !campaignStatuses.includes(input.status) || !employeeExists(data, input.employeeId)) fail('Kampanya bilgilerini ve sorumlu çalışanı kontrol edin.')
  if (!validDate(input.startDate) || !validDate(input.endDate) || input.endDate < input.startDate) fail('Geçerli bir kampanya tarih aralığı girin.')
  if (!moneyValue(input.budget) || !moneyValue(input.spend) || !integer(input.impressions) || !integer(input.clicks) ||
    Number(input.clicks) > Number(input.impressions)) fail('Bütçeyi ve adetleri kontrol edin. Tıklama gösterimi aşamaz.')
  const row = { ...previous, ...input, id: previous?.id ?? id, department: 1, budget: Number(input.budget), spend: Number(input.spend),
    impressions: Number(input.impressions), clicks: Number(input.clicks), archived: false }
  const transaction = data.transactions.find(item => item.campaignId === row.id && item.category === 'marketing')
  const transactions = row.spend || transaction ? replace(data.transactions, {
    id: transaction?.id ?? 'campaign-expense-' + row.id, campaignId: row.id, type: 'expense', category: 'marketing', department: 1,
    amount: row.spend, date: transaction?.date ?? (row.startDate <= date ? row.startDate : date),
  }) : data.transactions
  return recordEvent({ ...data, campaigns: replace(data.campaigns, row), transactions }, id, date, previous ? 'Kampanya güncellendi' : 'Kampanya oluşturuldu', row.name)
}

function deleteCampaign(data, campaignId, id, date) {
  const row = find(data, 'campaigns', campaignId)
  if (!row || row.archived) fail('Kampanya bulunamadı.')
  const linked = data.customers.some(item => item.campaignId === campaignId || item.originCampaignId === campaignId) ||
    data.sales.some(item => item.campaignId === campaignId) || data.transactions.some(item => item.campaignId === campaignId && item.amount > 0)
  const campaigns = linked ? replace(data.campaigns, { ...row, archived: true }) : without(data.campaigns, campaignId)
  const transactions = linked ? data.transactions : data.transactions.filter(item => item.campaignId !== campaignId)
  return recordEvent({ ...data, campaigns, transactions }, id, date, linked ? 'Kampanya arşivlendi' : 'Kampanya silindi', row.name)
}

function saveCustomer(data, input, id, date, asLead) {
  const previous = find(data, 'customers', input.id)
  if (input.id && !previous) fail('Müşteri bulunamadı.')
  if (!text(input.name) || !customerTypes.includes(input.type) || (input.type === 'Kurumsal' && !text(input.company)) ||
    !customerStatuses.includes(input.status) || !sources.includes(input.source)) fail('Zorunlu müşteri bilgilerini doldurun.')
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email) || !/^[+\d().\s-]+$/.test(input.phone) ||
    input.phone.replace(/\D/g, '').length < 7 || input.phone.replace(/\D/g, '').length > 15) fail('Geçerli e-posta ve telefon bilgileri girin.')
  if (data.customers.some(row => row.id !== input.id && row.email && fold(row.email) === fold(input.email))) fail('Bu e-posta ile kayıtlı bir müşteri zaten var.')
  const campaign = input.campaignId && find(data, 'campaigns', input.campaignId)
  if (input.campaignId && (!campaign || (campaign.archived && previous?.campaignId !== campaign.id))) fail('Geçerli bir kampanya seçin.')
  if (asLead && (!campaign || !text(input.description) || (!find(data, 'products', input.productId) || find(data, 'products', input.productId)?.status === 'Pasif') || !moneyValue(input.estimate))) fail('Potansiyel müşteri için kampanya, ürün, değer ve açıklama gereklidir.')
  const row = history({
    ...previous, ...input, id: previous?.id ?? id, createdAt: previous?.createdAt ?? date,
    company: input.type === 'Kurumsal' ? input.company : '', campaignId: campaign?.id ?? null,
    originCampaignId: previous?.originCampaignId ?? campaign?.id ?? null, source: campaign?.channel ?? input.source,
    ...(asLead ? { estimate: Number(input.estimate) } : {}), history: previous?.history ?? [], notes: previous?.notes ?? [],
  }, id, date, previous ? 'Müşteri bilgileri güncellendi' : asLead ? 'Pazarlama üzerinden CRM kaydı açıldı' : 'Müşteri kaydı oluşturuldu')
  const opportunities = asLead ? [...data.opportunities, {
    id: 'lead-' + id, customerId: row.id, employeeId: null, productId: row.productId, estimate: row.estimate,
    priority: 'Normal', stage: stages[0], updatedAt: date, campaignId: campaign.id, source: row.source, description: row.description,
  }] : data.opportunities
  return { ...data, customers: replace(data.customers, row), opportunities }
}

function deleteCustomer(data, customerId) {
  if (data.sales.some(row => row.customerId === customerId) || data.orders.some(row => row.customerId === customerId) ||
    data.opportunities.some(row => row.customerId === customerId && row.stage === won)) fail('Satış veya sipariş geçmişi bulunan müşteri silinemez. Müşteriyi pasif duruma alabilirsiniz.')
  return { ...data, customers: without(data.customers, customerId), opportunities: data.opportunities.filter(row => row.customerId !== customerId),
    quotes: data.quotes.filter(row => row.customerId !== customerId), tasks: data.tasks.map(row => row.customerId === customerId ? { ...row, customerId: null } : row) }
}

function saveOpportunity(data, input, id, date) {
  const previous = find(data, 'opportunities', input.id)
  if (input.id && (!previous || previous.stage === won)) fail('Tamamlanan satış değiştirilemez.')
  const customer = find(data, 'customers', input.customerId)
  if (!customer || (previous && previous.customerId !== customer.id) || !employeeExists(data, input.employeeId) ||
    (!find(data, 'products', input.productId) || find(data, 'products', input.productId)?.status === 'Pasif') || !moneyValue(input.estimate) || !priorities.includes(input.priority)) fail('Müşteri, temsilci, ürün, değer ve öncelik bilgilerini kontrol edin.')
  const row = {
    ...previous, ...input, id: previous?.id ?? id, stage: previous?.stage ?? stages[0], updatedAt: date,
    estimate: Number(input.estimate), campaignId: previous ? previous.campaignId : customer.campaignId,
    source: previous?.source ?? customer.source,
  }
  return { ...data, opportunities: replace(data.opportunities, row), customers: replace(data.customers, history(customer, id, date, previous ? 'Satış fırsatı güncellendi' : 'Satış fırsatı oluşturuldu')) }
}

function moveOpportunity(data, input, id, date) {
  const row = find(data, 'opportunities', input.opportunityId)
  if (!row || row.stage === won) fail('Tamamlanan satışın aşaması değiştirilemez.')
  if (!stages.includes(input.stage) || input.stage === won) fail('Kazanıldı aşaması için onaylı teklif üzerinden satışı tamamlayın.')
  if (input.stage === lost && !text(input.lossReason)) fail('Kayıp nedenini girin.')
  if (row.stage === input.stage && row.lossReason === (input.stage === lost ? input.lossReason : '')) return data
  const customer = find(data, 'customers', row.customerId)
  return { ...data,
    opportunities: replace(data.opportunities, { ...row, stage: input.stage, lossReason: input.stage === lost ? input.lossReason : '', updatedAt: date }),
    customers: replace(data.customers, history(customer, id, date, row.stage + ' → ' + input.stage + (input.stage === lost ? ' · ' + input.lossReason : ''))),
  }
}

function saveQuote(data, input, id, date) {
  const previous = find(data, 'quotes', input.id)
  const opportunity = find(data, 'opportunities', input.opportunityId)
  if (input.id && (!previous || previous.opportunityId !== opportunity?.id)) fail('Teklif bulunamadı.')
  if (!opportunity || opportunity.stage === won || opportunity.stage === lost || previous?.saleId) fail('Bu fırsat için teklif değiştirilemez.')
  if (!employeeExists(data, input.employeeId) || !quoteStatuses.includes(input.status) ||
    !validDate(input.date) || !validDate(input.validUntil) || input.date > date || input.date > input.validUntil) fail('Temsilci, teklif durumu ve teklif tarihlerini kontrol edin.')
  if (!input.lines?.length || input.lines.length > 30) fail('Teklife 1 ila 30 ürün satırı ekleyin.')
  const lines = input.lines.map(line => {
    const product = find(data, 'products', line.productId)
    if (!product || product.status === 'Pasif' || !integer(line.quantity, 1000000) || Number(line.quantity) < 1 || !moneyValue(line.unitPrice) ||
      !numeric(line.discount, 100) || amount2(Number(line.discount)) !== Number(line.discount)) fail('Ürün, miktar, birim fiyat veya indirim geçersiz.')
    return { productId: product.id, productName: product.name, quantity: Number(line.quantity), unitPrice: Number(line.unitPrice), discount: Number(line.discount) }
  })
  const customer = find(data, 'customers', opportunity.customerId)
  const number = previous?.number ?? data.nextQuoteNumber
  const totals = quoteTotals(lines)
  if (totals.subtotal > 1000000000) fail('Teklif ara toplamı ₺1 milyarı aşamaz.')
  const row = { ...input, id: previous?.id ?? id, number, lines, customerId: customer.id, customerName: customer.company || customer.name,
    employeeName: nameOf(find(data, 'employees', input.employeeId)),
    ...totals }
  return { ...data, quotes: replace(data.quotes, row), nextQuoteNumber: previous ? data.nextQuoteNumber : number + 1,
    opportunities: replace(data.opportunities, { ...opportunity, employeeId: opportunity.employeeId ?? row.employeeId, updatedAt: date }),
    customers: replace(data.customers, history(customer, id, date, previous ? 'Teklif güncellendi' : 'Teklif oluşturuldu')) }
}

export function completeSale(data, { opportunityId, quoteId }, id, date) {
  const opportunity = find(data, 'opportunities', opportunityId)
  if (!opportunity || opportunity.stage === won || data.sales.some(row => row.opportunityId === opportunityId || row.quoteId === quoteId)) fail('Bu satış daha önce tamamlandı veya fırsat bulunamadı.')
  if (opportunity.stage === lost) fail('Kaybedilen fırsatı tekrar açın.')
  const quote = find(data, 'quotes', quoteId)
  const customer = find(data, 'customers', opportunity.customerId)
  if (!quote || quote.opportunityId !== opportunityId || quote.customerId !== customer?.id || quote.status !== 'Onaylandı' ||
    quote.date > date || quote.validUntil < date || !employeeExists(data, quote.employeeId) ||
    quote.total <= 0 || !quote.lines.length) fail('Geçerli ve onaylı teklif, pozitif toplam ve aktif temsilci gereklidir.')
  const quantities = new Map()
  const lines = quote.lines.map(line => {
    const product = find(data, 'products', line.productId)
    if (!product || product.status === 'Pasif' || !moneyValue(product.unitCost)) fail('Ürünün stok veya maliyet kaydı eksik.')
    quantities.set(product.id, (quantities.get(product.id) ?? 0) + line.quantity)
    return { ...line, unitCost: product.unitCost, cost: amount2(line.quantity * product.unitCost) }
  })
  for (const [productId, quantity] of quantities) {
    const product = find(data, 'products', productId)
    if (!Number.isSafeInteger(product.stock) || product.stock < quantity) fail(product.name + ' için yetersiz stok. Eldeki: ' + product.stock + ', gereken: ' + quantity + '.')
  }
  const cost = amount2(lines.reduce((sum, line) => sum + line.cost, 0))
  const sale = {
    id, opportunityId, quoteId, customerId: customer.id, campaignId: opportunity.campaignId, employeeId: quote.employeeId,
    productId: lines[0].productId, lines, cost, amount: quote.total, date, department: 2,
  }
  if (data.orders.some(row => row.saleId === id || row.id === 'order-' + id)) fail('Bu satış için bir sipariş zaten var.')
  const status = data.operationsVersion ? orderStages[0] : orderStages[1]
  const order = { id: 'order-' + id, saleId: id, customerId: customer.id, date, status, lines, amount: sale.amount,
    history: [{ id, date, status, note: 'CRM satış onayından oluşturuldu' }] }
  let inventory = data
  for (const [productId, quantity] of quantities) {
    inventory = stockChange(inventory, { id: id + '-' + productId, saleId: id, orderId: order.id, productId, quantity: -quantity,
      date, type: 'sale', employee: find(data, 'employees', quote.employeeId), description: 'CRM satış onayı' })
  }
  const finance = [
    { id: 'income-' + id, saleId: id, date, department: 2, type: 'income', category: 'sale', amount: sale.amount },
    { id: 'cost-' + id, saleId: id, date, department: 2, type: 'expense', category: 'cogs', amount: cost },
  ]
  return recordEvent({
    ...inventory,
    opportunities: replace(data.opportunities, { ...opportunity, employeeId: quote.employeeId, stage: won, saleId: id, updatedAt: date }),
    customers: replace(data.customers, history({ ...customer, status: 'Aktif' }, id, date, 'Satış tamamlandı')),
    quotes: replace(data.quotes, { ...quote, saleId: id }),
    sales: [...data.sales, sale], orders: [...data.orders, order], transactions: [...data.transactions, ...finance],
  }, id, date, 'Satış tamamlandı', customer.company || customer.name, 'management')
}

export function applyCommerce(data, type, input, id, date = today()) {
  if (type === 'saveCampaign') return saveCampaign(data, input, id, date)
  if (type === 'deleteCampaign') return deleteCampaign(data, input.id, id, date)
  if (type === 'saveCustomer' || type === 'createLead') return saveCustomer(data, input, id, date, type === 'createLead')
  if (type === 'deleteCustomer') return deleteCustomer(data, input.id)
  if (type === 'saveOpportunity') return saveOpportunity(data, input, id, date)
  if (type === 'moveOpportunity') return moveOpportunity(data, input, id, date)
  if (type === 'saveQuote') return saveQuote(data, input, id, date)
  if (type === 'completeSale') return completeSale(data, input, id, date)
  const customer = find(data, 'customers', input.customerId)
  if (!customer) fail('Müşteri bulunamadı.')
  if (type === 'addNote') {
    if (!text(input.body)) fail('Görüşme notu boş olamaz.')
    const row = history({ ...customer, notes: [{ id, date, body: input.body }, ...customer.notes] }, id, date, 'Görüşme notu eklendi')
    return { ...data, customers: replace(data.customers, row) }
  }
  if (type === 'addTask') {
    const employee = find(data, 'employees', input.employeeId)
    if (!text(input.title) || !employeeExists(data, input.employeeId) || !validDate(input.dueDate) ||
      !taskStatuses.includes(input.status) || !priorities.includes(input.priority)) fail('Görev bilgilerini kontrol edin.')
    return { ...data, tasks: [...data.tasks, { ...input, id, department: employee.department }],
      customers: replace(data.customers, history(customer, id, date, 'Müşteri görevi oluşturuldu')) }
  }
  fail('Geçersiz işlem.')
}


