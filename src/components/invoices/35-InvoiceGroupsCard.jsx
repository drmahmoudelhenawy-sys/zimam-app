import React, { useState } from 'react';
import { ArrowDown, ArrowUp, FolderPlus, Layers, Trash2 } from 'lucide-react';
import { GlassCard } from '../ui/GlassCard';
import { formatMoney, getInvoiceGroups } from '../../utils/calculations';
import { useData } from '../../context/DataContext';

const newGroupId = () => `g${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/**
 * Lets you split one invoice into categories (designs, videos...). Items are moved between
 * categories from the invoice itself; deleting a category leaves its items with no category.
 */
export const InvoiceGroupsCard = ({ invoice, groupList, currency, onChangeGroups, onChangeGroupDiscount }) => {
    const [name, setName] = useState('');
    const { sections, addSection } = useData();
    const groups = getInvoiceGroups(invoice);
    const statsFor = (id) => groupList.find((group) => group.id === id);

    const addGroup = (event) => {
        event.preventDefault();
        const trimmed = name.trim();
        if (!trimmed) return;
        if (!groups.some((group) => String(group.name || '').trim() === trimmed)) {
            onChangeGroups([...groups, { id: newGroupId(), name: trimmed }]);
        }
        addSection(trimmed); // shared registry: the section shows on the homepage and in item forms
        setName('');
    };
    const renameGroup = (id, value) => onChangeGroups(groups.map((group) => (group.id === id ? { ...group, name: value } : group)));
    const moveGroup = (from, to) => {
        if (to < 0 || to >= groups.length) return;
        const next = [...groups];
        const [moved] = next.splice(from, 1);
        next.splice(to, 0, moved);
        onChangeGroups(next);
    };
    const removeGroup = (group) => {
        const count = statsFor(group.id)?.entries.length || 0;
        const message = count
            ? `حذف قسم «${group.name}»؟ البنود اللي فيه (${count}) هتفضل في الفاتورة بس من غير قسم.`
            : `حذف قسم «${group.name}»؟`;
        if (window.confirm(message)) onChangeGroups(groups.filter((item) => item.id !== group.id));
    };

    const none = statsFor('none');

    return (
        <GlassCard className="p-4 lg:p-6 hover:translate-y-0">
            <h3 className="mb-1 flex items-center gap-2 font-bold">
                <Layers size={18} className="text-violet-500" /> أقسام الفاتورة
            </h3>
            <p className="mb-3 text-xs text-slate-500 dark:text-slate-400">
                قسّم البنود (تصميمات، فيديوهات...) وانقل أي بند لقسم تاني من القائمة اللي جنبه في الفاتورة.
            </p>

            <div className="space-y-2">
                {groups.map((group, position) => {
                    const stats = statsFor(group.id);
                    return (
                        <div key={group.id} className="space-y-1.5 rounded-xl border border-violet-100 bg-violet-50/60 p-1.5 dark:border-violet-500/20 dark:bg-violet-500/10">
                        <div className="flex items-center gap-1.5">
                            <input
                                className="glass-input min-w-0 flex-1 px-2 py-1.5 text-sm text-slate-900 dark:text-white"
                                value={group.name}
                                onChange={(event) => renameGroup(group.id, event.target.value)}
                                aria-label="اسم القسم"
                            />
                            <span className="tabular shrink-0 text-xs font-bold text-violet-700 dark:text-violet-300">
                                ({stats?.entries.length || 0}) {formatMoney(stats?.finalTotal || 0)}
                            </span>
                            <button type="button" onClick={() => moveGroup(position, position - 1)} disabled={position === 0} className="rounded-lg p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30" aria-label="لفوق">
                                <ArrowUp size={14} />
                            </button>
                            <button type="button" onClick={() => moveGroup(position, position + 1)} disabled={position === groups.length - 1} className="rounded-lg p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30" aria-label="لتحت">
                                <ArrowDown size={14} />
                            </button>
                            <button type="button" onClick={() => removeGroup(group)} className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-500" aria-label="حذف القسم">
                                <Trash2 size={14} />
                            </button>
                        </div>
                        <label className="flex items-center gap-2 px-1 text-xs font-semibold text-slate-500 dark:text-slate-400">
                            خصم على القسم
                            <input
                                type="number"
                                step="any"
                                min="0"
                                className="glass-input tabular w-24 px-2 py-1 text-xs text-slate-900 dark:text-white"
                                placeholder="0"
                                value={invoice.groupDiscounts?.[group.id] ?? ''}
                                onChange={(event) => onChangeGroupDiscount(group.id, event.target.value)}
                            />
                            <span>{currency}</span>
                        </label>
                        </div>
                    );
                })}

                {groups.length > 0 && none ? (
                    <div className="flex items-center justify-between px-2 text-xs text-slate-500">
                        <span>بدون قسم ({none.entries.length})</span>
                        <span className="tabular font-bold">{formatMoney(none.finalTotal)} {currency}</span>
                    </div>
                ) : null}
            </div>

            <form onSubmit={addGroup} className="mt-3 flex gap-2">
                <input
                    className="glass-input min-w-0 flex-1 text-sm text-slate-900 dark:text-white"
                    placeholder="اسم قسم جديد، مثلًا: تصميمات"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    list="section-registry-options"
                />
                <datalist id="section-registry-options">
                    {sections.map((section) => (
                        <option key={section.id} value={section.name} />
                    ))}
                </datalist>
                <button
                    type="submit"
                    disabled={!name.trim()}
                    className="flex shrink-0 items-center gap-1 rounded-xl bg-violet-600 px-3 py-2 text-sm font-bold text-white hover:bg-violet-700 disabled:opacity-50"
                >
                    <FolderPlus size={16} /> إضافة
                </button>
            </form>
        </GlassCard>
    );
};

export default InvoiceGroupsCard;

