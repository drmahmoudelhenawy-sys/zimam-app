import {
    calculateInvoiceFinancials,
    getDebtFigures,
    getInvoiceGroups,
    getItemGroupId,
    getItemTotal,
    getWorkStatus,
    GROUP_NONE,
    WORK_DONE,
    roundMoney,
} from './calculations';

/**
 * Monthly report. Every figure is for ONE month ("YYYY-MM").
 *
 * Basis chosen by the user: a job belongs to the month it was COMPLETED, whether or not it was paid.
 *  - Only jobs marked finished (done) with a completion date count in a month.
 *  - Finished jobs with no completion date are listed apart ("missing date"), never put in a month by guess.
 *  - Jobs still in progress are listed apart; they enter a month when they are completed.
 *  - Job value of a month = the value of the jobs completed in it (line price plus its share of the invoice
 *    discount, tax and fees). It does not depend on who paid.
 *  - Payment is shown only as verified facts: lines settled one by one ("اتحاسب عليه") are paid for sure.
 *    Free money payments and advances belong to the INVOICE, not to a job. They are never spread over jobs
 *    here; they are listed per invoice as "unallocated" until the user chooses an allocation rule.
 *  - Subscriptions: one-off ones count in the month of their date; monthly ones are scheduled for every
 *    month from their start month until their end month (if any).
 *  - Own debts and manual receivables: see the two figures below (recorded-in-month or month-end position).
 */

export const NO_SERVICE_LABEL = 'بدون قسم';

export const monthOf = (dateString) => (typeof dateString === 'string' && /^\d{4}-\d{2}/.test(dateString) ? dateString.slice(0, 7) : '');

export const currentMonth = (now = new Date()) => {
    const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
    return local.toISOString().slice(0, 7);
};

export const shiftMonth = (month, delta) => {
    const [year, mon] = month.split('-').map(Number);
    const index = year * 12 + (mon - 1) + delta;
    const nextYear = Math.floor(index / 12);
    const nextMon = (index % 12) + 1;
    return `${nextYear}-${String(nextMon).padStart(2, '0')}`;
};


/** A subscription (expense) counts in `month`? Amount for that month. */
export const expenseAmountForMonth = (expense, month) => {
    const amount = roundMoney(Number(expense?.amount) || 0);
    const start = monthOf(expense?.date) || monthOf(expense?.createdAt);
    if (!start || amount <= 0) return 0;
    if (!expense.recurring) return start === month ? amount : 0;
    const end = monthOf(expense.endDate);
    if (month < start) return 0;
    if (end && month > end) return 0;
    return amount;
};

export const normalizeService = (name) => String(name || '').trim().replace(/\s+/g, ' ');
const serviceKey = (name) => normalizeService(name).toLowerCase();

const unbilledNet = (item) => roundMoney((Number(item.quantity) || 0) * (Number(item.unitPrice) || 0) - (Number(item.discount) || 0));

const dateOk = (value) => /^\d{4}-\d{2}-\d{2}/.test(value || '');

/** Every job (invoice line or loose item) with its value, received/owed split and completion date. */
export const collectJobs = ({ clients = [], invoices = [], clientItems = [], payments = [] }) => {
    const clientById = new Map(clients.map((client) => [client.id, client]));
    const itemById = new Map(clientItems.map((item) => [item.id, item]));
    const jobs = [];

    invoices
        .filter((invoice) => clientById.has(invoice.clientId))
        .forEach((invoice) => {
            const fin = calculateInvoiceFinancials(invoice, payments);
            const ratio = fin.subtotal > 0 ? fin.finalTotal / fin.subtotal : 0;
            const groups = getInvoiceGroups(invoice);
            const invoiceJobs = (invoice.items || []).map((item, index) => {
                const groupId = getItemGroupId(item, groups);
                const group = groups.find((entry) => entry.id === groupId);
                const linked = item.linkedItemId ? itemById.get(item.linkedItemId) : null;
                const line = getItemTotal(item);
                const net = roundMoney(line * ratio);
                return {
                    key: `${invoice.id}:${index}`,
                    kind: 'invoice',
                    invoiceId: invoice.id,
                    index,
                    linkedItemId: item.linkedItemId || null,
                    clientId: invoice.clientId,
                    clientName: clientById.get(invoice.clientId)?.name || '-',
                    packageLabel: invoice.invoiceNumber || 'فاتورة',
                    issueDate: dateOk(invoice.issueDate) ? invoice.issueDate.slice(0, 10) : '',
                    service: groupId === GROUP_NONE ? NO_SERVICE_LABEL : normalizeService(group?.name) || NO_SERVICE_LABEL,
                    itemName: item.itemName || '-',
                    quantity: Number(item.quantity) || 0,
                    unitPrice: Number(item.unitPrice) || 0,
                    line,
                    net,
                    work: getWorkStatus(item),
                    paid: !!item.settled,
                    settledAt: item.settledAt || '',
                    completedAt: dateOk(item.completedAt) ? item.completedAt.slice(0, 10) : dateOk(linked?.completedAt) ? linked.completedAt.slice(0, 10) : '',
                    plannedMonth: /^\d{4}-\d{2}$/.test(item.plannedMonth || '') ? item.plannedMonth : '',
                    createdAt: dateOk(item.createdAt) ? item.createdAt.slice(0, 10) : '',
                    settledValue: item.settled ? net : 0,
                };
            });
            invoiceJobs.forEach((job) => jobs.push(job));
        });

    clientItems
        .filter((item) => clientById.has(item.clientId) && !item.invoiceId)
        .forEach((item) => {
            const net = unbilledNet(item);
            jobs.push({
                key: `item:${item.id}`,
                kind: 'item',
                invoiceId: null,
                index: -1,
                linkedItemId: item.id,
                clientId: item.clientId,
                clientName: clientById.get(item.clientId)?.name || '-',
                packageLabel: 'بدون فاتورة',
                service: normalizeService(item.service) || NO_SERVICE_LABEL,
                itemName: item.itemName || '-',
                quantity: Number(item.quantity) || 0,
                unitPrice: Number(item.unitPrice) || 0,
                line: getItemTotal(item),
                net,
                work: getWorkStatus(item),
                paid: !!item.isPaid,
                settledAt: '',
                completedAt: dateOk(item.completedAt) ? item.completedAt.slice(0, 10) : '',
                settledValue: item.isPaid ? net : 0,
            });
        });
    return jobs;
};

export const buildMonthlyReport = ({ month, clients = [], invoices = [], clientItems = [], payments = [], expenses = [] }) => {
    const clientIds = new Set(clients.map((client) => client.id));
    const allJobs = collectJobs({ clients, invoices, clientItems, payments });

    const lines = allJobs.filter((job) => job.work === WORK_DONE && job.completedAt && monthOf(job.completedAt) === month);
    const missingDate = allJobs.filter((job) => job.work === WORK_DONE && !job.completedAt);
    const inProgress = allJobs.filter((job) => job.work !== WORK_DONE);

    const sum = (list, field) => roundMoney(list.reduce((total, job) => total + job[field], 0));
    const jobValue = sum(lines, 'net');
    const settledValue = sum(lines, 'settledValue'); // lines settled one by one: verified paid
    const lineSubtotal = sum(lines, 'line');

    // Subscriptions
    const expenseRows = expenses
        .map((expense) => ({ expense, amount: expenseAmountForMonth(expense, month) }))
        .filter((row) => row.amount > 0);
    const subscriptions = roundMoney(expenseRows.reduce((total, row) => total + row.amount, 0));
    const scheduledSubscriptions = roundMoney(expenseRows.filter((row) => row.expense.recurring).reduce((total, row) => total + row.amount, 0));

    // Cash actually received in the month, by the date of each payment (informational, separate from job value)
    let cashReceived = 0;
    invoices
        .filter((invoice) => clientIds.has(invoice.clientId))
        .forEach((invoice) => {
            const fin = calculateInvoiceFinancials(invoice, payments);
            const issued = monthOf(invoice.issueDate) || monthOf(invoice.createdAt);
            if (fin.advance > 0 && issued === month) cashReceived += fin.advance;
            fin.relatedPayments.forEach((payment) => {
                if (monthOf(payment.paymentDate) === month) cashReceived += Number(payment.amount) || 0;
            });
            const ratio = fin.subtotal > 0 ? fin.finalTotal / fin.subtotal : 0;
            (invoice.items || []).forEach((item) => {
                if (item.settled && monthOf(item.settledAt) === month) cashReceived += getItemTotal(item) * ratio;
            });
        });
    cashReceived = roundMoney(cashReceived);

    // Invoices with jobs completed in the month, with their payments kept at invoice level (never spread over jobs)
    const touched = new Map();
    lines.filter((job) => job.invoiceId).forEach((job) => {
        if (!touched.has(job.invoiceId)) touched.set(job.invoiceId, { invoiceId: job.invoiceId, packageLabel: job.packageLabel, clientName: job.clientName, monthValue: 0, monthSettled: 0 });
        const entry = touched.get(job.invoiceId);
        entry.monthValue = roundMoney(entry.monthValue + job.net);
        entry.monthSettled = roundMoney(entry.monthSettled + job.settledValue);
    });
    const invoiceRows = [...touched.values()].map((entry) => {
        const invoice = invoices.find((item) => item.id === entry.invoiceId);
        const fin = calculateInvoiceFinancials(invoice, payments);
        return {
            ...entry,
            invoiceTotal: fin.finalTotal,
            unallocatedPayments: fin.cashPaid, // advance + free payments, all dates
            settledLinesTotal: fin.settledAmount,
            invoiceRemaining: fin.remainingAmount,
        };
    });

    // Services of the month: one row per service name across all clients and packages
    const services = new Map();
    lines.forEach((line) => {
        const key = serviceKey(line.service);
        if (!services.has(key)) services.set(key, { name: line.service, count: 0, value: 0, lines: [] });
        const entry = services.get(key);
        entry.count += 1;
        entry.value = roundMoney(entry.value + line.line);
        entry.lines.push(line);
    });
    const serviceList = [...services.values()].sort((a, b) => b.value - a.value);

    return {
        month,
        jobValue,
        settledValue,
        unsettledValue: roundMoney(jobValue - settledValue),
        unallocatedPayments: roundMoney(invoiceRows.reduce((total, row) => total + row.unallocatedPayments, 0)),
        invoiceRows,
        subscriptions,
        scheduledSubscriptions,
        expenseRows,
        netIncome: roundMoney(jobValue - subscriptions),
        cashReceived,
        services: serviceList,
        lineSubtotal,
        adjustments: roundMoney(jobValue - lineSubtotal),
        lines,
        missingDate,
        missingDateValue: sum(missingDate, 'net'),
        inProgress,
        inProgressValue: sum(inProgress, 'net'),
    };
};

/**
 * Figure 2, NOT month-scoped: all money customers still owe (every month together) minus the studio's own
 * debts (payable, from the debts section), deducted once. Same numbers as the debts page and the dashboard.
 * Subscriptions are not part of it.
 */
export const buildGlobalReceivables = ({ clients = [], invoices = [], clientItems = [], payments = [], debts = [] }) => {
    const clientIds = new Set(clients.map((client) => client.id));
    const targetInvoices = invoices.filter((invoice) => clientIds.has(invoice.clientId));
    const invoiceOutstanding = targetInvoices.reduce((sum, invoice) => sum + calculateInvoiceFinancials(invoice, payments).remainingAmount, 0);
    const unbilled = clientItems
        .filter((item) => clientIds.has(item.clientId) && !item.isPaid && !item.invoiceId)
        .reduce((sum, item) => sum + (Number(item.quantity) * Number(item.unitPrice) - Number(item.discount || 0)), 0);
    const manualReceivables = debts.filter((debt) => debt.type === 'receivable').reduce((sum, debt) => sum + getDebtFigures(debt).remaining, 0);
    const ownDebts = debts.filter((debt) => debt.type === 'payable').reduce((sum, debt) => sum + getDebtFigures(debt).remaining, 0);
    const owedByCustomers = roundMoney(invoiceOutstanding + unbilled + manualReceivables);
    return {
        owedByCustomers,
        fromInvoices: roundMoney(invoiceOutstanding),
        fromLooseItems: roundMoney(unbilled),
        manualReceivables: roundMoney(manualReceivables),
        ownDebts: roundMoney(ownDebts),
        net: roundMoney(owedByCustomers - ownDebts),
    };
};


// -- Homepage service stat (added locally, pending review) --

const AR_MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

/** 'YYYY-MM' -> 'ديسمبر 2026'; '' -> 'غير محدد'. */
export const monthLabelAr = (month) => {
    if (!/^\d{4}-\d{2}$/.test(month || '')) return 'غير محدد';
    const [year, mon] = month.split('-').map(Number);
    return `${AR_MONTHS[mon - 1]} ${year}`;
};

/**
 * Completed work grouped by the sections the user actually created (invoice group names;
 * a loose item takes its own optional `service` text, else "بدون قسم"). Pass month
 * 'YYYY-MM' for one month (same basis as the monthly report) or null for all months.
 * A section the user adds later appears here automatically.
 */
export const collectServiceStats = ({ month = null, clients = [], invoices = [], clientItems = [], payments = [], sections = [] }) => {
    const jobs = collectJobs({ clients, invoices, clientItems, payments });
    const lines = jobs.filter((job) => job.work === WORK_DONE && job.completedAt && (!month || monthOf(job.completedAt) === month));
    const byService = new Map();
    let total = 0, paidTotal = 0, unpaidTotal = 0;
    for (const job of lines) {
        const name = job.service || NO_SERVICE_LABEL;
        if (!byService.has(name)) byService.set(name, { name, count: 0, value: 0, paid: 0, unpaid: 0 });
        const entry = byService.get(name);
        entry.count += 1;
        entry.value = roundMoney(entry.value + job.net);
        // Verified paid only: a settled invoice line or a loose item marked paid. Free/advance
        // payments sit on the invoice as a whole and are never spread over its lines here.
        if (job.paid) entry.paid = roundMoney(entry.paid + job.net);
        else entry.unpaid = roundMoney(entry.unpaid + job.net);
        total = roundMoney(total + job.net);
        if (job.paid) paidTotal = roundMoney(paidTotal + job.net);
        else unpaidTotal = roundMoney(unpaidTotal + job.net);
    }
    // Sections the user created but has not used yet still appear, empty.
    for (const section of sections) {
        const name = normalizeService(section?.name);
        if (name && !byService.has(name)) byService.set(name, { name, count: 0, value: 0, paid: 0, unpaid: 0 });
    }
    return { rows: [...byService.values()].sort((a, b) => b.value - a.value), total, paidTotal, unpaidTotal };
};

