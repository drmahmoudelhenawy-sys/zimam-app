import React, { useMemo, useState } from 'react';
import { useData } from '../context/DataContext';
import { GlassCard } from '../components/ui/GlassCard';
import { Button } from '../components/ui/Button';
import { Input, Select } from '../components/ui/Input';
import { Modal } from '../components/ui/Modal';
import { Plus, Search, Edit2, Trash2, Calendar, Receipt, User, Filter, Clock3, AlertTriangle } from 'lucide-react';

const Orders = () => {
    const { orders, clients, addOrder, updateOrder, deleteOrder, addInvoice, invoices } = useData();
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('الكل');
    const [priorityFilter, setPriorityFilter] = useState('الكل');
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingOrder, setEditingOrder] = useState(null);

    const [formData, setFormData] = useState({
        clientId: '',
        projectName: '',
        serviceType: 'لوجو',
        deliveryDate: '',
        status: 'جديد',
        priority: 'عادي',
        description: '',
    });

    const serviceTypes = [
        { label: 'لوجو', value: 'لوجو' },
        { label: 'هوية بصرية', value: 'هوية بصرية' },
        { label: 'بوست سوشيال ميديا', value: 'بوست' },
        { label: 'فيديو موشن', value: 'موشن' },
        { label: 'أخرى', value: 'أخرى' },
    ];
    const statuses = [
        { label: 'جديد', value: 'جديد' },
        { label: 'جاري العمل', value: 'جاري' },
        { label: 'بانتظار المراجعة', value: 'مراجعة' },
        { label: 'تم التسليم', value: 'تم التسليم' },
        { label: 'ملغي', value: 'ملغي' },
    ];
    const priorities = [
        { label: 'عادي', value: 'عادي' },
        { label: 'مهم', value: 'مهم' },
        { label: 'عاجل', value: 'عاجل' },
    ];

    const openModal = (order = null) => {
        if (order) {
            setEditingOrder(order);
            setFormData({
                clientId: order.clientId || '',
                projectName: order.projectName || '',
                serviceType: order.serviceType || 'لوجو',
                deliveryDate: order.deliveryDate || '',
                status: order.status || 'جديد',
                priority: order.priority || 'عادي',
                description: order.description || '',
            });
        } else {
            setEditingOrder(null);
            setFormData({
                clientId: clients.length > 0 ? clients[0].id : '',
                projectName: '',
                serviceType: 'لوجو',
                deliveryDate: '',
                status: 'جديد',
                priority: 'عادي',
                description: '',
            });
        }
        setIsModalOpen(true);
    };

    const handleSave = (e) => {
        e.preventDefault();
        if (!formData.clientId) {
            alert('يجب إضافة عميل أولًا');
            return;
        }

        if (editingOrder) {
            updateOrder(editingOrder.id, formData);
        } else {
            addOrder({ ...formData, items: [] });
        }
        setIsModalOpen(false);
    };

    const handleDelete = (id) => {
        if (window.confirm('حذف هذا الطلب؟')) deleteOrder(id);
    };

    const handleConvertToInvoice = (order) => {
        const client = clients.find((item) => item.id === order.clientId);
        if (!client) return;

        const nextInvIndex = invoices.length + 1;
        const invNum = `INV-${new Date().getFullYear()}-${String(nextInvIndex).padStart(3, '0')}`;

        const newInvoice = {
            orderId: order.id,
            clientId: order.clientId,
            invoiceNumber: invNum,
            issueDate: new Date().toISOString().split('T')[0],
            dueDate: order.deliveryDate || '',
            items:
                order.items && order.items.length > 0
                    ? order.items
                    : [{ itemName: `${order.projectName} (${order.serviceType})`, quantity: 1, unitPrice: 0 }],
            discountType: 'fixed',
            discountValue: 0,
            taxRate: 0,
            additionalFees: 0,
            advancePayment: 0,
        };
        addInvoice(newInvoice);
        alert('تم إنشاء مسودة فاتورة من هذا الطلب ويمكنك مراجعتها من قسم الفواتير.');
    };

    const filteredOrders = useMemo(
        () =>
            orders.filter((order) => {
                const matchesSearch = [order.projectName, order.serviceType, order.description]
                    .some((field) => field?.toLowerCase().includes(search.toLowerCase()));
                const matchesStatus = statusFilter === 'الكل' || order.status === statusFilter;
                const matchesPriority = priorityFilter === 'الكل' || order.priority === priorityFilter;
                return matchesSearch && matchesStatus && matchesPriority;
            }),
        [orders, priorityFilter, search, statusFilter]
    );

    const summary = {
        total: orders.length,
        active: orders.filter((order) => !['تم التسليم', 'ملغي'].includes(order.status)).length,
        review: orders.filter((order) => order.status === 'مراجعة').length,
        urgent: orders.filter((order) => order.priority === 'عاجل').length,
    };

    return (
        <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
                <GlassCard className="p-5">
                    <div className="flex items-start justify-between">
                        <div>
                            <p className="text-sm text-slate-500 dark:text-slate-400">كل الطلبات</p>
                            <p className="text-2xl font-bold mt-2">{summary.total}</p>
                        </div>
                        <div className="w-11 h-11 rounded-2xl bg-primary-100 text-primary-600 dark:bg-primary-500/15 dark:text-primary-300 flex items-center justify-center">
                            <Filter size={20} />
                        </div>
                    </div>
                </GlassCard>
                <GlassCard className="p-5">
                    <div className="flex items-start justify-between">
                        <div>
                            <p className="text-sm text-slate-500 dark:text-slate-400">طلبات نشطة</p>
                            <p className="text-2xl font-bold mt-2">{summary.active}</p>
                        </div>
                        <div className="w-11 h-11 rounded-2xl bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300 flex items-center justify-center">
                            <Clock3 size={20} />
                        </div>
                    </div>
                </GlassCard>
                <GlassCard className="p-5">
                    <div className="flex items-start justify-between">
                        <div>
                            <p className="text-sm text-slate-500 dark:text-slate-400">بانتظار مراجعة</p>
                            <p className="text-2xl font-bold mt-2">{summary.review}</p>
                        </div>
                        <div className="w-11 h-11 rounded-2xl bg-amber-100 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300 flex items-center justify-center">
                            <Calendar size={20} />
                        </div>
                    </div>
                </GlassCard>
                <GlassCard className="p-5">
                    <div className="flex items-start justify-between">
                        <div>
                            <p className="text-sm text-slate-500 dark:text-slate-400">طلبات عاجلة</p>
                            <p className="text-2xl font-bold mt-2">{summary.urgent}</p>
                        </div>
                        <div className="w-11 h-11 rounded-2xl bg-rose-100 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300 flex items-center justify-center">
                            <AlertTriangle size={20} />
                        </div>
                    </div>
                </GlassCard>
            </div>

            <div className="flex flex-col xl:flex-row gap-4 justify-between items-start xl:items-center">
                <div className="relative w-full xl:w-[26rem]">
                    <Search className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" size={20} />
                    <Input placeholder="ابحث في الطلبات أو نوع الخدمة..." className="pr-10" value={search} onChange={(e) => setSearch(e.target.value)} />
                </div>

                <div className="flex flex-col sm:flex-row gap-3 w-full xl:w-auto">
                    <Select
                        options={[{ label: 'كل الحالات', value: 'الكل' }, ...statuses]}
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                        containerClassName="min-w-44"
                    />
                    <Select
                        options={[{ label: 'كل الأولويات', value: 'الكل' }, ...priorities]}
                        value={priorityFilter}
                        onChange={(e) => setPriorityFilter(e.target.value)}
                        containerClassName="min-w-40"
                    />
                    <Button onClick={() => openModal()} className="w-full sm:w-auto">
                        <Plus size={20} />
                        <span>طلب جديد</span>
                    </Button>
                </div>
            </div>

            <GlassCard className="p-0 overflow-hidden">
                <div className="p-5 border-b border-slate-200 dark:border-white/10">
                    <h3 className="font-bold text-slate-800 dark:text-white">سجل الطلبات</h3>
                    <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                        {filteredOrders.length} طلب مطابق للفلاتر الحالية
                    </p>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-right text-sm">
                        <thead className="bg-slate-50 dark:bg-slate-800/50 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-white/10">
                            <tr>
                                <th className="p-4 font-semibold w-1/4">المشروع / العميل</th>
                                <th className="p-4 font-semibold">التفاصيل</th>
                                <th className="p-4 font-semibold">تاريخ التسليم</th>
                                <th className="p-4 font-semibold">الحالة</th>
                                <th className="p-4 font-semibold text-center w-40">إجراءات</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                            {filteredOrders.length === 0 ? (
                                <tr>
                                    <td colSpan="5" className="p-10 text-center text-slate-500">
                                        لا توجد طلبات مطابقة. غيّر الفلاتر أو أضف طلبًا جديدًا.
                                    </td>
                                </tr>
                            ) : (
                                filteredOrders.map((order) => {
                                    const client = clients.find((item) => item.id === order.clientId);
                                    return (
                                        <tr key={order.id} className="hover:bg-slate-50 dark:hover:bg-white/5 transition-colors">
                                            <td className="p-4">
                                                <p className="font-bold text-slate-800 dark:text-white truncate">{order.projectName}</p>
                                                <div className="flex items-center gap-1.5 text-xs text-slate-500 mt-2">
                                                    <User size={12} /> {client ? client.name : 'عميل محذوف'}
                                                </div>
                                            </td>
                                            <td className="p-4">
                                                <div className="flex flex-wrap gap-2">
                                                    <span className="status-chip bg-slate-100 text-slate-700 dark:bg-white/5 dark:text-slate-300">
                                                        {order.serviceType}
                                                    </span>
                                                    <span
                                                        className={`status-chip ${
                                                            order.priority === 'عاجل'
                                                                ? 'bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300'
                                                                : order.priority === 'مهم'
                                                                ? 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300'
                                                                : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                                                        }`}
                                                    >
                                                        {order.priority}
                                                    </span>
                                                </div>
                                                {order.description ? (
                                                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 line-clamp-2">
                                                        {order.description}
                                                    </p>
                                                ) : null}
                                            </td>
                                            <td className="p-4 text-slate-600 dark:text-slate-300">
                                                <div className="flex items-center gap-2">
                                                    <Calendar size={14} className="text-slate-400" />
                                                    {order.deliveryDate || '-'}
                                                </div>
                                            </td>
                                            <td className="p-4">
                                                <span
                                                    className={`status-chip ${
                                                        order.status === 'جديد'
                                                            ? 'bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300'
                                                            : order.status === 'جاري'
                                                            ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300'
                                                            : order.status === 'تم التسليم'
                                                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                                                            : order.status === 'مراجعة'
                                                            ? 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300'
                                                            : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                                                    }`}
                                                >
                                                    {order.status}
                                                </span>
                                            </td>
                                            <td className="p-4">
                                                <div className="flex flex-wrap items-center justify-center gap-2">
                                                    <button onClick={() => handleConvertToInvoice(order)} title="تحويل لفاتورة" className="p-2 text-slate-400 hover:text-emerald-500 bg-slate-100 dark:bg-slate-800 rounded-xl transition-colors">
                                                        <Receipt size={16} />
                                                    </button>
                                                    <button onClick={() => openModal(order)} title="تعديل الطلب" className="p-2 text-slate-400 hover:text-primary-500 bg-slate-100 dark:bg-slate-800 rounded-xl transition-colors">
                                                        <Edit2 size={16} />
                                                    </button>
                                                    <button onClick={() => handleDelete(order.id)} title="حذف" className="p-2 text-slate-400 hover:text-rose-500 bg-slate-100 dark:bg-slate-800 rounded-xl transition-colors">
                                                        <Trash2 size={16} />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>
            </GlassCard>

            <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title={editingOrder ? 'تعديل الطلب' : 'طلب جديد'}>
                <form onSubmit={handleSave} className="space-y-4">
                    <Input label="اسم المشروع" required value={formData.projectName} onChange={(e) => setFormData({ ...formData, projectName: e.target.value })} />
                    <Select label="اختيار العميل *" required options={clients.map((client) => ({ label: client.name, value: client.id }))} value={formData.clientId} onChange={(e) => setFormData({ ...formData, clientId: e.target.value })} />

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <Select label="نوع الخدمة" options={serviceTypes} value={formData.serviceType} onChange={(e) => setFormData({ ...formData, serviceType: e.target.value })} />
                        <Input label="تاريخ التسليم" type="date" value={formData.deliveryDate} onChange={(e) => setFormData({ ...formData, deliveryDate: e.target.value })} />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <Select label="الحالة" options={statuses} value={formData.status} onChange={(e) => setFormData({ ...formData, status: e.target.value })} />
                        <Select label="الأولوية" options={priorities} value={formData.priority} onChange={(e) => setFormData({ ...formData, priority: e.target.value })} />
                    </div>

                    <Input label="وصف المشروع / البنود" as="textarea" rows="3" placeholder="اكتب تفاصيل المشروع..." value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} />

                    <div className="pt-4 flex justify-end gap-3">
                        <Button type="button" variant="ghost" onClick={() => setIsModalOpen(false)}>إلغاء</Button>
                        <Button type="submit">{editingOrder ? 'تحديث الطلب' : 'حفظ الطلب'}</Button>
                    </div>
                </form>
            </Modal>
        </div>
    );
};

export default Orders;
