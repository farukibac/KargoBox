import { useRef, useState } from 'react'
import { BookOpen, Building2, Download, RotateCcw, Upload } from 'lucide-react'
import { useBusiness } from '../context/useBusiness.js'
import { backupJson, downloadFile, parseBackup } from '../utils/backup.js'
import { dateFormats, notificationModes, sidebarModes } from '../data/settings.js'
import { departments, today } from '../data/seed.js'
import { Modal, PageHeading, Panel, RecordForm } from '../components/ui.jsx'
import PresentationGuide from '../components/PresentationGuide.jsx'

const choices = values => Object.entries(values).map(([value, label]) => ({ value, label }))
const companyFields = [
  { key: 'name', label: 'Şirket adı' }, { key: 'slogan', label: 'Slogan' }, { key: 'industry', label: 'Faaliyet alanı' },
  { key: 'email', label: 'E-posta', type: 'email' }, { key: 'phone', label: 'Telefon', type: 'tel' }, { key: 'website', label: 'Web sitesi', type: 'url' },
  { key: 'address', label: 'Adres', type: 'textarea', wide: true }, { key: 'description', label: 'Şirket açıklaması', type: 'textarea', wide: true },
]
const profileFields = [
  { key: 'name', label: 'Ad soyad' }, { key: 'position', label: 'Pozisyon' }, { key: 'department', label: 'Departman', options: departments.map((label, value) => ({ value, label })) },
  { key: 'initials', label: 'Profil baş harfleri' }, { key: 'email', label: 'E-posta', type: 'email' },
]
const preferenceFields = [
  { key: 'dateFormat', label: 'Tarih gösterimi', options: choices(dateFormats) },
  { key: 'notifications', label: 'Üst menü bildirimleri', options: choices(notificationModes) },
  { key: 'sidebar', label: 'Masaüstü yan menüsü', options: choices(sidebarModes) },
]
const confirmWord = { restore: 'GERİ YÜKLE', reset: 'DEMO SIFIRLA' }

export default function Settings() {
  const { data, run, replaceWorkspace } = useBusiness()
  const [modal, setModal] = useState(null)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [backupFirst, setBackupFirst] = useState(true)
  const request = useRef(0)
  const { company, profile, preferences } = data.settings
  const close = () => setModal(null)

  function exportBackup(current = data) {
    downloadFile('KargoBox-yedek-' + today() + '.json', backupJson(current), 'application/json;charset=utf-8')
  }

  async function selectFile(event) {
    const file = event.target.files[0]
    event.target.value = ''
    if (!file) return
    const token = ++request.current
    setError(''); setNotice('')
    try {
      if (file.size > 8 * 1024 * 1024) throw new Error('Yedek dosyası en çok 8 MB olabilir.')
      const incoming = parseBackup(await file.text())
      if (token !== request.current) return
      setBackupFirst(true)
      setModal({ kind: 'restore', data: incoming, name: file.name })
    } catch (failure) {
      if (token === request.current) setError(failure.message)
    }
  }

  async function update(section, values) {
    await run('saveSettings', { section, values })
    setNotice('Ayarlar kaydedildi.')
    setError('')
  }

  async function replace() {
    await replaceWorkspace(modal.kind === 'reset' ? null : modal.data, backupFirst ? exportBackup : undefined)
    setNotice(modal.kind === 'reset' ? 'Başlangıç demosu yüklendi.' : 'Yedek geri yüklendi.')
    setError('')
    close()
  }

  return <>
    <PageHeading section="Sistem" title="Ayarlar" description="Şirket kimliğini, yerel çalışma alanını ve yedeklerinizi yönetin."
      actions={<button className="button primary" onClick={() => setModal({ kind: 'guide' })}><BookOpen size={17} />Sunum Rehberi</button>} />
    {notice && <p role="status" className="commerce-notice">{notice}</p>}
    <div className="settings-grid">
      <Panel title="Şirket profili" action={<Building2 size={20} />}><div className="settings-form">
        <RecordForm key={JSON.stringify(company)} initial={company} fields={companyFields} onSave={values => update('company', values)} submitLabel="Şirketi kaydet" />
      </div></Panel>
      <div className="stack">
        <Panel title="Kullanıcı profili" subtitle="Yerel demo profili · Oturum açma veya yetkilendirme sağlamaz."><div className="settings-form">
          <RecordForm key={JSON.stringify(profile)} initial={profile} fields={profileFields} onSave={values => update('profile', values)} submitLabel="Profili kaydet" />
        </div></Panel>
        <Panel title="Sistem tercihleri" subtitle="Bildirim tercihi üst menüyü etkiler. Yönetim uyarı geçmişi saklanır."><div className="settings-form">
          <RecordForm key={JSON.stringify(preferences)} initial={preferences} fields={preferenceFields} onSave={values => update('preferences', values)} submitLabel="Tercihleri kaydet" />
        </div></Panel>
      </div>
    </div>
    <Panel title="Veri Yönetimi" subtitle="Yedekler, bu tarayıcıdaki bütün KargoBox departman verilerini ve ayarlarını içerir.">
      <div className="settings-form actions">
        <button className="button secondary" onClick={() => exportBackup()}><Download size={16} />JSON yedeği indir</button>
        <label className="button secondary file-button"><Upload size={16} />Yedekten geri yükle<input type="file" accept=".json,application/json" aria-label="KargoBox JSON yedeği seç" onChange={selectFile} /></label>
        <button className="button danger" onClick={() => { request.current++; setBackupFirst(true); setModal({ kind: 'reset' }) }}><RotateCcw size={16} />Demoyu sıfırla</button>
      </div>
      {error && <p role="alert" className="form-error settings-form">{error}</p>}
    </Panel>
    {modal?.kind === 'guide' && <PresentationGuide data={data} onClose={close} />}
    {confirmWord[modal?.kind] && <Modal title={modal.kind === 'reset' ? 'Başlangıç demosuna dön' : 'Yedeği geri yükle'} onClose={close}>
      <p className="modal-context">{modal.kind === 'reset' ? 'Tüm KargoBox kayıtlarınız ve tercihleriniz başlangıç demosuyla değiştirilecek.'
        : modal.name + ' doğrulandı. Bu dosya mevcut KargoBox kayıtlarınızın ve tercihlerinizin yerini alacak.'}</p>
      <label className="backup-check"><input type="checkbox" checked={backupFirst} onChange={event => setBackupFirst(event.target.checked)} />Önce mevcut verilerin JSON yedeğini indir</label>
      <RecordForm initial={{ confirmation: '' }} fields={[{ key: 'confirmation', label: 'Onay için ' + confirmWord[modal.kind] + ' yazın', wide: true }]}
        onClose={close} check={values => values.confirmation === confirmWord[modal.kind] ? '' : 'Onay metni eşleşmiyor.'}
        onSave={replace} submitLabel={modal.kind === 'reset' ? 'Sıfırlamayı onayla' : 'Geri yüklemeyi onayla'} />
    </Modal>}
  </>
}

