import { ALL_SECTIONS, SECTION_SETTLED, WORK_DONE, WORK_IN_PROGRESS } from '../../utils/calculations';

export const SCOPE_ALL = 'all';

export const invoiceStatusLabels = {
    paid: 'مدفوعة',
    partially_paid: 'مدفوعة جزئيًا',
    overdue: 'متأخرة',
    unpaid: 'غير مدفوعة',
};

export const invoiceStatusStyles = {
    paid: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30',
    partially_paid: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30',
    overdue: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/30',
    unpaid: 'bg-slate-500/10 text-slate-600 dark:text-slate-300 border border-slate-400/30',
};

export const sectionLabels = {
    [WORK_DONE]: 'خلصان (مستحق)',
    [WORK_IN_PROGRESS]: 'جاري التنفيذ',
    [SECTION_SETTLED]: 'اتحاسب',
};

/** Ready-made invoice types: each one decides which sections the client sees. */
export const invoicePresets = [
    { id: 'full', label: 'الفاتورة كاملة', keys: ALL_SECTIONS },
    { id: 'due', label: 'المستحق بس', keys: [WORK_DONE, WORK_IN_PROGRESS] },
    { id: 'done', label: 'الخلصان', keys: [WORK_DONE] },
    { id: 'progress', label: 'الجاري', keys: [WORK_IN_PROGRESS] },
    { id: 'paid', label: 'إيصال المدفوع', keys: [SECTION_SETTLED] },
];

const sameKeys = (a, b) => a.length === b.length && a.every((key) => b.includes(key));

export const sheetTitleFor = (keys) => {
    if (sameKeys(keys, [WORK_DONE])) return { ar: 'فاتورة أعمال منتهية', en: 'COMPLETED WORK', suffix: '_completed', share: 'فاتورة الأعمال المنتهية' };
    if (sameKeys(keys, [WORK_IN_PROGRESS])) return { ar: 'فاتورة أعمال جارية', en: 'WORK IN PROGRESS', suffix: '_in_progress', share: 'فاتورة الأعمال الجاري تنفيذها' };
    if (sameKeys(keys, [SECTION_SETTLED])) return { ar: 'إيصال سداد', en: 'PAYMENT RECEIPT', suffix: '_receipt', share: 'إيصال سداد البنود المدفوعة' };
    if (sameKeys(keys, [WORK_DONE, WORK_IN_PROGRESS])) return { ar: 'فاتورة مستحقات', en: 'AMOUNT DUE', suffix: '_due', share: 'فاتورة المستحقات' };
    return { ar: 'فاتورة', en: 'INVOICE', suffix: '', share: 'فاتورتك' };
};

/** Keeps the order of sections the same no matter the order they were ticked in. */
export const orderSections = (keys) => ALL_SECTIONS.filter((key) => keys.includes(key));

