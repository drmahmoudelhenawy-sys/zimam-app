import React, { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import Header from './Header';
import BottomNav from './BottomNav';

const routeMeta = [
    { match: (path) => path === '/', title: 'لوحة التحكم', subtitle: 'تابع العملاء والفواتير والمديونية من مكان واحد.' },
    { match: (path) => path === '/clients', title: 'العملاء', subtitle: 'إدارة بيانات العملاء والرصيد والمتابعة بسرعة.' },
    { match: (path) => path.startsWith('/clients/'), title: 'تفاصيل العميل', subtitle: 'راجع البنود والمديونية والحركة المالية للعميل.' },
    { match: (path) => path === '/reports', title: 'التقرير الشهري', subtitle: 'شغل الشهر والاشتراكات والمستحقات والخدمات في مكان واحد.' },
    { match: (path) => path === '/negotiations', title: 'العروض والمفاوضات', subtitle: 'جهز عرض واضح بالسعر والتفاصيل والدفعات المتفق عليها.' },
    { match: (path) => path.startsWith('/negotiations/'), title: 'تفاصيل العرض', subtitle: 'راجع العرض وشاركه مع العميل أو نزله كصورة.' },
    { match: (path) => path === '/pricing', title: 'الأسعار والتسعير', subtitle: 'جهز قوائم الأسعار وإخطارات زيادة التسعيرة للشركات والعملاء.' },
    { match: (path) => path === '/debts', title: 'المديونية', subtitle: 'تابع المبالغ المدينة لك والمبالغ التي عليك بشكل واضح.' },
    { match: (path) => path === '/invoices', title: 'الفواتير', subtitle: 'راقب التحصيل، المتأخرات، وحالة كل فاتورة.' },
    { match: (path) => path.startsWith('/invoices/'), title: 'تفاصيل الفاتورة', subtitle: 'راجع البنود والمدفوعات قبل الإرسال أو التحصيل.' },
    { match: (path) => path === '/settings', title: 'الإعدادات', subtitle: 'خصص بيانات النشاط والعملة والثيم ونسخ البيانات.' },
];

const Layout = () => {
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const location = useLocation();

    const currentMeta = routeMeta.find((item) => item.match(location.pathname)) || {
        title: 'Zimam',
        subtitle: 'إدارة مالية وتنظيمية أبسط لشغلك اليومي.',
    };

    return (
        <div className="flex bg-slate-50 dark:bg-slate-900 min-h-screen text-slate-800 dark:text-slate-200">
            <div className="fixed top-[-20%] right-[-10%] w-[50%] h-[50%] rounded-full bg-primary-500/10 blur-[120px] pointer-events-none" />
            <div className="fixed bottom-[-20%] left-[-10%] w-[50%] h-[50%] rounded-full bg-indigo-500/10 blur-[120px] pointer-events-none" />

            <Sidebar isOpen={sidebarOpen} toggleSidebar={() => setSidebarOpen(false)} />

            <div className="flex-1 flex flex-col min-h-screen relative z-10 w-full overflow-x-hidden">
                <Header
                    title={currentMeta.title}
                    subtitle={currentMeta.subtitle}
                    toggleSidebar={() => setSidebarOpen(!sidebarOpen)}
                />
                <main className="flex-1 p-3 pb-28 lg:p-8 lg:pb-8 w-full max-w-7xl mx-auto">
                    <Outlet />
                </main>
                <BottomNav toggleSidebar={() => setSidebarOpen(true)} />
            </div>
        </div>
    );
};

export default Layout;
