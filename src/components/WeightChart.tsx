import { useMemo } from 'react'
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { Entry } from '../types'
import { PERSON_COLOR, PERSON_LABEL } from '../types'

interface Props {
  entries: Entry[]
}

interface Row {
  date: string
  label: string
  husband?: number
  wife?: number
}

export default function WeightChart({ entries }: Props) {
  const data = useMemo<Row[]>(() => {
    const byDate = new Map<string, Row>()
    for (const e of [...entries].sort((a, b) => (a.date > b.date ? 1 : -1))) {
      const [, m, d] = e.date.split('-')
      const row = byDate.get(e.date) ?? {
        date: e.date,
        label: `${Number(m)}/${Number(d)}`,
      }
      row[e.person] = e.weight
      byDate.set(e.date, row)
    }
    return [...byDate.values()]
  }, [entries])

  if (data.length === 0) {
    return <p className="chart-empty">記録が増えるとここにグラフが表示されます</p>
  }

  return (
    <div className="chart-wrap">
      <ResponsiveContainer width="100%" height={280}>
        <LineChart data={data} margin={{ top: 8, right: 16, bottom: 0, left: -8 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
          <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#64748b' }} />
          <YAxis
            domain={['dataMin - 1', 'dataMax + 1']}
            tick={{ fontSize: 12, fill: '#64748b' }}
            tickFormatter={(v: number) => v.toFixed(0)}
            width={44}
          />
          <Tooltip
            formatter={(value: number) => [`${value.toFixed(1)} kg`]}
            labelFormatter={(label) => `${label} の記録`}
          />
          <Legend />
          <Line
            type="monotone"
            dataKey="husband"
            name={PERSON_LABEL.husband}
            stroke={PERSON_COLOR.husband}
            strokeWidth={2.5}
            dot={{ r: 4 }}
            connectNulls
          />
          <Line
            type="monotone"
            dataKey="wife"
            name={PERSON_LABEL.wife}
            stroke={PERSON_COLOR.wife}
            strokeWidth={2.5}
            dot={{ r: 4 }}
            connectNulls
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}
