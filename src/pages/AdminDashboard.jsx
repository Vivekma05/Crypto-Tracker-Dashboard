import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Shield, Users, Activity, TrendingUp, Star, Briefcase,
    Trash2, ChevronUp, ChevronDown, Search, RefreshCw,
    Clock, UserCheck, UserX, Crown, BarChart3,
    Settings, Bell, Eye
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../services/supabaseClient';
import { getGlobalData } from '../services/coingeckoAPI';
import { formatCurrency, formatPercent } from '../utils/formatters';

function StatCard({ icon: Icon, label, value, change, gradient, delay }) {
    return (
        <div className="glass-card p-5 animate-fadeIn" style={{ animationDelay: `${delay}ms` }}>
            <div className="flex items-center justify-between mb-3">
                <span className="text-sm font-medium text-text-secondary">{label}</span>
                <div className={`w-9 h-9 rounded-xl bg-gradient-to-br ${gradient} flex items-center justify-center`}>
                    <Icon className="w-4 h-4 text-white" />
                </div>
            </div>
            <div className="text-2xl font-bold text-text-primary">{value}</div>
            {change && (
                <div className={`text-xs font-medium mt-1 ${change.startsWith('+') ? 'text-success' : 'text-text-muted'}`}>
                    {change}
                </div>
            )}
        </div>
    );
}

export default function AdminDashboard() {
    const { users, user: currentUser, updateUserRole, deleteUser, getActivityLog, refreshUsers } = useAuth();
    const [searchQuery, setSearchQuery] = useState('');
    const [sortKey, setSortKey] = useState('createdAt');
    const [sortDir, setSortDir] = useState('desc');
    const [globalData, setGlobalData] = useState(null);
    const [activityLog, setActivityLog] = useState([]);
    const [activeTab, setActiveTab] = useState('overview');
    const [watchlistCount, setWatchlistCount] = useState(0);
    const [portfolioCount, setPortfolioCount] = useState(0);
    const [allPortfolios, setAllPortfolios] = useState([]);
    const [allWatchlists, setAllWatchlists] = useState([]);
    const navigate = useNavigate();

    useEffect(() => {
        getGlobalData().then(setGlobalData).catch(() => {});
        getActivityLog().then(setActivityLog);
        refreshUsers();
        fetchCounts();
        fetchAllPortfolios();
        fetchAllWatchlists();
    }, [getActivityLog, refreshUsers]);

    const fetchCounts = async () => {
        const { count: wlCount } = await supabase.from('watchlists').select('*', { count: 'exact', head: true });
        setWatchlistCount(wlCount || 0);
        const { count: pfCount } = await supabase.from('portfolio_holdings').select('*', { count: 'exact', head: true });
        setPortfolioCount(pfCount || 0);
    };

    const fetchAllPortfolios = async () => {
        const { data, error } = await supabase
            .from('portfolio_holdings')
            .select('*, profiles(name, email)')
            .order('added_at', { ascending: false });
        if (!error && data) setAllPortfolios(data);
    };

    const fetchAllWatchlists = async () => {
        const { data, error } = await supabase
            .from('watchlists')
            .select('*, profiles(name, email)')
            .order('added_at', { ascending: false });
        if (!error && data) setAllWatchlists(data);
    };

    const totalUsers = users.length;
    const adminCount = users.filter(u => u.role === 'admin').length;
    const recentUsers = users.filter(u => {
        const createdAt = typeof u.createdAt === 'string' ? new Date(u.createdAt).getTime() : u.createdAt;
        return Date.now() - createdAt < 7 * 24 * 60 * 60 * 1000;
    }).length;

    const filteredUsers = useMemo(() => {
        let result = [...users];
        if (searchQuery) {
            const q = searchQuery.toLowerCase();
            result = result.filter(u =>
                u.name.toLowerCase().includes(q) ||
                u.email.toLowerCase().includes(q) ||
                u.role.toLowerCase().includes(q)
            );
        }
        result.sort((a, b) => {
            let aVal = a[sortKey], bVal = b[sortKey];
            if (typeof aVal === 'string') return sortDir === 'asc' ? aVal.localeCompare(bVal) : bVal.localeCompare(aVal);
            return sortDir === 'asc' ? (aVal || 0) - (bVal || 0) : (bVal || 0) - (aVal || 0);
        });
        return result;
    }, [users, searchQuery, sortKey, sortDir]);

    // Group portfolios by user
    const portfoliosByUser = useMemo(() => {
        const grouped = {};
        allPortfolios.forEach(p => {
            const uid = p.user_id;
            if (!grouped[uid]) grouped[uid] = { name: p.profiles?.name || 'Unknown', email: p.profiles?.email || 'N/A', holdings: [] };
            grouped[uid].holdings.push(p);
        });
        return grouped;
    }, [allPortfolios]);

    // Group watchlists by user
    const watchlistsByUser = useMemo(() => {
        const grouped = {};
        allWatchlists.forEach(w => {
            const uid = w.user_id;
            if (!grouped[uid]) grouped[uid] = { name: w.profiles?.name || 'Unknown', email: w.profiles?.email || 'N/A', coins: [] };
            grouped[uid].coins.push(w.coin_id);
        });
        return grouped;
    }, [allWatchlists]);

    const handleSort = (key) => {
        if (sortKey === key) setSortDir(d => d === 'asc' ? 'desc' : 'asc');
        else { setSortKey(key); setSortDir('asc'); }
    };
    const handleDeleteUser = async (userId) => { if (userId !== currentUser.id) await deleteUser(userId); };
    const handleToggleRole = async (userId) => {
        if (userId === currentUser.id) return;
        const t = users.find(u => u.id === userId);
        if (t) await updateUserRole(userId, t.role === 'admin' ? 'user' : 'admin');
    };
    const handleRefresh = async () => {
        await refreshUsers();
        const log = await getActivityLog();
        setActivityLog(log);
        await fetchCounts();
        await fetchAllPortfolios();
        await fetchAllWatchlists();
    };
    const formatTimeAgo = (ts) => {
        const diff = Date.now() - ts;
        const m = Math.floor(diff / 60000), h = Math.floor(diff / 3600000), d = Math.floor(diff / 86400000);
        if (m < 1) return 'Just now'; if (m < 60) return `${m}m ago`; if (h < 24) return `${h}h ago`; return `${d}d ago`;
    };

    const tabs = [
        { id: 'overview', label: 'Overview', icon: BarChart3 },
        { id: 'users', label: 'Users', icon: Users },
        { id: 'portfolios', label: 'Portfolios', icon: Briefcase },
        { id: 'activity', label: 'Activity', icon: Activity },
        { id: 'settings', label: 'Settings', icon: Settings },
    ];

    return (
        <div className="page-container py-6 space-y-6 animate-fadeIn">
            {/* Header */}
            <div className="flex items-center justify-between flex-wrap gap-4">
                <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-primary via-accent to-indigo-600 flex items-center justify-center shadow-lg shadow-primary/20">
                        <Shield className="w-6 h-6 text-white" />
                    </div>
                    <div>
                        <h1 className="text-2xl font-bold text-text-primary">Admin Dashboard</h1>
                        <p className="text-sm text-text-secondary">Manage users, monitor activity & portfolios</p>
                    </div>
                </div>
                <button onClick={handleRefresh} className="flex items-center gap-2 px-4 py-2 rounded-xl bg-surface-alt hover:bg-surface-hover border border-border text-sm text-text-secondary transition-colors">
                    <RefreshCw className="w-4 h-4" /> Refresh
                </button>
            </div>

            {/* Tabs */}
            <div className="flex gap-1 p-1 rounded-xl bg-surface-alt border border-border w-fit flex-wrap">
                {tabs.map(tab => (
                    <button key={tab.id} onClick={() => setActiveTab(tab.id)}
                        className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${activeTab === tab.id ? 'bg-primary text-white shadow-sm' : 'text-text-secondary hover:text-text-primary hover:bg-surface-hover'}`}>
                        <tab.icon className="w-4 h-4" /> {tab.label}
                    </button>
                ))}
            </div>

            {/* Overview Tab */}
            {activeTab === 'overview' && (
                <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        <StatCard icon={Users} label="Total Users" value={totalUsers} change={`+${recentUsers} this week`} gradient="from-indigo-500 to-purple-600" delay={0} />
                        <StatCard icon={Crown} label="Admin Users" value={adminCount} gradient="from-amber-500 to-orange-600" delay={80} />
                        <StatCard icon={Star} label="Watchlist Items" value={watchlistCount} gradient="from-cyan-500 to-blue-600" delay={160} />
                        <StatCard icon={Briefcase} label="Portfolio Assets" value={portfolioCount} gradient="from-emerald-500 to-teal-600" delay={240} />
                    </div>
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        <div className="glass-card p-6">
                            <h3 className="text-base font-semibold text-text-primary mb-4 flex items-center gap-2"><TrendingUp className="w-5 h-5 text-primary" /> Market Health</h3>
                            {globalData ? (
                                <div className="space-y-4">
                                    {[
                                        ['Total Market Cap', formatCurrency(globalData.total_market_cap?.usd)],
                                        ['24h Volume', formatCurrency(globalData.total_volume?.usd)],
                                        ['BTC Dominance', `${(globalData.market_cap_percentage?.btc || 0).toFixed(1)}%`],
                                        ['Active Cryptos', (globalData.active_cryptocurrencies || 0).toLocaleString()],
                                    ].map(([label, value]) => (
                                        <div key={label} className="flex items-center justify-between py-3 px-4 rounded-xl bg-surface-alt/50">
                                            <span className="text-sm text-text-secondary">{label}</span>
                                            <span className="text-sm font-semibold text-text-primary">{value}</span>
                                        </div>
                                    ))}
                                </div>
                            ) : <div className="text-sm text-text-muted text-center py-8">Unable to load market data</div>}
                        </div>
                        <div className="glass-card p-6">
                            <h3 className="text-base font-semibold text-text-primary mb-4 flex items-center gap-2"><Activity className="w-5 h-5 text-accent" /> Recent Activity</h3>
                            <div className="space-y-1 max-h-[320px] overflow-y-auto pr-1">
                                {activityLog.length === 0 ? <div className="text-sm text-text-muted text-center py-8">No activity yet</div> :
                                    activityLog.slice(0, 10).map(e => (
                                        <div key={e.id} className="flex items-center gap-3 py-2.5 px-3 rounded-lg hover:bg-surface-hover/50 transition-colors">
                                            <div className="w-2 h-2 rounded-full bg-primary shrink-0"></div>
                                            <div className="flex-1 min-w-0">
                                                <div className="text-sm text-text-primary truncate">{e.action}</div>
                                                <div className="text-xs text-text-muted">{e.userEmail}</div>
                                            </div>
                                            <span className="text-xs text-text-muted shrink-0">{formatTimeAgo(e.timestamp)}</span>
                                        </div>
                                    ))}
                            </div>
                        </div>
                    </div>
                </>
            )}

            {/* Users Tab */}
            {activeTab === 'users' && (
                <div className="glass-card overflow-hidden">
                    <div className="flex items-center justify-between px-5 py-4 border-b border-border flex-wrap gap-3">
                        <h3 className="text-base font-semibold text-text-primary">User Management</h3>
                        <div className="relative">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
                            <input id="admin-user-search" type="text" placeholder="Search users..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
                                className="pl-10 pr-4 py-2 rounded-xl bg-surface-alt border border-border text-sm text-text-primary placeholder-text-muted focus:outline-none focus:ring-2 focus:ring-primary/30 w-56" />
                        </div>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="border-b border-border">
                                    {[{ key: 'name', label: 'User' }, { key: 'email', label: 'Email' }, { key: 'role', label: 'Role' }, { key: 'createdAt', label: 'Joined' }].map(col => (
                                        <th key={col.key} onClick={() => handleSort(col.key)} className="px-5 py-3 text-left font-medium text-text-secondary cursor-pointer hover:text-text-primary select-none">
                                            <span className="flex items-center gap-1">{col.label}
                                                {sortKey === col.key && (sortDir === 'asc' ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />)}
                                            </span>
                                        </th>
                                    ))}
                                    <th className="px-5 py-3 text-right font-medium text-text-secondary">Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredUsers.length === 0 ? (
                                    <tr><td colSpan={5} className="px-5 py-12 text-center text-text-muted">No users found</td></tr>
                                ) : filteredUsers.map(u => (
                                    <tr key={u.id} className="border-b border-border/50 hover:bg-surface-hover/50 transition-colors">
                                        <td className="px-5 py-4">
                                            <div className="flex items-center gap-3">
                                                <div className={`w-9 h-9 rounded-xl flex items-center justify-center text-sm font-bold text-white ${u.role === 'admin' ? 'bg-gradient-to-br from-amber-500 to-orange-600' : 'bg-gradient-to-br from-primary to-accent'}`}>
                                                    {u.name.charAt(0).toUpperCase()}
                                                </div>
                                                <div>
                                                    <div className="font-semibold text-text-primary">{u.name}</div>
                                                    {u.id === currentUser.id && <span className="text-xs text-primary font-medium">You</span>}
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-5 py-4 text-text-secondary">{u.email}</td>
                                        <td className="px-5 py-4">
                                            <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold ${u.role === 'admin' ? 'bg-amber-500/10 text-amber-500 border border-amber-500/20' : 'bg-primary/10 text-primary border border-primary/20'}`}>
                                                {u.role === 'admin' ? <Crown className="w-3 h-3" /> : <Users className="w-3 h-3" />}
                                                {u.role.charAt(0).toUpperCase() + u.role.slice(1)}
                                            </span>
                                        </td>
                                        <td className="px-5 py-4 text-text-muted">{new Date(u.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</td>
                                        <td className="px-5 py-4">
                                            <div className="flex items-center justify-end gap-1">
                                                {u.id !== currentUser.id && (
                                                    <>
                                                        <button onClick={() => handleToggleRole(u.id)} className="p-2 rounded-lg hover:bg-surface-hover transition-colors text-text-muted hover:text-primary" title={u.role === 'admin' ? 'Remove admin' : 'Make admin'}>
                                                            {u.role === 'admin' ? <UserX className="w-4 h-4" /> : <UserCheck className="w-4 h-4" />}
                                                        </button>
                                                        <button onClick={() => handleDeleteUser(u.id)} className="p-2 rounded-lg hover:bg-danger/10 transition-colors text-text-muted hover:text-danger" title="Delete user">
                                                            <Trash2 className="w-4 h-4" />
                                                        </button>
                                                    </>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                    <div className="px-5 py-3 border-t border-border text-sm text-text-muted">{filteredUsers.length} user{filteredUsers.length !== 1 ? 's' : ''} total</div>
                </div>
            )}

            {/* Portfolios Tab - Shows all users' portfolios */}
            {activeTab === 'portfolios' && (
                <div className="space-y-6">
                    {Object.keys(portfoliosByUser).length === 0 ? (
                        <div className="glass-card p-12 text-center">
                            <Briefcase className="w-10 h-10 text-text-muted mx-auto mb-3" />
                            <p className="text-sm text-text-secondary">No portfolio data from any user yet</p>
                        </div>
                    ) : Object.entries(portfoliosByUser).map(([userId, userData]) => (
                        <div key={userId} className="glass-card overflow-hidden">
                            <div className="px-5 py-4 border-b border-border flex items-center gap-3">
                                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-primary to-accent flex items-center justify-center text-sm font-bold text-white">
                                    {userData.name.charAt(0).toUpperCase()}
                                </div>
                                <div>
                                    <div className="font-semibold text-text-primary">{userData.name}</div>
                                    <div className="text-xs text-text-muted">{userData.email} · {userData.holdings.length} assets</div>
                                </div>
                            </div>
                            <div className="divide-y divide-border/50">
                                {userData.holdings.map(h => (
                                    <div key={h.id} className="flex items-center gap-4 px-5 py-3">
                                        {h.coin_image && <img src={h.coin_image} alt="" className="w-7 h-7 rounded-full" />}
                                        <div className="flex-1 min-w-0">
                                            <div className="font-semibold text-text-primary text-sm">{h.coin_name || h.coin_id}</div>
                                            <div className="text-xs text-text-muted uppercase">{h.coin_symbol}</div>
                                        </div>
                                        <div className="text-right">
                                            <div className="text-sm font-medium text-text-primary">{Number(h.quantity)} units</div>
                                            <div className="text-xs text-text-muted">Buy: ${Number(h.buy_price).toLocaleString()}</div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    ))}

                    {/* Watchlists section */}
                    <h3 className="text-lg font-bold text-text-primary flex items-center gap-2 pt-4"><Star className="w-5 h-5 text-warning" /> All Users' Watchlists</h3>
                    {Object.keys(watchlistsByUser).length === 0 ? (
                        <div className="glass-card p-12 text-center">
                            <Star className="w-10 h-10 text-text-muted mx-auto mb-3" />
                            <p className="text-sm text-text-secondary">No watchlist data from any user yet</p>
                        </div>
                    ) : Object.entries(watchlistsByUser).map(([userId, userData]) => (
                        <div key={userId} className="glass-card p-5">
                            <div className="flex items-center gap-3 mb-3">
                                <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-warning to-orange-500 flex items-center justify-center text-xs font-bold text-white">
                                    {userData.name.charAt(0).toUpperCase()}
                                </div>
                                <div>
                                    <div className="font-semibold text-text-primary text-sm">{userData.name}</div>
                                    <div className="text-xs text-text-muted">{userData.email}</div>
                                </div>
                            </div>
                            <div className="flex flex-wrap gap-2">
                                {userData.coins.map(coinId => (
                                    <span key={coinId} className="px-3 py-1 rounded-lg bg-surface-alt border border-border text-xs font-medium text-text-primary">{coinId}</span>
                                ))}
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* Activity Tab */}
            {activeTab === 'activity' && (
                <div className="glass-card p-6">
                    <div className="flex items-center justify-between mb-5">
                        <h3 className="text-base font-semibold text-text-primary flex items-center gap-2"><Clock className="w-5 h-5 text-accent" /> Activity Log</h3>
                        <span className="text-xs text-text-muted">{activityLog.length} entries</span>
                    </div>
                    <div className="space-y-1">
                        {activityLog.length === 0 ? (
                            <div className="text-center py-12"><Activity className="w-10 h-10 text-text-muted mx-auto mb-3" /><p className="text-sm text-text-secondary">No activity yet</p></div>
                        ) : activityLog.map(e => (
                            <div key={e.id} className="flex items-center gap-4 py-3 px-4 rounded-xl hover:bg-surface-hover/50 transition-colors">
                                <div className={`w-2.5 h-2.5 rounded-full shrink-0 ${e.action.includes('logged in') ? 'bg-success' : e.action.includes('logged out') ? 'bg-warning' : e.action.includes('registered') ? 'bg-primary' : e.action.includes('deleted') ? 'bg-danger' : 'bg-accent'}`}></div>
                                <div className="flex-1 min-w-0">
                                    <div className="text-sm font-medium text-text-primary">{e.action}</div>
                                    <div className="text-xs text-text-muted">{e.userEmail}</div>
                                </div>
                                <div className="text-right shrink-0">
                                    <div className="text-xs text-text-muted">{formatTimeAgo(e.timestamp)}</div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Settings Tab */}
            {activeTab === 'settings' && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <div className="glass-card p-6">
                        <h3 className="text-base font-semibold text-text-primary mb-4 flex items-center gap-2"><Settings className="w-5 h-5 text-text-secondary" /> Application Info</h3>
                        <div className="space-y-3">
                            {[['App Version', '2.0.0'], ['API', 'CoinGecko'], ['Database', 'Supabase (PostgreSQL)'], ['Auth', 'Supabase Auth'], ['Framework', 'React + Vite']].map(([l, v], i) => (
                                <div key={i} className="flex items-center justify-between py-3 px-4 rounded-xl bg-surface-alt/50">
                                    <span className="text-sm text-text-secondary">{l}</span>
                                    <span className="text-sm font-medium text-text-primary">{v}</span>
                                </div>
                            ))}
                        </div>
                    </div>
                    <div className="glass-card p-6">
                        <h3 className="text-base font-semibold text-text-primary mb-4 flex items-center gap-2"><Bell className="w-5 h-5 text-warning" /> Data Management</h3>
                        <div className="space-y-4">
                            <div className="p-4 rounded-xl bg-surface-alt/50 border border-border">
                                <div className="text-sm font-medium text-text-primary mb-1">Database Info</div>
                                <div className="text-xs text-text-muted">{totalUsers} users · {watchlistCount} watchlist items · {portfolioCount} holdings</div>
                            </div>
                            <button onClick={async () => { await supabase.from('activity_log').delete().neq('id', 0); setActivityLog([]); }}
                                className="flex items-center justify-center gap-2 w-full px-4 py-2.5 rounded-xl bg-warning/10 text-warning border border-warning/20 text-sm font-medium hover:bg-warning/20 transition-colors">
                                <Trash2 className="w-4 h-4" /> Clear Activity Log
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
