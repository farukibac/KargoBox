import { dateFormats, defaultSettings, notificationModes, sidebarModes } from '../data/settings.js'
import { departments } from '../data/seed.js'

const text = (value, max = 120) => typeof value === 'string' && Boolean(value.trim()) && value.length <= max
const email = value => text(value) && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
const phone = value => text(value, 35) && /^[+\d().\s-]+$/.test(value) && /^\d{7,15}$/.test(value.replace(/\D/g, ''))
function website(value) {
  if (!text(value, 300)) return false
  try {
    const url = new URL(value)
    return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password && Boolean(url.hostname)
  } catch { return false }
}

export function checkSettings(section, values) {
  if (!values || typeof values !== 'object' || Array.isArray(values)) return 'Ayar alanları eksik.'
  if (section === 'company') {
    if (!text(values.name, 70) || !text(values.slogan) || !text(values.industry) || !text(values.address, 500) || !text(values.description, 500)) return 'Şirket alanlarını ve uzunluklarını kontrol edin.'
    if (!email(values.email) || !phone(values.phone) || !website(values.website)) return 'Geçerli e-posta, telefon ve http/https web adresi girin.'
    return ''
  }
  if (section === 'profile') {
    const dept = Number(values.department)
    if (!text(values.name, 70) || !text(values.position) || !email(values.email) || values.department == null || values.department === '' ||
      !Number.isInteger(dept) || !departments[dept] || !text(values.initials, 4) ||
      !/^[\p{L}]{1,4}$/u.test(values.initials.toLocaleUpperCase('tr-TR'))) return 'Ad, pozisyon, departman, e-posta ve 1–4 harften oluşan profil baş harflerini kontrol edin.'
    return ''
  }
  if (section === 'preferences' && Object.hasOwn(dateFormats, values.dateFormat) &&
    Object.hasOwn(notificationModes, values.notifications) && Object.hasOwn(sidebarModes, values.sidebar)) return ''
  return 'Geçerli bir görünüm ve bildirim tercihi seçin.'
}

export function saveSettings(data, { section, values }) {
  const error = checkSettings(section, values)
  if (error) throw new Error(error)
  const row = Object.fromEntries(Object.keys(defaultSettings[section]).map(key => [key, values[key]]))
  if (section === 'profile') {
    row.department = Number(row.department)
    row.initials = row.initials.toLocaleUpperCase('tr-TR')
  }
  return { ...data, settings: { ...data.settings, [section]: row } }
}

