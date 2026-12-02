import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { Bell, Box, CalendarDays, ChevronDown, Menu, Search, X } from 'lucide-react'
import { useBusiness } from '../context/useBusiness.js'
import { departments, today } from '../data/seed.js'
import { dateLabel, fold, nameOf } from '../utils/business.js'
import { Empty } from './ui.jsx'

import { navigation } from '../data/navigation.js'

export default function Layout() {
  const [mobile, setMobile] = useState(false)
  const [popup, setPopup] = useState('')
  const [query, setQuery] = useState('')
  const location = useLocation()
  const navigate = useNavigate()
  const { data, readAll, run, storageError } = useBusiness()
  const { company, profile, preferences } = data.settings
  const compact = preferences.sidebar === 'compact'
  const current = navigation.find(item => item.path === location.pathname)
  const visible = data.notifications.filter(row => preferences.notifications === 'all' || row.type === 'management')
  const unread = visible.filter(row => !row.read).length
  const term = fold(query.trim())
  const matches = term ? [
    ...navigation.filter(row => fold(row.name).includes(term)),
    ...data.employees.filter(row => fold(nameOf(row)).includes(term)).map(row => ({
      name: nameOf(row), path: '/insan-kaynaklari?personel=' + encodeURIComponent(row.id),
    })),
    ...data.tasks.filter(row => fold(row.title).includes(term)).map(row => ({
      name: row.title, path: '/yonetim?gorev=' + encodeURIComponent(row.id),
    })),
    ...data.customers.filter(row => fold(row.name + ' ' + (row.company ?? '')).includes(term)).map(row => ({
      name: row.company || row.name, path: '/satis-crm?musteri=' + encodeURIComponent(row.id),
    })),
    ...data.products.filter(row => fold(row.name + ' ' + row.sku).includes(term)).map(row => ({
      name: row.name, path: '/urun-stok?gorunum=katalog&ara=' + encodeURIComponent(row.sku),
    })),
  ].slice(0, 8) : []

  useEffect(() => {
    function escape(event) {
      if (event.key === 'Escape') { setPopup(''); setMobile(false) }
    }
    window.addEventListener('keydown', escape)
    return () => window.removeEventListener('keydown', escape)
  }, [])
  useEffect(() => { document.title = company.name + ' | ' + (current?.name ?? 'İşletme Yönetimi') }, [company.name, current?.name])

  function closeMenus() { setPopup(''); setMobile(false); setQuery('') }
  function go(path) { navigate(path); closeMenus() }
  function toggleMenu() {
    if (window.matchMedia('(max-width: 850px)').matches) setMobile(!mobile)
    else void run('saveSettings', { section: 'preferences', values: { ...preferences, sidebar: compact ? 'expanded' : 'compact' } }).catch(() => {})
  }

  return <div className={'layout' + (compact ? ' compact' : '')}>
    {mobile && <button className="mobile-scrim" aria-label="Menüyü kapat" onClick={() => setMobile(false)} />}
    <aside id="sidebar" className={mobile ? 'sidebar mobile-open' : 'sidebar'}>
      <NavLink to="/" className="brand" onClick={closeMenus} aria-label={company.name + ' Ana Panel'}><span className="brand-icon"><Box size={25} /></span><div><strong title={company.name}>{company.name}</strong><small>İşletme Yönetimi</small></div></NavLink>
      <nav aria-label="Ana menü">{['Çalışma Alanı', 'Departmanlar', 'Sistem'].map(group => <div className="nav-group" key={group}>
        <p>{group}</p>{navigation.filter(row => row.group === group).map(({ path, name, icon: Icon }) => <NavLink end to={path} key={path} title={name} aria-label={name} onClick={closeMenus}><Icon size={19} /><span>{name}</span></NavLink>)}
      </div>)}</nav>
      <div className="sidebar-footer"><span className="avatar company-avatar"><Box size={17} /></span><div><strong title={company.name}>{company.name}</strong><small>Demo çalışma alanı</small></div></div>
    </aside>
    <div className="workspace">
      <header className="topbar">
        <button className="icon-button menu-button" aria-label="Menüyü aç veya daralt" aria-controls="sidebar" onClick={toggleMenu}><Menu size={21} /></button>
        <div className="breadcrumb"><span className="breadcrumb-company" title={company.name}>{company.name}</span><span>/</span> <strong>{current?.name ?? 'Çalışma Alanı'}</strong></div>
        <div className="top-actions">
          <div className="popover-anchor search-anchor">
            <form className="global-search" role="search" onSubmit={event => { event.preventDefault(); if (matches.length) go(matches[0].path) }}>
              <Search size={17} /><input aria-label="Sayfa, çalışan, görev, müşteri veya ürün ara" placeholder="Çalışma alanında ara" value={query} onFocus={() => setPopup('search')} onChange={event => { setQuery(event.target.value); setPopup('search') }} />
              {query && <button type="button" className="icon-button" aria-label="Aramayı temizle" onClick={() => setQuery('')}><X size={15} /></button>}
            </form>
            {popup === 'search' && term && <div className="popover search-results">{matches.length ? matches.map(row => <button key={row.path} onClick={() => go(row.path)}>{row.name}</button>) : <Empty>Sonuç bulunamadı.</Empty>}</div>}
          </div>
          <span className="top-date"><CalendarDays size={16} />{dateLabel(today())}</span>
          {preferences.notifications !== 'none' && <div className="popover-anchor"><button className="icon-button bell" aria-label={unread ? 'Bildirimler, ' + unread + ' okunmamış' : 'Bildirimler'} aria-expanded={popup === 'notifications'} onClick={() => setPopup(popup === 'notifications' ? '' : 'notifications')}><Bell size={21} />{unread > 0 && <i />}</button>
            {popup === 'notifications' && <section className="popover notifications"><div className="popover-header"><strong>Bildirimler</strong>{unread > 0 && <button className="text-button" onClick={() => { void readAll(preferences.notifications === 'management' ? 'management' : null) }}>Görünenleri okundu işaretle</button>}</div>
              {visible.length ? visible.map(row => <div key={row.id} className={'notification-row' + (row.read ? '' : ' unread')}><strong>{row.title}</strong><small>{row.detail} · {dateLabel(row.date)}</small></div>) : <Empty>Bildirim bulunmuyor.</Empty>}
            </section>}
          </div>}
          <div className="popover-anchor"><button className="profile-button" aria-label="Kullanıcı profili" aria-expanded={popup === 'profile'} onClick={() => setPopup(popup === 'profile' ? '' : 'profile')}><span className="avatar">{profile.initials}</span><span className="profile-text"><strong>{profile.name}</strong><small>{departments[profile.department]}</small></span><ChevronDown className="profile-chevron" size={15} /></button>
            {popup === 'profile' && <div className="popover profile-popover"><strong>{profile.name}</strong><small>{profile.position} · {departments[profile.department]}</small><small>{profile.email}</small>
              <Link className="text-button" to="/ayarlar" onClick={closeMenus}>Profil ayarları</Link></div>}
          </div>
        </div>
      </header>
      <main id="content" onClick={() => { if (popup) setPopup('') }}>{storageError && <p className="form-error" role="alert">Tarayıcı verileri kaydedemiyor. Değişiklikler yenileme sonrasında kaybolabilir.</p>}<Outlet /></main>
    </div>
  </div>
}
