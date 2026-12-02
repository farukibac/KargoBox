export const financeCategories = {
  sale: 'Ürün satışları', service: 'Hizmet satışları', support: 'Bakım ve destek gelirleri', 'other-income': 'Diğer gelirler',
  cogs: 'Satılan ürün maliyeti', payroll: 'Personel giderleri', marketing: 'Pazarlama giderleri', logistics: 'Lojistik giderleri',
  'inventory-purchase': 'Stok satın alımı', rent: 'Kira', technology: 'Yazılım ve teknoloji', operating: 'Diğer faaliyet giderleri',
  collection: 'Satış tahsilatı', 'supplier-payment': 'Tedarikçi ödemesi',
}
export const financeTypes = { income: 'Gelir', expense: 'Gider', inventory: 'Stok alımı', 'cash-in': 'Nakit girişi', 'cash-out': 'Nakit çıkışı' }
export const paymentMethods = ['Banka havalesi', 'Nakit', 'Kart']
export const paymentStatuses = ['Ödeme bekliyor', 'Kısmi ödeme', 'Ödendi', 'Vadesi geçti']
export const salesCategories = ['sale', 'service', 'support']
export const incomeCategories = [...salesCategories, 'other-income']
export const expenseCategories = ['cogs', 'payroll', 'marketing', 'logistics', 'inventory-purchase', 'rent', 'technology', 'operating']

