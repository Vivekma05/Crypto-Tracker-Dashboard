import { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, useLocation } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import Header from './components/Header';
import ProtectedRoute from './components/ProtectedRoute';
import AdminRoute from './components/AdminRoute';
import Dashboard from './pages/Dashboard';
import CoinDetail from './pages/CoinDetail';
import Watchlist from './pages/Watchlist';
import Portfolio from './pages/Portfolio';
import LoginPage from './pages/LoginPage';
import ResetPasswordPage from './pages/ResetPasswordPage';
import AdminDashboard from './pages/AdminDashboard';

function AppLayout({ darkMode, setDarkMode }) {
    const location = useLocation();
    const isAuthPage = location.pathname === '/login' || location.pathname === '/reset-password';

    return (
        <div className="min-h-screen bg-surface text-text-primary transition-colors duration-300">
            {!isAuthPage && <Header darkMode={darkMode} setDarkMode={setDarkMode} />}
            <main>
                <Routes>
                    <Route path="/login" element={<LoginPage />} />
                    <Route path="/reset-password" element={<ResetPasswordPage />} />
                    <Route path="/" element={
                        <ProtectedRoute>
                            <Dashboard />
                        </ProtectedRoute>
                    } />
                    <Route path="/coin/:id" element={
                        <ProtectedRoute>
                            <CoinDetail />
                        </ProtectedRoute>
                    } />
                    <Route path="/watchlist" element={
                        <ProtectedRoute>
                            <Watchlist />
                        </ProtectedRoute>
                    } />
                    <Route path="/portfolio" element={
                        <ProtectedRoute>
                            <Portfolio />
                        </ProtectedRoute>
                    } />
                    <Route path="/admin" element={
                        <AdminRoute>
                            <AdminDashboard />
                        </AdminRoute>
                    } />
                </Routes>
            </main>
        </div>
    );
}

export default function App() {
    const [darkMode, setDarkMode] = useState(() => {
        const stored = localStorage.getItem('darkMode');
        if (stored !== null) return JSON.parse(stored);
        return window.matchMedia('(prefers-color-scheme: dark)').matches;
    });

    useEffect(() => {
        document.documentElement.classList.toggle('dark', darkMode);
        localStorage.setItem('darkMode', JSON.stringify(darkMode));
    }, [darkMode]);

    return (
        <Router>
            <AuthProvider>
                <AppLayout darkMode={darkMode} setDarkMode={setDarkMode} />
            </AuthProvider>
        </Router>
    );
}
