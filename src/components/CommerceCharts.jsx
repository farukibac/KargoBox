import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Empty, Panel } from './ui.jsx'
import { money } from '../utils/business.js'

const abbreviate = new Intl.NumberFormat('tr-TR', { notation: 'compact', maximumFractionDigits: 1 })
const tick = { fontSize: 12, fill: '#52647e' }

export default function CommerceChart({ title, rows, series, currency = false }) {
  return <Panel title={title}>{rows.length ? <div className="chart" role="img" aria-label={title}>
    <ResponsiveContainer width="100%" height="100%" minWidth={0}><BarChart data={rows} margin={{ right: 8, top: 8 }}>
      <CartesianGrid stroke="#e8eef6" vertical={false} strokeDasharray="4 4" />
      <XAxis dataKey="short" tick={tick} axisLine={false} tickLine={false} />
      <YAxis width={currency ? 56 : 28} tick={tick} axisLine={false} tickLine={false} allowDecimals={false} tickFormatter={currency ? value => abbreviate.format(value) + ' ₺' : undefined} />
      <Tooltip labelFormatter={(value, payload) => payload[0]?.payload.name ?? value} formatter={currency ? money : undefined} />
      {series.length > 1 && <Legend />}
      {series.map(({ key, label, color }) => <Bar key={key} dataKey={key} name={label} fill={color} radius={[4, 4, 0, 0]} maxBarSize={38} isAnimationActive={false} />)}
    </BarChart></ResponsiveContainer>
  </div> : <Empty>Grafik için kayıt bulunmuyor.</Empty>}</Panel>
}

