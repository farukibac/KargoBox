import { useEffect, useRef, useState } from 'react'
import { today } from '../data/seed.js'
import { applyCommerce } from './commerceModel.js'
import { applyFinance } from './financeModel.js'
import { createDemoWorkspace, loadData, reduceData, refreshBusinessAlerts, storageKey } from './model.js'
import { applyOperations } from './operationsModel.js'
import { Business } from './useBusiness.js'
import { saveSettings } from './settingsModel.js'
import { configureDateFormat } from '../utils/business.js'

const uid = () => globalThis.crypto?.randomUUID?.() ?? Array.from(globalThis.crypto.getRandomValues(new Uint32Array(4)), number => number.toString(16).padStart(8, '0')).join('-')
const locked = execute => navigator.locks ? navigator.locks.request(storageKey, execute) : Promise.resolve().then(execute)

function applyCommand(data, type, input) {
  if (type === 'saveSettings') return saveSettings(data, input)
  const id = uid()
  const date = today()
  return applyFinance(data, type, input, id, date) ?? applyOperations(data, type, input, id, date) ?? applyCommerce(data, type, input, id, date)
}

export function BusinessProvider({ children }) {
  const [data, setData] = useState(() => {
    const initial = loadData(window.localStorage)
    configureDateFormat(initial.settings.preferences.dateFormat)
    return initial
  })
  const snapshot = useRef(data)
  const unsaved = useRef(false)
  const [storageError, setStorageError] = useState(false)
  const publish = useRef(next => {
    snapshot.current = next
    configureDateFormat(next.settings.preferences.dateFormat)
    setData(next)
  })

  useEffect(() => {
    let current = true
    function sync(event) {
      if (event.key !== storageKey || !event.newValue || unsaved.current) return
      const next = loadData(window.localStorage)
      publish.current(next)
    }
    function persistRefresh() {
      return locked(() => {
        if (!current) return
        try {
          const stored = window.localStorage.getItem(storageKey)
          const source = unsaved.current || !stored ? snapshot.current : loadData(window.localStorage)
          const next = refreshBusinessAlerts(source, today())
          const serialized = JSON.stringify(next)
          if (stored !== serialized) window.localStorage.setItem(storageKey, serialized)
          unsaved.current = false
          setStorageError(false)
          publish.current(next)
        } catch {
          setStorageError(true)
        }
      })
    }
    void persistRefresh()
    const timer = window.setInterval(() => {
      if (refreshBusinessAlerts(snapshot.current, today()) !== snapshot.current) void persistRefresh()
    }, 60000)
    window.addEventListener('storage', sync)
    return () => {
      current = false
      window.clearInterval(timer)
      window.removeEventListener('storage', sync)
    }
  }, [])

  function commit(transform, requireStorage = false) {
    let current = snapshot.current
    try {
      const stored = JSON.parse(window.localStorage.getItem(storageKey) || 'null')
      if (stored?.finalVersion >= 5 && !unsaved.current) current = stored
    } catch {
      // The in-memory state remains available when storage cannot be read.
    }
    const next = refreshBusinessAlerts(transform(current), today())
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(next))
      unsaved.current = false
      setStorageError(false)
    } catch {
      setStorageError(true)
      if (requireStorage) throw new Error('İşlem kaydedilemedi. Tarayıcı depolama alanını kontrol edin.')
      unsaved.current = true
    }
    publish.current(next)
  }

  const makeEvent = (title, detail, type) => title ? { id: uid(), title, detail, type } : null
  const save = (collection, record, title, detail, type = 'activity') => locked(() => commit(current => reduceData(current, {
    type: 'save', collection, record: { ...record, id: record.id ?? uid() }, event: makeEvent(title, detail, type),
  })))
  const remove = (collection, id, title, detail, type = 'activity') => locked(() => commit(current => reduceData(current, {
    type: 'delete', collection, id, event: makeEvent(title, detail, type),
  })))
  const run = (type, input) => locked(() => commit(current => applyCommand(current, type, input), true))
  const replaceWorkspace = (replacement, backup) => locked(() => commit(current => {
    backup?.(current)
    return replacement ?? createDemoWorkspace()
  }, true))
  const readAll = filter => locked(() => commit(current => reduceData(current, { type: 'read', filter })))
  return <Business.Provider value={{ data, storageError, save, remove, run, replaceWorkspace, readAll }}>{children}</Business.Provider>
}
