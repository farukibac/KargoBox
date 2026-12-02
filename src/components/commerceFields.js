import { activeProducts } from '../utils/operations.js'
import { customerStatuses, customerTypes, sources } from '../data/commerce.js'
import { today } from '../data/seed.js'
import { nameOf, optionsOf } from '../utils/business.js'

export const selectRows = (rows, label = row => row.name) => rows.map(row => ({ label: label(row), value: row.id }))
export const employeesFor = (data, preferred, selected) => selectRows(
  data.employees.filter(row => row.status !== 'Pasif' || row.id === selected).sort((a, b) => Number(b.department === preferred) - Number(a.department === preferred)),
  row => nameOf(row) + (row.status === 'Pasif' ? ' (Pasif)' : ''),
)
export const moneyField = (key, label) => ({ key, label, type: 'number', min: 0, max: 1000000000, step: .01 })

export function customerFields(data, { lead = false, campaignId, selected } = {}) {
  return [
    { key: 'name', label: 'Ad soyad' }, { key: 'type', label: 'Müşteri türü', options: optionsOf(customerTypes) },
    { key: 'company', label: 'Şirket adı', required: false }, { key: 'email', label: 'E-posta', type: 'email' },
    { key: 'phone', label: 'Telefon', type: 'tel' },
    ...(lead ? [] : [
      { key: 'status', label: 'Müşteri durumu', options: optionsOf(customerStatuses) },
      { key: 'source', label: 'Müşteri kaynağı', options: optionsOf(sources) },
      { key: 'campaignId', label: 'İlgili kampanya', options: selectRows(data.campaigns.filter(row => !row.archived || row.id === selected)), required: false },
    ]),
    ...(lead && !campaignId ? [{ key: 'campaignId', label: 'İlgili kampanya', options: selectRows(data.campaigns.filter(row => !row.archived)) }] : []),
    ...(lead ? [{ key: 'productId', label: 'İlgilendiği ürün', options: selectRows(activeProducts(data.products)) }, moneyField('estimate', 'Tahmini satış değeri (₺)')] : []),
    { key: 'description', label: 'Açıklama', type: 'textarea', wide: true, required: lead },
  ]
}

export const blankCustomer = () => ({ name: '', company: '', type: 'Kurumsal', email: '', phone: '', source: 'Organik',
  status: 'Potansiyel', campaignId: '', productId: '', estimate: '', description: '', createdAt: today() })

