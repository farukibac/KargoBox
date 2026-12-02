import { BarChart3, BriefcaseBusiness, LayoutDashboard, Megaphone, Package, Settings, ShoppingBag, Truck, Users, Wallet } from 'lucide-react'
export const navigation = [
  { path: '/', name: 'Ana Panel', icon: LayoutDashboard, group: 'Çalışma Alanı' },
  { path: '/insan-kaynaklari', name: 'İnsan Kaynakları', icon: Users, group: 'Departmanlar' },
  { path: '/pazarlama', name: 'Pazarlama', icon: Megaphone, group: 'Departmanlar' },
  { path: '/satis-crm', name: 'Satış ve CRM', icon: ShoppingBag, group: 'Departmanlar' },
  { path: '/urun-stok', name: 'Ürün ve Stok', icon: Package, group: 'Departmanlar' },
  { path: '/operasyon-lojistik', name: 'Operasyon ve Lojistik', icon: Truck, group: 'Departmanlar' },
  { path: '/finans', name: 'Finans', icon: Wallet, group: 'Departmanlar' },
  { path: '/yonetim', name: 'Yönetim', icon: BriefcaseBusiness, group: 'Departmanlar' },
  { path: '/raporlar', name: 'Raporlar', icon: BarChart3, group: 'Sistem' },
  { path: '/ayarlar', name: 'Ayarlar', icon: Settings, group: 'Sistem' },
]

