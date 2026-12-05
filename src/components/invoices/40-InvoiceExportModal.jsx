import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Capacitor } from '@capacitor/core';
import { Download, Eye, Image as ImageIcon, Loader2, MessageCircle, Pencil, Printer, RotateCcw, Send } from 'lucide-react';
import { Modal } from '../ui/Modal';
import {
    ALL_SECTIONS,
    calculateInvoiceFinancials,
    calculateInvoiceSections,
    combineSections,
    formatMoney,
    listInvoiceGroups,
    scopeInvoiceToGroups,
} from '../../utils/calculations';
import { handleExportImage, handleExportPDF, safeFilename } from '../../utils/exportUtils';
import InvoiceSheet from './InvoiceSheet';
import { invoicePresets, orderSections, sectionLabels, sheetTitleFor } from './invoiceLabels';

const EXPORT_NODE_ID = 'printable-invoice-export';

const copyInvoice = (invoice) => ({ ...invoice, items: (invoice.items || []).map((item) => ({ ...item })) });

/**
 * Sends the invoice to the client. You pick which sections they see (the invoice type),
 * and can edit a copy of the invoice for this export only: the saved invoice is not changed.
 */
export const InvoiceExportModal = ({ invoice, client, subClientName, payments, settings, showPaidStamp, onClose }) => {
    const [draft, setDraft] = useState(() => copyInvoice(invoice));
    const [keys, setKeys] = useState(ALL_SECTIONS);
    const [isEditing, setIsEditing] = useState(false);
    const [isExporting, setIsExporting] = useState(false);
    const [stampOn, setStampOn] = useState(null);
    // The client can see the items grouped by category (كتب / موشن ...) or flat under each other.
    const [groupItems, setGroupItems] = useState(true);
    // null = every category; otherwise the ids of the categories the client sees.
    const [groupKeys, setGroupKeys] = useState(null);
    // Indexes into draft.items the user unchecked: export shows the chosen items only.
    const [excluded, setExcluded] = useState(() => new Set());

    const activeIndexes = useMemo(() => draft.items.map((_, i) => i).filter((i) => !excluded.has(i)), [draft, excluded]);
    const activeDraft = useMemo(() => ({ ...draft, items: activeIndexes.map((i) => draft.items[i]) }), [draft, activeIndexes]);

    const groupList = useMemo(() => listInvoiceGroups(activeDraft, payments), [activeDraft, payments]);
    const hasGroups = (activeDraft.groups || []).length > 0 && groupList.length > 0;
    const pickedGroups = groupKeys ? groupList.filter((group) => groupKeys.includes(group.id)) : groupList;
    const isWholeGroups = !hasGroups || pickedGroups.length === groupList.length;
    const scoped = useMemo(
        () => scopeInvoiceToGroups(activeDraft, payments, isWholeGroups ? null : pickedGroups.map((group) => group.id)),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [activeDraft, payments, isWholeGroups, pickedGroups.map((group) => group.id).join('|')]
    );
    const scopeLabel = isWholeGroups ? '' : pickedGroups.map((group) => group.name).join(' + ');

    const fin = useMemo(() => calculateInvoiceFinancials(scoped.invoice, scoped.payments), [scoped]);
    const sections = useMemo(() => calculateInvoiceSections(scoped.invoice, scoped.payments), [scoped]);
    const orderedKeys = orderSections(keys);
    const figures = combineSections(sections, orderedKeys);
    const title = sheetTitleFor(orderedKeys);
    const realIndex = (index) => scoped.indexMap[index] ?? index;
    const toggleGroup = (groupId) =>
        setGroupKeys((current) => {
            const base = current || groupList.map((group) => group.id);
            return base.includes(groupId) ? base.filter((item) => item !== groupId) : [...base, groupId];
        });
    const itemCount = orderedKeys.reduce((sum, key) => sum + sections[key].entries.length, 0);
    const isEmpty = orderedKeys.length === 0 || itemCount === 0;
    const isChanged = JSON.stringify(draft) !== JSON.stringify(copyInvoice(invoice));
    const defaultStamp = orderedKeys.length === ALL_SECTIONS.length && isWholeGroups ? showPaidStamp : figures.finalTotal > 0 && figures.remainingAmount <= 0;
    const stamp = stampOn ?? defaultStamp;

    const toggleKey = (key) => setKeys((current) => (current.includes(key) ? current.filter((item) => item !== key) : [...current, key]));
    const presetActive = (preset) => preset.keys.length === orderedKeys.length && preset.keys.every((key) => orderedKeys.includes(key));

    const patchDraft = (updates) => setDraft((current) => ({ ...current, ...updates }));
    // scoped indexes point into activeDraft.items; translate back to the draft's own indexes.
    const draftIndexOf = (realAt) => activeIndexes[realAt] ?? realAt;
    const setDraftItem = (realAt, field, value) =>
        setDraft((current) => ({ ...current, items: current.items.map((item, itemIndex) => (itemIndex === draftIndexOf(realAt) ? { ...item, [field]: value } : item)) }));
    const updateItem = (index, field, value) => setDraftItem(realIndex(index), field, value);
    const deleteItem = (index) => {
        const draftAt = draftIndexOf(realIndex(index));
        setDraft((current) => ({ ...current, items: current.items.filter((_, itemIndex) => itemIndex !== draftAt) }));
        // Indexes above the removed one shift down; keep the exclusion set aligned.
        setExcluded((current) => new Set([...current].filter((itemIndex) => itemIndex !== draftAt).map((itemIndex) => (itemIndex > draftAt ? itemIndex - 1 : itemIndex))));
    };
    const toggleExclude = (itemIndex) =>
        setExcluded((current) => {
            const next = new Set(current);
            if (next.has(itemIndex)) next.delete(itemIndex);
            else next.add(itemIndex);
            return next;
        });
    const addItem = (workStatus, groupId) => {
        const fallback = !isWholeGroups && pickedGroups.length === 1 && pickedGroups[0].id !== 'none' ? pickedGroups[0].id : null;
        const group = groupId || fallback;
        setDraft((current) => ({
            ...current,
            items: [...current.items, { itemName: '', quantity: 1, unitPrice: 0, workStatus, ...(group ? { groupId: group } : {}) }],
        }));
    };
    const moveItem = (index, workStatus) => updateItem(index, 'workStatus', workStatus);
    const setItemGroup = (index, groupId) => updateItem(index, 'groupId', groupId);
    const setGroupDiscount = (groupId, value) =>
        setDraft((current) => ({ ...current, groupDiscounts: { ...(current.groupDiscounts || {}), [groupId]: value } }));
    const singleGroup = !isWholeGroups && pickedGroups.length === 1 && pickedGroups[0].id !== 'none' ? pickedGroups[0] : null;
    const discountScope = isWholeGroups
        ? null
        : singleGroup
          ? { groupId: singleGroup.id, name: singleGroup.name, value: draft.groupDiscounts?.[singleGroup.id] ?? '' }
          : 'locked';

    const exportDetails = (extension) => ({
        element: document.getElementById(EXPORT_NODE_ID),
        filename: safeFilename(`invoice_${invoice.invoiceNumber}${title.suffix}${scopeLabel ? `_${scopeLabel}` : ''}`, extension),
        title: `${title.ar}${scopeLabel ? ` (${scopeLabel})` : ''} ${invoice.invoiceNumber}`,
        shareText: `مرحبًا، تفضل ${title.share}${scopeLabel ? ` (${scopeLabel})` : ''} من ${settings.studioName || 'الاستوديو'} رقم ${invoice.invoiceNumber}. الإجمالي ${formatMoney(figures.finalTotal)} ${settings.currency}، والمتبقي ${formatMoney(figures.remainingAmount)} ${settings.currency}.`,
    });

    const runExport = async (task) => {
        setIsEditing(false);
        setIsExporting(true);
        try {
            await task();
        } catch (error) {
            console.error('Invoice export error:', error);
            alert(`تعذر تصدير الفاتورة: ${error?.message || 'خطأ غير معروف'}`);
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

    const chip = (active) =>
        `rounded-full border px-3 py-1.5 text-xs font-bold transition-colors ${
            active
                ? 'border-primary-600 bg-primary-600 text-white'
                : 'border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/5'
        }`;
    const actionClass =
        'flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 dark:border-white/10 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700';

    return (
        <>
            <Modal isOpen onClose={onClose} title="تصدير وإرسال الفاتورة" maxWidth="max-w-4xl">
                <div className="space-y-4">
                    <div className="space-y-2.5 rounded-2xl border border-slate-200 p-3 dark:border-white/10">
                        <div className="text-sm font-bold">نوع الفاتورة: العميل هيشوف إيه؟</div>
                        <div className="flex flex-wrap gap-1.5">
                            {invoicePresets.map((preset) => (
                                <button key={preset.id} type="button" onClick={() => setKeys(preset.keys)} className={chip(presetActive(preset))}>
                                    {preset.label}
                                </button>
                            ))}
                        </div>
                        <div className="flex flex-wrap gap-x-4 gap-y-2 border-t border-slate-100 pt-2.5 dark:border-white/5">
                            {ALL_SECTIONS.map((key) => (
                                <label key={key} className="flex cursor-pointer items-center gap-2 text-sm">
                                    <input
                                        type="checkbox"
                                        className="h-4 w-4 rounded border-slate-300 text-primary-600"
                                        checked={keys.includes(key)}
                                        onChange={() => toggleKey(key)}
                                    />
                                    <span>{sectionLabels[key]}</span>
                                    <span className="tabular text-xs text-slate-400">
                                        ({sections[key].entries.length}) {formatMoney(sections[key].finalTotal)}
                                    </span>
                                </label>
                            ))}
                        </div>
                        {hasGroups ? (
                            <div className="space-y-2 border-t border-slate-100 pt-2.5 dark:border-white/5">
                                <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="text-xs font-bold text-violet-700 dark:text-violet-300">الأقسام:</span>
                                    <button type="button" onClick={() => setGroupKeys(null)} className={chip(isWholeGroups)}>
                                        كل الأقسام
                                    </button>
                                    {groupList.map((group) => (
                                        <button
                                            key={group.id}
                                            type="button"
                                            onClick={() => setGroupKeys([group.id])}
                                            className={chip(!isWholeGroups && pickedGroups.length === 1 && pickedGroups[0].id === group.id)}
                                        >
                                            {group.name} بس
                                        </button>
                                    ))}
                                </div>
                                <div className="flex flex-wrap gap-x-4 gap-y-2">
                                    {groupList.map((group) => (
                                        <label key={group.id} className="flex cursor-pointer items-center gap-2 text-sm">
                                            <input
                                                type="checkbox"
                                                className="h-4 w-4 rounded border-slate-300 text-violet-600"
                                                checked={pickedGroups.some((item) => item.id === group.id)}
                                                onChange={() => toggleGroup(group.id)}
                                            />
                                            <span>{group.name}</span>
                                            <span className="tabular text-xs text-slate-400">
                                                ({group.entries.length}) {formatMoney(group.finalTotal)}
                                            </span>
                                        </label>
                                    ))}
                                </div>
                            </div>
                        ) : null}
                        <div className="space-y-2 border-t border-slate-100 pt-2.5 dark:border-white/5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-xs font-bold text-slate-600 dark:text-slate-300">بنود بعينها تظهر في الفاتورة:</span>
                                <span className="tabular text-xs text-slate-400">{draft.items.length - excluded.size} من {draft.items.length} بند</span>
                            </div>
                            <div className="max-h-44 space-y-0.5 overflow-y-auto">
                                {draft.items.map((item, itemIndex) => {
                                    const groupName = (draft.groups || []).find((group) => group.id === item.groupId)?.name;
                                    const included = !excluded.has(itemIndex);
                                    return (
                                        <label key={itemIndex} className={`flex cursor-pointer items-center justify-between gap-3 rounded-lg px-2 py-1.5 text-sm transition-colors hover:bg-slate-50 dark:hover:bg-white/5 ${included ? '' : 'opacity-40'}`}>
                                            <span className="flex min-w-0 items-center gap-2">
                                                <input type="checkbox" className="h-4 w-4 shrink-0 rounded border-slate-300 text-primary-600" checked={included} onChange={() => toggleExclude(itemIndex)} />
                                                <span className="min-w-0 truncate font-semibold text-slate-700 dark:text-slate-200">
                                                    {item.itemName || '-'}{groupName ? <span className="text-xs font-normal text-slate-400"> · {groupName}</span> : null}
                                                </span>
                                            </span>
                                            <span className="tabular shrink-0 text-xs font-bold text-slate-500 dark:text-slate-400">{formatMoney(Number(item.quantity) * Number(item.unitPrice))}</span>
                                        </label>
                                    );
                                })}
                            </div>
                        </div>
                        <div className="tabular text-xs text-slate-500 dark:text-slate-400">
                            {title.ar}{scopeLabel ? ` (${scopeLabel})` : ''}: الإجمالي {formatMoney(figures.finalTotal)} {settings.currency}، المتبقي {formatMoney(figures.remainingAmount)} {settings.currency}
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                            <button
                                type="button"
                                onClick={() => setIsEditing((prev) => !prev)}
                                className={`action-pill rounded-xl px-3 py-2 ${isEditing ? 'border-primary-200 text-primary-600 dark:border-primary-500/30 dark:text-primary-300' : ''}`}
                            >
                                {isEditing ? <Eye size={16} /> : <Pencil size={16} />}
                                <span>{isEditing ? 'معاينة' : 'تعديل نسخة التصدير'}</span>
                            </button>
                            {isChanged ? (
                                <button type="button" onClick={() => { setDraft(copyInvoice(invoice)); setExcluded(new Set()); }} className="action-pill rounded-xl px-3 py-2">
                                    <RotateCcw size={16} /> <span>رجّع الأصل</span>
                                </button>
                            ) : null}
                            <label className="flex cursor-pointer items-center gap-2 text-sm">
                                <input type="checkbox" className="h-4 w-4 rounded border-slate-300 text-primary-600" checked={stamp} onChange={(event) => setStampOn(event.target.checked)} />
                                ختم الدفع
                            </label>
                            {hasGroups ? (
                                <label className="flex cursor-pointer items-center gap-2 text-sm">
                                    <input type="checkbox" className="h-4 w-4 rounded border-slate-300 text-violet-600" checked={groupItems} onChange={(event) => setGroupItems(event.target.checked)} />
                                    تقسيم البنود حسب الأقسام
                                </label>
                            ) : null}
                        </div>
                        {isEditing ? (
                            <span className="text-xs text-amber-600 dark:text-amber-400">التعديل هنا للتصدير بس، الفاتورة الأصلية مش هتتغير.</span>
                        ) : null}
                    </div>

                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                        <button type="button" disabled={isExporting || isEmpty} onClick={() => exportAsImage('whatsapp')} className={actionClass}>
                            <MessageCircle size={16} className="text-emerald-500" /> واتساب
                        </button>
                        <button type="button" disabled={isExporting || isEmpty} onClick={() => exportAsImage('telegram')} className={actionClass}>
                            <Send size={16} className="text-sky-500" /> تيليجرام
                        </button>
                        <button type="button" disabled={isExporting || isEmpty} onClick={() => exportAsImage()} className={actionClass}>
                            <ImageIcon size={16} className="text-indigo-500" /> صورة
                        </button>
                        <button type="button" disabled={isExporting || isEmpty} onClick={() => exportAsPDF()} className={actionClass}>
                            <Download size={16} className="text-rose-500" /> PDF
                        </button>
                        <button type="button" disabled={isExporting || isEmpty} onClick={handlePrint} className={`${actionClass} col-span-2 sm:col-span-1`}>
                            {isExporting ? <Loader2 size={16} className="animate-spin" /> : <Printer size={16} />}
                            {isExporting ? 'جاري التجهيز...' : 'طباعة'}
                        </button>
                    </div>

                    <InvoiceSheet
                        groupItems={groupItems}
                        invoice={scoped.invoice}
                        client={client}
                        subClientName={subClientName}
                        fin={fin}
                        sections={sections}
                        settings={settings}
                        sectionKeys={orderedKeys}
                        isEditing={isEditing}
                        showPaidStamp={stamp}
                        scopeLabel={scopeLabel}
                        onUpdateInvoice={patchDraft}
                        onUpdateItem={updateItem}
                        onDeleteItem={deleteItem}
                        onAddItem={addItem}
                        onMoveItem={isEditing ? moveItem : undefined}
                        onSetItemGroup={isEditing ? setItemGroup : undefined}
                        discountScope={discountScope}
                        onUpdateGroupDiscount={setGroupDiscount}
                    />
                </div>
            </Modal>

            {createPortal(
                <div className="invoice-export-host" aria-hidden="true">
                    <div id={EXPORT_NODE_ID}>
                        <InvoiceSheet
                            groupItems={groupItems}
                            invoice={scoped.invoice}
                            scopeLabel={scopeLabel}
                            client={client}
                            subClientName={subClientName}
                            fin={fin}
                            sections={sections}
                            settings={settings}
                            sectionKeys={orderedKeys}
                            isExport
                            showPaidStamp={stamp}
                        />
                    </div>
                </div>,
                document.body
            )}
        </>
    );
};

export default InvoiceExportModal;


