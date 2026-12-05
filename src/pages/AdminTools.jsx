import React, { useState } from 'react';
import { useData } from '../context/DataContext';
import { GlassCard } from '../components/ui/GlassCard';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';

const AdminTools = () => {
    const { repairInvoicesAssignClients, dedupeInvoices, exportData, invoices } = useData();
    const [isRunning, setIsRunning] = useState(false);
    const [log, setLog] = useState([]);
    const [isConfirmOpen, setIsConfirmOpen] = useState(false);

    const appendLog = (msg) => setLog((s) => [msg, ...s].slice(0, 200));

    const runRepair = async () => {
        if (!window.confirm('سوف يُحاول النظام ربط الفواتير بالعملاء تلقائيًا. تأكد أن لديك نسخة احتياطية. متابعة؟')) return;
        setIsRunning(true);
        appendLog('بدء عملية الربط...');
        try {
            await repairInvoicesAssignClients();
            appendLog('انتهت عملية الربط.');
        } catch (e) {
            appendLog('خطأ أثناء الربط: ' + (e?.message || e));
        } finally {
            setIsRunning(false);
        }
    };

    const runDedupe = async () => {
        if (!window.confirm('سوف يتم دمج الفواتير المكررة وحذف النسخ المكررة. تأكد من وجود نسخة احتياطية. متابعة؟')) return;
        setIsRunning(true);
        appendLog('بدء إلغاء التكرار...');
        try {
            await dedupeInvoices();
            appendLog('انتهت عملية إلغاء التكرار.');
        } catch (e) {
            appendLog('خطأ أثناء إلغاء التكرار: ' + (e?.message || e));
        } finally {
            setIsRunning(false);
        }
    };

    return (
        <div className="space-y-6">
            <h2 className="text-2xl font-bold">أدوات إدارية</h2>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <GlassCard className="p-4">
                    <h3 className="font-bold">نسخة احتياطية</h3>
                    <p className="text-sm text-slate-500 mt-2">أنشئ نسخة JSON كاملة من البيانات قبل اللجوء لأي تعديلات على قواعد البيانات.</p>
                    <div className="mt-4">
                        <Button onClick={() => exportData()}>تنزيل نسخة احتياطية</Button>
                    </div>
                </GlassCard>

                <GlassCard className="p-4">
                    <h3 className="font-bold">ربط الفواتير بالعملاء</h3>
                    <p className="text-sm text-slate-500 mt-2">يحاول ربط الفواتير التي لا تملك clientId عبر بنودها أو اسم الجهة.</p>
                    <div className="mt-4 flex gap-3">
                        <Button onClick={runRepair} disabled={isRunning}>تشغيل الربط</Button>
                        <Button variant="ghost" onClick={() => setIsConfirmOpen(true)}>معاينة الفواتير غير المرتبطة ({invoices.filter(i=>!i.clientId).length})</Button>
                    </div>
                </GlassCard>

                <GlassCard className="p-4">
                    <h3 className="font-bold">إلغاء تكرار الفواتير</h3>
                    <p className="text-sm text-slate-500 mt-2">يجمع الفواتير المكررة ويمرر المدفوعات والبنود إلى النسخة المحتفظ بها ثم يحذف المكرر.</p>
                    <div className="mt-4">
                        <Button onClick={runDedupe} disabled={isRunning}>تشغيل إلغاء التكرار</Button>
                    </div>
                </GlassCard>
            </div>

            <GlassCard className="p-4">
                <h3 className="font-bold">سجل العمليات (الأحدث أولًا)</h3>
                <div className="mt-2 max-h-48 overflow-auto text-sm bg-slate-50 dark:bg-slate-800 p-2 rounded">
                    {log.length === 0 ? <div className="text-slate-500">لا توجد سجلات بعد.</div> : log.map((l, idx) => <div key={idx} className="py-1 border-b last:border-b-0 border-slate-100 dark:border-white/5">{l}</div>)}
                </div>
            </GlassCard>

            <Modal isOpen={isConfirmOpen} onClose={() => setIsConfirmOpen(false)} title="معاينة الفواتير غير المرتبطة">
                <div className="space-y-3">
                    {invoices.filter(i => !i.clientId).length === 0 ? (
                        <div className="text-slate-500">لا توجد فواتير بدون عميل.</div>
                    ) : (
                        <div className="space-y-2">
                            {invoices.filter(i => !i.clientId).slice(0,50).map(inv => (
                                <div key={inv.id} className="p-2 rounded border border-slate-100 dark:border-white/5">
                                    <div className="flex justify-between items-center">
                                        <div>
                                            <div className="font-bold">{inv.invoiceNumber || inv.id}</div>
                                            <div className="text-xs text-slate-500">{inv.issueDate || '-'}</div>
                                        </div>
                                        <div className="text-xs text-slate-400">بنود: {(inv.items || []).length}</div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </Modal>
        </div>
    );
};

export default AdminTools;
