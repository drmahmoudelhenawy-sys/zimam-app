import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { Capacitor } from '@capacitor/core';
import { Download, Image as ImageIcon, Loader2, MessageCircle, Printer, Send } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { formatMoney, getDebtFigures } from '../../utils/calculations';
import { handleExportImage, handleExportPDF, safeFilename } from '../../utils/exportUtils';
import DebtSheet from './DebtSheet';
import { debtDocumentLabels, debtReference } from './debtLabels';

const EXPORT_NODE_ID = 'printable-debt-export';

/** Shows the document for one debt, with the same export and print options as invoices. */
export const DebtDocumentModal = ({ debt, client, settings, onClose }) => {
    const [isExporting, setIsExporting] = useState(false);
    if (!debt) return null;

    const labels = debtDocumentLabels[debt.type] || debtDocumentLabels.receivable;
    const partyName = client?.name || debt.partyName || '';
    const figures = getDebtFigures(debt);
    const amount = `${formatMoney(figures.amount)} ${settings.currency}${figures.paid > 0 ? `، والمتبقي ${formatMoney(figures.remaining)} ${settings.currency}` : ''}`;
    const shareText =
        debt.type === 'payable'
            ? `مرحبًا ${partyName}، مرفق ${labels.ar} رقم ${debtReference(debt)} بقيمة ${amount}.`
            : `مرحبًا ${partyName}، مرفق ${labels.ar} من ${settings.studioName || 'الاستوديو'} رقم ${debtReference(debt)} بقيمة ${amount}${debt.dueDate ? `، تاريخ الاستحقاق ${debt.dueDate}` : ''}.`;

    const exportDetails = (extension) => ({
        element: document.getElementById(EXPORT_NODE_ID),
        filename: safeFilename(`${debt.type === 'payable' ? 'debt_acknowledgment' : 'debt_invoice'}_${debtReference(debt)}`, extension),
        title: `${labels.ar} ${debtReference(debt)}`,
        shareText,
    });

    const runExport = async (task) => {
        setIsExporting(true);
        try {
            await task();
        } catch (error) {
            console.error('Debt export error:', error);
            alert(`تعذر تصدير المستند: ${error?.message || 'خطأ غير معروف'}`);
        } finally {
            setIsExporting(false);
        }
    };

    const exportAsImage = (shareIntent = null) =>
        runExport(() => handleExportImage({ ...exportDetails('png'), shareIntent, phone: client?.phone, scale: 2 }));

    const exportAsPDF = (share = false) => runExport(() => handleExportPDF({ ...exportDetails('pdf'), share, scale: 2 }));

    // The Android WebView has no print dialog, so the PDF goes to the share sheet, which offers printing.
    const handlePrint = () => {
        if (Capacitor.isNativePlatform()) exportAsPDF(true);
        else window.print();
    };

    const actionClass =
        'flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 dark:border-white/10 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700';

    return (
        <>
            <Modal isOpen onClose={onClose} title={labels.ar} maxWidth="max-w-3xl">
                <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                        <button type="button" disabled={isExporting} onClick={() => exportAsImage('whatsapp')} className={actionClass}>
                            <MessageCircle size={16} className="text-emerald-500" /> واتساب
                        </button>
                        <button type="button" disabled={isExporting} onClick={() => exportAsImage('telegram')} className={actionClass}>
                            <Send size={16} className="text-sky-500" /> تيليجرام
                        </button>
                        <button type="button" disabled={isExporting} onClick={() => exportAsImage()} className={actionClass}>
                            <ImageIcon size={16} className="text-indigo-500" /> صورة
                        </button>
                        <button type="button" disabled={isExporting} onClick={() => exportAsPDF()} className={actionClass}>
                            <Download size={16} className="text-rose-500" /> PDF
                        </button>
                        <button type="button" disabled={isExporting} onClick={handlePrint} className={`${actionClass} col-span-2 sm:col-span-1`}>
                            {isExporting ? <Loader2 size={16} className="animate-spin" /> : <Printer size={16} />}
                            {isExporting ? 'جاري التجهيز...' : 'طباعة'}
                        </button>
                    </div>

                    <DebtSheet debt={debt} client={client} settings={settings} />
                </div>
            </Modal>

            {createPortal(
                <div className="invoice-export-host" aria-hidden="true">
                    <div id={EXPORT_NODE_ID}>
                        <DebtSheet debt={debt} client={client} settings={settings} isExport />
                    </div>
                </div>,
                document.body
            )}
        </>
    );
};

export default DebtDocumentModal;
