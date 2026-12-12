import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

const LINE = 'var(--color-line, #e6d8c8)'
const TEXT = 'var(--color-muted, #6b5f56)'

export default function CountChart({
  data,
  xKey,
  label,
  color = 'var(--color-blood, #5e0f0a)',
}) {
  return (
    <div role="img" aria-label={label} className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data}>
          <CartesianGrid stroke={LINE} vertical={false} />
          <XAxis
            dataKey={xKey}
            interval={0}
            tick={{ fontSize: 11, fill: TEXT }}
            tickLine={false}
            axisLine={{ stroke: LINE }}
          />
          <YAxis
            allowDecimals={false}
            tick={{ fontSize: 11, fill: TEXT }}
            tickLine={false}
            axisLine={false}
          />
          <Tooltip
            cursor={{ fill: 'var(--color-whisper, #c7d7e6)', fillOpacity: 0.4 }}
            contentStyle={{
              background: 'var(--color-paper, #fffcf7)',
              border: `1px solid ${LINE}`,
              borderRadius: 8,
              color: 'var(--color-ink, #292522)',
              fontSize: 12,
            }}
          />
          <Bar dataKey="count" fill={color} radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}