export const WORK_DONE = 'done';
export const WORK_IN_PROGRESS = 'in_progress';
// Items the client already paid for ("تم المحاسبة عليه"). A section of its own, whatever the work status.
export const SECTION_SETTLED = 'settled';
export const ALL_SECTIONS = [WORK_IN_PROGRESS, WORK_DONE, SECTION_SETTLED];

// Items saved before work tracking existed have no status and count as finished.
export const getWorkStatus = (item) => (item?.workStatus === WORK_IN_PROGRESS ? WORK_IN_PROGRESS : WORK_DONE);

export const getItemSection = (item) => (item?.settled ? SECTION_SETTLED : getWorkStatus(item));

export const roundMoney = (value) => Math.round((Number(value) + Number.EPSILON) * 100) / 100;

export const formatMoney = (value) =>
    roundMoney(Number(value) || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });

export const getItemTotal = (item) => (Number(item.quantity) || 0) * (Number(item.unitPrice) || 0);

export const todayIso = () => new Date().toISOString().split('T')[0];

// Helper to calculate totals from an invoice object and all application payments
export const calculateInvoiceFinancials = (invoice, allPayments = []) => {
    if (!invoice) return null;

    // 1. Calculate Subtotal
    const subtotal = invoice.items?.reduce((sum, item) => sum + getItemTotal(item), 0) || 0;

    // 2. Calculate Discount
    const discountVal = Number(invoice.discountValue) || 0;
    // The invoice-wide discount, plus any fixed discount given to one category ("خصم القسم").
    const discountAmount = (invoice.discountType === 'percent'
        ? (subtotal * discountVal) / 100
        : discountVal) + sumGroupDiscounts(invoice);

    // 3. Tax
    const taxRate = Number(invoice.taxRate) || 0;
    const amountAfterDiscount = Math.max(0, subtotal - discountAmount);
    const taxAmount = amountAfterDiscount * (taxRate / 100);

    // 4. Additional Fees
    const additionalFees = Number(invoice.additionalFees) || 0;

    // 5. Final Total
    const finalTotal = roundMoney(Number(amountAfterDiscount) + Number(taxAmount) + Number(additionalFees));

    // 6. Settled items: each one is paid by its share of the final total (discount, tax and fees included).
    const settledSubtotal = (invoice.items || []).filter((item) => item.settled).reduce((sum, item) => sum + getItemTotal(item), 0);
    const settledAmount = subtotal > 0 ? roundMoney(finalTotal * (settledSubtotal / subtotal)) : 0;

    // 7. Older money payments (still counted) + optional advance payment field
    const relatedPayments = allPayments.filter(p => p.invoiceId === invoice.id);
    const sumOfPayments = relatedPayments.reduce((sum, p) => sum + Number(p.amount), 0);
    const advance = Number(invoice.advancePayment) || 0;
    const cashPaid = roundMoney(sumOfPayments + advance);
    const totalPaid = roundMoney(settledAmount + cashPaid);

    // 8. Remaining
    const remainingAmount = roundMoney(Math.max(0, finalTotal - totalPaid));

    // 9. Auto Status
    let calcStatus = 'unpaid';
    if (totalPaid >= finalTotal && finalTotal > 0) {
        calcStatus = 'paid';
    } else if (totalPaid > 0) {
        calcStatus = 'partially_paid';
    } else if (invoice.dueDate && new Date(invoice.dueDate) < new Date() && totalPaid < finalTotal) {
        calcStatus = 'overdue';
    }

    return {
        subtotal,
        discountAmount,
        taxAmount,
        additionalFees,
        advance,
        finalTotal,
        settledAmount,
        cashPaid,
        totalPaid,
        remainingAmount,
        status: calcStatus,
        relatedPayments
    };
};

/**
 * Splits one invoice into finished work, work in progress, and items already paid for.
 * Discount, tax and fees are shared by each part's weight in the subtotal.
 * Settled items are paid in full. Money payments are free amounts, so they settle
 * finished work first and only the surplus counts against work still in progress.
 */
export const calculateInvoiceSections = (invoice, allPayments = []) => {
    const fin = calculateInvoiceFinancials(invoice, allPayments);
    if (!fin) return null;

    const indexedItems = (invoice.items || []).map((item, index) => ({ item, index }));
    const entriesFor = (section) => indexedItems.filter(({ item }) => getItemSection(item) === section);
    const sumEntries = (list) => list.reduce((sum, { item }) => sum + getItemTotal(item), 0);

    const entries = {
        [WORK_DONE]: entriesFor(WORK_DONE),
        [WORK_IN_PROGRESS]: entriesFor(WORK_IN_PROGRESS),
        [SECTION_SETTLED]: entriesFor(SECTION_SETTLED),
    };
    const shareOf = (section) => {
        if (fin.subtotal > 0) return sumEntries(entries[section]) / fin.subtotal;
        return section === WORK_DONE ? 1 : 0;
    };
    const shares = {
        [WORK_DONE]: shareOf(WORK_DONE),
        [WORK_IN_PROGRESS]: shareOf(WORK_IN_PROGRESS),
        [SECTION_SETTLED]: shareOf(SECTION_SETTLED),
    };

    const settledTotal = fin.settledAmount;
    const doneTotal = roundMoney(fin.finalTotal * shares[WORK_DONE]);
    const inProgressTotal = roundMoney(Math.max(0, fin.finalTotal - settledTotal - doneTotal));
    const paidOnDone = Math.min(fin.cashPaid, doneTotal);
    const paidOnInProgress = Math.min(roundMoney(fin.cashPaid - paidOnDone), inProgressTotal);

    const buildSection = (status, finalTotal, totalPaid) => ({
        status,
        entries: entries[status],
        subtotal: sumEntries(entries[status]),
        discountAmount: roundMoney(fin.discountAmount * shares[status]),
        taxAmount: roundMoney(fin.taxAmount * shares[status]),
        additionalFees: roundMoney(fin.additionalFees * shares[status]),
        finalTotal,
        totalPaid,
        settledPaid: status === SECTION_SETTLED ? totalPaid : 0,
        cashPaid: status === SECTION_SETTLED ? 0 : totalPaid,
        remainingAmount: roundMoney(Math.max(0, finalTotal - totalPaid)),
    });

    return {
        [WORK_DONE]: buildSection(WORK_DONE, doneTotal, paidOnDone),
        [WORK_IN_PROGRESS]: buildSection(WORK_IN_PROGRESS, inProgressTotal, paidOnInProgress),
        [SECTION_SETTLED]: buildSection(SECTION_SETTLED, settledTotal, settledTotal),
    };
};

/** Adds up the figures of the chosen sections, for an invoice that shows only some of them. */
export const combineSections = (sections, keys) => {
    const picked = keys.map((key) => sections[key]).filter(Boolean);
    const sum = (field) => roundMoney(picked.reduce((total, section) => total + (Number(section[field]) || 0), 0));
    return {
        subtotal: sum('subtotal'),
        discountAmount: sum('discountAmount'),
        taxAmount: sum('taxAmount'),
        additionalFees: sum('additionalFees'),
        finalTotal: sum('finalTotal'),
        totalPaid: sum('totalPaid'),
        settledPaid: sum('settledPaid'),
        cashPaid: sum('cashPaid'),
        remainingAmount: sum('remainingAmount'),
    };
};

/**
 * Calculates total outstanding for a client (Invoiced unpaid + Unbilled unpaid)
 * If clientId is null, it calculates for all clients in the provided clients list
 */
export const calculateClientOutstanding = (clientId, { clients, invoices, clientItems, payments }) => {
    let targetInvoices = invoices;
    let targetItems = clientItems;

    if (clientId) {
        // Specific client
        targetInvoices = invoices.filter(inv => inv.clientId === clientId);
        targetItems = clientItems.filter(item => item.clientId === clientId);
    } else if (clients) {
        // Global, but only for existing clients to avoid stale data from deleted clients
        const clientIds = new Set(clients.map(c => c.id));
        targetInvoices = invoices.filter(inv => clientIds.has(inv.clientId));
        targetItems = clientItems.filter(item => clientIds.has(item.clientId));
    }

    // 2. Outstanding from Invoices
    const invoiceOutstanding = targetInvoices.reduce((sum, inv) => {
        const fin = calculateInvoiceFinancials(inv, payments);
        return sum + fin.remainingAmount;
    }, 0);

    // 3. Outstanding from Unbilled Items
    const unbilledOutstanding = targetItems
        .filter(item => !item.isPaid && !item.invoiceId)
        .reduce((sum, item) => sum + (Number(item.quantity) * Number(item.unitPrice) - Number(item.discount || 0)), 0);

    return {
        total: invoiceOutstanding + unbilledOutstanding,
        fromInvoices: invoiceOutstanding,
        fromUnbilled: unbilledOutstanding
    };
};

/**
 * One manual debt: its amount, the payments recorded against it and what is left.
 * A debt marked paid by hand before payments existed counts as fully paid.
 */
export const getDebtFigures = (debt) => {
    const amount = roundMoney(Number(debt?.amount) || 0);
    const debtPayments = [...(debt?.payments || [])].sort((a, b) => (a.date || '').localeCompare(b.date || ''));
    const recorded = roundMoney(debtPayments.reduce((sum, payment) => sum + (Number(payment.amount) || 0), 0));
    const paid = debt?.status === 'paid' ? Math.max(recorded, amount) : recorded;
    const remaining = roundMoney(Math.max(0, amount - paid));
    return {
        amount,
        payments: debtPayments,
        paid: roundMoney(Math.min(paid, amount)),
        remaining,
        isPaid: amount > 0 && remaining <= 0,
    };
};

// -- Invoice categories ("أقسام" such as designs or videos): a second grouping next to the work-status sections --
export const GROUP_NONE = 'none';

export const getInvoiceGroups = (invoice) => (Array.isArray(invoice?.groups) ? invoice.groups.filter((group) => group?.id) : []);

/** A category's own fixed discount; a deleted category's discount no longer counts. */
export const getGroupDiscount = (invoice, groupId) => Math.max(0, Number(invoice?.groupDiscounts?.[groupId]) || 0);

function sumGroupDiscounts(invoice) {
    return getInvoiceGroups(invoice).reduce((sum, group) => sum + getGroupDiscount(invoice, group.id), 0);
}

/** The category an item belongs to. An item with no category, or one whose category was deleted, is GROUP_NONE. */
export const getItemGroupId = (item, groups) => (item?.groupId && groups.some((group) => group.id === item.groupId) ? item.groupId : GROUP_NONE);

/** Each category with its items and its share of the invoice, in the invoice's order; "no category" last, only when used. */
export const listInvoiceGroups = (invoice, allPayments = []) => {
    const groups = getInvoiceGroups(invoice);
    const items = invoice?.items || [];
    const build = (id, name) => {
        const entries = items.map((item, index) => ({ item, index })).filter(({ item }) => getItemGroupId(item, groups) === id);
        const subtotal = entries.reduce((sum, { item }) => sum + getItemTotal(item), 0);
        const scoped = scopeInvoiceToGroups(invoice, allPayments, [id]);
        const fin = calculateInvoiceFinancials(scoped.invoice, scoped.payments);
        return {
            id,
            name,
            entries,
            subtotal,
            discount: id === GROUP_NONE ? 0 : getGroupDiscount(invoice, id),
            finalTotal: fin?.finalTotal || 0,
            remainingAmount: fin?.remainingAmount || 0,
        };
    };
    const list = groups.map((group) => build(group.id, group.name || 'قسم'));
    const none = build(GROUP_NONE, 'بدون قسم');
    if (none.entries.length > 0) list.push(none);
    return list;
};

/**
 * A copy of the invoice that holds only the items of the chosen categories, with its share of the fixed
 * discount, fees, advance and older money payments, so its totals add up to the same as the whole invoice.
 * `indexMap[i]` is the index in the original invoice of the copy's item i.
 */
export const scopeInvoiceToGroups = (invoice, allPayments = [], groupIds = null) => {
    const items = invoice?.items || [];
    if (!invoice || !groupIds) return { invoice, payments: allPayments, indexMap: items.map((_, index) => index) };
    const groups = getInvoiceGroups(invoice);
    const picked = new Set(groupIds);
    const indexMap = items.map((_, index) => index).filter((index) => picked.has(getItemGroupId(items[index], groups)));
    const subtotal = items.reduce((sum, item) => sum + getItemTotal(item), 0);
    const scopedItems = indexMap.map((index) => items[index]);
    const scopedSubtotal = scopedItems.reduce((sum, item) => sum + getItemTotal(item), 0);
    const share = subtotal > 0 ? scopedSubtotal / subtotal : 0;
    const scale = (value) => roundMoney((Number(value) || 0) * share);
    const scoped = {
        ...invoice,
        items: scopedItems,
        discountValue: invoice.discountType === 'percent' ? invoice.discountValue : scale(invoice.discountValue),
        groupDiscounts: Object.fromEntries([...picked].map((id) => [id, getGroupDiscount(invoice, id)])),
        additionalFees: scale(invoice.additionalFees),
        advancePayment: scale(invoice.advancePayment),
    };
    const payments = allPayments.map((payment) => (payment.invoiceId === invoice.id ? { ...payment, amount: scale(payment.amount) } : payment));
    return { invoice: scoped, payments, indexMap };
};

