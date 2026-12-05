import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
    Plus,
    Search,
    Edit2,
    Trash2,
    Handshake,
    Wallet,
    CircleDollarSign,
    HandCoins,
    UserPlus,
    ArrowUpLeft,
} from 'lucide-react';
import { useData } from '../context/DataContext';
import { GlassCard } from '../components/ui/GlassCard';
import { Button } from '../components/ui/Button';
import { Input, Select } from '../components/ui/Input';
import { Modal } from '../components/ui/Modal';
import { statusLabels, statusStyles } from '../components/negotiations/OfferSheet';

const statusOptions = [
    { label: 'الكل', value: 'all' },
    { label: 'مسودة', value: 'draft' },
    { label: 'تم الإرسال', value: 'sent' },
    { label: 'تفاوض جاري', value: 'negotiating' },
    { label: 'تم الاتفاق', value: 'approved' },
    { label: 'مرفوض', value: 'rejected' },
];

const formStatusOptions = statusOptions.filter((option) => option.value !== 'all');
const clientModeOptions = [
    { label: 'اختيار من العملاء', value: 'existing' },
    { label: 'إضافة عميل جديد', value: 'new' },
];
const clientCategoryOptions = [
    { label: 'جديد', value: 'جديد' },
    { label: 'دائم', value: 'دائم' },
    { label: 'VIP', value: 'VIP' },
    { label: 'شركة', value: 'شركة' },
];

const createMilestone = (label, amount = '', dueLabel = '') => ({
    label,
    amount: amount.toString(),
    dueLabel,
});

const createNewClientForm = () => ({
    name: '',
    phone: '',
    email: '',
    companyBrand: '',
    address: '',
    category: 'جديد',
    notes: '',
});

const createInitialFormData = (clientId = '') => ({
    clientMode: clientId ? 'existing' : 'new',
    clientId,
    newClient: createNewClientForm(),
    title: '',
    clientRequest: '',
    offerDetails: '',
    totalPrice: '',
    status: 'draft',
    expectedDelivery: '',
    notes: '',
    milestones: [
        createMilestone('مقدم التعاقد'),
        createMilestone('دفعة أثناء التنفيذ'),
        createMilestone('المبلغ المتبقي عند التسليم'),
    ],
});

const normalizeMilestones = (milestones = []) => {
    const safeMilestones = milestones.length ? milestones : createInitialFormData().milestones;

    return safeMilestones.map((milestone) => ({
        label: milestone.label || '',
        amount: milestone.amount?.toString() || '',
        dueLabel: milestone.dueLabel || '',
    }));
};

const buildInvoiceNumber = (settings, invoicesLength) => {
    const prefix = settings.invoicePrefix || 'INV-';
    const sequence = String(invoicesLength + 1).padStart(3, '0');
    return `${prefix}${new Date().getFullYear()}-${sequence}`;
};

const buildInvoicePayload = ({ negotiationId, clientId, payload, settings, invoicesLength }) => ({
    negotiationId,
    clientId,
    invoiceNumber: buildInvoiceNumber(settings, invoicesLength),
    issueDate: new Date().toISOString().split('T')[0],
    dueDate: payload.expectedDelivery || '',
    items: [
        {
            itemName: payload.title || 'عرض متفق عليه',
            quantity: 1,
            unitPrice: Number(payload.totalPrice || 0),
            notes: payload.offerDetails || payload.clientRequest || '',
        },
    ],
    discountType: 'fixed',
    discountValue: 0,
    taxRate: 0,
    additionalFees: 0,
    advancePayment: Number(payload.milestones?.[0]?.amount || 0),
    notes: payload.notes || '',
    source: 'negotiation',
});

const Negotiations = () => {
    const {
        negotiations,
        clients,
        settings,
        addNegotiation,
        updateNegotiation,
        deleteNegotiation,
        addClient,
        invoices,
        addInvoice,
        updateInvoice,
    } = useData();

    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingNegotiation, setEditingNegotiation] = useState(null);
    const [formData, setFormData] = useState(createInitialFormData());

    const currency = settings.currency || 'EGP';
    const formatCurrency = (value) => `${Number(value || 0).toLocaleString()} ${currency}`;

    const buildClientDraftFromClient = (clientId) => {
        const selectedClient = clients.find((client) => client.id === clientId);

        return {
            ...createNewClientForm(),
            name: selectedClient?.name || '',
            phone: selectedClient?.phone || '',
            email: selectedClient?.email || '',
            companyBrand: selectedClient?.companyBrand || '',
            address: selectedClient?.address || '',
            category: selectedClient?.category || 'جديد',
            notes: selectedClient?.notes || '',
        };
    };

    const openModal = (negotiation = null) => {
        if (negotiation) {
            setEditingNegotiation(negotiation);
            setFormData({
                clientMode: negotiation.clientId ? 'existing' : 'new',
                clientId: negotiation.clientId || '',
                newClient: {
                    ...createNewClientForm(),
                    name: negotiation.clientNameSnapshot || '',
                    phone: negotiation.clientPhoneSnapshot || '',
                    companyBrand: negotiation.clientCompanySnapshot || '',
                },
                title: negotiation.title || '',
                clientRequest: negotiation.clientRequest || '',
                offerDetails: negotiation.offerDetails || '',
                totalPrice: negotiation.totalPrice?.toString() || '',
                status: negotiation.status || 'draft',
                expectedDelivery: negotiation.expectedDelivery || '',
                notes: negotiation.notes || '',
                milestones: normalizeMilestones(negotiation.milestones),
            });
        } else {
            const initialClientId = clients[0]?.id || '';
            setEditingNegotiation(null);
            setFormData({
                ...createInitialFormData(initialClientId),
                newClient: initialClientId ? buildClientDraftFromClient(initialClientId) : createNewClientForm(),
            });
        }

        setIsModalOpen(true);
    };

    const closeModal = () => {
        setIsModalOpen(false);
        setEditingNegotiation(null);
    };

    const updateMilestone = (index, key, value) => {
        setFormData((prev) => ({
            ...prev,
            milestones: prev.milestones.map((milestone, currentIndex) =>
                currentIndex === index ? { ...milestone, [key]: value } : milestone
            ),
        }));
    };

    const updateNewClient = (key, value) => {
        setFormData((prev) => ({
            ...prev,
            newClient: {
                ...prev.newClient,
                [key]: value,
            },
        }));
    };

    const totalMilestones = formData.milestones.reduce((sum, milestone) => sum + Number(milestone.amount || 0), 0);
    const remainingUnassigned = Number(formData.totalPrice || 0) - totalMilestones;
    const upfrontAmount = Number(formData.milestones[0]?.amount || 0);
    const expectedDebtAmount = Math.max(Number(formData.totalPrice || 0) - upfrontAmount, 0);

    const handleSave = async (event) => {
        event.preventDefault();

        let clientId = formData.clientId;
        let clientSnapshot = { name: '', phone: '', companyBrand: '' };

        if (formData.clientMode === 'existing') {
            clientSnapshot = {
                name: formData.newClient.name.trim(),
                phone: formData.newClient.phone.trim(),
                companyBrand: formData.newClient.companyBrand.trim(),
            };
        }

        if (formData.clientMode === 'new') {
            const newClientPayload = {
                name: formData.newClient.name.trim(),
                phone: formData.newClient.phone.trim(),
                email: formData.newClient.email.trim(),
                companyBrand: formData.newClient.companyBrand.trim(),
                address: formData.newClient.address.trim(),
                category: formData.newClient.category,
                notes: formData.newClient.notes.trim(),
            };

            clientSnapshot = {
                name: newClientPayload.name || '',
                phone: newClientPayload.phone || '',
                companyBrand: newClientPayload.companyBrand || '',
            };

            if (newClientPayload.name) {
                clientId = await addClient(newClientPayload);
            } else {
                clientId = '';
            }
        }

        const cleanMilestones = formData.milestones.map((milestone) => ({
            label: milestone.label.trim(),
            amount: Number(milestone.amount || 0),
            dueLabel: milestone.dueLabel.trim(),
        }));

        const totalPrice = Number(formData.totalPrice || 0);

        const payload = {
            clientId,
            clientNameSnapshot: clientSnapshot.name,
            clientPhoneSnapshot: clientSnapshot.phone,
            clientCompanySnapshot: clientSnapshot.companyBrand,
            title: formData.title.trim(),
            clientRequest: formData.clientRequest.trim(),
            offerDetails: formData.offerDetails.trim(),
            totalPrice,
            status: formData.status,
            expectedDelivery: formData.expectedDelivery,
            notes: formData.notes.trim(),
            milestones: cleanMilestones,
            expectedDebtAmount: Math.max(totalPrice - Number(cleanMilestones[0]?.amount || 0), 0),
        };

        if (editingNegotiation) {
            if (payload.status === 'approved' && clientId && totalPrice > 0) {
                if (editingNegotiation.linkedInvoiceId) {
                    const existingInvoice = invoices.find((invoice) => invoice.id === editingNegotiation.linkedInvoiceId);
                    await updateInvoice(editingNegotiation.linkedInvoiceId, {
                        ...buildInvoicePayload({
                            negotiationId: editingNegotiation.id,
                            clientId,
                            payload,
                            settings,
                            invoicesLength: invoices.length,
                        }),
                        invoiceNumber: existingInvoice?.invoiceNumber || buildInvoiceNumber(settings, invoices.length),
                    });
                    payload.linkedInvoiceId = editingNegotiation.linkedInvoiceId;
                } else {
                    const linkedInvoiceId = await addInvoice(
                        buildInvoicePayload({
                            negotiationId: editingNegotiation.id,
                            clientId,
                            payload,
                            settings,
                            invoicesLength: invoices.length,
                        })
                    );
                    payload.linkedInvoiceId = linkedInvoiceId;
                }
            }

            await updateNegotiation(editingNegotiation.id, payload);
        } else {
            const negotiationId = Date.now().toString();

            if (payload.status === 'approved' && clientId && totalPrice > 0) {
                const linkedInvoiceId = await addInvoice(
                    buildInvoicePayload({
                        negotiationId,
                        clientId,
                        payload,
                        settings,
                        invoicesLength: invoices.length,
                    })
                );
                payload.linkedInvoiceId = linkedInvoiceId;
            }

            await addNegotiation({ ...payload, id: negotiationId });
        }

        closeModal();
    };

    const handleDelete = (id) => {
        if (window.confirm('هل تريد حذف هذا العرض؟')) {
            deleteNegotiation(id);
        }
    };

    const filteredNegotiations = useMemo(() => {
        const normalizedSearch = search.trim().toLowerCase();

        return negotiations
            .filter((negotiation) => {
                const clientName =
                    clients.find((client) => client.id === negotiation.clientId)?.name ||
                    negotiation.clientNameSnapshot ||
                    '';
                const matchesSearch =
                    !normalizedSearch ||
                    [negotiation.title, negotiation.clientRequest, negotiation.offerDetails, negotiation.notes, clientName]
                        .some((field) => field?.toLowerCase().includes(normalizedSearch));

                const matchesStatus = statusFilter === 'all' || negotiation.status === statusFilter;
                return matchesSearch && matchesStatus;
            })
            .sort((first, second) => (second.updatedAt || '').localeCompare(first.updatedAt || ''));
    }, [clients, negotiations, search, statusFilter]);

    const totalValue = negotiations.reduce((sum, negotiation) => sum + Number(negotiation.totalPrice || 0), 0);
    const activeCount = negotiations.filter((negotiation) => ['sent', 'negotiating'].includes(negotiation.status)).length;
    const expectedReceivables = negotiations.reduce((sum, negotiation) => sum + Number(negotiation.expectedDebtAmount || 0), 0);

    return (
        <div className="space-y-4 sm:space-y-6 pb-12">
            {/* Top Stat Cards: 2x2 on Mobile, 4-col on Desktop */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
                <GlassCard className="p-3.5 sm:p-5">
                    <div className="flex items-start justify-between gap-1">
                        <div>
                            <p className="text-[10px] sm:text-xs text-slate-400 font-bold">كل العروض</p>
                            <p className="text-base sm:text-2xl font-black mt-1 text-slate-800 dark:text-white">{negotiations.length}</p>
                        </div>
                        <div className="w-8 h-8 sm:w-11 sm:h-11 rounded-xl bg-primary-500/10 text-primary-600 dark:text-primary-300 flex items-center justify-center shrink-0">
                            <Handshake size={16} className="sm:w-5 sm:h-5" />
                        </div>
                    </div>
                </GlassCard>

                <GlassCard className="p-3.5 sm:p-5">
                    <div className="flex items-start justify-between gap-1">
                        <div>
                            <p className="text-[10px] sm:text-xs text-slate-400 font-bold">قيمة العروض</p>
                            <p className="text-sm sm:text-xl font-black mt-1 text-indigo-600 dark:text-indigo-400 truncate">{formatCurrency(totalValue)}</p>
                        </div>
                        <div className="w-8 h-8 sm:w-11 sm:h-11 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-300 flex items-center justify-center shrink-0">
                            <Wallet size={16} className="sm:w-5 sm:h-5" />
                        </div>
                    </div>
                </GlassCard>

                <GlassCard className="p-3.5 sm:p-5">
                    <div className="flex items-start justify-between gap-1">
                        <div>
                            <p className="text-[10px] sm:text-xs text-slate-400 font-bold">مفاوضات نشطة</p>
                            <p className="text-base sm:text-2xl font-black mt-1 text-amber-500">{activeCount}</p>
                        </div>
                        <div className="w-8 h-8 sm:w-11 sm:h-11 rounded-xl bg-amber-500/10 text-amber-500 flex items-center justify-center shrink-0">
                            <CircleDollarSign size={16} className="sm:w-5 sm:h-5" />
                        </div>
                    </div>
                </GlassCard>

                <GlassCard className="p-3.5 sm:p-5">
                    <div className="flex items-start justify-between gap-1">
                        <div>
                            <p className="text-[10px] sm:text-xs text-slate-400 font-bold">مديونية متوقعة</p>
                            <p className="text-sm sm:text-xl font-black mt-1 text-rose-500 truncate">{formatCurrency(expectedReceivables)}</p>
                        </div>
                        <div className="w-8 h-8 sm:w-11 sm:h-11 rounded-xl bg-rose-500/10 text-rose-500 flex items-center justify-center shrink-0">
                            <HandCoins size={16} className="sm:w-5 sm:h-5" />
                        </div>
                    </div>
                </GlassCard>
            </div>

            {/* Search and Action */}
            <div className="flex flex-col sm:flex-row gap-2.5 sm:gap-4 justify-between items-stretch sm:items-center">
                <div className="relative flex-1">
                    <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" size={18} />
                    <input
                        type="text"
                        placeholder="ابحث باسم العميل أو عنوان العرض..."
                        className="w-full bg-white/80 dark:bg-slate-900/60 backdrop-blur-md border border-slate-200/80 dark:border-white/10 rounded-2xl py-2.5 pr-10 pl-4 text-xs sm:text-sm text-slate-800 dark:text-white placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-primary-500/40"
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                    />
                </div>

                <Button onClick={() => openModal()} className="hidden sm:flex py-2.5 rounded-2xl shadow-md shadow-primary-500/25">
                    <Plus size={18} />
                    <span>عرض جديد</span>
                </Button>
            </div>

            {/* Horizontal Scrolling Status Filter Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
                {statusOptions.map((opt) => (
                    <button
                        key={opt.value}
                        type="button"
                        onClick={() => setStatusFilter(opt.value)}
                        className={`px-3.5 py-1.5 rounded-full text-xs font-bold shrink-0 transition-all active:scale-95 border ${
                            statusFilter === opt.value
                                ? 'bg-primary-600 text-white border-primary-600 shadow-sm shadow-primary-500/30'
                                : 'bg-white/80 dark:bg-slate-900/60 text-slate-600 dark:text-slate-300 border-slate-200/80 dark:border-white/10 hover:bg-slate-100 dark:hover:bg-white/5'
                        }`}
                    >
                        {opt.label}
                    </button>
                ))}
            </div>

            {/* Mobile FAB */}
            <button
                onClick={() => openModal()}
                className="sm:hidden fixed bottom-20 left-4 z-40 w-14 h-14 rounded-full bg-gradient-to-tr from-primary-600 to-indigo-600 text-white shadow-xl shadow-primary-500/40 flex items-center justify-center active:scale-90 transition-transform"
                aria-label="إضافة عرض"
            >
                <Plus size={24} className="stroke-[2.5px]" />
            </button>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {filteredNegotiations.length === 0 ? (
                    <GlassCard className="p-10 text-center lg:col-span-2">
                        <p className="text-slate-500 dark:text-slate-400">لا توجد عروض مطابقة الآن.</p>
                    </GlassCard>
                ) : (
                    filteredNegotiations.map((negotiation) => {
                        const client = clients.find((item) => item.id === negotiation.clientId);
                        const clientName = client?.name || negotiation.clientNameSnapshot || 'بدون عميل محدد';
                        const totalPrice = Number(negotiation.totalPrice || 0);

                        return (
                            <GlassCard key={negotiation.id} className="p-0 overflow-hidden">
                                <Link to={`/negotiations/${negotiation.id}`} className="block p-5 hover:bg-slate-50 dark:hover:bg-white/5 transition-colors">
                                    <div className="flex items-start justify-between gap-3">
                                        <div className="min-w-0">
                                            <h3 className="text-lg font-bold text-slate-800 dark:text-white truncate">
                                                {negotiation.title || 'عرض بدون عنوان'}
                                            </h3>
                                            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400 truncate">
                                                العميل: {clientName}
                                            </p>
                                            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400 truncate">
                                                {negotiation.expectedDelivery || 'بدون موعد تسليم محدد'}
                                            </p>
                                        </div>

                                        <div className="text-left shrink-0">
                                            <div className="text-xs text-slate-400">الإجمالي</div>
                                            <div className="mt-1 text-xl font-extrabold text-slate-800 dark:text-white">
                                                {totalPrice.toLocaleString()} {currency}
                                            </div>
                                            <div className="mt-2 inline-flex items-center gap-2 text-primary-500 text-sm font-semibold">
                                                <ArrowUpLeft size={14} />
                                                <span>فتح العرض</span>
                                            </div>
                                        </div>
                                    </div>
                                </Link>

                                <div className="border-t border-slate-200 dark:border-white/10 px-5 py-4 flex items-center justify-between gap-3">
                                    <span className={`status-chip ${statusStyles[negotiation.status] || statusStyles.draft}`}>
                                        {statusLabels[negotiation.status] || 'مسودة'}
                                    </span>

                                    <div className="flex items-center gap-2">
                                        <button onClick={() => openModal(negotiation)} className="action-pill rounded-xl p-2">
                                            <Edit2 size={16} />
                                        </button>
                                        <button onClick={() => handleDelete(negotiation.id)} className="action-pill rounded-xl p-2 hover:text-rose-500">
                                            <Trash2 size={16} />
                                        </button>
                                    </div>
                                </div>
                            </GlassCard>
                        );
                    })
                )}
            </div>

            <Modal isOpen={isModalOpen} onClose={closeModal} title={editingNegotiation ? 'تعديل العرض' : 'عرض جديد'}>
                <form onSubmit={handleSave} className="space-y-4">
                    <Select
                        label="طريقة اختيار العميل"
                        options={clientModeOptions}
                        value={formData.clientMode}
                        onChange={(event) =>
                            setFormData((prev) => {
                                const nextClientId = event.target.value === 'existing' ? prev.clientId || clients[0]?.id || '' : '';
                                return {
                                    ...prev,
                                    clientMode: event.target.value,
                                    clientId: nextClientId,
                                    newClient:
                                        event.target.value === 'existing'
                                            ? (nextClientId ? buildClientDraftFromClient(nextClientId) : createNewClientForm())
                                            : prev.newClient,
                                };
                            })
                        }
                    />

                    {formData.clientMode === 'existing' ? (
                        <div className="rounded-2xl bg-slate-50 dark:bg-white/5 p-4 space-y-4">
                            <Select
                                label="العميل"
                                options={[{ label: 'بدون عميل محدد', value: '' }].concat(clients.map((client) => ({ label: client.name, value: client.id })))}
                                value={formData.clientId}
                                onChange={(event) =>
                                    setFormData((prev) => ({
                                        ...prev,
                                        clientId: event.target.value,
                                        newClient: event.target.value ? buildClientDraftFromClient(event.target.value) : createNewClientForm(),
                                    }))
                                }
                            />

                            <div className="flex items-center gap-2 text-sm font-semibold text-slate-700 dark:text-slate-200">
                                <UserPlus size={16} className="text-primary-500" />
                                <span>بيانات العميل داخل العرض</span>
                            </div>

                            <Input label="اسم العميل" value={formData.newClient.name} onChange={(event) => updateNewClient('name', event.target.value)} />

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <Input label="رقم الهاتف" type="tel" dir="ltr" className="text-right" value={formData.newClient.phone} onChange={(event) => updateNewClient('phone', event.target.value)} />
                                <Input label="اسم الشركة / البراند" value={formData.newClient.companyBrand} onChange={(event) => updateNewClient('companyBrand', event.target.value)} />
                            </div>
                        </div>
                    ) : (
                        <div className="rounded-2xl bg-slate-50 dark:bg-white/5 p-4 space-y-4">
                            <div className="flex items-center gap-2 text-sm font-semibold text-slate-700 dark:text-slate-200">
                                <UserPlus size={16} className="text-primary-500" />
                                <span>بيانات العميل الجديد</span>
                            </div>

                            <Input label="اسم العميل" value={formData.newClient.name} onChange={(event) => updateNewClient('name', event.target.value)} />

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <Input label="رقم الهاتف" type="tel" dir="ltr" className="text-right" value={formData.newClient.phone} onChange={(event) => updateNewClient('phone', event.target.value)} />
                                <Input label="البريد الإلكتروني" type="email" dir="ltr" className="text-right" value={formData.newClient.email} onChange={(event) => updateNewClient('email', event.target.value)} />
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <Input label="اسم الشركة / البراند" value={formData.newClient.companyBrand} onChange={(event) => updateNewClient('companyBrand', event.target.value)} />
                                <Select label="تصنيف العميل" options={clientCategoryOptions} value={formData.newClient.category} onChange={(event) => updateNewClient('category', event.target.value)} />
                            </div>

                            <Input label="العنوان" value={formData.newClient.address} onChange={(event) => updateNewClient('address', event.target.value)} />
                            <Input label="ملاحظات على العميل" as="textarea" rows="2" value={formData.newClient.notes} onChange={(event) => updateNewClient('notes', event.target.value)} />
                        </div>
                    )}

                    <Input label="عنوان العرض" placeholder="مثال: تصميم موقع تعريفي" value={formData.title} onChange={(event) => setFormData({ ...formData, title: event.target.value })} />
                    <Input label="طلب العميل" as="textarea" rows="3" placeholder="اكتب المطلوب إن أحببت" value={formData.clientRequest} onChange={(event) => setFormData({ ...formData, clientRequest: event.target.value })} />
                    <Input label="تفاصيل العرض" as="textarea" rows="4" placeholder="ما الذي ستقدمه للعميل؟" value={formData.offerDetails} onChange={(event) => setFormData({ ...formData, offerDetails: event.target.value })} />

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <Input label={`السعر الإجمالي (${currency})`} type="number" min="0" value={formData.totalPrice} onChange={(event) => setFormData({ ...formData, totalPrice: event.target.value })} />
                        <Select label="الحالة" options={formStatusOptions} value={formData.status} onChange={(event) => setFormData({ ...formData, status: event.target.value })} />
                    </div>

                    <Input label="موعد التسليم المتوقع" type="date" value={formData.expectedDelivery} onChange={(event) => setFormData({ ...formData, expectedDelivery: event.target.value })} />

                    <div className="space-y-3">
                        <div className="flex items-center justify-between">
                            <h4 className="font-bold text-slate-800 dark:text-white">تقسيم الدفعات</h4>
                            <div className="text-xs text-slate-500 dark:text-slate-400">
                                الموزع: {formatCurrency(totalMilestones)} | غير موزع: {formatCurrency(remainingUnassigned)}
                            </div>
                        </div>

                        {formData.milestones.map((milestone, index) => (
                            <div key={index} className="rounded-2xl bg-slate-50 dark:bg-white/5 p-4 space-y-3">
                                <Input label={`اسم الدفعة ${index + 1}`} placeholder="مثل: مقدم التعاقد" value={milestone.label} onChange={(event) => updateMilestone(index, 'label', event.target.value)} />

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <Input label={`المبلغ (${currency})`} type="number" min="0" value={milestone.amount} onChange={(event) => updateMilestone(index, 'amount', event.target.value)} />
                                    <Input label="موعد/شرط التحصيل" placeholder="مثل: قبل بدء التنفيذ" value={milestone.dueLabel} onChange={(event) => updateMilestone(index, 'dueLabel', event.target.value)} />
                                </div>
                            </div>
                        ))}
                    </div>

                    <div className="rounded-2xl bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300 p-4 text-sm leading-6">
                        المتبقي بعد أول دفعة محسوب كمديونية متوقعة = {formatCurrency(expectedDebtAmount)}
                    </div>

                    <Input label="ملاحظات إضافية" as="textarea" rows="3" placeholder="أي شروط أو توضيحات إضافية" value={formData.notes} onChange={(event) => setFormData({ ...formData, notes: event.target.value })} />

                    <div className="pt-4 flex justify-end gap-3">
                        <Button type="button" variant="ghost" onClick={closeModal}>إلغاء</Button>
                        <Button type="submit">{editingNegotiation ? 'تحديث العرض' : 'حفظ العرض'}</Button>
                    </div>
                </form>
            </Modal>
        </div>
    );
};

export default Negotiations;
