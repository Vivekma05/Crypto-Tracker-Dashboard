import {
    Chart as ChartJS,
    ArcElement,
    Tooltip,
    Legend,
} from 'chart.js';
import { Doughnut } from 'react-chartjs-2';

ChartJS.register(ArcElement, Tooltip, Legend);

const COLORS = [
    '#6366f1', '#06b6d4', '#10b981', '#f59e0b', '#ef4444',
    '#8b5cf6', '#ec4899', '#14b8a6', '#f97316', '#84cc16',
];

export default function AllocationChart({ holdings }) {
    if (!holdings || holdings.length === 0) {
        return (
            <div className="h-64 flex items-center justify-center text-text-muted text-sm">
                No holdings to display
            </div>
        );
    }

    const data = {
        labels: holdings.map(h => h.name),
        datasets: [
            {
                data: holdings.map(h => h.value),
                backgroundColor: holdings.map((_, i) => COLORS[i % COLORS.length]),
                borderWidth: 0,
                hoverOffset: 8,
            },
        ],
    };

    const options = {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '65%',
        plugins: {
            legend: {
                position: 'bottom',
                labels: {
                    color: '#94a3b8',
                    padding: 16,
                    usePointStyle: true,
                    pointStyleWidth: 8,
                    font: { size: 12 },
                },
            },
            tooltip: {
                backgroundColor: 'rgba(15, 23, 42, 0.9)',
                titleColor: '#f1f5f9',
                bodyColor: '#f1f5f9',
                borderColor: 'rgba(51, 65, 85, 0.5)',
                borderWidth: 1,
                cornerRadius: 8,
                padding: 12,
                callbacks: {
                    label: (ctx) => {
                        const pct = ((ctx.parsed / ctx.dataset.data.reduce((a, b) => a + b, 0)) * 100).toFixed(1);
                        return `${ctx.label}: $${ctx.parsed.toLocaleString()} (${pct}%)`;
                    },
                },
            },
        },
    };

    return (
        <div className="h-64">
            <Doughnut data={data} options={options} />
        </div>
    );
}
