import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Star, ChevronUp, ChevronDown, ChevronLeft, ChevronRight, ArrowUpDown, X, SearchX } from 'lucide-react';
import { formatCurrency, formatPercent, getChangeBadge } from '../utils/formatters';
import SkeletonLoader from './SkeletonLoader';

const COLUMNS = [
    { key: 'market_cap_rank', label: '#', sortable: true, className: 'w-12' },
    { key: 'name', label: 'Coin', sortable: true, className: 'min-w-[180px]' },
    { key: 'current_price', label: 'Price', sortable: true, className: 'w-28' },
    { key: 'price_change_percentage_24h', label: '24h %', sortable: true, className: 'w-24' },
    { key: 'price_change_percentage_7d_in_currency', label: '7d %', sortable: true, className: 'w-24 hidden md:table-cell' },
    { key: 'market_cap', label: 'Market Cap', sortable: true, className: 'w-32 hidden lg:table-cell' },
    { key: 'total_volume', label: 'Volume (24h)', sortable: true, className: 'w-32 hidden lg:table-cell' },
    { key: 'sparkline', label: 'Last 7 Days', sortable: false, className: 'w-28 hidden xl:table-cell' },
];

function MiniSparkline({ data, positive }) {
    if (!data || data.length === 0) return null;
    const filtered = data.filter(v => v != null);
    if (filtered.length < 2) return null;
    const min = Math.min(...filtered);
    const max = Math.max(...filtered);
    const range = max - min || 1;
    const w = 100;
    const h = 32;
    const step = w / (filtered.length - 1);
    const points = filtered.map((v, i) => `${i * step},${h - ((v - min) / range) * h}`).join(' ');

    return (
        <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-8">
            <polyline
                points={points}
                fill="none"
                stroke={positive ? '#10b981' : '#ef4444'}
                strokeWidth="1.5"
            />
        </svg>
    );
}

export default function CryptoTable({ coins, loading, watchlist = [], onToggleWatchlist, perPage = 20 }) {
    const [sortKey, setSortKey] = useState('market_cap_rank');
    const [sortDir, setSortDir] = useState('asc');
    const [page, setPage] = useState(1);
    const [filter, setFilter] = useState('');
    const navigate = useNavigate();

    const handleSort = (key) => {
        if (sortKey === key) {
            setSortDir(d => d === 'asc' ? 'desc' : 'asc');
        } else {
            setSortKey(key);
            setSortDir('asc');
        }
    };

    const filtered = useMemo(() => {
        if (!coins || !Array.isArray(coins)) return [];
        let result = [...coins];
        if (filter.trim()) {
            const q = filter.trim().toLowerCase();
            result = result.filter(c =>
                (c.name && c.name.toLowerCase().includes(q)) ||
                (c.symbol && c.symbol.toLowerCase().includes(q)) ||
                (c.market_cap_rank && c.market_cap_rank.toString().includes(q))
            );
        }
        result.sort((a, b) => {
            let aVal = a[sortKey];
            let bVal = b[sortKey];
            if (aVal == null) aVal = 0;
            if (bVal == null) bVal = 0;
            if (typeof aVal === 'string') {
                return sortDir === 'asc' ? aVal.localeCompare(bVal) : bVal.localeCompare(aVal);
            }
            return sortDir === 'asc' ? aVal - bVal : bVal - aVal;
        });
        return result;
    }, [coins, filter, sortKey, sortDir]);

    const totalPages = Math.ceil(filtered.length / perPage);
    const safeCurrentPage = Math.min(page, totalPages || 1);
    const paginated = filtered.slice((safeCurrentPage - 1) * perPage, safeCurrentPage * perPage);

    // Reset page when it goes out of bounds
    if (page !== safeCurrentPage && safeCurrentPage > 0) {
        setPage(safeCurrentPage);
    }

    if (loading) return <SkeletonLoader type="table" count={10} />;

    return (
        <div className="glass-card overflow-hidden animate-fadeIn">
            {/* Filter bar */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-border">
                <h2 className="text-base font-semibold text-text-primary">Cryptocurrency Prices</h2>
                <div className="relative">
                    <input
                        id="crypto-table-filter"
                        type="text"
                        placeholder="Filter by name, symbol..."
                        value={filter}
                        onChange={e => { setFilter(e.target.value); setPage(1); }}
                        className="px-3 py-1.5 pr-8 rounded-lg bg-surface-alt border border-border text-sm text-text-primary placeholder-text-muted focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary w-52 transition-all"
                    />
                    {filter && (
                        <button
                            onClick={() => { setFilter(''); setPage(1); }}
                            className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 rounded-md hover:bg-surface-hover text-text-muted hover:text-text-primary transition-colors"
                            aria-label="Clear filter"
                        >
                            <X className="w-3.5 h-3.5" />
                        </button>
                    )}
                </div>
            </div>

            {/* Empty state when filter has no results */}
            {filtered.length === 0 && filter.trim() ? (
                <div className="px-5 py-16 text-center">
                    <SearchX className="w-10 h-10 text-text-muted mx-auto mb-3" />
                    <h3 className="text-base font-semibold text-text-primary mb-1">No coins found</h3>
                    <p className="text-sm text-text-secondary mb-4">
                        No results match "<span className="font-medium text-text-primary">{filter}</span>"
                    </p>
                    <button
                        onClick={() => { setFilter(''); setPage(1); }}
                        className="btn-primary text-xs !py-1.5 !px-4"
                    >
                        Clear Filter
                    </button>
                </div>
            ) : (
                <>
                    {/* Table */}
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="border-b border-border">
                                    <th className="px-3 py-3 w-10"></th>
                                    {COLUMNS.map(col => (
                                        <th
                                            key={col.key}
                                            onClick={col.sortable ? () => handleSort(col.key) : undefined}
                                            className={`px-3 py-3 text-left font-medium text-text-secondary ${col.className} ${col.sortable ? 'cursor-pointer hover:text-text-primary select-none' : ''}`}
                                        >
                                            <span className="flex items-center gap-1">
                                                {col.label}
                                                {col.sortable && sortKey === col.key && (
                                                    sortDir === 'asc' ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />
                                                )}
                                                {col.sortable && sortKey !== col.key && <ArrowUpDown className="w-3 h-3 opacity-30" />}
                                            </span>
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody>
                                {paginated.map(coin => {
                                    const isWatchlisted = watchlist.includes(coin.id);
                                    const change24h = coin.price_change_percentage_24h;
                                    const change7d = coin.price_change_percentage_7d_in_currency;
                                    const sparkData = coin.sparkline_in_7d?.price;

                                    return (
                                        <tr
                                            key={coin.id}
                                            className="border-b border-border/50 hover:bg-surface-hover/50 transition-colors cursor-pointer"
                                            onClick={() => navigate(`/coin/${coin.id}`)}
                                        >
                                            <td className="px-3 py-3">
                                                <button
                                                    onClick={(e) => { e.stopPropagation(); onToggleWatchlist?.(coin.id); }}
                                                    className="p-1 hover:scale-110 transition-transform"
                                                >
                                                    <Star className={`w-4 h-4 ${isWatchlisted ? 'fill-warning text-warning' : 'text-text-muted'}`} />
                                                </button>
                                            </td>
                                            <td className="px-3 py-3 text-text-muted font-medium">{coin.market_cap_rank}</td>
                                            <td className="px-3 py-3">
                                                <div className="flex items-center gap-3">
                                                    <img src={coin.image} alt={coin.name} className="w-7 h-7 rounded-full" loading="lazy" />
                                                    <div>
                                                        <div className="font-semibold text-text-primary">{coin.name}</div>
                                                        <div className="text-xs text-text-muted uppercase">{coin.symbol}</div>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-3 py-3 font-semibold text-text-primary">{formatCurrency(coin.current_price)}</td>
                                            <td className="px-3 py-3">
                                                <span className={getChangeBadge(change24h)}>{formatPercent(change24h)}</span>
                                            </td>
                                            <td className="px-3 py-3 hidden md:table-cell">
                                                <span className={getChangeBadge(change7d)}>{formatPercent(change7d)}</span>
                                            </td>
                                            <td className="px-3 py-3 hidden lg:table-cell text-text-primary">{formatCurrency(coin.market_cap)}</td>
                                            <td className="px-3 py-3 hidden lg:table-cell text-text-secondary">{formatCurrency(coin.total_volume)}</td>
                                            <td className="px-3 py-3 hidden xl:table-cell">
                                                <MiniSparkline data={sparkData} positive={change7d >= 0} />
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>

                    {/* Pagination */}
                    {totalPages > 1 && (
                        <div className="flex items-center justify-between px-5 py-4 border-t border-border">
                            <span className="text-sm text-text-secondary">
                                Showing {(safeCurrentPage - 1) * perPage + 1}–{Math.min(safeCurrentPage * perPage, filtered.length)} of {filtered.length}
                            </span>
                            <div className="flex items-center gap-1">
                                <button
                                    onClick={() => setPage(p => Math.max(1, p - 1))}
                                    disabled={safeCurrentPage === 1}
                                    className="p-2 rounded-lg hover:bg-surface-hover disabled:opacity-30 text-text-secondary transition-colors"
                                >
                                    <ChevronLeft className="w-4 h-4" />
                                </button>
                                {Array.from({ length: Math.min(totalPages, 5) }).map((_, i) => {
                                    let pageNum;
                                    if (totalPages <= 5) {
                                        pageNum = i + 1;
                                    } else if (safeCurrentPage <= 3) {
                                        pageNum = i + 1;
                                    } else if (safeCurrentPage >= totalPages - 2) {
                                        pageNum = totalPages - 4 + i;
                                    } else {
                                        pageNum = safeCurrentPage - 2 + i;
                                    }
                                    return (
                                        <button
                                            key={pageNum}
                                            onClick={() => setPage(pageNum)}
                                            className={`w-8 h-8 rounded-lg text-sm font-medium transition-colors ${safeCurrentPage === pageNum
                                                    ? 'bg-primary text-white'
                                                    : 'text-text-secondary hover:bg-surface-hover'
                                                }`}
                                        >
                                            {pageNum}
                                        </button>
                                    );
                                })}
                                <button
                                    onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                                    disabled={safeCurrentPage === totalPages}
                                    className="p-2 rounded-lg hover:bg-surface-hover disabled:opacity-30 text-text-secondary transition-colors"
                                >
                                    <ChevronRight className="w-4 h-4" />
                                </button>
                            </div>
                        </div>
                    )}
                </>
            )}
        </div>
    );
}
