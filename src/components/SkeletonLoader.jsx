export default function SkeletonLoader({ type = 'card', count = 1 }) {
    if (type === 'card') {
        return (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {Array.from({ length: count }).map((_, i) => (
                    <div key={i} className="glass-card p-6">
                        <div className="skeleton h-4 w-24 mb-3"></div>
                        <div className="skeleton h-8 w-36 mb-2"></div>
                        <div className="skeleton h-3 w-20"></div>
                    </div>
                ))}
            </div>
        );
    }

    if (type === 'table') {
        return (
            <div className="space-y-3">
                {Array.from({ length: count }).map((_, i) => (
                    <div key={i} className="flex items-center gap-4 px-4 py-4">
                        <div className="skeleton h-4 w-8"></div>
                        <div className="skeleton h-8 w-8 rounded-full"></div>
                        <div className="flex-1">
                            <div className="skeleton h-4 w-24 mb-1"></div>
                            <div className="skeleton h-3 w-12"></div>
                        </div>
                        <div className="skeleton h-4 w-20"></div>
                        <div className="skeleton h-4 w-16 hidden sm:block"></div>
                        <div className="skeleton h-4 w-24 hidden md:block"></div>
                        <div className="skeleton h-4 w-24 hidden lg:block"></div>
                    </div>
                ))}
            </div>
        );
    }

    if (type === 'chart') {
        return (
            <div className="glass-card p-6">
                <div className="skeleton h-6 w-48 mb-4"></div>
                <div className="skeleton h-64 w-full rounded-xl"></div>
            </div>
        );
    }

    return null;
}
