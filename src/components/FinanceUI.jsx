import { BarChart3, CircleDollarSign, CreditCard, Landmark, TrendingUp, Users, Wallet } from 'lucide-react'
import { Empty, Stat } from './ui.jsx'
import { money } from '../utils/business.js'
import { percent } from '../utils/commerce.js'

export function FinanceCards({ totals, receivables, payables, payroll, opening }) {
  const rows = [
    ['Toplam satış geliri', money(totals.revenue), 'Ürün, hizmet ve destek satışlarının tahakkuku', CircleDollarSign],
    ['Satılan ürün maliyeti', money(totals.cogs), 'Kayıtlı satılan ürün maliyeti', Wallet],
    ['Brüt kâr', money(totals.gross), 'Satış geliri eksi kayıtlı ürün maliyeti', TrendingUp],
    ['Brüt kâr marjı', percent(totals.grossMargin), 'Brüt kâr / satış geliri', BarChart3],
    ['Faaliyet giderleri', money(totals.operating), 'Personel, pazarlama, lojistik ve diğer faaliyet giderleri', Wallet],
    ['Faaliyet kârı', money(totals.profit), 'Brüt kâr eksi faaliyet gideri', TrendingUp],
    ['Faaliyet kâr marjı', percent(totals.operatingMargin), 'Faaliyet kârı / satış geliri', BarChart3],
    ['Toplam nakit girişi', money(totals.cashIn), 'Kayda alınan tahsilatlar ve diğer nakit girişleri', Landmark],
    ['Toplam nakit çıkışı', money(totals.cashOut), 'Kayda alınan tedarikçi, maaş ve diğer ödemeler', Landmark],
    ['Nakit bakiyesi', money(totals.cashBalance), 'Açılış ' + money(opening) + ' + giriş − çıkış', CreditCard],
    ['Bekleyen alacaklar', money(receivables), 'Satış tutarı eksi tahsilatlar', CreditCard],
    ['Bekleyen borçlar', money(payables), 'Teslim alınan satın almalar eksi ödemeler', CreditCard],
    ['Aylık personel maliyeti', money(payroll), 'Aktif ve izinli çalışanların güncel maaş toplamı', Users],
  ]
  return <div className="stats four">{rows.map(([label, value, note, Icon], index) =>
    <Stat key={label} icon={Icon} label={label} value={value} note={note} tone={index === 2 || index === 5 || index === 9 ? 'green' : index === 4 || index === 11 ? 'amber' : 'blue'} />)}</div>
}

export function FinanceTable({ headings, rows, empty = 'Bu görünümde kayıt bulunmuyor.' }) {
  if (!rows.length) return <Empty>{empty}</Empty>
  return <div className="table-scroll"><table><thead><tr>{headings.map(item => <th key={item} scope="col">{item}</th>)}</tr></thead>
    <tbody>{rows.map(({ id, cells }) => <tr key={id}>{cells.map((cell, index) => <td key={index}>{cell ?? '—'}</td>)}</tr>)}</tbody>
  </table></div>
}

