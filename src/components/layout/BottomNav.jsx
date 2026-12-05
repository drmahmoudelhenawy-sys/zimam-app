import React from 'react';
import { NavLink } from 'react-router-dom';
import { clsx } from 'clsx';
import { LayoutDashboard, Users, FolderOpen, Receipt, MessagesSquare, Menu, BarChart3 } from 'lucide-react';

const links = [
    { name: 'الرئيسية', icon: LayoutDashboard, path: '/' },
    { name: 'الأقسام', icon: FolderOpen, path: '/explorer' },
    { name: 'العملاء', icon: Users, path: '/clients' },
    { name: 'الفواتير', icon: Receipt, path: '/invoices' },
    { name: 'العروض', icon: MessagesSquare, path: '/negotiations' },
    { name: 'التقرير', icon: BarChart3, path: '/reports' },
];

const BottomNav = ({ toggleSidebar }) => {
    return (
        <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 px-3 pb-[max(0.6rem,env(safe-area-inset-bottom))] pt-1.5 pointer-events-none">
            <div className="max-w-md mx-auto pointer-events-auto rounded-[26px] bg-white/90 dark:bg-slate-900/90 backdrop-blur-2xl border border-slate-200/80 dark:border-white/10 p-1.5 shadow-[0_12px_40px_-10px_rgba(0,0,0,0.3)] dark:shadow-[0_12px_40px_-10px_rgba(0,0,0,0.7)] flex items-center justify-around gap-1">
                {links.map((link) => {
                    const Icon = link.icon;
                    return (
                        <NavLink
                            key={link.path}
                            to={link.path}
                            className={({ isActive }) =>
                                clsx(
                                    'flex-1 flex flex-col items-center justify-center gap-1 rounded-2xl py-2 px-1 text-[11px] font-bold transition-all duration-200 active:scale-90',
                                    isActive
                                        ? 'bg-primary-600 text-white shadow-md shadow-primary-500/30'
                                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100/60 dark:hover:bg-white/5'
                                )
                            }
                        >
                            {({ isActive }) => (
                                <>
                                    <Icon size={19} className={isActive ? 'stroke-[2.5px]' : 'stroke-[1.75px]'} />
                                    <span className="leading-none text-[10.5px]">{link.name}</span>
                                </>
                            )}
                        </NavLink>
                    );
                })}
                <button
                    type="button"
                    onClick={toggleSidebar}
                    className="flex-1 flex flex-col items-center justify-center gap-1 rounded-2xl py-2 px-1 text-[11px] font-bold text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100/60 dark:hover:bg-white/5 transition-all duration-200 active:scale-90"
                    aria-label="المزيد من الأدوات"
                >
                    <Menu size={19} className="stroke-[1.75px]" />
                    <span className="leading-none text-[10.5px]">المزيد</span>
                </button>
            </div>
        </nav>
    );
};

export default BottomNav;


