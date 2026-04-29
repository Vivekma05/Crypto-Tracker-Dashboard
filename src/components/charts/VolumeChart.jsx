import {
    Chart as ChartJS,
    CategoryScale,
    LinearScale,
    BarElement,
    Tooltip,
} from 'chart.js';
import { Bar } from 'react-chartjs-2';

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip);

export default function VolumeChart({ chartData, days, loading }) {
    if (loading || !chartData || !chartData.total_volumes) {
        return (
            <div className="h-48 flex items-center justify-center">
                <div className="skeleton h-full w-full rounded-xl"></div>
            </div>
        );
    }

    const volumes = chartData.total_volumes;

    const labels = volumes.map(v => {
        const d = new Date(v[0]);
        if (days <= 1) return d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
        if (days <= 7) return d.toLocaleDateString('en-US', { weekday: 'short' });
        return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    });

    const data = {
        labels,
        datasets: [
            {
                label: 'Volume',
                data: volumes.map(v => v[1]),
                backgroundColor: 'rgba(99, 102, 241, 0.3)',
                borderColor: 'rgba(99, 102, 241, 0.8)',
                borderWidth: 1,
                borderRadius: 4,
            },
        ],
    };

    const options = {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            legend: { display: false },
            tooltip: {
                backgroundColor: 'rgba(15, 23, 42, 0.9)',
                titleColor: '#f1f5f9',
                bodyColor: '#f1f5f9',
                borderColor: 'rgba(51, 65, 85, 0.5)',
                borderWidth: 1,
                cornerRadius: 8,
                padding: 12,
                callbacks: {
                    label: (ctx) => `Vol: $${ctx.parsed.y.toLocaleString()}`,
                },
            },
        },
        scales: {
            x: {
                display: true,
                grid: { display: false },
                ticks: { color: '#94a3b8', maxTicksLimit: 8, font: { size: 11 } },
                border: { display: false },
            },
            y: {
                display: true,
                position: 'right',
                grid: { color: 'rgba(148, 163, 184, 0.08)' },
                ticks: {
                    color: '#94a3b8',
                    font: { size: 11 },
                    callback: (v) => {
                        if (v >= 1e9) return (v / 1e9).toFixed(1) + 'B';
                        if (v >= 1e6) return (v / 1e6).toFixed(1) + 'M';
                        return v.toLocaleString();
                    },
                },
                border: { display: false },
            },
        },
    };

    return (
        <div className="h-48">
            <Bar data={data} options={options} />
        </div>
    );
}
