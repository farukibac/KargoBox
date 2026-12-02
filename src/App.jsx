import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import Layout from './components/Layout.jsx'
import { navigation } from './data/navigation.js'
import { BusinessProvider } from './context/Business.jsx'
import HumanResources from './pages/HumanResources.jsx'
import Management from './pages/Management.jsx'

const Dashboard = lazy(() => import('./pages/Dashboard.jsx'))
const Marketing = lazy(() => import('./pages/Marketing.jsx'))
const Sales = lazy(() => import('./pages/Sales.jsx'))
const Inventory = lazy(() => import('./pages/Inventory.jsx'))
const Logistics = lazy(() => import('./pages/Logistics.jsx'))
const Finance = lazy(() => import('./pages/Finance.jsx'))
const Reports = lazy(() => import('./pages/Reports.jsx'))
const Settings = lazy(() => import('./pages/Settings.jsx'))
const pages = { '/': Dashboard, '/insan-kaynaklari': HumanResources, '/yonetim': Management, '/pazarlama': Marketing, '/satis-crm': Sales, '/urun-stok': Inventory, '/operasyon-lojistik': Logistics, '/finans': Finance, '/raporlar': Reports, '/ayarlar': Settings }

function WorkspacePage({ Page }) {
  const { search } = useLocation()
  return <Suspense fallback={<p role="status">Yükleniyor…</p>}><Page key={search.includes('gorunum=') ? search : undefined} /></Suspense>
}

export default function App() {
  return <BusinessProvider><BrowserRouter><Routes><Route element={<Layout />}>
    {navigation.map(item => {
      const Page = pages[item.path]
      return <Route key={item.path} path={item.path} element={<WorkspacePage Page={Page} />} />
    })}
    <Route path="*" element={<Navigate to="/" replace />} />
  </Route></Routes></BrowserRouter></BusinessProvider>
}
