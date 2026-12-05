import React from 'react';
import { BadgeCheck, Check, Plus, RotateCcw, Trash2, Undo2 } from 'lucide-react';
import AppLogo from '../shared/AppLogo';
import BrandSignature from '../shared/BrandSignature';
import {
    ALL_SECTIONS,
    GROUP_NONE,
    SECTION_SETTLED,
    WORK_DONE,
    WORK_IN_PROGRESS,
    combineSections,
    formatMoney,
    getInvoiceGroups,
    getItemGroupId,
    getItemTotal,
    getWorkStatus,
    listInvoiceGroups,
    roundMoney,
} from '../../utils/calculations';
import { invoiceStatusLabels, orderSections, sheetTitleFor } from './invoiceLabels';

const sectionStyles = {
    [WORK_DONE]: { label: 'أعمال منتهية', total: 'إجمالي الخلصان', dot: 'bg-emerald-500', text: 'text-emerald-700', bar: 'bg-emerald-50 border-emerald-200' },
    [WORK_IN_PROGRESS]: { label: 'أعمال جاري تنفيذها', total: 'إجمالي الجاري', dot: 'bg-amber-500', text: 'text-amber-700', bar: 'bg-amber-50 border-amber-200' },
    [SECTION_SETTLED]: { label: 'تم المحاسبة عليه', total: 'خلصان واتدفع', dot: 'bg-sky-500', text: 'text-sky-700', bar: 'bg-sky-50 border-sky-200' },
};

const statusChipStyles = {
    paid: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    partially_paid: 'bg-amber-50 text-amber-700 border-amber-200',
    overdue: 'bg-rose-50 text-rose-700 border-rose-200',
    unpaid: 'bg-slate-100 text-slate-600 border-slate-200',
};

const rowGrid = 'grid grid-cols-[1.25rem_minmax(0,1fr)_2.25rem_3.75rem_4.5rem] gap-x-2 sm:grid-cols-[2rem_minmax(0,1fr)_4.5rem_7rem_7.5rem] sm:gap-x-3';

const Ltr = ({ children }) => <span dir="ltr" className="inline-block">{children}</span>;

const PaidStamp = () => (
    <div className="inline-block rotate-[-8deg] rounded-xl border-[3px] border-emerald-600 bg-emerald-50 px-6 py-2.5 text-center">
        <div className="text-2xl font-black text-emerald-600">PAID</div>
        <div className="mt-0.5 text-xs font-bold text-emerald-700">مدفوع بالكامل</div>
    </div>
);

const SummaryBox = ({ label, value, currency, tone = 'text-slate-900' }) => (
    <div className="min-w-0 rounded-xl bg-[#f4f0ff] px-2.5 py-2.5 sm:px-4 sm:py-3">
        <div className="text-xs font-semibold text-[#7c6aa8]">{label}</div>
        <div className={`tabular mt-1 truncate text-sm font-extrabold sm:text-lg ${tone}`}>
            {formatMoney(value)} <span className="text-xs font-semibold">{currency}</span>
        </div>
    </div>
);

const InfoCard = ({ label, children }) => (
    <div className="min-w-0 rounded-xl bg-[#f4f0ff] px-3 py-2.5 sm:px-4 sm:py-3">
        <div className="text-xs font-semibold text-[#7c6aa8]">{label}</div>
        <div className="mt-1 min-w-0">{children}</div>
    </div>
);

const TotalRow = ({ label, value, currency, sign = '', tone = 'text-slate-700' }) => (
    <div className={`flex items-baseline justify-between gap-4 text-sm ${tone}`} data-pdf-block>
        <span>{label}</span>
        <span className="tabular whitespace-nowrap font-semibold">
            {sign}{formatMoney(value)} {currency}
        </span>
    </div>
);

const smallButtonClass = 'inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-bold transition-colors';

const MoveItemButton = ({ status, index, onMoveItem }) =>
    status === WORK_IN_PROGRESS ? (
        <button
            type="button"
            onClick={() => onMoveItem(index, WORK_DONE)}
            className={`${smallButtonClass} border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100`}
        >
            <Check size={13} /> خلص، انقله للمنتهية
        </button>
    ) : (
        <button
            type="button"
            onClick={() => onMoveItem(index, WORK_IN_PROGRESS)}
            className={`${smallButtonClass} border-amber-300 bg-amber-50 text-amber-700 hover:bg-amber-100`}
        >
            <RotateCcw size={13} /> انقله لجاري التنفيذ
        </button>
    );

const SettleButton = ({ item, index, onSettleItem, onUnsettleItem }) =>
    item.settled ? (
        onUnsettleItem ? (
            <button
                type="button"
                onClick={() => onUnsettleItem(index)}
                className={`${smallButtonClass} border-slate-300 bg-white text-slate-600 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600`}
            >
                <Undo2 size={13} /> تراجع عن الدفع
            </button>
        ) : null
    ) : onSettleItem ? (
        <button
            type="button"
            onClick={() => onSettleItem(index)}
            className={`${smallButtonClass} border-sky-300 bg-sky-50 text-sky-700 hover:bg-sky-100`}
        >
            <BadgeCheck size={13} /> اتدفع
        </button>
    ) : null;

const SettledNote = ({ item }) =>
    item.settled ? (
        <div className="mt-1 text-xs font-semibold text-sky-700">
            اتدفع{item.settledAt ? <> يوم <Ltr>{item.settledAt}</Ltr></> : null}
            {item.settleMethod ? ` • ${item.settleMethod}` : ''}
            {item.settleNotes ? ` • ${item.settleNotes}` : ''}
        </div>
    ) : null;

const GroupSelect = ({ item, index, groups, onSetItemGroup }) => (
    <select
        className="rounded-lg border border-violet-200 bg-violet-50 px-1.5 py-1 text-xs font-bold text-violet-700"
        value={getItemGroupId(item, groups)}
        onChange={(event) => onSetItemGroup(index, event.target.value === GROUP_NONE ? null : event.target.value)}
        aria-label="قسم البند"
    >
        {groups.map((group) => (
            <option key={group.id} value={group.id}>
                {group.name || 'قسم'}
            </option>
        ))}
        <option value={GROUP_NONE}>بدون قسم</option>
    </select>
);

const GroupHeader = ({ name, subtotal, currency }) => (
    <div className="mt-3 flex items-center justify-between gap-3 border-b-2 border-violet-200 px-1 pb-1.5 pt-1 break-after-avoid" data-pdf-block>
        <span className="text-sm font-extrabold text-violet-700">{name}</span>
        <span className="tabular whitespace-nowrap text-xs font-bold text-violet-700">{formatMoney(subtotal)} {currency}</span>
    </div>
);

const EditableItemRow = ({ item, index, groups, onUpdateItem, onDeleteItem, onMoveItem, onSetItemGroup }) => (
    <div className="space-y-2 border-b border-slate-200 py-3">
        <textarea
            rows={2}
            className="paper-field resize-none"
            placeholder="وصف الخدمة"
            value={item.itemName}
            onChange={(event) => onUpdateItem(index, 'itemName', event.target.value)}
        />
        <div className="grid grid-cols-[1fr_1fr_1fr_auto] items-end gap-2">
            <label className="text-xs font-semibold text-slate-500">
                الكمية
                <input
                    type="number"
                    step="any"
                    className="paper-field tabular mt-1 text-center"
                    value={item.quantity}
                    onChange={(event) => onUpdateItem(index, 'quantity', event.target.value)}
                />
            </label>
            <label className="text-xs font-semibold text-slate-500">
                السعر
                <input
                    type="number"
                    step="any"
                    className="paper-field tabular mt-1 text-center"
                    value={item.unitPrice}
                    onChange={(event) => onUpdateItem(index, 'unitPrice', event.target.value)}
                />
            </label>
            <div className="text-xs font-semibold text-slate-500">
                الإجمالي
                <div className="tabular mt-1 py-1.5 text-sm font-bold text-slate-900">
                    {formatMoney(Number(item.quantity) * Number(item.unitPrice))}
                </div>
            </div>
            <button
                type="button"
                onClick={() => onDeleteItem(index)}
                className="rounded-lg p-2.5 text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-500"
                aria-label="حذف البند"
            >
                <Trash2 size={16} />
            </button>
        </div>
        <SettledNote item={item} />
        <div className="flex flex-wrap items-center gap-1.5">
            {!item.settled && onMoveItem ? <MoveItemButton status={getWorkStatus(item)} index={index} onMoveItem={onMoveItem} /> : null}
            {onSetItemGroup && groups.length > 0 ? <GroupSelect item={item} index={index} groups={groups} onSetItemGroup={onSetItemGroup} /> : null}
        </div>
    </div>
);

const ItemRow = ({ item, index, position, groups, onMoveItem, onSettleItem, onUnsettleItem, onSetItemGroup }) => {
    const canGroup = onSetItemGroup && groups.length > 0;
    const hasActions = onMoveItem || onSettleItem || onUnsettleItem || canGroup;
    return (
        <div className={`${rowGrid} items-start border-b border-slate-100 py-3 text-sm break-inside-avoid`} data-pdf-block>
            <div className="tabular pt-0.5 text-center text-xs font-semibold text-slate-400">{position}</div>
            <div className="min-w-0">
                <div className="whitespace-pre-wrap break-words font-semibold leading-6 text-slate-800">{item.itemName || '-'}</div>
                <SettledNote item={item} />
                {hasActions ? (
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                        <SettleButton item={item} index={index} onSettleItem={onSettleItem} onUnsettleItem={onUnsettleItem} />
                        {!item.settled && onMoveItem ? <MoveItemButton status={getWorkStatus(item)} index={index} onMoveItem={onMoveItem} /> : null}
                        {canGroup ? <GroupSelect item={item} index={index} groups={groups} onSetItemGroup={onSetItemGroup} /> : null}
                    </div>
                ) : null}
            </div>
            <div className="tabular text-center text-slate-700">{Number(item.quantity).toLocaleString('en-US')}</div>
            <div className="tabular text-center text-slate-700">{formatMoney(item.unitPrice)}</div>
            <div className="tabular pl-2 text-left font-bold text-slate-900">{formatMoney(Number(item.quantity) * Number(item.unitPrice))}</div>
        </div>
    );
};

const ItemsHeader = () => (
    <div className={`${rowGrid} rounded-lg bg-[#6d28d9] py-2 text-xs font-bold text-white break-after-avoid`} data-pdf-block>
        <div className="text-center">#</div>
        <div>البيان</div>
        <div className="text-center">الكمية</div>
        <div className="text-center">السعر</div>
        <div className="pl-2 text-left">الإجمالي</div>
    </div>
);

const SectionHeader = ({ status, subtotal, currency }) => {
    const style = sectionStyles[status];
    return (
        <div className={`mb-2 flex items-center justify-between gap-3 rounded-lg border px-3 py-2 break-after-avoid ${style.bar}`} data-pdf-block>
            <div className={`flex items-center gap-2 text-sm font-extrabold ${style.text}`}>
                <span className={`h-2 w-2 rounded-full ${style.dot}`} />
                {style.label}
            </div>
            <div className={`tabular text-sm font-bold ${style.text}`}>{formatMoney(subtotal)} {currency}</div>
        </div>
    );
};

/**
 * The document the client receives. Used on screen and for image, PDF and print,
 * so what you see is exactly what gets sent. It stays white in dark mode on purpose.
 * `sectionKeys` picks which parts the client sees: finished, in progress, already paid.
 */
export const InvoiceSheet = ({
    invoice,
    client,
    subClientName,
    fin,
    sections,
    settings,
    sectionKeys = ALL_SECTIONS,
    isEditing = false,
    isExport = false,
    showPaidStamp = false,
    scopeLabel = '',
    groupItems = true,
    // Owner-only: the work-status totals strip (خلصان/جاري/محاسبة عليه) never goes to the client.
    showStatusTotals = false,
    discountScope = null,
    onUpdateGroupDiscount,
    onUpdateInvoice,
    onUpdateItem,
    onDeleteItem,
    onAddItem,
    onMoveItem,
    onSettleItem,
    onUnsettleItem,
    onSetItemGroup,
}) => {
    const currency = settings.currency;
    const keys = orderSections(sectionKeys);
    const title = sheetTitleFor(keys);
    const isWhole = keys.length === ALL_SECTIONS.length;
    const figures = combineSections(sections, keys);

    const scopeSections = keys.map((status) => sections[status]);
    const tableSections = isEditing
        ? scopeSections.filter((section) => section.status !== SECTION_SETTLED || section.entries.length > 0)
        : scopeSections.filter((section) => section.entries.length > 0);
    const showSectionHeaders = tableSections.length > 1 || !isWhole;
    const sectionsWithItems = scopeSections.filter((section) => section.entries.length > 0);

    // Categories: inside each section the items are listed under their category, with its subtotal.
    // groupItems=false flattens the list for the client: no category headers or subtotals, items under each other.
    const groups = groupItems ? getInvoiceGroups(invoice) : [];
    const groupOrder = [...groups, { id: GROUP_NONE, name: 'بدون قسم' }];
    const blocksFor = (section) => {
        if (groups.length === 0) return [{ id: GROUP_NONE, name: '', entries: section.entries, header: false }];
        const showEmpty = isEditing && section.status !== SECTION_SETTLED;
        return groupOrder
            .map((group) => ({ ...group, entries: section.entries.filter(({ item }) => getItemGroupId(item, groups) === group.id), header: true }))
            .filter((block) => block.entries.length > 0 || (showEmpty && block.id !== GROUP_NONE));
    };
    const scopeEntries = scopeSections.flatMap((section) => section.entries);
    // Each category's total after its own discount and its share of the invoice's; when only some
    // work-status sections are shown, the category counts by the part of it that is shown.
    const groupList = groups.length > 0 ? listInvoiceGroups(invoice) : [];
    const groupTotals = groupList
        .map((group) => {
            const list = scopeEntries.filter(({ item }) => getItemGroupId(item, groups) === group.id);
            const shown = list.reduce((sum, { item }) => sum + getItemTotal(item), 0);
            const part = group.subtotal > 0 ? shown / group.subtotal : list.length === group.entries.length ? 1 : 0;
            return { ...group, count: list.length, total: group.finalTotal * part };
        })
        .filter((group) => group.count > 0);
    // Client-facing sheet: internal work-status sections are owner info. The client gets one
    // continuous table, organized by category when grouped. Editing keeps the status structure.
    const mergeForClient = !showStatusTotals && !isEditing;
    const displaySections = mergeForClient
        ? [{ status: 'merged', entries: tableSections.flatMap((section) => section.entries) }]
        : tableSections;

    const editInvoiceDiscount = isEditing && !discountScope;
    const editGroupDiscount = isEditing && discountScope && discountScope !== 'locked';
    const groupDiscountValue = editGroupDiscount ? Number(discountScope.value) || 0 : 0;
    const sharedDiscount = roundMoney(figures.discountAmount - groupDiscountValue);

    let statusKey = 'unpaid';
    if (figures.finalTotal > 0 && figures.remainingAmount <= 0) statusKey = 'paid';
    else if (figures.totalPaid > 0) statusKey = 'partially_paid';
    else if (isWhole && fin.status === 'overdue') statusKey = 'overdue';

    const showCashPayments = figures.cashPaid > 0;
    const paymentRows = [
        ...(fin.advance > 0 ? [{ id: 'advance', amount: fin.advance, method: 'دفعة مقدمة', paymentDate: invoice.issueDate, notes: '' }] : []),
        ...[...fin.relatedPayments].sort((a, b) => (a.paymentDate || '').localeCompare(b.paymentDate || '')),
    ];

    return (
        <div
            dir="rtl"
            className={`relative overflow-hidden bg-white text-slate-900 ${isExport ? '' : 'rounded-2xl border border-white/70 shadow-xl sm:rounded-3xl'}`}
        >
            <header className="bg-[linear-gradient(135deg,#4c1d95,#7c3aed)] px-4 py-6 text-white sm:px-10 sm:py-8" data-pdf-block>
                <div className="flex items-center gap-3 sm:gap-5">
                    <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-white p-2 shadow-md sm:h-20 sm:w-20">
                        {settings.logoDataUrl ? (
                            <img src={settings.logoDataUrl} alt={settings.studioName} className="max-h-full max-w-full object-contain" />
                        ) : (
                            <AppLogo variant="color" className="max-h-full max-w-full object-contain" />
                        )}
                    </div>
                    <div className="min-w-0">
                        <h2 className="text-2xl font-black leading-8 sm:text-4xl sm:leading-10">{title.ar}</h2>
                        <div className="mt-1 text-sm font-bold text-violet-200 sm:text-base"><Ltr>{invoice.invoiceNumber}</Ltr></div>
                        <div className="break-words text-xs font-semibold text-violet-200/90 sm:text-sm">{settings.studioName}</div>
                    </div>
                    <div className="mr-auto shrink-0 pl-1 text-left text-xs font-bold tracking-[0.25em] text-violet-300/80">{title.en}</div>
                </div>
                {scopeLabel ? <div className="mt-3 break-words text-sm font-extrabold text-violet-100">{scopeLabel}</div> : null}
            </header>

            <div className={isExport ? 'p-10 pt-7' : 'p-4 pt-5 sm:p-8 sm:pt-6 lg:p-10 lg:pt-7'}>
                <section className="grid grid-cols-1 gap-2 sm:grid-cols-3 sm:gap-3" data-pdf-block>
                    <InfoCard label="العميل">
                        <div className="break-words text-sm font-extrabold leading-6 text-slate-900 sm:text-base">{client?.name || 'عميل غير محدد'}</div>
                        {subClientName ? <div className="break-words text-xs font-semibold leading-5 text-[#4c1d95]">الجهة التابعة: {subClientName}</div> : null}
                        {client?.companyBrand ? <div className="break-words text-xs leading-5 text-slate-500">{client.companyBrand}</div> : null}
                        {client?.phone ? <div className="text-xs leading-5 text-slate-500"><Ltr>{client.phone}</Ltr></div> : null}
                    </InfoCard>

                    <InfoCard label="الحالة">
                        <div>
                            <span className={`inline-block rounded-full border px-2.5 py-0.5 text-xs font-bold ${statusChipStyles[statusKey]}`}>
                                {invoiceStatusLabels[statusKey]}
                            </span>
                        </div>
                    </InfoCard>

                    <InfoCard label="التاريخ">
                        <div className="text-sm font-bold text-slate-900">
                            {isEditing ? (
                                <input
                                    type="date"
                                    className="paper-field w-40 text-left"
                                    value={invoice.issueDate || ''}
                                    onChange={(event) => onUpdateInvoice({ issueDate: event.target.value })}
                                />
                            ) : (
                                <Ltr>{invoice.issueDate || '-'}</Ltr>
                            )}
                        </div>
                        {invoice.dueDate ? (
                            <div className="mt-0.5 text-xs font-semibold text-slate-500">الاستحقاق: <Ltr>{invoice.dueDate}</Ltr></div>
                        ) : null}
                    </InfoCard>
                </section>

                <section className="grid grid-cols-3 gap-2 py-5 sm:gap-3" data-pdf-block>
                    <SummaryBox label="الإجمالي" value={figures.finalTotal} currency={currency} />
                    <SummaryBox label="المدفوع" value={figures.totalPaid} currency={currency} tone="text-emerald-700" />
                    <SummaryBox
                        label="المتبقي"
                        value={figures.remainingAmount}
                        currency={currency}
                        tone={figures.remainingAmount > 0 ? 'text-rose-600' : 'text-emerald-700'}
                    />
                </section>

                {showStatusTotals && sectionsWithItems.length > 1 ? (
                    <section className="-mt-2 mb-5 flex flex-wrap gap-2" data-pdf-block>
                        {sectionsWithItems.map((section) => {
                            const style = sectionStyles[section.status];
                            return (
                                <div key={section.status} className={`flex min-w-[10rem] flex-1 items-center justify-between gap-2 rounded-lg border px-3 py-2 ${style.bar}`}>
                                    <span className={`flex min-w-0 items-center gap-1.5 text-xs font-bold ${style.text}`}>
                                        <span className={`h-2 w-2 rounded-full ${style.dot}`} />
                                        {style.total}
                                    </span>
                                    <span className={`tabular whitespace-nowrap text-sm font-extrabold ${style.text}`}>
                                        {formatMoney(section.finalTotal)} {currency}
                                    </span>
                                </div>
                            );
                        })}
                    </section>
                ) : null}

                {groups.length > 0 && groupTotals.length > 1 ? (
                    <section className="-mt-2 mb-5 rounded-xl border border-violet-200 bg-violet-50/60 p-3" data-pdf-block>
                        <div className="mb-2 text-xs font-extrabold text-violet-700">إجمالي كل قسم</div>
                        <div className="grid grid-cols-1 gap-x-6 gap-y-1.5 sm:grid-cols-2">
                            {groupTotals.map((group) => (
                                <div key={group.id} className="flex items-baseline justify-between gap-3 text-sm">
                                    <span className="min-w-0 break-words font-semibold text-slate-700">
                                        {group.name || 'قسم'} <span className="text-xs text-slate-400">({group.count})</span>
                                    </span>
                                    <span className="tabular whitespace-nowrap font-extrabold text-violet-700">
                                        {formatMoney(group.total)} {currency}
                                    </span>
                                </div>
                            ))}
                        </div>
                    </section>
                ) : null}

                <section className="space-y-6">
                    {tableSections.length === 0 ? (
                        <p className="rounded-xl bg-slate-50 py-8 text-center text-sm text-slate-500">لا توجد بنود في هذا القسم.</p>
                    ) : null}

                    {displaySections.map((section) => (
                        <div key={section.status}>
                            {!mergeForClient && showSectionHeaders ? <SectionHeader status={section.status} subtotal={section.subtotal} currency={currency} /> : null}
                            {!isEditing ? <ItemsHeader /> : null}
                            {blocksFor(section).map((block, blockIndex, blocks) => {
                                const offset = blocks.slice(0, blockIndex).reduce((sum, previous) => sum + previous.entries.length, 0);
                                const subtotal = block.entries.reduce((sum, { item }) => sum + getItemTotal(item), 0);
                                return (
                                    <div key={block.id}>
                                        {block.header ? <GroupHeader name={block.name || 'قسم'} subtotal={subtotal} currency={currency} /> : null}
                                        {block.entries.map(({ item, index }, position) =>
                                            isEditing ? (
                                                <EditableItemRow
                                                    key={index}
                                                    item={item}
                                                    index={index}
                                                    groups={groups}
                                                    onUpdateItem={onUpdateItem}
                                                    onDeleteItem={onDeleteItem}
                                                    onMoveItem={onMoveItem}
                                                    onSetItemGroup={onSetItemGroup}
                                                />
                                            ) : (
                                                <ItemRow
                                                    key={index}
                                                    item={item}
                                                    index={index}
                                                    position={offset + position + 1}
                                                    groups={groups}
                                                    onMoveItem={onMoveItem}
                                                    onSettleItem={onSettleItem}
                                                    onUnsettleItem={onUnsettleItem}
                                                    onSetItemGroup={onSetItemGroup}
                                                />
                                            )
                                        )}
                                        {isEditing && block.header && block.id !== GROUP_NONE && section.status !== SECTION_SETTLED && onAddItem ? (
                                            <button
                                                type="button"
                                                onClick={() => onAddItem(section.status, block.id)}
                                                className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-violet-600 hover:text-violet-700"
                                            >
                                                <Plus size={14} /> بند جديد في {block.name || 'القسم'}
                                            </button>
                                        ) : null}
                                    </div>
                                );
                            })}
                            {isEditing && section.status !== SECTION_SETTLED && onAddItem ? (
                                <button
                                    type="button"
                                    onClick={() => onAddItem(section.status)}
                                    className="mt-3 inline-flex items-center gap-1 text-sm font-bold text-primary-600 hover:text-primary-700"
                                >
                                    <Plus size={16} /> إضافة بند هنا
                                </button>
                            ) : null}
                        </div>
                    ))}
                </section>

                <section className="mt-6 flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
                    <div className="order-2 min-w-0 flex-1 space-y-4 sm:order-1">
                        {isEditing ? (
                            <label className="block text-xs font-bold text-slate-500">
                                ملاحظات الفاتورة
                                <textarea
                                    rows={3}
                                    className="paper-field mt-1"
                                    placeholder="أضف ملاحظة أو تعليمات للعميل..."
                                    value={invoice.notes || ''}
                                    onChange={(event) => onUpdateInvoice({ notes: event.target.value })}
                                />
                            </label>
                        ) : invoice.notes ? (
                            <div className="rounded-xl bg-[#f4f0ff] p-3 text-sm">
                                <div className="mb-1 text-xs font-bold text-[#7c6aa8]">ملاحظات</div>
                                <div className="whitespace-pre-wrap break-words leading-6 text-slate-700">{invoice.notes}</div>
                            </div>
                        ) : null}

                        {showPaidStamp ? <div className="py-2 pr-2"><PaidStamp /></div> : null}
                    </div>

                    <div className="order-1 w-full shrink-0 space-y-2 rounded-xl bg-[#f4f0ff] p-4 break-inside-avoid sm:order-2 sm:w-[21rem]" data-pdf-block>
                        <TotalRow label={figures.discountAmount > 0 ? 'الإجمالي قبل الخصم' : 'مجموع البنود'} value={figures.subtotal} currency={currency} />

                        {editGroupDiscount ? (
                            <>
                                <div className="flex items-center justify-between gap-2 text-sm text-violet-700">
                                    <span className="min-w-0 break-words font-semibold">خصم على {discountScope.name}</span>
                                    <input
                                        type="number"
                                        step="any"
                                        min="0"
                                        className="paper-field tabular w-24 text-left"
                                        value={discountScope.value ?? ''}
                                        onChange={(event) => onUpdateGroupDiscount(discountScope.groupId, event.target.value)}
                                    />
                                </div>
                                {sharedDiscount > 0 ? (
                                    <TotalRow label="نصيبه من خصم الفاتورة" value={sharedDiscount} currency={currency} sign="- " tone="text-[#15803d]" />
                                ) : null}
                            </>
                        ) : editInvoiceDiscount ? (
                            <div className="flex items-center justify-between gap-2 text-sm text-slate-700">
                                <div className="flex items-center gap-2">
                                    <span>الخصم</span>
                                    <select
                                        className="paper-field w-auto px-1.5 py-1 text-xs"
                                        value={invoice.discountType}
                                        onChange={(event) => onUpdateInvoice({ discountType: event.target.value })}
                                    >
                                        <option value="fixed">قيمة</option>
                                        <option value="percent">%</option>
                                    </select>
                                </div>
                                <input
                                    type="number"
                                    step="any"
                                    className="paper-field tabular w-24 text-left"
                                    value={invoice.discountValue}
                                    onChange={(event) => onUpdateInvoice({ discountValue: event.target.value })}
                                />
                            </div>
                        ) : figures.discountAmount > 0 ? (
                            <TotalRow
                                label={invoice.discountType === 'percent' && !Object.values(invoice.groupDiscounts || {}).some((value) => Number(value) > 0) ? `الخصم (${invoice.discountValue}%)` : 'الخصم'}
                                value={figures.discountAmount}
                                currency={currency}
                                sign="- "
                                tone="text-[#15803d]"
                            />
                        ) : null}

                        {figures.additionalFees > 0 ? <TotalRow label="رسوم إضافية" value={figures.additionalFees} currency={currency} sign="+ " /> : null}
                        {figures.taxAmount > 0 ? <TotalRow label={`ضريبة (${invoice.taxRate}%)`} value={figures.taxAmount} currency={currency} sign="+ " /> : null}

                        <div className="mt-1 border-t-2 border-[#6d28d9] pt-2" data-pdf-block>
                            <div className="flex items-baseline justify-between gap-4">
                                <span className="text-sm font-extrabold text-[#4c1d95]">{figures.discountAmount > 0 ? 'الصافي المستحق' : 'الإجمالي'}</span>
                                <span className="tabular whitespace-nowrap text-lg font-black text-[#4c1d95]">
                                    {formatMoney(figures.finalTotal)} {currency}
                                </span>
                            </div>
                        </div>

                        {figures.settledPaid > 0 ? (
                            <TotalRow label={mergeForClient ? 'المدفوع' : 'تم المحاسبة عليه'} value={figures.settledPaid} currency={currency} sign="- " tone="text-sky-700" />
                        ) : null}
                        {figures.cashPaid > 0 ? (
                            <TotalRow label="دفعات سابقة" value={figures.cashPaid} currency={currency} sign="- " tone="text-primary-700" />
                        ) : null}

                        <div className={`flex items-center justify-between gap-4 rounded-lg px-3 py-2.5 ${figures.remainingAmount > 0 ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700'}`}>
                            <span className="text-sm font-extrabold">المتبقي المطلوب</span>
                            <span className="tabular whitespace-nowrap text-lg font-black">{formatMoney(figures.remainingAmount)} {currency}</span>
                        </div>
                    </div>
                </section>

                {!mergeForClient && showCashPayments && !isWhole ? (
                    <p className="mt-3 text-xs leading-5 text-slate-500" data-pdf-block>
                        الدفعات السابقة تتخصم من الأعمال المنتهية أولًا، والزيادة تتخصم من الأعمال الجاري تنفيذها.
                    </p>
                ) : null}

                {showCashPayments && isWhole && paymentRows.length > 0 ? (
                    <section className="mt-6">
                        <h3 className="mb-2 text-sm font-extrabold text-slate-800" data-pdf-block>الدفعات المسددة</h3>
                        <div className="overflow-hidden rounded-xl border border-slate-200">
                            {paymentRows.map((payment, position) => (
                                <div
                                    key={payment.id}
                                    className={`grid grid-cols-[6.5rem_minmax(0,1fr)_auto] items-baseline gap-x-3 px-3 py-2 text-sm ${position > 0 ? 'border-t border-slate-100' : ''}`}
                                    data-pdf-block
                                >
                                    <div className="tabular text-slate-500"><Ltr>{payment.paymentDate || '-'}</Ltr></div>
                                    <div className="min-w-0 break-words text-slate-700">
                                        {payment.method}{payment.notes ? ` — ${payment.notes}` : ''}
                                    </div>
                                    <div className="tabular whitespace-nowrap text-left font-bold text-emerald-700">
                                        {formatMoney(payment.amount)} {currency}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </section>
                ) : null}

                <footer className="mt-8 space-y-5 border-t border-slate-200 pt-6" data-pdf-block>
                    {settings.defaultFooterText ? (
                        <p className="mx-auto max-w-md break-words text-center text-xs leading-5 text-slate-500">{settings.defaultFooterText}</p>
                    ) : null}
                    <BrandSignature settings={settings} light />
                </footer>
            </div>
        </div>
    );
};

export default InvoiceSheet;


