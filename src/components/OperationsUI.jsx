import { Badge } from './ui.jsx'
import { productCategories } from '../data/operations.js'
import { critical } from '../utils/operations.js'

export function SectionTabs({ labels, selected, onSelect, label }) {
  return <div className="section-tabs page-tabs" aria-label={label}>{labels.map(item =>
    <button key={item} aria-pressed={item === selected} onClick={() => onSelect(item)}>{item}</button>)}</div>
}

export function TableFilters({ query, setQuery, filter, setFilter, options, label, all = 'Tümü' }) {
  return <div className="filters"><input aria-label={label + ' ara'} placeholder={label + ' ara'} value={query} onChange={event => setQuery(event.target.value)} />
    <select aria-label={label + ' filtrele'} value={filter} onChange={event => setFilter(event.target.value)}><option value="">{all}</option>
      {options.map(item => <option key={item}>{item}</option>)}</select></div>
}

export function StockBadge({ product }) {
  if (product.status === 'Pasif') return <Badge>Pasif</Badge>
  if (product.stock === 0) return <span className="badge red">Stokta yok</span>
  if (critical(product)) return <span className="badge amber">Kritik stok</span>
  return <span className="badge green">Stokta</span>
}

export function ProductArt({ category }) {
  const index = productCategories.indexOf(category)
  return <div className={'product-art product-art-' + index}><svg viewBox="0 0 240 110" aria-hidden="true">
    <ellipse cx="120" cy="93" rx="57" ry="8" fill="#456799" opacity=".14" />
    {index === 0 && <g stroke="#27569f" strokeWidth="2.5"><rect x="84" y="13" width="72" height="78" rx="5" fill="#a8caff" /><path d="M108 13v78M132 13v78M84 39h72M84 65h72" fill="none" /><rect x="113" y="44" width="14" height="15" rx="2" fill="#284a80" /><path d="M92 32h7m17 0h7m17 0h7m-55 26h7m41 0h7m-55 25h7m17 0h7m17 0h7" strokeLinecap="round" /></g>}
    {index === 1 && <g stroke="#286898" strokeWidth="3"><rect x="83" y="25" width="74" height="57" rx="7" fill="#a7def1" /><rect x="101" y="38" width="38" height="27" rx="4" fill="#edf7ff" /><path d="M111 44v14m7-14v14m9-14v14M91 19v6m14-6v6m14-6v6m14-6v6m14-6v6m-56 57v6m14-6v6m14-6v6m14-6v6m14-6v6" /></g>}
    {index === 2 && <g stroke="#594ca0" strokeWidth="3"><rect x="78" y="22" width="84" height="56" rx="6" fill="#c7bcff" /><rect x="85" y="29" width="70" height="42" rx="2" fill="#f4f0ff" /><path d="m111 40-9 10 9 10m18-20 9 10-9 10m-12 5 6-30M75 80h90l-5 9H80z" fill="none" /></g>}
    {index === 3 && <g stroke="#8b602d" strokeWidth="2.5" strokeLinejoin="round"><path d="m81 34 39-16 39 16v43l-39 15-39-15z" fill="#efd3a2" /><path d="m81 34 39 16 39-16m-39 16v42m-21-66 40 16v19l-11 4V47" fill="none" /></g>}
  </svg></div>
}

