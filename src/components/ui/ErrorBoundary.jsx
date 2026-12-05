import React from 'react';

export class ErrorBoundary extends React.Component {
    constructor(props) {
        super(props);
        this.state = { hasError: false };
    }

    static getDerivedStateFromError() {
        return { hasError: true };
    }

    componentDidCatch(error) {
        // Keep error visible in devtools for debugging.
        console.error(error);
    }

    handleRetry = () => {
        this.setState({ hasError: false });
    };

    render() {
        if (!this.state.hasError) {
            return this.props.children;
        }

        return (
            <div className="rounded-3xl border border-rose-200 bg-rose-50 p-6 text-right dark:border-rose-500/20 dark:bg-rose-500/10">
                <h2 className="text-lg font-bold text-rose-700 dark:text-rose-300">حدث خطأ أثناء تحميل الصفحة</h2>
                <p className="mt-2 text-sm text-rose-600 dark:text-rose-200">
                    تم إيقاف العرض مؤقتًا لحماية التطبيق من الشاشة البيضاء. جرّب إعادة التحميل.
                </p>
                <div className="mt-4 flex justify-end gap-2">
                    <button
                        type="button"
                        onClick={this.handleRetry}
                        className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 dark:border-white/20 dark:text-white dark:hover:bg-white/10"
                    >
                        إعادة المحاولة
                    </button>
                    <button
                        type="button"
                        onClick={() => window.location.reload()}
                        className="rounded-xl bg-primary-600 px-4 py-2 text-sm font-semibold text-white hover:bg-primary-700"
                    >
                        إعادة تحميل الصفحة
                    </button>
                </div>
            </div>
        );
    }
}

