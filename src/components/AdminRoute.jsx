import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ShieldX } from 'lucide-react';

export default function AdminRoute({ children }) {
    const { user, isAdmin, loading } = useAuth();

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-surface">
                <div className="flex flex-col items-center gap-4">
                    <div className="w-10 h-10 border-3 border-primary border-t-transparent rounded-full animate-spin"></div>
                    <span className="text-sm text-text-secondary">Loading...</span>
                </div>
            </div>
        );
    }

    if (!user) {
        return <Navigate to="/login" replace />;
    }

    if (!isAdmin) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-surface p-4">
                <div className="glass-card p-10 text-center max-w-md animate-fadeIn">
                    <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-danger to-red-600 flex items-center justify-center mx-auto mb-5">
                        <ShieldX className="w-8 h-8 text-white" />
                    </div>
                    <h2 className="text-2xl font-bold text-text-primary mb-2">Access Denied</h2>
                    <p className="text-sm text-text-secondary mb-6">
                        You don't have permission to access the admin dashboard. Contact your administrator for access.
                    </p>
                    <a href="/" className="btn-primary inline-flex">
                        Back to Dashboard
                    </a>
                </div>
            </div>
        );
    }

    return children;
}
