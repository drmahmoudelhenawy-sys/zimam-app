import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Plus,
    Search,
    Edit2,
    Trash2,
    Phone,
    MessageCircle,
    LayoutGrid,
    List,
    Hammer,
    Receipt,
} from 'lucide-react';
import { useData } from '../context/DataContext';
import { WORK_IN_PROGRESS, calculateClientOutstanding, formatMoney, getWorkStatus } from '../utils/calculations';
import { toWhatsappNumber } from '../utils/exportUtils';
import { Button } from '../components/ui/Button';
import { Input, Select } from '../components/ui/Input';
import { Modal } from '../components/ui/Modal';

const categories = [
    { label: 'الكل', value: 'all' },
    { label: 'جديد', value: 'جديد' },
    { label: 'دائم', value: 'دائم' },
    { label: 'VIP', value: 'VIP' },
    { label: 'شركة', value: 'شركة' },
    { label: 'عليه مديونية', value: 'has_debt' },
];

const categoryStyles = {
    VIP: 'bg-amber-500/15 text-amber-600 dark:text-amber-300 border-amber-500/20',
    'شركة': 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 border-indigo-500/20',
    'دائم': 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border-emerald-500/20',
    default: 'bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-white/10',
};

const cleanPhone = (phone) => (phone || '').replace(/[^0-9+]/g, '');

const stopAnd = (action) => (event) => {
    event.stopPropagation();
    action();
};

const CategoryChip = ({ category }) => (
    <span className={`shrink-0 whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-bold ${categoryStyles[category] || categoryStyles.default}`}>
        {category}
    </span>
);

const WorkloadChips = ({ client }) => (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
        <span className="inline-flex items-center gap-1"><Receipt size={12} /> <span className="tabular">{client.invoiceCount}</span> فاتورة</span>
        {client.inProgressCount > 0 ? (
            <span className="inline-flex items-center gap-1 font-semibold text-indigo-600 dark:text-indigo-300">
                <Hammer size={12} /> <span className="tabular">{client.inProgressCount}</span> جاري
            </span>
        ) : null}
    </div>
);

const ContactButtons = ({ phone }) =>
    phone ? (
        <>
            <a
                href={`tel:${phone}`}
                onClick={(event) => event.stopPropagation()}
                className="rounded-xl bg-slate-100 p-2 text-slate-600 hover:text-primary-500 active:scale-90 dark:bg-white/5 dark:text-slate-300"
                title="اتصال"
                aria-label="اتصال"
            >
                <Phone size={14} />
            </a>
            <a
                href={`https://wa.me/${toWhatsappNumber(phone)}`}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(event) => event.stopPropagation()}
                className="rounded-xl bg-emerald-500/15 p-2 text-emerald-600 active:scale-90 dark:text-emerald-400"
                title="واتساب"
                aria-label="واتساب"
            >
                <MessageCircle size={14} />
            </a>
        </>
    ) : null;

const ManageButtons = ({ onEdit, onDelete }) => (
    <>
        <button onClick={stopAnd(onEdit)} className="rounded-xl p-2 text-slate-400 hover:text-slate-700 active:scale-90 dark:hover:text-slate-200" title="تعديل" aria-label="تعديل">
            <Edit2 size={14} />
        </button>
        <button onClick={stopAnd(onDelete)} className="rounded-xl p-2 text-slate-400 hover:text-rose-500 active:scale-90" title="حذف" aria-label="حذف">
            <Trash2 size={14} />
        </button>
    </>
);

const ClientAvatar = ({ name, className }) => (
    <div className={`flex shrink-0 items-center justify-center rounded-xl bg-gradient-to-tr from-primary-600 to-indigo-500 font-extrabold text-white shadow-sm ${className}`}>
        {name?.charAt(0)}
    </div>
);

const ClientCard = ({ client, currency, onOpen, onEdit, onDelete }) => {
    const hasDebt = client.outstanding > 0;
    return (
        <div
            onClick={onOpen}
            className="group flex cursor-pointer flex-col justify-between rounded-2xl border border-slate-200/80 bg-white/90 p-3 shadow-sm backdrop-blur-md transition-all hover:shadow-md active:scale-[0.98] dark:border-white/10 dark:bg-slate-900/70 sm:rounded-3xl sm:p-4"
        >
            <div>
                <div className="mb-2.5 flex items-center justify-between gap-1">
                    <ClientAvatar name={client.name} className="h-9 w-9 text-sm" />
                    <CategoryChip category={client.category} />
                </div>

                <h4 className="line-clamp-2 text-sm font-extrabold leading-6 text-slate-800 transition-colors group-hover:text-primary-500 dark:text-white">
                    {client.name}
                </h4>
                <p className="truncate text-xs leading-5 text-slate-500 dark:text-slate-400">{client.companyBrand || 'بدون شركة'}</p>

                <div className={`mt-2.5 rounded-xl border px-2.5 py-2 ${hasDebt ? 'border-rose-500/20 bg-rose-500/10 text-rose-600 dark:text-rose-400' : 'border-emerald-500/20 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'}`}>
                    <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">الرصيد المتبقي</div>
                    <div className="tabular truncate text-sm font-extrabold sm:text-base">{formatMoney(client.outstanding)} <span className="text-xs font-semibold">{currency}</span></div>
                </div>

                <div className="mt-2.5"><WorkloadChips client={client} /></div>
            </div>

            <div className="mt-2.5 flex items-center justify-between gap-1 border-t border-slate-100 pt-2 dark:border-white/5">
                <div className="flex items-center gap-1"><ContactButtons phone={cleanPhone(client.phone)} /></div>
                <div className="flex items-center"><ManageButtons onEdit={onEdit} onDelete={onDelete} /></div>
            </div>
        </div>
    );
};

const ClientRow = ({ client, currency, onOpen, onEdit, onDelete }) => {
    const hasDebt = client.outstanding > 0;
    return (
        <div
            onClick={onOpen}
            className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white/90 p-3 transition-all hover:border-primary-500/30 active:scale-[0.99] dark:border-white/10 dark:bg-slate-900/70 sm:p-4"
        >
            <div className="flex min-w-0 flex-1 items-center gap-3">
                <ClientAvatar name={client.name} className="h-10 w-10 text-sm" />
                <div className="min-w-0">
                    <div className="flex items-center gap-2">
                        <h4 className="truncate text-sm font-bold text-slate-800 dark:text-white">{client.name}</h4>
                        <CategoryChip category={client.category} />
                    </div>
                    <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">{client.companyBrand || 'بدون شركة'}</p>
                    <div className="mt-1 hidden sm:block"><WorkloadChips client={client} /></div>
                </div>
            </div>

            <div className="flex shrink-0 items-center gap-2 sm:gap-5">
                <div className="text-left sm:w-32">
                    <div className="text-xs text-slate-500 dark:text-slate-400">الرصيد</div>
                    <div className={`tabular whitespace-nowrap text-sm font-extrabold ${hasDebt ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
                        {formatMoney(client.outstanding)} <span className="text-xs font-semibold">{currency}</span>
                    </div>
                </div>

                <div className="flex items-center gap-1">
                    <div className="hidden items-center gap-1 sm:flex"><ContactButtons phone={cleanPhone(client.phone)} /></div>
                    <ManageButtons onEdit={onEdit} onDelete={onDelete} />
                </div>
            </div>
        </div>
    );
};

const Clients = () => {
    const { clients, addClient, updateClient, deleteClient, invoices, clientItems, payments, settings } = useData();
    const navigate = useNavigate();
    const [search, setSearch] = useState('');
    const [selectedCategory, setSelectedCategory] = useState('all');
    const [viewMode, setViewMode] = useState('grid');
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingClient, setEditingClient] = useState(null);
    const [formData, setFormData] = useState({
        name: '',
        phone: '',
        email: '',
        companyBrand: '',
        address: '',
        category: 'جديد',
        notes: '',
    });

    const openModal = (client = null) => {
        if (client) {
            setEditingClient(client);
            setFormData({
                name: client.name || '',
                phone: client.phone || '',
                email: client.email || '',
                companyBrand: client.companyBrand || '',
                address: client.address || '',
                category: client.category || 'جديد',
                notes: client.notes || '',
            });
        } else {
            setEditingClient(null);
            setFormData({
                name: '',
                phone: '',
                email: '',
                companyBrand: '',
                address: '',
                category: 'جديد',
                notes: '',
            });
        }
        setIsModalOpen(true);
    };

    const handleSave = (e) => {
        e.preventDefault();
        if (!formData.name.trim()) return;
        if (editingClient) {
            updateClient(editingClient.id, formData);
        } else {
            addClient(formData);
        }
        setIsModalOpen(false);
    };

    const [confirmOpen, setConfirmOpen] = useState(false);
    const [confirmTarget, setConfirmTarget] = useState(null);

    const handleDelete = (id) => {
        const clientInvoices = invoices.filter(inv => inv.clientId === id);
        const clientItemsList = clientItems.filter(it => it.clientId === id);
        setConfirmTarget({ id, invoices: clientInvoices, items: clientItemsList });
        setConfirmOpen(true);
    };

    const confirmDeleteNow = async () => {
        if (!confirmTarget) return;
        await deleteClient(confirmTarget.id);
        setConfirmOpen(false);
        setConfirmTarget(null);
    };

    const enrichedClients = useMemo(
        () =>
            clients.map((client) => ({
                ...client,
                outstanding: calculateClientOutstanding(client.id, { invoices, clientItems, payments }).total,
                invoiceCount: invoices.filter((invoice) => invoice.clientId === client.id).length,
                inProgressCount: clientItems.filter((item) => item.clientId === client.id && getWorkStatus(item) === WORK_IN_PROGRESS).length,
            })),
        [clientItems, clients, invoices, payments]
    );

    const filteredClients = useMemo(
        () =>
            enrichedClients
                .filter((client) => {
                    const matchesSearch = [client.name, client.companyBrand, client.phone, client.email].some((field) =>
                        field?.toLowerCase().includes(search.toLowerCase())
                    );
                    if (!matchesSearch) return false;

                    if (selectedCategory === 'all') return true;
                    if (selectedCategory === 'has_debt') return client.outstanding > 0;
                    return client.category === selectedCategory;
                })
                .sort((a, b) => {
                    if (a.outstanding !== b.outstanding) {
                        return b.outstanding - a.outstanding;
                    }

                    return (a.name || '').localeCompare(b.name || '', 'ar');
                }),
        [enrichedClients, search, selectedCategory]
    );

    const clientSummary = {
        total: clients.length,
        withDebt: enrichedClients.filter(c => c.outstanding > 0).length,
        outstanding: enrichedClients.reduce((sum, client) => sum + client.outstanding, 0),
    };

    const clientGroups = [
        {
            key: 'debt',
            title: 'عليهم رصيد',
            tone: 'text-rose-600 dark:text-rose-400',
            clients: filteredClients.filter((client) => client.outstanding > 0),
        },
        {
            key: 'clear',
            title: 'بدون رصيد',
            tone: 'text-emerald-600 dark:text-emerald-400',
            clients: filteredClients.filter((client) => client.outstanding <= 0),
        },
    ]
        .filter((group) => group.clients.length > 0)
        .map((group) => ({ ...group, amount: group.clients.reduce((sum, client) => sum + client.outstanding, 0) }));

    return (
        <div className="space-y-4 sm:space-y-6 pb-12">
            {/* Header / Summary Bar */}
            <div className="grid grid-cols-3 gap-2 sm:gap-4">
                <div className="p-3 sm:p-4 rounded-2xl bg-white/80 dark:bg-slate-900/60 border border-slate-200/80 dark:border-white/10 shadow-sm">
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-bold">إجمالي العملاء</p>
                    <p className="tabular text-base sm:text-xl font-extrabold text-slate-800 dark:text-white mt-0.5">{clientSummary.total}</p>
                </div>
                <div className="p-3 sm:p-4 rounded-2xl bg-white/80 dark:bg-slate-900/60 border border-slate-200/80 dark:border-white/10 shadow-sm">
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-bold">عليهم مديونية</p>
                    <p className="tabular text-base sm:text-xl font-extrabold text-rose-500 mt-0.5">{clientSummary.withDebt}</p>
                </div>
                <div className="p-3 sm:p-4 rounded-2xl bg-white/80 dark:bg-slate-900/60 border border-slate-200/80 dark:border-white/10 shadow-sm">
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-bold">إجمالي المستحق</p>
                    <p className="tabular text-base sm:text-xl font-extrabold text-primary-600 dark:text-primary-400 mt-0.5 truncate">
                        {formatMoney(clientSummary.outstanding)} {settings.currency}
                    </p>
                </div>
            </div>

            {/* Search Bar & Action Button */}
            <div className="flex flex-col sm:flex-row gap-2.5 sm:gap-4 justify-between items-stretch sm:items-center">
                <div className="relative flex-1">
                    <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" size={18} />
                    <input
                        type="text"
                        placeholder="ابحث بالاسم، الهاتف، أو الشركة..."
                        className="w-full bg-white/80 dark:bg-slate-900/60 backdrop-blur-md border border-slate-200/80 dark:border-white/10 rounded-2xl py-2.5 pr-10 pl-4 text-sm text-slate-800 dark:text-white placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-primary-500/40"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                    />
                </div>

                <div className="flex items-center gap-2">
                    <div className="flex items-center gap-1 p-1 rounded-2xl bg-white/80 dark:bg-slate-900/60 border border-slate-200/80 dark:border-white/10">
                        <button
                            type="button"
                            onClick={() => setViewMode('grid')}
                            className={`p-2 rounded-xl transition-all ${
                                viewMode === 'grid'
                                    ? 'bg-primary-600 text-white shadow-sm'
                                    : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200'
                            }`}
                            title="عرض شبكة"
                        >
                            <LayoutGrid size={16} />
                        </button>
                        <button
                            type="button"
                            onClick={() => setViewMode('list')}
                            className={`p-2 rounded-xl transition-all ${
                                viewMode === 'list'
                                    ? 'bg-primary-600 text-white shadow-sm'
                                    : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200'
                            }`}
                            title="عرض قائمة"
                        >
                            <List size={16} />
                        </button>
                    </div>

                    <Button onClick={() => openModal()} className="hidden sm:flex py-2.5 rounded-2xl shadow-md shadow-primary-500/25">
                        <Plus size={18} />
                        <span>عميل جديد</span>
                    </Button>
                </div>
            </div>

            {/* Horizontal Filter Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 pt-0.5">
                {categories.map((cat) => {
                    const isActive = selectedCategory === cat.value;
                    return (
                        <button
                            key={cat.value}
                            onClick={() => setSelectedCategory(cat.value)}
                            className={`px-3.5 py-1.5 rounded-full text-xs font-bold shrink-0 transition-all active:scale-95 border ${
                                isActive
                                    ? 'bg-primary-600 text-white border-primary-600 shadow-sm shadow-primary-500/30'
                                    : 'bg-white/80 dark:bg-slate-900/60 text-slate-600 dark:text-slate-300 border-slate-200/80 dark:border-white/10 hover:bg-slate-100 dark:hover:bg-white/5'
                            }`}
                        >
                            {cat.label}
                        </button>
                    );
                })}
            </div>

            {filteredClients.length === 0 ? (
                <div className="p-12 text-center rounded-3xl bg-white/60 dark:bg-slate-900/40 border border-slate-200/80 dark:border-white/10">
                    <p className="font-bold text-sm text-slate-700 dark:text-slate-300 mb-1">لا توجد نتائج مطابقة</p>
                    <p className="text-sm text-slate-500">جرّب تغيير عبارة البحث أو الفلتر أعلاه.</p>
                </div>
            ) : (
                <div className="space-y-6">
                    {clientGroups.map((group) => (
                        <section key={group.key}>
                            <div className="mb-3 flex items-center justify-between gap-3 border-b border-slate-200/80 pb-2 dark:border-white/10">
                                <h3 className={`text-sm font-extrabold sm:text-base ${group.tone}`}>
                                    {group.title} <span className="tabular text-xs font-bold text-slate-400">({group.clients.length})</span>
                                </h3>
                                {group.amount > 0 ? (
                                    <span className={`tabular text-sm font-extrabold ${group.tone}`}>{formatMoney(group.amount)} {settings.currency}</span>
                                ) : null}
                            </div>

                            {viewMode === 'grid' ? (
                                <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-2.5 sm:gap-4">
                                    {group.clients.map((client) => (
                                        <ClientCard
                                            key={client.id}
                                            client={client}
                                            currency={settings.currency}
                                            onOpen={() => navigate(`/clients/${client.id}`)}
                                            onEdit={() => openModal(client)}
                                            onDelete={() => handleDelete(client.id)}
                                        />
                                    ))}
                                </div>
                            ) : (
                                <div className="space-y-2">
                                    {group.clients.map((client) => (
                                        <ClientRow
                                            key={client.id}
                                            client={client}
                                            currency={settings.currency}
                                            onOpen={() => navigate(`/clients/${client.id}`)}
                                            onEdit={() => openModal(client)}
                                            onDelete={() => handleDelete(client.id)}
                                        />
                                    ))}
                                </div>
                            )}
                        </section>
                    ))}
                </div>
            )}

            {/* Mobile Floating Action Button (FAB) */}
            <button
                onClick={() => openModal()}
                className="sm:hidden fixed bottom-20 left-4 z-40 w-14 h-14 rounded-full bg-gradient-to-tr from-primary-600 to-indigo-600 text-white shadow-xl shadow-primary-500/40 flex items-center justify-center active:scale-90 transition-transform"
                aria-label="إضافة عميل"
            >
                <Plus size={24} className="stroke-[2.5px]" />
            </button>

            {/* Add/Edit Modal (Bottom Sheet on Mobile) */}
            <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title={editingClient ? 'تعديل بيانات العميل' : 'إضافة عميل جديد'}>
                <form onSubmit={handleSave} className="space-y-3.5">
                    <Input label="اسم العميل *" required value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} />
                    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                        <Input label="رقم الهاتف (للاتصال والواتساب)" type="tel" dir="ltr" className="text-right" value={formData.phone} onChange={(e) => setFormData({ ...formData, phone: e.target.value })} />
                        <Input label="البريد الإلكتروني" type="email" dir="ltr" className="text-right" value={formData.email} onChange={(e) => setFormData({ ...formData, email: e.target.value })} />
                    </div>
                    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                        <Input label="اسم الشركة / البراند" value={formData.companyBrand} onChange={(e) => setFormData({ ...formData, companyBrand: e.target.value })} />
                        <Select label="التصنيف" options={categories.filter(c => c.value !== 'all' && c.value !== 'has_debt')} value={formData.category} onChange={(e) => setFormData({ ...formData, category: e.target.value })} />
                    </div>
                    <Input label="العنوان" value={formData.address} onChange={(e) => setFormData({ ...formData, address: e.target.value })} />
                    <Input label="ملاحظات" as="textarea" rows="3" value={formData.notes} onChange={(e) => setFormData({ ...formData, notes: e.target.value })} />

                    <div className="flex justify-end gap-2.5 pt-4">
                        <Button type="button" variant="ghost" onClick={() => setIsModalOpen(false)}>إلغاء</Button>
                        <Button type="submit" className="px-6">{editingClient ? 'تحديث' : 'حفظ'}</Button>
                    </div>
                </form>
            </Modal>

            {/* Delete Confirmation Modal */}
            <Modal isOpen={confirmOpen} onClose={() => setConfirmOpen(false)} title="تأكيد حذف العميل">
                {confirmTarget ? (
                    <div className="space-y-3">
                        <div className="text-sm text-slate-700 dark:text-slate-300">سيؤدي حذف هذا العميل إلى حذف السجلات المرتبطة به:</div>
                        <ul className="text-xs list-disc list-inside text-slate-500 space-y-1">
                            <li>فواتير مرتبطة: {confirmTarget.invoices.length}</li>
                            <li>بنود عميل: {confirmTarget.items.length}</li>
                        </ul>
                        <div className="text-xs text-rose-500 font-bold pt-1">تنبيه: هذا الإجراء نهائي ولا يمكن التراجع عنه.</div>
                        <div className="flex justify-end gap-2 pt-4">
                            <Button variant="ghost" onClick={() => setConfirmOpen(false)}>إلغاء</Button>
                            <Button onClick={confirmDeleteNow} className="bg-rose-600 hover:bg-rose-700 text-white">حذف نهائي</Button>
                        </div>
                    </div>
                ) : null}
            </Modal>
        </div>
    );
};

export default Clients;
