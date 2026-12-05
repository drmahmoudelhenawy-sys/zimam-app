import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Moon, Sun, Search, ArrowUpRight, Users, HandCoins, Receipt, GitBranch, Menu, X } from 'lucide-react';
import { useData } from '../../context/DataContext';

const Header = ({ title, subtitle, toggleSidebar }) => {
    const navigate = useNavigate();
    const { settings, setSettings, clients, subClients, debts, invoices, isSyncing } = useData();
    const [query, setQuery] = useState('');
    const [isMobileSearchOpen, setIsMobileSearchOpen] = useState(false);

    const toggleTheme = () => {
        setSettings((prev) => ({
            ...prev,
            theme: prev.theme === 'dark' ? 'light' : 'dark',
        }));
    };

    const quickResults = useMemo(() => {
        const value = query.trim().toLowerCase();
        if (!value) return [];

        const clientMatches = clients
            .filter((client) =>
                [client.name, client.companyBrand, client.phone].some((field) =>
                    field?.toLowerCase().includes(value)
                )
            )
            .slice(0, 4)
            .map((client) => ({
                id: client.id,
                title: client.name,
                subtitle: client.companyBrand || client.phone || 'عميل',
                path: `/clients/${client.id}`,
                icon: Users,
            }));

        const subClientMatches = subClients
            .filter((subClient) =>
                [subClient.name, subClient.address, subClient.notes].some((field) =>
                    field?.toLowerCase().includes(value)
                )
            )
            .slice(0, 3)
            .map((subClient) => {
                const parentClient = clients.find((client) => client.id === subClient.clientId);
                return {
                    id: subClient.id,
                    title: subClient.name,
                    subtitle: parentClient ? `ضمن ${parentClient.name}` : 'جهة تابعة',
                    path: `/clients/${subClient.clientId}`,
                    icon: GitBranch,
                };
            });

        const debtMatches = debts
            .filter((debt) =>
                [debt.partyName, debt.notes, debt.type].some((field) =>
                    field?.toLowerCase().includes(value)
                )
            )
            .slice(0, 3)
            .map((debt) => ({
                id: debt.id,
                title: debt.partyName,
                subtitle: debt.type === 'payable' ? 'مديون عليا' : 'مديون ليا',
                path: '/debts',
                icon: HandCoins,
            }));

        const invoiceMatches = invoices
            .filter((invoice) =>
                [invoice.invoiceNumber, invoice.dueDate, invoice.issueDate, invoice.subClientNameSnapshot].some((field) =>
                    field?.toLowerCase().includes(value)
                )
            )
            .slice(0, 4)
            .map((invoice) => ({
                id: invoice.id,
                title: invoice.invoiceNumber,
                subtitle: invoice.subClientNameSnapshot || (invoice.dueDate ? `استحقاق ${invoice.dueDate}` : 'فاتورة'),
                path: `/invoices/${invoice.id}`,
                icon: Receipt,
            }));

        return [...clientMatches, ...subClientMatches, ...debtMatches, ...invoiceMatches].slice(0, 8);
    }, [clients, subClients, debts, invoices, query]);

    const handleOpenResult = (path) => {
        setQuery('');
        setIsMobileSearchOpen(false);
        navigate(path);
    };

    return (
        <>
            <header className="glass-panel border-t-0 border-x-0 rounded-none z-30 sticky top-0 px-3.5 sm:px-6 lg:px-8 py-2.5 lg:py-4 backdrop-blur-xl">
                <div className="flex items-center justify-between gap-2">
                    {/* Left: Mobile Drawer Trigger + Title */}
                    <div className="flex items-center gap-2.5 min-w-0">
                        <button
                            onClick={toggleSidebar}
                            className="lg:hidden p-2 rounded-2xl bg-slate-100 dark:bg-white/5 text-slate-700 dark:text-slate-200 border border-slate-200/80 dark:border-white/10 active:scale-95 transition-transform"
                            aria-label="فتح القائمة"
                        >
                            <Menu size={19} />
                        </button>
                        <div className="min-w-0">
                            <h2 className="text-base sm:text-lg lg:text-xl font-black text-slate-800 dark:text-white truncate">{title}</h2>
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 hidden lg:block">{subtitle}</p>
                        </div>
                    </div>

                    {/* Right: Desktop Search + Actions */}
                    <div className="flex items-center gap-1.5 sm:gap-3">
                        {/* Desktop Search Bar */}
                        <div className="relative hidden lg:block w-[22rem]">
                            <div className="flex bg-white/70 dark:bg-slate-900/60 backdrop-blur-md border border-slate-200/80 dark:border-white/10 rounded-2xl px-3.5 py-2 items-center gap-2 focus-within:ring-2 focus-within:ring-primary-500/50 transition-all">
                                <Search className="text-slate-400" size={17} />
                                <input
                                    type="text"
                                    placeholder="ابحث عن عميل، فاتورة، مديونية..."
                                    className="bg-transparent border-none outline-none text-xs w-full dark:text-white placeholder:text-slate-400"
                                    value={query}
                                    onChange={(e) => setQuery(e.target.value)}
                                />
                            </div>

                            {query.trim() && (
                                <div className="absolute top-full mt-2 w-full stat-surface backdrop-blur-2xl p-2 z-50 shadow-2xl border border-slate-200/80 dark:border-white/10">
                                    {quickResults.length === 0 ? (
                                        <div className="px-3 py-4 text-center text-xs text-slate-500 dark:text-slate-400">
                                            لا توجد نتائج مطابقة.
                                        </div>
                                    ) : (
                                        quickResults.map((result) => {
                                            const Icon = result.icon;
                                            return (
                                                <button
                                                    key={`${result.path}-${result.id}`}
                                                    onClick={() => handleOpenResult(result.path)}
                                                    className="w-full flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-right hover:bg-slate-100/80 dark:hover:bg-white/5 transition-colors"
                                                >
                                                    <div className="flex items-center gap-2.5 min-w-0">
                                                        <div className="w-8 h-8 rounded-xl bg-primary-100 text-primary-600 dark:bg-primary-500/15 dark:text-primary-300 flex items-center justify-center shrink-0">
                                                            <Icon size={16} />
                                                        </div>
                                                        <div className="min-w-0">
                                                            <p className="font-bold text-xs text-slate-800 dark:text-white truncate">{result.title}</p>
                                                            <p className="text-[11px] text-slate-400 truncate">{result.subtitle}</p>
                                                        </div>
                                                    </div>
                                                    <ArrowUpRight size={14} className="text-slate-400 shrink-0" />
                                                </button>
                                            );
                                        })
                                    )}
                                </div>
                            )}
                        </div>

                        {/* Mobile Search Button */}
                        <button
                            onClick={() => setIsMobileSearchOpen(true)}
                            className="lg:hidden p-2 rounded-2xl bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-white/10 active:scale-95 transition-transform"
                            aria-label="بحث"
                        >
                            <Search size={18} />
                        </button>

                        {/* Theme Switcher */}
                        <button
                            onClick={toggleTheme}
                            className="p-2 rounded-2xl bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-white/10 hover:bg-slate-200 dark:hover:bg-white/10 active:scale-95 transition-all"
                            aria-label="تغيير المظهر"
                        >
                            {settings.theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
                        </button>

                        {/* Sync Status Badge */}
                        <div className="hidden sm:flex items-center gap-1.5 rounded-2xl bg-slate-100 dark:bg-white/5 px-2.5 py-1.5 text-[11px] font-bold border border-slate-200/80 dark:border-white/10">
                            <span className={`w-2 h-2 rounded-full ${isSyncing ? 'bg-amber-500 animate-pulse' : 'bg-emerald-500'}`}></span>
                            <span className="hidden md:inline text-slate-600 dark:text-slate-300">{isSyncing ? 'مزامنة...' : 'متزامن'}</span>
                        </div>
                    </div>
                </div>
            </header>

            {/* Mobile Search Overlay Fullscreen */}
            {isMobileSearchOpen && (
                <div className="fixed inset-0 z-[120] bg-slate-900/80 backdrop-blur-xl flex flex-col p-4">
                    <div className="flex items-center gap-2 pb-3 border-b border-white/10">
                        <div className="flex-1 flex items-center gap-2 bg-white/10 rounded-2xl px-3.5 py-2.5 border border-white/15">
                            <Search className="text-slate-400 shrink-0" size={18} />
                            <input
                                autoFocus
                                type="text"
                                placeholder="ابحث عن عميل، فاتورة، مديونية..."
                                className="bg-transparent border-none outline-none text-sm w-full text-white placeholder:text-slate-400"
                                value={query}
                                onChange={(e) => setQuery(e.target.value)}
                            />
                        </div>
                        <button
                            onClick={() => { setIsMobileSearchOpen(false); setQuery(''); }}
                            className="p-2.5 rounded-2xl bg-white/10 text-white active:scale-90"
                        >
                            <X size={19} />
                        </button>
                    </div>

                    <div className="flex-1 overflow-y-auto mt-3 space-y-2 no-scrollbar">
                        {query.trim() && quickResults.length === 0 && (
                            <div className="text-center py-10 text-slate-400 text-sm">
                                لا توجد نتائج مطابقة لـ "{query}"
                            </div>
                        )}
                        {quickResults.map((result) => {
                            const Icon = result.icon;
                            return (
                                <button
                                    key={`${result.path}-${result.id}`}
                                    onClick={() => handleOpenResult(result.path)}
                                    className="w-full flex items-center justify-between gap-3 rounded-2xl p-3 text-right bg-white/5 border border-white/10 active:scale-[0.98] transition-transform"
                                >
                                    <div className="flex items-center gap-3 min-w-0">
                                        <div className="w-10 h-10 rounded-xl bg-primary-500/20 text-primary-300 flex items-center justify-center shrink-0">
                                            <Icon size={18} />
                                        </div>
                                        <div className="min-w-0">
                                            <p className="font-bold text-sm text-white truncate">{result.title}</p>
                                            <p className="text-xs text-slate-400 truncate">{result.subtitle}</p>
                                        </div>
                                    </div>
                                    <ArrowUpRight size={16} className="text-slate-400 shrink-0" />
                                </button>
                            );
                        })}
                    </div>
                </div>
            )}
        </>
    );
};

export default Header;

