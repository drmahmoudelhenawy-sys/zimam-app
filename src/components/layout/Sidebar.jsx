import React from 'react';
import { NavLink } from 'react-router-dom';
import {
    LayoutDashboard, FolderOpen,
    Users,
    HandCoins,
    Receipt,
    Settings,
    X,
    LogOut,
    MessagesSquare,
    BadgeDollarSign,
    ShieldCheck,
    Wrench,
    BarChart3
} from 'lucide-react';
import { clsx } from 'clsx';
import { useData } from '../../context/DataContext';
import { useAuth } from '../../context/AuthContext';
import AppLogo from '../shared/AppLogo';

const Sidebar = ({ isOpen, toggleSidebar }) => {
    const { settings, clients, invoices, debts } = useData();
    const { currentUser, logout } = useAuth();

    const unpaidInvoicesCount = invoices.filter(inv => (inv.status || 'unpaid') !== 'paid').length;
    const openDebtsCount = debts.filter(d => d.status === 'open').length;

    const links = [
        { name: 'الرئيسية', icon: LayoutDashboard, path: '/' },
        { name: 'الأقسام', icon: FolderOpen, path: '/explorer' },
        { name: 'العملاء', icon: Users, path: '/clients', count: clients.length },
        { name: 'الفواتير', icon: Receipt, path: '/invoices', count: unpaidInvoicesCount, countColor: 'bg-amber-500/20 text-amber-300' },
        { name: 'العروض والمفاوضات', icon: MessagesSquare, path: '/negotiations' },
        { name: 'الأسعار والتسعير', icon: BadgeDollarSign, path: '/pricing' },
        { name: 'التقرير الشهري', icon: BarChart3, path: '/reports' },
        { name: 'المديونية', icon: HandCoins, path: '/debts', count: openDebtsCount > 0 ? openDebtsCount : null, countColor: 'bg-rose-500/20 text-rose-300' },
        { name: 'الإعدادات', icon: Settings, path: '/settings' },
    ];

    return (
        <>
            {isOpen && (
                <div
                    className="fixed inset-0 bg-slate-950/70 backdrop-blur-md z-40 lg:hidden transition-opacity"
                    onClick={toggleSidebar}
                />
            )}

            <aside
                className={clsx(
                    'flex fixed lg:sticky top-0 right-0 h-screen w-80 max-w-[85vw] bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl border-l border-slate-200/80 dark:border-white/10 z-50 flex-col transition-transform duration-300 ease-out shadow-2xl',
                    isOpen ? 'translate-x-0' : 'translate-x-full lg:translate-x-0'
                )}
            >
                {/* Drawer Header */}
                <div className="p-5 border-b border-slate-200/80 dark:border-white/10 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <AppLogo className="h-10 w-auto max-w-[3rem] object-contain shrink-0" />
                        <div className="min-w-0">
                            <h1 className="font-black text-base text-slate-800 dark:text-white truncate">
                                {settings.studioName || 'زمام'}
                            </h1>
                            <p className="text-[11px] text-slate-400 truncate">
                                منصة الإدارة المالية الاحترافية
                            </p>
                        </div>
                    </div>
                    <button
                        onClick={toggleSidebar}
                        className="lg:hidden p-2 rounded-full bg-slate-100 dark:bg-white/5 text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white active:scale-90 transition-transform"
                        aria-label="إغلاق القائمة"
                    >
                        <X size={18} />
                    </button>
                </div>

                {/* Navigation Links */}
                <nav className="flex-1 py-4 px-3 space-y-1.5 overflow-y-auto no-scrollbar">
                    {links.map((link) => {
                        const Icon = link.icon;
                        return (
                            <NavLink
                                key={link.path}
                                to={link.path}
                                onClick={() => toggleSidebar()}
                                className={({ isActive }) =>
                                    clsx(
                                        'flex items-center justify-between px-3.5 py-3 rounded-2xl font-bold text-sm transition-all duration-200 active:scale-[0.98]',
                                        isActive
                                            ? 'bg-primary-600 text-white shadow-lg shadow-primary-500/25'
                                            : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-white/5 hover:text-slate-900 dark:hover:text-white'
                                    )
                                }
                            >
                                {({ isActive }) => (
                                    <>
                                        <div className="flex items-center gap-3 min-w-0">
                                            <Icon size={19} className={isActive ? 'stroke-[2.5px]' : 'stroke-[1.75px]'} />
                                            <span className="truncate">{link.name}</span>
                                        </div>
                                        {link.count !== undefined && link.count !== null && (
                                            <span className={clsx(
                                                'px-2 py-0.5 rounded-full text-[11px] font-bold',
                                                isActive
                                                    ? 'bg-white/20 text-white'
                                                    : (link.countColor || 'bg-slate-200/80 text-slate-700 dark:bg-white/10 dark:text-slate-300')
                                            )}>
                                                {link.count}
                                            </span>
                                        )}
                                    </>
                                )}
                            </NavLink>
                        );
                    })}
                </nav>

                {/* User Profile & Logout Footer */}
                <div className="p-4 border-t border-slate-200/80 dark:border-white/10 space-y-2 bg-slate-50/50 dark:bg-slate-950/40">
                    <div className="flex items-center gap-3 p-2 rounded-2xl bg-white dark:bg-white/5 border border-slate-200/60 dark:border-white/5">
                        <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-primary-600 to-indigo-500 text-white font-black text-sm flex items-center justify-center shrink-0 shadow-md">
                            {(currentUser?.name || 'م')[0]}
                        </div>
                        <div className="min-w-0 flex-1">
                            <p className="text-xs font-bold text-slate-800 dark:text-white truncate">
                                {currentUser?.name || 'مستخدم'}
                            </p>
                            <p className="text-[10px] text-slate-400 truncate dir-ltr text-right">
                                {currentUser?.email || ''}
                            </p>
                        </div>
                    </div>

                    <button
                        onClick={() => logout()}
                        className="w-full flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-bold text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10 rounded-xl transition-all active:scale-95"
                    >
                        <LogOut size={16} /> تسجيل الخروج
                    </button>
                </div>
            </aside>
        </>
    );
};

export default Sidebar;


