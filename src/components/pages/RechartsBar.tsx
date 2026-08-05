'use client'

import { BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, LineChart, Line } from 'recharts'

interface RechartsBarProps {
  type: 'bar' | 'pie' | 'line'
  data: any[]
  loading: boolean
  colors?: string[]
  xKey?: string
  lineKeys?: string[]
  lineColors?: string[]
}

export default function RechartsBar({ type, data, loading, colors, xKey = 'day', lineKeys, lineColors }: RechartsBarProps) {
  if (loading || !data.length) return null
  const tooltipStyle = { borderRadius: '8px', border: '1px solid var(--border)', background: 'var(--card)', fontSize: '12px' }

  if (type === 'pie') {
    return (
      <ResponsiveContainer width="100%" height={250}>
        <PieChart>
          <Pie data={data} cx="50%" cy="50%" innerRadius={50} outerRadius={80} dataKey="value" paddingAngle={3}>
            {data.map((_: any, i: number) => <Cell key={i} fill={(colors || ['#0891b2'])[i % (colors || []).length]} />)}
          </Pie>
          <Legend iconSize={8} wrapperStyle={{ fontSize: '12px' }} />
        </PieChart>
      </ResponsiveContainer>
    )
  }

  if (type === 'line') {
    return (
      <ResponsiveContainer width="100%" height={250}>
        <LineChart data={data}>
          <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
          <XAxis dataKey={xKey} tick={{ fontSize: 12 }} />
          <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} />
          <Tooltip contentStyle={tooltipStyle} />
          {(lineKeys || ['rate']).map((key, i) => (
            <Line key={key} type="monotone" dataKey={key} stroke={(lineColors || ['#0891b2'])[i]} strokeWidth={2} dot={{ fill: (lineColors || ['#0891b2'])[i], r: 4 }} />
          ))}
        </LineChart>
      </ResponsiveContainer>
    )
  }

  return (
    <ResponsiveContainer width="100%" height={250}>
      <BarChart data={data}>
        <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
        <XAxis dataKey={xKey} tick={{ fontSize: 12 }} />
        <YAxis tick={{ fontSize: 12 }} />
        <Tooltip contentStyle={tooltipStyle} />
        <Legend />
        <Bar dataKey="present" fill="#10b981" radius={[4, 4, 0, 0]} name="Present" />
        <Bar dataKey="late" fill="#f59e0b" radius={[4, 4, 0, 0]} name="Late" />
        <Bar dataKey="absent" fill="#ef4444" radius={[4, 4, 0, 0]} name="Absent" />
      </BarChart>
    </ResponsiveContainer>
  )
}
