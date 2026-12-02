export const departments = ['İnsan Kaynakları', 'Pazarlama', 'Satış ve CRM', 'Ürün ve Stok', 'Operasyon ve Lojistik', 'Finans', 'Yönetim']
export const employeeStatuses = ['Aktif', 'İzinli', 'Pasif']
export const taskStatuses = ['Bekliyor', 'Devam Ediyor', 'Tamamlandı']
export const priorities = ['Düşük', 'Normal', 'Yüksek']
export const today = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Istanbul' }).format(new Date())

export function offsetDate(days) {
  const date = new Date(today() + 'T12:00:00Z')
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

export function createSeed() {
  const people = [
    ['Selin', 'Yalınsoy', 'İK Müdürü', 0], ['Doruk', 'Akçaylı', 'İK Uzmanı', 0],
    ['Eylül', 'Koralp', 'Pazarlama Müdürü', 1], ['Arda', 'Gökeren', 'Marka Uzmanı', 1],
    ['Mina', 'Özeren', 'Satış Müdürü', 2], ['Kerem', 'Uçarsu', 'Müşteri Temsilcisi', 2],
    ['Duru', 'Arslaner', 'Satış Uzmanı', 2], ['Ege', 'Demiröz', 'Stok Müdürü', 3],
    ['İdil', 'Berksoy', 'Stok Uzmanı', 3], ['Deniz', 'Tunçel', 'Operasyon Müdürü', 4],
    ['Sarp', 'Işınay', 'Sevkiyat Uzmanı', 4], ['Ada', 'Yelkovan', 'Rota Planlama Uzmanı', 4],
    ['Ozan', 'Çamveren', 'Finans Müdürü', 5], ['Defne', 'Güneyel', 'Finans Uzmanı', 5],
    ['Aslı', 'Kuzeyli', 'Genel Müdür', 6], ['Baran', 'Aksüngür', 'İş Analisti', 6],
  ]
  const employees = people.map(([firstName, lastName, position, department], index) => ({
    id: 'employee-' + index, firstName, lastName, position, department,
    salary: 32000 + (position.includes('Müdür') ? 24000 : 0) + index * 1100,
    startDate: '2024-' + String(index % 12 + 1).padStart(2, '0') + '-15',
    status: index === 6 ? 'İzinli' : 'Aktif', performance: 74 + (index * 7) % 25,
  }))
  const customers = ['Atlas Atölye', 'Nova Perakende', 'Kıyı Tasarım', 'Pera Ofis', 'Rota Teknoloji', 'Vadi Market'].map((name, index) => ({
    id: 'customer-' + index, name, status: index === 5 ? 'Pasif' : 'Aktif',
  }))
  const products = [
    { id: 'product-1', name: 'Orta Boy Kargo Kutusu', sku: 'KB-104', stock: 18, reorderAt: 40 },
    { id: 'product-2', name: 'Termal Etiket Rulosu', sku: 'KB-207', stock: 9, reorderAt: 25 },
    { id: 'product-3', name: 'Kraft Dolgu Kâğıdı', sku: 'KB-312', stock: 122, reorderAt: 30 },
  ]
  const months = Array.from({ length: 6 }, (_, index) => {
    const date = new Date(today() + 'T12:00:00Z')
    date.setUTCDate(1)
    date.setUTCMonth(date.getUTCMonth() + index - 5)
    return date.toISOString().slice(0, 10)
  })
  const sales = months.flatMap((date, month) => customers.slice(0, 5).map((customer, index) => ({
    id: 'sale-' + month + '-' + index, customerId: customer.id, productId: products[index % 3].id,
    date, department: 2, amount: 179000 + month * 22200 + index * 7400 + (month % 3 === 1 ? 33000 : 0),
  })))
  const transactions = [
    ...sales.map(({ id, amount, date, department }) => ({ id: 'income-' + id, saleId: id, type: 'income', amount, date, department })),
    ...months.flatMap((date, month) => departments.map((_, department) => ({
      id: 'expense-' + month + '-' + department, type: 'expense', date, department,
      amount: [128000, 79000, 85000, 121000, 188000, 42000, 74000][department] + month * 3700,
    }))),
  ]
  return {
    employees, customers, products, sales, transactions,
    campaigns: [{ id: 'campaign-1', name: 'Kış Dönemi Gönderileri', status: 'Aktif', department: 1 }],
    orders: sales.slice(-8).map((sale, index) => ({
      id: 'order-' + index, customerId: sale.customerId, saleId: sale.id, date: sale.date,
      status: index < 5 ? 'Hazırlanıyor' : 'Teslim Edildi',
    })),
    tasks: [
      { id: 'task-1', title: 'Dağıtım rotalarını gözden geçir', employeeId: 'employee-11', department: 4, priority: 'Yüksek', dueDate: offsetDate(2), status: 'Devam Ediyor' },
      { id: 'task-2', title: 'Aylık gider raporunu hazırla', employeeId: 'employee-13', department: 5, priority: 'Normal', dueDate: offsetDate(4), status: 'Bekliyor' },
      { id: 'task-3', title: 'Depo sayım planını güncelle', employeeId: 'employee-8', department: 3, priority: 'Normal', dueDate: offsetDate(8), status: 'Bekliyor' },
    ],
    leaves: [{ id: 'leave-1', employeeId: 'employee-3', startDate: offsetDate(7), endDate: offsetDate(9), reason: 'Yıllık izin', status: 'Bekliyor' }],
    approvals: [{ id: 'approval-1', title: 'Depo tarayıcı alımı', department: 4, amount: 24500, status: 'Bekliyor' }],
    goals: [
      { id: 'goal-1', title: 'Altı aylık satış geliri', metric: 'sales', target: 8500000, unit: 'money' },
      { id: 'goal-2', title: 'Aktif müşteri portföyü', metric: 'customers', target: 8 },
      { id: 'goal-3', title: 'Teslim edilen siparişler', metric: 'deliveries', target: 5 },
    ],
    notifications: [
      { id: 'notification-1', title: 'Depo tarayıcı alımı onay bekliyor', detail: 'Operasyon ve Lojistik', date: today(), read: false, type: 'management' },
      { id: 'notification-2', title: 'Aylık satış kayıtları işlendi', detail: 'Satış ve CRM', date: today(), read: false, type: 'activity' },
      { id: 'notification-3', title: 'Depo stok sayımı tamamlandı', detail: 'Ürün ve Stok', date: offsetDate(-1), read: true, type: 'activity' },
    ],
  }
}
