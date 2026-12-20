import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

export function ChartTooltip({ active, payload, label, unitSuffix = '' }) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="rounded-xl border border-[#A8B8BE]/25 bg-[#15232C]/96 px-3.5 py-2.5 text-xs shadow-xl backdrop-blur">
      {label !== undefined && (
        <p className="mb-1.5 font-semibold text-[#E5EEF0]">{label}</p>
      )}
      <div className="space-y-1">
        {payload.map((entry) => (
          <div
            key={`${entry.name}-${entry.dataKey}`}
            className="flex items-center justify-between gap-4"
          >
            <span className="flex items-center gap-1.5 text-[#A8B8BE]">
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: entry.color || entry.fill }}
                aria-hidden="true"
              />
              {entry.name}
            </span>
            <span className="font-semibold text-[#E5EEF0] tabular-nums">
              {typeof entry.value === 'number'
                ? entry.value.toLocaleString(undefined, { maximumFractionDigits: 4 })
                : entry.value}
              {unitSuffix}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function PollutionBarChart({
  data,
  xKey,
  bars,
  height = 280,
  unitSuffix = '',
}) {
  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 12, left: -10, bottom: 8 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(168,184,190,0.12)" vertical={false} />
          <XAxis
            dataKey={xKey}
            stroke="#A8B8BE"
            fontSize={11}
            tickLine={false}
            axisLine={{ stroke: 'rgba(168,184,190,0.2)' }}
          />
          <YAxis
            stroke="#A8B8BE"
            fontSize={11}
            tickLine={false}
            axisLine={false}
          />
          <Tooltip
            content={<ChartTooltip unitSuffix={unitSuffix} />}
            cursor={{ fill: 'rgba(98,187,208,0.08)' }}
          />
          <Legend wrapperStyle={{ fontSize: 12, color: '#E5EEF0', paddingTop: 6 }} />
          {bars.map((bar) => (
            <Bar
              key={bar.dataKey}
              dataKey={bar.dataKey}
              name={bar.name}
              fill={bar.color}
              radius={[6, 6, 0, 0]}
              maxBarSize={42}
            />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function RiskPieChart({ data, height = 260 }) {
  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            dataKey="value"
            nameKey="name"
            cx="50%"
            cy="50%"
            innerRadius={58}
            outerRadius={88}
            paddingAngle={3}
            stroke="#1B2B34"
            strokeWidth={3}
          >
            {data.map((entry) => (
              <Cell key={entry.name} fill={entry.color} />
            ))}
          </Pie>
          <Tooltip content={<ChartTooltip />} />
          <Legend wrapperStyle={{ fontSize: 12, color: '#E5EEF0' }} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}

export function TrendAreaChart({ data, xKey, series, height = 300 }) {
  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 12, left: -10, bottom: 8 }}>
          <defs>
            {series.map((s) => (
              <linearGradient
                key={s.dataKey}
                id={`grad-${s.dataKey}`}
                x1="0"
                y1="0"
                x2="0"
                y2="1"
              >
                <stop offset="5%" stopColor={s.color} stopOpacity={0.32} />
                <stop offset="95%" stopColor={s.color} stopOpacity={0.02} />
              </linearGradient>
            ))}
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(168,184,190,0.12)" vertical={false} />
          <XAxis
            dataKey={xKey}
            stroke="#A8B8BE"
            fontSize={11}
            tickLine={false}
            axisLine={{ stroke: 'rgba(168,184,190,0.2)' }}
          />
          <YAxis stroke="#A8B8BE" fontSize={11} tickLine={false} axisLine={false} />
          <Tooltip content={<ChartTooltip />} />
          <Legend wrapperStyle={{ fontSize: 12, color: '#E5EEF0', paddingTop: 6 }} />
          {series.map((s) => (
            <Area
              key={s.dataKey}
              type="monotone"
              dataKey={s.dataKey}
              name={s.name}
              stroke={s.color}
              strokeWidth={2.3}
              fill={`url(#grad-${s.dataKey})`}
              activeDot={{ r: 5 }}
            />
          ))}
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ComparisonLineChart({ data, xKey, lines, height = 300 }) {
  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 10, right: 12, left: -10, bottom: 8 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(168,184,190,0.12)" vertical={false} />
          <XAxis
            dataKey={xKey}
            stroke="#A8B8BE"
            fontSize={11}
            tickLine={false}
            axisLine={{ stroke: 'rgba(168,184,190,0.2)' }}
          />
          <YAxis stroke="#A8B8BE" fontSize={11} tickLine={false} axisLine={false} />
          <Tooltip content={<ChartTooltip />} />
          <Legend wrapperStyle={{ fontSize: 12, color: '#E5EEF0', paddingTop: 6 }} />
          {lines.map((line) => (
            <Line
              key={line.dataKey}
              type="monotone"
              dataKey={line.dataKey}
              name={line.name}
              stroke={line.color}
              strokeWidth={2.4}
              dot={{ r: 3 }}
              activeDot={{ r: 5.5 }}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
