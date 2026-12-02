import { deliveryMethods, orderStages, productCategories, purchaseStages, shipmentStages } from '../data/operations.js'
import { fold, nameOf, validDate } from '../utils/business.js'
import { amount2 } from '../utils/commerce.js'
import { critical, overdue, reference } from '../utils/operations.js'

const fail = message => { throw new Error(message) }
const replace = (rows, row) => rows.some(item => item.id === row.id) ? rows.map(item => item.id === row.id ? row : item) : [...rows, row]
const present = value => typeof value === 'string' && Boolean(value.trim())
const number = (value, min = 0, max = 1000000000) => value !== '' && value != null && Number.isFinite(Number(value)) && Number(value) >= min && Number(value) <= max
const amount = value => number(value) && amount2(Number(value)) === Number(value)
const count = (value, min = 0) => number(value, min) && Number.isSafeInteger(Number(value))
const activeEmployee = (data, id) => data.employees.find(row => row.id === id && row.status !== 'Pasif')
const orderEvent = (order, id, date, status, employee, note) => ({
  ...order, status, history: [{ id, date, status, employeeName: employee ? nameOf(employee) : '', note }, ...order.history],
})

export function stockChange(data, { id, productId, quantity, employee, type, date, description, saleId, orderId, purchaseId }) {
  const product = data.products.find(row => row.id === productId)
  if (!product || !Number.isSafeInteger(quantity) || !count(product.stock + quantity)) fail('İşlem geçerli stok aralığını aşıyor. Negatif stok oluşamaz.')
  if (data.stockMovements.some(row => row.id === id)) fail('Bu stok hareketi daha önce kaydedildi.')
  const movement = { id, productId, quantity, before: product.stock, after: product.stock + quantity, date, type, description,
    saleId: saleId ?? null, orderId: orderId ?? null, purchaseId: purchaseId ?? null,
    employeeId: employee?.id ?? null, employeeName: employee ? nameOf(employee) : 'Sistem' }
  return { ...data, products: replace(data.products, { ...product, stock: movement.after }), stockMovements: [...data.stockMovements, movement] }
}

function saveProduct(data, input, id, date) {
  const old = data.products.find(row => row.id === input.id)
  const supplier = data.suppliers.find(row => row.id === input.supplierId)
  if (input.id && !old) fail('Ürün bulunamadı.')
  if (!present(input.name) || !present(input.sku) || !present(input.description) || !present(input.location) || !productCategories.includes(input.category) ||
    !['Aktif', 'Pasif'].includes(input.status) || !supplier || (supplier.status === 'Pasif' && old?.supplierId !== supplier.id)) fail('Ürün alanlarını ve tedarikçiyi kontrol edin.')
  if (!amount(input.unitCost) || !amount(input.unitPrice) || !count(input.reorderAt) || (!old && !count(input.stock))) fail('Geçerli fiyat ve stok değerleri girin.')
  if (!old && Number(input.stock) && !activeEmployee(data, input.employeeId)) fail('Açılış stoku için depo sorumlusu seçin.')
  const sku = input.sku.trim().toLocaleUpperCase('tr-TR')
  if (data.products.some(row => row.id !== input.id && row.sku.toLocaleUpperCase('tr-TR') === sku)) fail('Bu ürün kodu zaten kullanılıyor.')
  const row = { ...old, id: old?.id ?? id, sku, name: input.name, category: input.category, description: input.description, location: input.location,
    supplierId: supplier.id, status: input.status, unitCost: Number(input.unitCost), unitPrice: Number(input.unitPrice), reorderAt: Number(input.reorderAt), stock: old?.stock ?? 0,
    createdAt: old ? old.createdAt ?? null : date }
  const next = { ...data, products: replace(data.products, row) }
  if (old || !Number(input.stock)) return next
  return stockChange(next, { id: 'opening-' + id, productId: id, quantity: Number(input.stock), employee: activeEmployee(data, input.employeeId), type: 'opening', date, description: 'Ürün açılış stoku' })
}

function manualMovement(data, input, id, date) {
  const employee = activeEmployee(data, input.employeeId)
  const product = data.products.find(row => row.id === input.productId)
  if (!employee || !product || !present(input.description) || !['supply', 'damage', 'count'].includes(input.type) ||
    !count(input.quantity, input.type === 'count' ? 0 : 1)) fail('Stok hareketi alanlarını kontrol edin.')
  const value = Number(input.quantity)
  const quantity = input.type === 'count' ? value - product.stock : input.type === 'damage' ? -value : value
  if (!quantity) fail('Sayım sonucu mevcut stokla aynı.')
  return stockChange(data, { ...input, id, date, employee, quantity })
}

function saveSupplier(data, input, id) {
  const old = data.suppliers.find(row => row.id === input.id)
  if (input.id && !old) fail('Tedarikçi bulunamadı.')
  if (!present(input.name) || !present(input.contact) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email) ||
    !/^[+\d().\s-]+$/.test(input.phone) || !number(input.phone.replace(/\D/g, '').length, 7, 15) ||
    !['Aktif', 'Pasif'].includes(input.status)) fail('Geçerli tedarikçi ve iletişim bilgileri girin.')
  if (data.suppliers.some(row => row.id !== input.id && fold(row.name) === fold(input.name))) fail('Bu isimde bir tedarikçi zaten var.')
  return { ...data, suppliers: replace(data.suppliers, { ...input, id: old?.id ?? id }) }
}

function createPurchase(data, input, id, date) {
  const product = data.products.find(row => row.id === input.productId)
  const supplier = data.suppliers.find(row => row.id === input.supplierId && row.status === 'Aktif')
  if (!supplier || !product || product.supplierId !== supplier.id || !count(input.quantity, 1) || !amount(input.unitCost) ||
    !validDate(input.expectedDate) || input.expectedDate < date || Number(input.quantity) * Number(input.unitCost) > 1000000000) fail('Tedarikçi, ürün, tutar ve teslim tarihini kontrol edin.')
  const row = { ...input, id, quantity: Number(input.quantity), unitCost: Number(input.unitCost), total: amount2(Number(input.quantity) * Number(input.unitCost)), date, status: purchaseStages[0] }
  return { ...data, purchases: [...data.purchases, row] }
}

function movePurchase(data, input, id, date) {
  const row = data.purchases.find(item => item.id === input.id)
  const index = purchaseStages.indexOf(input.status)
  if (!row || !purchaseStages.slice(0, 2).includes(row.status) || index <= purchaseStages.indexOf(row.status)) fail('Bu satın alma durumuna geçilemez.')
  if (input.status === purchaseStages[2]) {
    const employee = activeEmployee(data, input.employeeId)
    if (!employee || data.transactions.some(item => item.purchaseId === row.id)) fail('Teslim alma işlemi için geçerli çalışan ve açık sipariş gereklidir.')
    const updated = stockChange(data, { id: 'receipt-' + row.id, productId: row.productId, quantity: row.quantity, employee, type: 'supply',
      date, description: 'Satın alma teslim alındı', purchaseId: row.id })
    return { ...updated, purchases: replace(data.purchases, { ...row, status: input.status, receivedAt: date, receivedBy: employee.id }),
      transactions: [...data.transactions, { id: 'inventory-' + row.id, purchaseId: row.id, type: data.financeVersion ? 'inventory' : 'cash-out', category: 'inventory-purchase', department: 3, amount: row.total, date }] }
  }
  return { ...data, purchases: replace(data.purchases, { ...row, status: input.status, updatedAt: date, eventId: id }) }
}

function planFields(data, input, order) {
  const employee = activeEmployee(data, input.employeeId)
  if (!employee || !present(input.address) || !validDate(input.plannedDate) || input.plannedDate < order.date) fail('Sorumlu çalışan, adres ve geçerli planlanan tarih gereklidir.')
  return { employeeId: employee.id, employeeName: nameOf(employee), address: input.address, plannedDate: input.plannedDate }
}

function planOrder(data, input, id, date) {
  const order = data.orders.find(row => row.id === input.id)
  if (!order || !orderStages.slice(0, 4).includes(order.status) || data.shipments.some(row => row.orderId === order.id)) fail('Bu siparişin planı sevkiyat ekranından yönetilir veya sipariş kapanmıştır.')
  const plan = planFields(data, input, order)
  return { ...data, orders: replace(data.orders, orderEvent({ ...order, ...plan }, id, date, order.status, activeEmployee(data, plan.employeeId), 'Teslimat planı güncellendi')) }
}

function moveOrder(data, input, id, date) {
  const order = data.orders.find(row => row.id === input.id)
  const index = orderStages.indexOf(input.status)
  if (!order || index < 1 || index > 3 || index !== orderStages.indexOf(order.status) + 1) fail('Siparişi sıradaki hazırlık aşamasına taşıyın. Sevk ve teslim işlemleri sevkiyat kaydından yapılır.')
  const employee = activeEmployee(data, input.employeeId ?? order.employeeId)
  if (!employee) fail('Aşama değişikliği için operasyon sorumlusu atayın.')
  return { ...data, orders: replace(data.orders, orderEvent({ ...order, employeeId: employee.id, employeeName: nameOf(employee) }, id, date, input.status, employee, 'Operasyon aşaması güncellendi')) }
}

function saveShipment(data, input, id, date) {
  const order = data.orders.find(row => row.id === input.orderId)
  const old = data.shipments.find(row => row.orderId === input.orderId)
  if (!order || order.status !== orderStages[3] || (old && (!['Bekliyor', 'Teslimat Başarısız'].includes(old.status) || input.id !== old.id)) ||
    (input.id && !old) || (old?.status === shipmentStages[3] && (input.plannedDate < date || input.dispatchDate < date))) fail('Bu sipariş için sevkiyat oluşturulamaz veya yeniden planlanamaz.')
  const plan = planFields(data, input, order)
  if (!deliveryMethods.includes(input.method) || !present(input.carrier) || !present(input.tracking) || !validDate(input.dispatchDate) ||
    input.dispatchDate < order.date || input.dispatchDate > input.plannedDate || !amount(input.cost)) fail('Sevkiyat yöntemi, takip numarası, tarih ve maliyeti kontrol edin.')
  if (data.shipments.some(row => row.id !== input.id && fold(row.tracking) === fold(input.tracking))) fail('Bu takip numarası başka bir sevkiyatta kullanılıyor.')
  const employee = activeEmployee(data, plan.employeeId)
  const row = { ...old, ...plan, id: old?.id ?? id, orderId: order.id, method: input.method, carrier: input.carrier, tracking: input.tracking,
    cost: Number(input.cost), dispatchDate: input.dispatchDate, dispatchedAt: null, status: shipmentStages[0], createdAt: old?.createdAt ?? date,
    history: [{ id, date, status: shipmentStages[0], note: old?.status === shipmentStages[3] ? 'Yeniden planlandı' : 'Sevkiyat planı kaydedildi' }, ...(old?.history ?? [])] }
  return { ...data, shipments: replace(data.shipments, row), orders: replace(data.orders, orderEvent({ ...order, ...plan, logisticsCost: row.cost }, id, date, order.status, employee, 'Sevkiyat planı güncellendi')) }
}

function moveShipment(data, input, id, date) {
  const row = data.shipments.find(item => item.id === input.id)
  const order = data.orders.find(item => item.id === row?.orderId)
  const employee = activeEmployee(data, input.employeeId ?? row?.employeeId)
  if (!row || !order || !employee) fail('Geçerli sevkiyat ve aktif teslimat sorumlusu gereklidir.')
  const dispatch = row.status === shipmentStages[0] && input.status === shipmentStages[1] && order.status === orderStages[3]
  const delivery = row.status === shipmentStages[1] && input.status === shipmentStages[2] && order.status === orderStages[4]
  const failed = row.status === shipmentStages[1] && input.status === shipmentStages[3] && order.status === orderStages[4]
  if (!dispatch && !delivery && !failed) fail('Bu sevkiyat durumuna geçilemez.')
  const actual = input.actualDate
  if (!validDate(actual) || actual > date || actual < (dispatch ? row.dispatchDate : row.dispatchedAt) || (failed && !present(input.reason))) fail('Gerçekleşen tarihi ve açıklamayı kontrol edin.')
  if (delivery && data.transactions.some(item => item.orderId === order.id && item.category === 'logistics')) fail('Bu siparişin lojistik gideri zaten işlenmiş.')
  const status = delivery ? orderStages[5] : failed ? orderStages[3] : orderStages[4]
  const next = { ...row, employeeId: employee.id, employeeName: nameOf(employee), status: input.status,
    ...(dispatch ? { dispatchedAt: actual } : {}), ...(delivery ? { deliveredAt: actual } : {}),
    history: [{ id, date: actual, status: input.status, note: failed ? input.reason : '' }, ...row.history] }
  return { ...data, shipments: replace(data.shipments, next),
    orders: replace(data.orders, orderEvent({ ...order, employeeId: employee.id, employeeName: nameOf(employee),
      ...(delivery ? { deliveredAt: actual } : {}) }, id, actual, status, employee, failed ? input.reason : input.status)),
    transactions: delivery ? [...data.transactions, { id: 'logistics-' + order.id, orderId: order.id, shipmentId: row.id, saleId: order.saleId,
      type: 'expense', category: 'logistics', amount: row.cost, department: 4, date: actual }] : data.transactions }
}

const commands = { saveProduct, saveSupplier, manualMovement, createPurchase, movePurchase, planOrder, moveOrder, saveShipment, moveShipment }

export function applyOperations(data, type, input, id, date) {
  return Object.hasOwn(commands, type) ? commands[type](data, input, id, date) : undefined
}

export function refreshAlerts(data, date) {
  if (!data.operationsVersion) return data
  const active = [
    ...data.products.filter(critical).map(row => ({ key: 'stock-' + row.id, title: 'Kritik stok', detail: row.name + ' · ' + row.stock + ' adet' })),
    ...data.orders.filter(row => overdue(row, date)).map(row => ({ key: 'overdue-' + row.id, title: 'Sipariş gecikti', detail: reference('SİP', row.id) })),
  ]
  const previous = data.activeAlerts ?? []
  if (previous.length === active.length && active.every(row => previous.includes(row.key))) return data
  const notifications = active.filter(row => !previous.includes(row.key)).map(({ key, title, detail }, index) => ({
    id: 'ops-alert-' + key + '-' + (data.notifications.length + index), title, detail, date, type: 'management', read: false,
  }))
  return { ...data, activeAlerts: active.map(row => row.key), notifications: [...notifications, ...data.notifications] }
}

