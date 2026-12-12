import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { roomTypeLabel } from '../../utils/roomContent';

export default function OccupancyChart({ data }) {
  const chartData = data.map((item) => ({
    ...item,
    label: roomTypeLabel(item.type).replace(' Room', ''),
  }));

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={chartData}
          margin={{ top: 10, right: 8, left: -20, bottom: 0 }}
          barCategoryGap="28%"
        >
          <CartesianGrid stroke="#E7E2D9" strokeDasharray="3 3" vertical={false} />
          <XAxis
            dataKey="label"
            tick={{ fontSize: 11, fill: '#79807A' }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            domain={[0, 100]}
            tick={{ fontSize: 11, fill: '#79807A' }}
            axisLine={false}
            tickLine={false}
            tickFormatter={(value) => `${value}%`}
          />
          <Tooltip
            cursor={{ fill: '#1F4E3D', fillOpacity: 0.05 }}
            contentStyle={{
              borderRadius: 12,
              border: '1px solid #E7E2D9',
              boxShadow: '0 12px 40px rgba(31,36,33,0.12)',
              fontSize: 12,
            }}
            formatter={(value, name) => [
              name === 'occupancyRate' ? `${value}%` : value,
              'Occupancy',
            ]}
          />
          <Bar
            dataKey="occupancyRate"
            fill="#1F4E3D"
            radius={[8, 8, 0, 0]}
            maxBarSize={56}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
