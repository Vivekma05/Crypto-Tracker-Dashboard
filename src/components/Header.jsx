import { useState, useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Search, Sun, Moon, TrendingUp, Menu, X, Star, Briefcase, LayoutDashboard, Shield, LogOut, ChevronDown, User, Loader2 } from 'lucide-react';
import { useDebounce } from '../hooks/useDebounce';
import { searchCoins, getMarketData } from '../services/coingeckoAPI';
import { useAuth } from '../context/AuthContext';

export default function Header({ darkMode, setDarkMode }) {
    const [query, setQuery] = useState('');
    const [results, setResults] = useState([]);
    const [showResults, setShowResults] = useState(false);
    const [searchLoading, setSearchLoading] = useState(false);
    const [searchError, setSearchError] = useState(false);
    const [mobileMenu, setMobileMenu] = useState(false);
    const [showUserMenu, setShowUserMenu] = useState(false);
    const [cachedCoins, setCachedCoins] = useState([]);
    const debouncedQuery = useDebounce(query, 300);
    const location = useLocation();
    const navigate = useNavigate();
    const userMenuRef = useRef(null);
    const searchRef = useRef(null);
    const { user, isAdmin, logout } = useAuth();

    // Load coins for local fallback search
    useEffect(() => {
        getMarketData(1, 100)
            .then(data => setCachedCoins(data || []))
            .catch(() => {});
    }, []);

    useEffect(() => {
        if (debouncedQuery.length >= 2) {
            setSearchLoading(true);
            setSearchError(false);

            // Try API search first
            searchCoins(debouncedQuery)
                .then(r => {
                    if (r && r.length > 0) {
                        setResults(r.slice(0, 8));
                    } else {
                        // Fallback to local search
                        const localResults = localSearch(debouncedQuery);
                        setResults(localResults);
                    }
                    setShowResults(true);
                })
                .catch(() => {
                    // Fallback to local search on API failure
                    const localResults = localSearch(debouncedQuery);
                    setResults(localResults);
                    setShowResults(true);
                    if (localResults.length === 0) setSearchError(true);
                })
                .finally(() => setSearchLoading(false));
        } else {
            setResults([]);
            setShowResults(false);
            setSearchLoading(false);
            setSearchError(false);
        }
    }, [debouncedQuery]);

    // Local search through cached coins
    const localSearch = (q) => {
        const query = q.toLowerCase();
        return cachedCoins
            .filter(c =>
                c.name.toLowerCase().includes(query) ||
                c.symbol.toLowerCase().includes(query)
            )
            .slice(0, 8)
            .map(c => ({
                id: c.id,
                name: c.name,
                symbol: c.symbol,
                thumb: c.image,
                market_cap_rank: c.market_cap_rank,
            }));
    };

    // Close user menu on outside click
    useEffect(() => {
        const handleClickOutside = (e) => {
            if (userMenuRef.current && !userMenuRef.current.contains(e.target)) {
                setShowUserMenu(false);
            }
            if (searchRef.current && !searchRef.current.contains(e.target)) {
                setShowResults(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const handleLogout = async () => {
        await logout();
        navigate('/login');
    };

    const handleSearchSelect = (coinId) => {
        navigate(`/coin/${coinId}`);
        setQuery('');
        setResults([]);
        setShowResults(false);
    };

    const navLinks = [
        { to: '/', label: 'Dashboard', icon: LayoutDashboard },
        { to: '/watchlist', label: 'Watchlist', icon: Star },
        { to: '/portfolio', label: 'Portfolio', icon: Briefcase },
        ...(isAdmin ? [{ to: '/admin', label: 'Admin', icon: Shield }] : []),
    ];

    return (
        <header className="sticky top-0 z-50 border-b border-border bg-surface/80 backdrop-blur-xl">
            <div className="page-container">
                <div className="flex items-center justify-between h-16 gap-4">
                    {/* Logo */}
                    <Link to="/" className="flex items-center gap-2 shrink-0">
                        <img src="/logo.jpeg" alt="CryptoTrack" className="h-10 w-auto" />
                        <span className="text-xl font-bold bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent hidden sm:block">
                            CryptoTrack
                        </span>
                    </Link>

                    {/* Desktop Nav */}
                    <nav className="hidden md:flex items-center gap-1">
                        {navLinks.map(({ to, label, icon: Icon }) => (
                            <Link
                                key={to}
                                to={to}
                                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${location.pathname === to
                                    ? 'bg-primary/10 text-primary'
                                    : 'text-text-secondary hover:text-text-primary hover:bg-surface-hover'
                                    }`}
                            >
                                <Icon className="w-4 h-4" />
                                {label}
                            </Link>
                        ))}
                    </nav>

                    {/* Search */}
                    <div className="relative flex-1 max-w-md" ref={searchRef}>
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
                        <input
                            id="header-search"
                            type="text"
                            placeholder="Search coins..."
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            onFocus={() => {
                                if (query.length >= 2) {
                                    if (results.length > 0) setShowResults(true);
                                    else {
                                        // Re-trigger search on focus
                                        const localResults = localSearch(query);
                                        if (localResults.length > 0) {
                                            setResults(localResults);
                                            setShowResults(true);
                                        }
                                    }
                                }
                            }}
                            className="w-full pl-10 pr-10 py-2 rounded-xl bg-surface-alt border border-border text-sm text-text-primary placeholder-text-muted focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-all"
                        />
                        {/* Loading indicator / Clear button */}
                        {searchLoading ? (
                            <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted animate-spin" />
                        ) : query && (
                            <button
                                onClick={() => { setQuery(''); setResults([]); setShowResults(false); }}
                                className="absolute right-3 top-1/2 -translate-y-1/2 p-0.5 rounded text-text-muted hover:text-text-primary transition-colors"
                            >
                                <X className="w-3.5 h-3.5" />
                            </button>
                        )}

                        {/* Search Results Dropdown */}
                        {showResults && query.length >= 2 && (
                            <div className="absolute top-full mt-2 w-full bg-surface border border-border rounded-xl shadow-xl overflow-hidden z-50 animate-fadeIn">
                                {results.length > 0 ? (
                                    results.map(coin => (
                                        <button
                                            key={coin.id}
                                            onMouseDown={(e) => {
                                                e.preventDefault();
                                                e.stopPropagation();
                                                handleSearchSelect(coin.id);
                                            }}
                                            className="w-full flex items-center gap-3 px-4 py-3 hover:bg-surface-hover transition-colors text-left cursor-pointer"
                                        >
                                            {coin.thumb && <img src={coin.thumb} alt="" className="w-6 h-6 rounded-full" />}
                                            <div>
                                                <div className="text-sm font-medium text-text-primary">{coin.name}</div>
                                                <div className="text-xs text-text-muted uppercase">{coin.symbol}</div>
                                            </div>
                                            {coin.market_cap_rank && (
                                                <span className="ml-auto text-xs text-text-muted">#{coin.market_cap_rank}</span>
                                            )}
                                        </button>
                                    ))
                                ) : searchError ? (
                                    <div className="px-4 py-6 text-center">
                                        <p className="text-sm text-text-muted">No results found for "{query}"</p>
                                    </div>
                                ) : (
                                    <div className="px-4 py-6 text-center">
                                        <p className="text-sm text-text-muted">No coins found</p>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>

                    {/* Theme Toggle */}
                    <button
                        onClick={() => setDarkMode(!darkMode)}
                        className="p-2 rounded-xl hover:bg-surface-hover transition-colors text-text-secondary"
                        aria-label="Toggle theme"
                    >
                        {darkMode ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
                    </button>

                    {/* User Profile Dropdown */}
                    {user && (
                        <div className="relative" ref={userMenuRef}>
                            <button
                                onClick={() => setShowUserMenu(!showUserMenu)}
                                className="flex items-center gap-2 p-1.5 pr-3 rounded-xl hover:bg-surface-hover transition-colors"
                            >
                                <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold text-white ${isAdmin
                                    ? 'bg-gradient-to-br from-amber-500 to-orange-600'
                                    : 'bg-gradient-to-br from-primary to-accent'
                                    }`}>
                                    {user.name.charAt(0).toUpperCase()}
                                </div>
                                <span className="text-sm font-medium text-text-primary hidden lg:block max-w-[100px] truncate">
                                    {user.name}
                                </span>
                                <ChevronDown className={`w-3.5 h-3.5 text-text-muted transition-transform ${showUserMenu ? 'rotate-180' : ''}`} />
                            </button>

                            {showUserMenu && (
                                <div className="absolute right-0 top-full mt-2 w-64 bg-surface border border-border rounded-xl shadow-xl overflow-hidden z-50 animate-fadeIn">
                                    {/* User info */}
                                    <div className="px-4 py-3 border-b border-border">
                                        <div className="flex items-center gap-3">
                                            <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-sm font-bold text-white ${isAdmin
                                                ? 'bg-gradient-to-br from-amber-500 to-orange-600'
                                                : 'bg-gradient-to-br from-primary to-accent'
                                                }`}>
                                                {user.name.charAt(0).toUpperCase()}
                                            </div>
                                            <div className="min-w-0">
                                                <div className="text-sm font-semibold text-text-primary truncate">{user.name}</div>
                                                <div className="text-xs text-text-muted truncate">{user.email}</div>
                                            </div>
                                        </div>
                                        {isAdmin && (
                                            <span className="inline-flex items-center gap-1 mt-2 px-2 py-0.5 rounded-md text-xs font-semibold bg-amber-500/10 text-amber-500 border border-amber-500/20">
                                                <Shield className="w-3 h-3" />
                                                Admin
                                            </span>
                                        )}
                                    </div>
                                    {/* Menu Items */}
                                    <div className="py-1">
                                        {isAdmin && (
                                            <button
                                                onClick={() => { setShowUserMenu(false); navigate('/admin'); }}
                                                className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-text-secondary hover:bg-surface-hover hover:text-text-primary transition-colors text-left"
                                            >
                                                <Shield className="w-4 h-4" />
                                                Admin Dashboard
                                            </button>
                                        )}
                                        <button
                                            onClick={() => { setShowUserMenu(false); handleLogout(); }}
                                            className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-danger hover:bg-danger/5 transition-colors text-left"
                                        >
                                            <LogOut className="w-4 h-4" />
                                            Sign Out
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    {/* Mobile menu toggle */}
                    <button
                        className="md:hidden p-2 rounded-xl hover:bg-surface-hover transition-colors text-text-secondary"
                        onClick={() => setMobileMenu(!mobileMenu)}
                    >
                        {mobileMenu ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
                    </button>
                </div>

                {/* Mobile Nav */}
                {mobileMenu && (
                    <nav className="md:hidden pb-4 flex flex-col gap-1 animate-fadeIn">
                        {navLinks.map(({ to, label, icon: Icon }) => (
                            <Link
                                key={to}
                                to={to}
                                onClick={() => setMobileMenu(false)}
                                className={`flex items-center gap-2 px-4 py-3 rounded-lg text-sm font-medium transition-all ${location.pathname === to
                                    ? 'bg-primary/10 text-primary'
                                    : 'text-text-secondary hover:text-text-primary hover:bg-surface-hover'
                                    }`}
                            >
                                <Icon className="w-4 h-4" />
                                {label}
                            </Link>
                        ))}
                        {user && (
                            <button
                                onClick={() => { setMobileMenu(false); handleLogout(); }}
                                className="flex items-center gap-2 px-4 py-3 rounded-lg text-sm font-medium text-danger hover:bg-danger/5 transition-all text-left"
                            >
                                <LogOut className="w-4 h-4" />
                                Sign Out
                            </button>
                        )}
                    </nav>
                )}
            </div>
        </header>
    );
}
