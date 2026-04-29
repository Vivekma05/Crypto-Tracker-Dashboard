import { useRef, useEffect } from 'react';
import {
    Chart as ChartJS,
    CategoryScale,
    LinearScale,
    PointElement,
    LineElement,
    Filler,
    Tooltip,
    Legend,
} from 'chart.js';
import { Line } from 'react-chartjs-2';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Filler, Tooltip, Legend);

export default function PriceChart({ chartData, days, loading }) {
    const chartRef = useRef(null);

    if (loading || !chartData || !chartData.prices) {
        return (
            <div className="h-72 flex items-center justify-center">
                <div className="skeleton h-full w-full rounded-xl"></div>
            </div>
        );
    }

    const prices = chartData.prices;
    const isPositive = prices.length >= 2 && prices[prices.length - 1][1] >= prices[0][1];
    const mainColor = isPositive ? '#10b981' : '#ef4444';

    const labels = prices.map(p => {
        const d = new Date(p[0]);
        if (days <= 1) return d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
        if (days <= 7) return d.toLocaleDateString('en-US', { weekday: 'short', hour: '2-digit' });
        return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    });

    const data = {
        labels,
        datasets: [
            {
                label: 'Price',
                data: prices.map(p => p[1]),
                borderColor: mainColor,
                backgroundColor: (ctx) => {
                    const chart = ctx.chart;
                    const { ctx: context, chartArea } = chart;
                    if (!chartArea) return mainColor + '20';
                    const gradient = context.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
                    gradient.addColorStop(0, mainColor + '30');
                    gradient.addColorStop(1, mainColor + '00');
                    return gradient;
                },
                fill: true,
                tension: 0.4,
                pointRadius: 0,
                pointHitRadius: 10,
                borderWidth: 2,
            },
        ],
    };

    const options = {
        responsive: true,
        maintainAspectRatio: false,
        interaction: {
            mode: 'index',
            intersect: false,
        },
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
                    label: (ctx) => `$${ctx.parsed.y.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 6 })}`,
                },
            },
        },
        scales: {
            x: {
                display: true,
                grid: { display: false },
                ticks: {
                    color: '#94a3b8',
                    maxTicksLimit: 8,
                    font: { size: 11 },
                },
                border: { display: false },
            },
            y: {
                display: true,
                position: 'right',
                grid: { color: 'rgba(148, 163, 184, 0.08)' },
                ticks: {
                    color: '#94a3b8',
                    font: { size: 11 },
                    callback: (v) => '$' + v.toLocaleString(),
                },
                border: { display: false },
            },
        },
    };

    return (
        <div className="h-72">
            <Line ref={chartRef} data={data} options={options} />
        </div>
    );
}
