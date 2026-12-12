import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatCurrency } from '../../utils/formatCurrency';
import { MONTHS } from '../../utils/formatDate';

function monthLabel(value) {
  const [year, month] = String(value).split('-');
  const label = MONTHS[Number(month) - 1] || value;
  return `${label} ${String(year).slice(2)}`;
}

export default function RevenueChart({ data }) {
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart
          data={data}
          margin={{ top: 10, right: 8, left: -14, bottom: 0 }}
        >
          <defs>
            <linearGradient id="revenueFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1F4E3D" stopOpacity={0.24} />
              <stop offset="100%" stopColor="#1F4E3D" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="#E7E2D9" strokeDasharray="3 3" vertical={false} />
          <XAxis
            dataKey="month"
            tickFormatter={monthLabel}
            tick={{ fontSize: 11, fill: '#79807A' }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            tick={{ fontSize: 11, fill: '#79807A' }}
            axisLine={false}
            tickLine={false}
            tickFormatter={(value) => `$${value >= 1000 ? `${Math.round(value / 1000)}k` : value}`}
            width={54}
          />
          <Tooltip
            cursor={{ stroke: '#1F4E3D', strokeOpacity: 0.2 }}
            contentStyle={{
              borderRadius: 12,
              border: '1px solid #E7E2D9',
              boxShadow: '0 12px 40px rgba(31,36,33,0.12)',
              fontSize: 12,
            }}
            labelFormatter={monthLabel}
            formatter={(value, name) => [
              name === 'revenue' ? formatCurrency(value) : value,
              name === 'revenue' ? 'Revenue' : 'Bookings',
            ]}
          />
          <Area
            type="monotone"
            dataKey="revenue"
            stroke="#1F4E3D"
            strokeWidth={2}
            fill="url(#revenueFill)"
            dot={{ r: 3, fill: '#1F4E3D', strokeWidth: 0 }}
            activeDot={{ r: 5 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
