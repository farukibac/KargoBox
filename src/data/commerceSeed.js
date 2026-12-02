import { applyCommerce } from '../context/commerceModel.js'
import { channels, stages } from './commerce.js'
import { offsetDate, today } from './seed.js'

const catalog = [
  ['KargoBox Smart S', 14900, 9500], ['KargoBox Smart M', 22900, 14900], ['KargoBox Smart XL', 34900, 23750],
  ['Akıllı Kargo Dolabı Kontrol Ünitesi', 8800, 5100], ['QR Kod Teslimat Modülü', 3900, 1850],
  ['IoT Takip Modülü', 6700, 3400], ['KargoBox Mobil Entegrasyon Paketi', 11200, 6100],
  ['KargoBox Bakım ve Destek Paketi', 7900, 3200],
]
const campaignNames = ['Akıllı Dolap Lansmanı', 'Şehir İçi Teslimat', 'Perakende İnovasyon Haftası', 'KargoBox İş Ortakları',
  'Son Kilometre Bülteni', 'Kurumsal Teslimat Çözümleri', 'Mobil Entegrasyon Tanıtımı']
const companies = ['Lalin Dağıtım', 'Yörünge Ticaret', 'Alya Ofis', 'Ardıç Kooperatif', 'Kavis Dijital', 'Mercan Depo', 'Kuzgun Mağaza',
  'Yelkovan Dağıtım', 'İmbat Atölye', 'Yeşim Perakende', 'Güniz Lojistik', 'Kozalak Ticaret', 'Kıyıkent Depo', 'Fener Dijital',
  'Ihlamur Zincir', 'Yamaç Tasarım', 'Yonca Servis', 'Kumsal Ofis', 'Karanfil Market', 'Gökalan Teknoloji', 'Akarsu İkmal', 'Kilden Atölye']
const contacts = ['Alin Tanyel', 'Orkun Gedizli', 'Nehir Akdoğanlı', 'Poyraz Ekinel', 'Meriç Güneysu', 'Derin Çakıray', 'Ilgın Durusel',
  'Çağla Göksaran', 'Caner Olcaylı', 'Lara Kestaneli', 'Okan Ergene', 'Asya Uğurel', 'Gökçe Ağınlı', 'Eren Gölveren',
  'Selen Yapraklı', 'Demir Çaylı', 'Lal Güneyli', 'Mert Günderen', 'Işıl Akyazılı', 'Rüzgar Erginay', 'Beliz Alagün', 'Mete Uçaner']

export function migrateCommerce(base) {
  if (base.commerceVersion >= 2) return base
  const marketing = base.employees.filter(row => row.department === 1 && row.status !== 'Pasif')
  const reps = base.employees.filter(row => row.department === 2 && row.status !== 'Pasif')
  const extraProducts = catalog.map(([name, unitPrice, unitCost], index) => ({
    id: 'commerce-product-' + index, name, sku: 'KB-SM-' + (100 + index), stock: 44 + index * 9, reorderAt: 12, unitPrice, unitCost,
  }))
  const products = [...base.products.map((row, index) => ({ unitPrice: [110, 165, 230][index] ?? 0, unitCost: [58, 92, 130][index] ?? 0, ...row })), ...extraProducts]
  const existing = base.campaigns.map(row => ({
    channel: channels[4], employeeId: marketing[0]?.id ?? null, audience: 'Kurumsal göndericiler',
    startDate: offsetDate(-35), endDate: offsetDate(25), budget: 36000, spend: 0, impressions: 0, clicks: 0,
    description: 'Kış döneminde teslimat çözümlerinin tanıtımı.', archived: false, ...row,
  }))
  const campaigns = campaignNames.map((name, index) => ({
    id: 'commerce-campaign-' + index, name, channel: channels[index % channels.length], employeeId: marketing[index % marketing.length]?.id ?? null,
    startDate: offsetDate(-18 - index * 6), endDate: offsetDate(index > 4 ? -2 : 20 + index), department: 1,
    audience: ['E-ticaret ekipleri', 'Perakende zincirleri', 'Lojistik yöneticileri'][index % 3],
    budget: 24000 + index * 3500, spend: 10500 + index * 2700, impressions: 12400 + index * 3700, clicks: 310 + index * 106,
    status: index > 4 ? 'Tamamlandı' : 'Aktif', description: name + ' için ürün tanıtımı ve müşteri kazanımı.', archived: false,
  }))
  const leads = companies.map((company, index) => {
    const campaign = campaigns[index % campaigns.length]
    const product = extraProducts[index % extraProducts.length]
    const createdAt = offsetDate(-12 + index % 9)
    return {
      id: 'commerce-customer-' + index, name: contacts[index], company, type: 'Kurumsal', status: 'Potansiyel',
      email: 'demo' + (index + 1) + '@kargobox.example', phone: '+1 202 555 ' + (100 + index).toString().padStart(4, '0'),
      source: campaign.channel, originCampaignId: campaign.id, campaignId: campaign.id, productId: product.id,
      estimate: product.unitPrice * (2 + index % 6), description: 'Kurumsal kargo teslimatı için ürün bilgisi talep etti.', createdAt,
      notes: [], history: [{ id: 'entry-' + index, date: createdAt, message: 'Pazarlama üzerinden CRM kaydı açıldı' }],
    }
  })
  const opportunities = leads.map((row, index) => ({
    id: 'commerce-opportunity-' + index, customerId: row.id, employeeId: reps[index % reps.length]?.id ?? null, productId: row.productId,
    stage: index >= 19 ? stages[4] : stages[index % 6 === 5 ? 6 : index % 6],
    lossReason: index % 6 === 5 && index < 19 ? 'Bütçe sonraki döneme ertelendi.' : '',
    campaignId: row.campaignId, source: row.source, estimate: row.estimate, priority: index % 3 === 0 ? 'Yüksek' : 'Normal',
    description: row.description, updatedAt: row.createdAt,
  }))
  let data = {
    ...base, commerceVersion: 2, products, campaigns: [...existing, ...campaigns],
    customers: [...base.customers.map((row, index) => ({
      type: 'Kurumsal', company: row.name, email: 'portfoy' + (index + 1) + '@kargobox.example', phone: '+1 202 555 ' + (160 + index).toString().padStart(4, '0'),
      source: 'Organik', createdAt: base.sales.find(sale => sale.customerId === row.id)?.date ?? today(), history: [], notes: [], ...row,
    })), ...leads],
    opportunities, quotes: [], nextQuoteNumber: 1, stockMovements: [],
    transactions: [...base.transactions, ...campaigns.map(row => ({
      id: 'campaign-expense-' + row.id, campaignId: row.id, type: 'expense', category: 'marketing', department: 1, amount: row.spend, date: row.startDate,
    }))],
  }
  // The existing inventory is an opening balance. New demo sales use the same stock and ledger operation as user sales.
  if (reps.length) {
    for (const [index, opportunity] of opportunities.slice(-3).entries()) {
      const date = offsetDate(index - 4)
      const product = products.find(row => row.id === opportunity.productId)
      const quoteId = 'commerce-quote-' + index
      data = applyCommerce(data, 'saveQuote', { opportunityId: opportunity.id, employeeId: opportunity.employeeId, date,
        validUntil: offsetDate(14), status: 'Onaylandı', description: 'Akıllı teslimat kurulumu için kurumsal teklif.',
        lines: [{ productId: product.id, quantity: 2 + index, unitPrice: product.unitPrice, discount: 5 }],
      }, quoteId, date)
      data = applyCommerce(data, 'completeSale', { opportunityId: opportunity.id, quoteId }, 'commerce-sale-' + index, date)
    }
  }
  return data
}

