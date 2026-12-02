import { useState } from 'react'
import { Link } from 'react-router-dom'
import { dateLabel, money, nameOf } from '../utils/business.js'
import { today } from '../data/seed.js'
import { Modal } from './ui.jsx'

const first = (rows, test, id) => rows.find(row => row.id === id && test(row)) ?? rows.find(test)
const staff = (data, department) => nameOf(data.employees.find(row => row.department === department && row.status !== 'Pasif'))

function guideSteps(data) {
  const eligible = row => row.status === 'Aktif' && row.stock > 0 && Number.isFinite(row.unitCost) && row.unitPrice > 0
  const product = first(data.products, eligible, 'commerce-product-0')
  const quantity = product ? Math.min(2, product.stock) : 0
  const revenue = product ? money(product.unitPrice * quantity) : '—'
  const cost = product ? money(product.unitCost * quantity) : '—'
  const productDetails = product ? product.name + ' · ' + quantity + ' adet · birim ' + money(product.unitPrice) + ' · mevcut ' + product.stock + ' adet'
    : 'Uygun stok ve satış fiyatı olan aktif ürün bulunamadı.'
  const campaign = first(data.campaigns, row => !row.archived && row.status === 'Aktif', 'commerce-campaign-0') ??
    data.campaigns.find(row => !row.archived)
  let index = 1
  while (data.customers.some(row => row.email === 'sunum' + index + '@kargobox.example')) index++
  const email = 'sunum' + index + '@kargobox.example'
  const logistics = 'KargoBox Demo Taşıma · SUNUM-' + String(index).padStart(3, '0') + ' · ' + money(450)

  return [
    ['Şirketin genel durumu', '/', 'Satış geliri, toplam gider, faaliyet kârı ve aktif sipariş kartlarını açın.', 'Ana Panel ve aylık grafikler', 'Bu göstergeler sonraki işlem adımlarında ortak veriden güncellenir.'],
    ['Çalışanlar ve görevler', '/insan-kaynaklari', 'Çalışan listesini departmana göre süzün. Yönetim ekranındaki ekip görevlerinden bir görev atamasını gösterin.', 'Satış temsilcisi ' + staff(data, 2) + ' · Operasyon ' + staff(data, 4), 'Görev atamaları mevcut çalışan kayıtlarını kullanır.'],
    ['Kampanya seçimi', '/pazarlama', 'Kampanyalar tablosundan mevcut bir kampanya seçin veya yeni kampanya oluşturun.', campaign?.name ?? 'Sunum Kampanyası · Google Ads · Lojistik ekipleri · ₺5.000 bütçe', 'Kampanya potansiyel müşteri ve satış atfını taşır.'],
    ['Potansiyel müşteriyi aktar', '/pazarlama', 'Kampanya satırındaki potansiyel müşteri düğmesini kullanın. Kurumsal türü ve örnek ürünü seçin.', 'Ece Örnek · Sunum Lojistik · ' + email + ' · +1 202 555 0197 · ' + productDetails, 'CRM’de aynı müşteriye bağlı bir Yeni Müşteri kartı açılır.'],
    ['Satış fırsatını ilerlet', '/satis-crm', 'Sunum Lojistik kartını İlk İletişim ve Görüşme aşamalarına taşıyın. Fırsatı düzenleyerek temsilci seçin.', staff(data, 2) + ' · ' + revenue, 'Aşama değişiklikleri müşteri geçmişine yazılır.'],
    ['Teklif oluştur', '/satis-crm', 'Fırsat detayından yeni bir teklif açın. Ürün, miktar ve temsilciyi seçin. Geçerlilik tarihini kontrol edip Onaylandı durumunda kaydedin.', productDetails + ' · %0 indirim · toplam ' + revenue, 'Teklif tutarı kalemlerden otomatik hesaplanır.'],
    ['Satışı tamamla', '/satis-crm', 'Teklifler sekmesinde onaylı teklifin Satışı tamamla işlemini kullanın.', 'Sunum Lojistik · ' + revenue + ' gelir · ' + cost + ' ürün maliyeti', 'Fırsat kazanılır. Satış, stok çıkışı, sipariş, gelir ve ürün maliyeti birer kez kaydedilir.'],
    ['Stok çıkışını göster', '/urun-stok?gorunum=hareketler', 'Stok hareketlerinde CRM satış çıkışının önceki ve güncel stoklarını karşılaştırın.', (product?.name ?? 'Ürün') + ' · ' + quantity + ' adet çıkış', 'Hareket, ilgili satış ve sipariş numaralarına bağlanır.'],
    ['Siparişi hazırla', '/operasyon-lojistik?gorunum=pano', 'Sunum Lojistik siparişini Hazırlanıyor, Paketlendi ve Sevkiyata Hazır aşamalarına sırayla taşıyın.', 'Operasyon sorumlusu ' + staff(data, 4), 'Her aşama sipariş geçmişine eklenir.'],
    ['Sevk et ve teslim et', '/operasyon-lojistik?gorunum=pano', 'Hazır siparişte sevkiyat oluşturun, sevki başlatın ve teslimatı tamamlayın. Sevk ve gerçekleşen teslim için bugünü kullanın.', logistics + ' · Simülasyon Cadde 24, Demo Kent · ' + dateLabel(today()), 'Sipariş ve sevkiyat kapanır. Lojistik gideri bir kez kaydedilir, stok sabit kalır.'],
    ['Finans kayıtlarını göster', '/finans?gorunum=islemler', 'Gelir ve Giderler tablosunda işlem açıklaması, kategori veya sipariş numarasıyla kayıtları bulun.', revenue + ' satış geliri · ' + cost + ' ürün maliyeti · ' + money(450) + ' lojistik', 'Tahsilat kaydı girilene kadar satış alacak olarak bekler.'],
    ['Yönetim ve raporlama', '/raporlar', 'Yönetim bildirimindeki satış tamamlandı kaydını ve Genel Şirket Raporu’ndaki satış sonucunu karşılaştırın.', 'Sunum Lojistik · Satış ve CRM · ' + dateLabel(today()), 'Rapor filtreleri ve dışa aktarım aynı kayıtları kullanır.'],
    ['Karar destek önerileri', '/raporlar?gorunum=icgoruler', 'Yönetim İçgörüleri sekmesinde tespit, dayanak, aksiyon ve öncelik sütunlarını gösterin.', 'Kritik stok, vadesi geçmiş alacak ve bütçe aşımı', 'Kurallar veri değiştikçe hesaplanır. Yeterli veri yoksa ilgili öneri üretilmez.'],
  ]
}

export default function PresentationGuide({ data, onClose }) {
  const [index, setIndex] = useState(0)
  const steps = guideSteps(data)
  const [title, path, instruction, example, result] = steps[index]
  return <Modal title="Sunum Rehberi" onClose={onClose} className="wide-dialog">
    <p className="modal-context">Bu rehber işlemleri sizin yerinize yapmaz. Formları ilgili departmanda açıp onaylayın.</p>
    <div className="guide-grid">
      <ol className="guide-steps">{steps.map(([label], position) => <li key={label}>
        <button type="button" aria-current={index === position ? 'step' : undefined} onClick={() => setIndex(position)}><span>{position + 1}</span>{label}</button>
      </li>)}</ol>
      <section className="guide-details">
        <h3>{title}</h3><p>{instruction}</p>
        <dl><dt>Örnek veri</dt><dd>{example}</dd><dt>Beklenen davranış</dt><dd>{result}</dd></dl>
        <div className="actions"><Link className="button primary" to={path} onClick={onClose}>Departmana git</Link>
          {index === 1 && <Link className="button secondary" to="/yonetim" onClick={onClose}>Yönetim görevleri</Link>}
          {index === 11 && <Link className="button secondary" to="/yonetim" onClick={onClose}>Yönetim ekranı</Link>}</div>
      </section>
    </div>
    <div className="dialog-actions"><button className="button secondary" disabled={index === 0} onClick={() => setIndex(index - 1)}>Önceki</button>
      <button className="button secondary" disabled={index === steps.length - 1} onClick={() => setIndex(index + 1)}>Sonraki</button></div>
  </Modal>
}

