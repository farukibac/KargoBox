import { useState } from 'react'
import { useLocation } from 'react-router-dom'
import { AlertTriangle, Boxes, ClipboardList, Package, PackageCheck, Pencil, Plus, ShoppingCart, Truck, Wallet } from 'lucide-react'
import { useBusiness } from '../context/useBusiness.js'
import { movementTypes, productCategories, purchaseStages } from '../data/operations.js'
import { today } from '../data/seed.js'
import { dateLabel, fold, money, optionsOf } from '../utils/business.js'
import { inventoryStats, reference } from '../utils/operations.js'
import { Badge, Empty, Modal, PageHeading, Panel, RecordForm, Stat } from '../components/ui.jsx'
import { employeesFor, moneyField, selectRows } from '../components/commerceFields.js'
import { ProductArt, SectionTabs, StockBadge, TableFilters } from '../components/OperationsUI.jsx'
import CommerceChart from '../components/CommerceCharts.jsx'

const tabs = ['Genel bakış', 'Ürün kataloğu', 'Stok hareketleri', 'Tedarikçiler', 'Satın alma']
const statuses = ['Aktif', 'Pasif']
const countField = (key, label, min = 0) => ({ key, label, type: 'number', min, max: 1000000000, step: 1 })
const purchaseLabel = row => reference('SA', row.id)
const productLabel = (data, id) => data.products.find(row => row.id === id)?.name ?? '—'
const supplierLabel = (data, id) => data.suppliers.find(row => row.id === id)?.name ?? '—'
const series = (key, label) => [{ key, label, color: '#3b82f6' }]

function MovementTable({ data, rows }) {
  if (!rows.length) return <Empty>Stok hareketi bulunmuyor.</Empty>
  return <div className="table-scroll"><table><thead><tr><th>Hareket</th><th>Ürün</th><th>Tür</th><th>Miktar</th><th>Önceki → güncel</th><th>Tarih / çalışan</th><th>Açıklama / bağlantı</th></tr></thead>
    <tbody>{rows.map(row => <tr key={row.id}><td>{reference('SH', row.id)}</td><td>{productLabel(data, row.productId)}</td><td>{movementTypes[row.type]}</td>
      <td className={row.quantity < 0 ? 'negative-value' : 'positive-value'}>{row.quantity > 0 ? '+' : ''}{row.quantity}</td><td>{row.before} → {row.after}</td>
      <td>{dateLabel(row.date)}<small>{row.employeeName}</small></td><td>{row.description}
        {(row.saleId || row.orderId || row.purchaseId) && <small>{[row.saleId && reference('SAT', row.saleId), row.orderId && reference('SİP', row.orderId), row.purchaseId && reference('SA', row.purchaseId)].filter(Boolean).join(' · ')}</small>}</td></tr>)}</tbody></table></div>
}

function PurchaseTable({ data, rows, onOpen }) {
  if (!rows.length) return <Empty>Satın alma kaydı bulunmuyor.</Empty>
  return <div className="table-scroll"><table><thead><tr><th>Satın alma</th><th>Tedarikçi / ürün</th><th>Miktar</th><th>Birim maliyet</th><th>Toplam</th><th>Beklenen teslim</th><th>Durum</th></tr></thead>
    <tbody>{rows.map(row => <tr key={row.id}><td>{onOpen ? <button className="text-button" onClick={() => onOpen(row)}>{purchaseLabel(row)}</button> : purchaseLabel(row)}<small>{dateLabel(row.date)}</small></td>
      <td>{supplierLabel(data, row.supplierId)}<small>{productLabel(data, row.productId)}</small></td><td>{row.quantity}</td><td>{money(row.unitCost)}</td><td>{money(row.total)}</td>
      <td>{dateLabel(row.expectedDate)}{row.receivedAt && <small>Teslim: {dateLabel(row.receivedAt)}</small>}</td><td><Badge>{row.status}</Badge></td></tr>)}</tbody></table></div>
}

export default function Inventory() {
  const { data, run } = useBusiness()
  const search = new URLSearchParams(useLocation().search)
  const [tab, setTab] = useState(() => search.get('gorunum') === 'hareketler' ? tabs[2] : search.get('gorunum') === 'katalog' ? tabs[1] : tabs[0])
  const [modal, setModal] = useState(null)
  const [query, setQuery] = useState(() => search.get('ara') ?? '')
  const [filter, setFilter] = useState('')
  const [view, setView] = useState('Kart')
  const [error, setError] = useState('')
  const stats = inventoryStats(data)
  const staff = employeesFor(data, 3)
  const suppliers = data.suppliers.filter(row => row.status === 'Aktif')
  const latest = [...data.stockMovements].reverse().sort((a, b) => b.date.localeCompare(a.date))
  const matches = (...values) => fold(values.join(' ')).includes(fold(query.trim()))
  const products = data.products.filter(row => (!filter || row.category === filter || row.status === filter) && matches(row.name, row.sku, row.category, row.location))
  const movements = latest.filter(row => (!filter || movementTypes[row.type] === filter) && matches(productLabel(data, row.productId), reference('SH', row.id), row.description, row.employeeName))
  const purchases = [...data.purchases].reverse().filter(row => (!filter || row.status === filter) && matches(purchaseLabel(row), productLabel(data, row.productId), supplierLabel(data, row.supplierId)))
  const vendors = data.suppliers.filter(row => (!filter || row.status === filter) && matches(row.name, row.contact, row.email))
  const categories = productCategories.map((name, index) => ({ name, short: ['Dolap', 'Kontrol ve IoT', 'Yazılım', 'Ambalaj'][index],
    quantity: data.products.filter(row => row.category === name).reduce((sum, row) => sum + row.stock, 0) }))
  function close() { setModal(null); setError('') }
  function open(value) { setError(''); setModal(value) }
  function select(label) { setTab(label); setQuery(''); setFilter('') }
  async function save(command, values) { await run(command, values); close() }
  async function updatePurchase(row, status) {
    try { await save('movePurchase', { id: row.id, status }) } catch (failure) { setError(failure.message) }
  }
  const newProduct = () => open({ kind: 'product', row: { name: '', sku: '', category: '', description: '', unitCost: '', unitPrice: '', stock: 0,
    reorderAt: 0, supplierId: '', location: '', status: 'Aktif', employeeId: staff[0]?.value ?? '' } })
  const newSupplier = () => open({ kind: 'supplier', row: { name: '', contact: '', email: '', phone: '', status: 'Aktif' } })
  const row = modal?.row
  const takeable = row && purchaseStages.slice(0, 2).includes(row.status)
  return <>
    <PageHeading section="Departmanlar" title="Ürün ve Stok" description="Ürün kataloğunu, depo hareketlerini, tedarikçileri ve satın almaları yönetin."
      actions={<><button className="button secondary" disabled={!staff.length || !data.products.length} onClick={() => open({ kind: 'movement' })}><ClipboardList size={17} />Stok hareketi</button>
        <button className="button primary" disabled={!suppliers.length} onClick={newProduct}><Plus size={17} />Yeni ürün</button></>} />
    <SectionTabs labels={tabs} selected={tab} onSelect={select} label="Ürün ve stok bölümleri" />
    {tab === tabs[0] && <>
      <div className="stats four">
        <Stat icon={Boxes} label="Ürün çeşidi" value={data.products.length} />
        <Stat icon={Package} label="Toplam stok" value={stats.quantity + ' adet'} />
        <Stat icon={Wallet} label="Stok maliyet değeri" value={money(stats.valuation)} tone="violet" />
        <Stat icon={AlertTriangle} label="Kritik stok" value={stats.critical.length} tone="amber" />
        <Stat icon={Package} label="Stokta olmayan" value={stats.empty.length} tone="red" />
        <Stat icon={PackageCheck} label="Aktif ürün" value={stats.active} tone="green" />
        <Stat icon={ShoppingCart} label="En çok satılan ürün" value={stats.top[0]?.name ?? '—'} note={stats.top[0] ? stats.top[0].quantity + ' adet · Miktarı kayıtlı satışlar' : 'Miktarı kayıtlı satış bulunmuyor'} />
      </div>
      <div className="commerce-chart-grid">
        <CommerceChart title="Kategori bazlı stok dağılımı" rows={categories} series={series('quantity', 'Stok adedi')} />
        <CommerceChart title="Ürün satış performansı" rows={stats.top.slice(0, 8).map(row => ({ ...row, short: row.name.replace('KargoBox ', '').slice(0, 14) }))} series={series('quantity', 'Satılan adet')} />
      </div>
      <Panel title="Son stok hareketleri"><MovementTable data={data} rows={latest.slice(0, 6)} /></Panel>
    </>}
    {tab === tabs[1] && <Panel title="Ürün kataloğu" subtitle={products.length + ' ürün'} action={<div className="view-toggle" aria-label="Katalog görünümü">{['Kart', 'Tablo'].map(label => <button className="button secondary" key={label} aria-pressed={label === view} onClick={() => setView(label)}>{label}</button>)}</div>}>
      <TableFilters query={query} setQuery={setQuery} filter={filter} setFilter={setFilter} options={[...productCategories, ...statuses]} label="Ürün" />
      {!products.length ? <Empty>Aramanızla eşleşen ürün bulunamadı.</Empty> : view === 'Kart' ? <div className="catalog-grid">{products.map(product => <button key={product.id} className="catalog-card" onClick={() => open({ kind: 'productDetail', row: product })}>
        <ProductArt category={product.category} /><div className="catalog-copy"><small>{product.category} · {product.sku}</small><h3>{product.name}</h3>
          <div><strong>{money(product.unitPrice)}</strong><StockBadge product={product} /></div></div>
      </button>)}</div> : <div className="table-scroll"><table><thead><tr><th>Ürün / SKU</th><th>Kategori</th><th>Satış fiyatı</th><th>Maliyet</th><th>Stok / eşik</th><th>Durum</th><th>İşlem</th></tr></thead><tbody>
        {products.map(product => <tr key={product.id}><td><button className="text-button person-name" onClick={() => open({ kind: 'productDetail', row: product })}>{product.name}</button><small>{product.sku}</small></td>
          <td>{product.category}</td><td>{money(product.unitPrice)}</td><td>{money(product.unitCost)}</td><td>{product.stock} / {product.reorderAt}</td><td><StockBadge product={product} /></td>
          <td><button className="icon-button" aria-label={product.name + ' düzenle'} onClick={() => open({ kind: 'product', row: product })}><Pencil size={16} /></button></td></tr>)}
      </tbody></table></div>}
    </Panel>}
    {tab === tabs[2] && <Panel title="Stok hareketleri" subtitle={movements.length + ' hareket'}>
      <TableFilters query={query} setQuery={setQuery} filter={filter} setFilter={setFilter} options={Object.values(movementTypes)} label="Stok hareketi" />
      <MovementTable data={data} rows={movements} />
    </Panel>}
    {tab === tabs[3] && <Panel title="Tedarikçiler" action={<button className="button primary" onClick={newSupplier}><Plus size={16} />Yeni tedarikçi</button>}>
      <TableFilters query={query} setQuery={setQuery} filter={filter} setFilter={setFilter} options={statuses} label="Tedarikçi" />
      {vendors.length ? <div className="table-scroll"><table><thead><tr><th>Tedarikçi</th><th>Yetkili</th><th>İletişim</th><th>Ürünler</th><th>Durum</th><th>İşlem</th></tr></thead>
        <tbody>{vendors.map(vendor => <tr key={vendor.id}><td><button className="text-button" onClick={() => open({ kind: 'supplierDetail', row: vendor })}>{vendor.name}</button></td>
          <td>{vendor.contact}</td><td>{vendor.email}<small>{vendor.phone}</small></td><td>{data.products.filter(item => item.supplierId === vendor.id).length}</td><td><Badge>{vendor.status}</Badge></td>
          <td><button className="icon-button" aria-label={vendor.name + ' düzenle'} onClick={() => open({ kind: 'supplier', row: vendor })}><Pencil size={16} /></button></td></tr>)}</tbody></table></div> : <Empty>Tedarikçi bulunamadı.</Empty>}
    </Panel>}
    {tab === tabs[4] && <Panel title="Satın alma siparişleri" action={<button className="button primary" disabled={!data.products.some(item => suppliers.some(vendor => vendor.id === item.supplierId))} onClick={() => open({ kind: 'purchase' })}><Truck size={17} />Yeni satın alma</button>}>
      <TableFilters query={query} setQuery={setQuery} filter={filter} setFilter={setFilter} options={purchaseStages} label="Satın alma" />
      <PurchaseTable data={data} rows={purchases} onOpen={item => open({ kind: 'purchaseDetail', row: item })} />
    </Panel>}
    {modal?.kind === 'product' && <Modal title={row.id ? 'Ürünü düzenle' : 'Yeni ürün'} onClose={close}>
      <RecordForm initial={row} fields={[
        { key: 'name', label: 'Ürün adı' }, { key: 'sku', label: 'Ürün kodu (SKU)' },
        { key: 'category', label: 'Ürün kategorisi', options: optionsOf(productCategories) }, { key: 'location', label: 'Depo konumu' },
        moneyField('unitCost', 'Birim maliyet (₺)'), moneyField('unitPrice', 'Birim satış fiyatı (₺)'),
        ...(!row.id ? [countField('stock', 'Açılış stoku'), { key: 'employeeId', label: 'Depo sorumlusu', options: staff, required: false }] : []),
        countField('reorderAt', 'Minimum stok'), { key: 'status', label: 'Ürün durumu', options: optionsOf(statuses) },
        { key: 'supplierId', label: 'Tedarikçi', options: selectRows(data.suppliers.filter(item => item.status === 'Aktif' || item.id === row.supplierId)) },
        { key: 'description', label: 'Açıklama', type: 'textarea', wide: true },
      ]} onClose={close} onSave={values => save('saveProduct', values)} />
    </Modal>}
    {modal?.kind === 'productDetail' && <Modal title={row.name} onClose={close}>
      <ProductArt category={row.category} /><dl className="details">{[['SKU', row.sku], ['Kategori', row.category], ['Birim maliyet', money(row.unitCost)],
        ['Satış fiyatı', money(row.unitPrice)], ['Mevcut stok', row.stock], ['Minimum stok', row.reorderAt], ['Tedarikçi', supplierLabel(data, row.supplierId)],
        ['Depo konumu', row.location], ['Ürün durumu', row.status]].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      <p className="modal-context">{row.description}</p><div className="dialog-actions"><button className="button primary" onClick={() => open({ kind: 'product', row })}><Pencil size={16} />Ürünü düzenle</button></div>
    </Modal>}
    {modal?.kind === 'movement' && <Modal title="Stok hareketi kaydet" onClose={close}>
      <RecordForm initial={{ productId: '', type: '', quantity: '', employeeId: '', description: '' }} fields={[
        { key: 'productId', label: 'Ürün', options: selectRows(data.products) },
        { key: 'type', label: 'Hareket türü', options: ['supply', 'damage', 'count'].map(value => ({ value, label: movementTypes[value] })) },
        countField('quantity', 'Miktar / sayımda yeni stok'), { key: 'employeeId', label: 'Depo sorumlusu', options: staff },
        { key: 'description', label: 'Açıklama', type: 'textarea', wide: true },
      ]} onClose={close} onSave={values => save('manualMovement', values)} />
    </Modal>}
    {modal?.kind === 'supplier' && <Modal title={row.id ? 'Tedarikçiyi düzenle' : 'Yeni tedarikçi'} onClose={close}>
      <RecordForm initial={row} fields={[
        { key: 'name', label: 'Tedarikçi adı' }, { key: 'contact', label: 'Yetkili kişi' }, { key: 'email', label: 'E-posta', type: 'email' },
        { key: 'phone', label: 'Telefon', type: 'tel' }, { key: 'status', label: 'Durum', options: optionsOf(statuses) },
      ]} onClose={close} onSave={values => save('saveSupplier', values)} />
    </Modal>}
    {modal?.kind === 'supplierDetail' && <Modal title={row.name} onClose={close} className="wide-dialog">
      <p className="modal-context">{row.contact} · {row.email} · {row.phone}</p>
      <h3 className="section-title">Tedarik edilen ürünler</h3>
      <ul className="detail-list">{data.products.filter(item => item.supplierId === row.id).map(item => <li key={item.id}>{item.name}</li>)}</ul>
      {!data.products.some(item => item.supplierId === row.id) && <Empty>Bu tedarikçiye bağlı ürün yok.</Empty>}
      <h3 className="section-title">Tedarik geçmişi</h3><PurchaseTable data={data} rows={data.purchases.filter(item => item.supplierId === row.id)} />
    </Modal>}
    {modal?.kind === 'purchase' && <Modal title="Yeni satın alma" onClose={close}>
      <PurchaseForm data={data} suppliers={suppliers} onClose={close} onSave={values => save('createPurchase', values)} />
    </Modal>}
    {modal?.kind === 'purchaseDetail' && <Modal title={purchaseLabel(row)} onClose={close}>
      <p className="modal-context">{supplierLabel(data, row.supplierId)} · {productLabel(data, row.productId)} · {row.quantity} adet · {money(row.total)}</p>
      <Badge>{row.status}</Badge>
      {error && <p role="alert" className="form-error">{error}</p>}
      {takeable && <div className="dialog-actions wrap-actions">
        {row.status === purchaseStages[0] && <button className="button secondary" onClick={() => updatePurchase(row, purchaseStages[1])}>Tedarik ediliyor</button>}
        <button className="button secondary" onClick={() => open({ kind: 'purchaseCancel', row })}>Siparişi iptal et</button>
        <button className="button primary" disabled={!staff.length} onClick={() => open({ kind: 'purchaseReceive', row })}>Teslim al</button>
      </div>}
    </Modal>}
    {modal?.kind === 'purchaseCancel' && <Modal title="Satın almayı iptal et" onClose={close}>
      <RecordForm initial={{}} fields={[]} onClose={close} onSave={() => save('movePurchase', { id: row.id, status: purchaseStages[3] })} submitLabel="İptali onayla" />
    </Modal>}
    {modal?.kind === 'purchaseReceive' && <Modal title="Satın alma teslimi" onClose={close}>
      <p className="modal-context">{row.quantity} adet stok girişi · {money(row.total)} tedarikçi borcu</p>
      <RecordForm initial={{ employeeId: '' }} fields={[{ key: 'employeeId', label: 'Teslim alan çalışan', options: staff }]} onClose={close}
        onSave={values => save('movePurchase', { ...values, id: row.id, status: purchaseStages[2] })} submitLabel="Teslimi onayla" />
    </Modal>}
  </>
}

function PurchaseForm({ data, suppliers, onClose, onSave }) {
  const [supplierId, setSupplierId] = useState('')
  const [quantity, setQuantity] = useState(0)
  const [cost, setCost] = useState(0)
  const products = data.products.filter(row => row.supplierId === supplierId)
  return <>
    <label className="stage-label">Tedarikçi<select aria-label="Satın alma tedarikçisi" value={supplierId} onChange={event => { setSupplierId(event.target.value); setQuantity(0); setCost(0) }}>
      <option value="">Seçiniz</option>{suppliers.map(row => <option key={row.id} value={row.id}>{row.name}</option>)}</select></label>
    <p className="modal-context purchase-total">Toplam satın alma tutarı <strong>{money(quantity * cost)}</strong></p>
    {supplierId && <RecordForm key={supplierId} initial={{ productId: '', quantity: '', unitCost: '', expectedDate: today() }}
      fields={[{ key: 'productId', label: 'Ürün', options: selectRows(products), wide: true }, countField('quantity', 'Sipariş miktarı', 1),
        moneyField('unitCost', 'Birim satın alma maliyeti (₺)'), { key: 'expectedDate', label: 'Beklenen teslim tarihi', type: 'date' }]}
      onChange={(key, value) => { if (key === 'quantity') setQuantity(Number(value)); if (key === 'unitCost') setCost(Number(value)) }}
      onClose={onClose} onSave={values => onSave({ ...values, supplierId })} />}
  </>
}

