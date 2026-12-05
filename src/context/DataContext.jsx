import { buildBackupPayload, planImport } from '../utils/backup';
import { ENABLE_STARTUP_WRITES } from '../utils/startupFlags';
import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { useAuth } from './AuthContext';
import { db } from '../lib/firebase';
import { collection, doc, setDoc, deleteDoc, onSnapshot } from 'firebase/firestore';
import { calculateInvoiceFinancials, getDebtFigures, getWorkStatus, roundMoney, todayIso } from '../utils/calculations';

const DataContext = createContext();

export const useData = () => {
    const context = useContext(DataContext);
    if (!context) throw new Error('useData must be used within a DataProvider');
    return context;
};

export const DataProvider = ({ children }) => {
    const { currentUser } = useAuth();
    // Only attempt to load complex data if authenticated
    const userId = currentUser ? currentUser.id : null;
    
    // Provide a safe generic wrapper that unmounts the DataLayer to reset caching if user logs out/in
    return <DataLayer key={userId || 'guest'} userId={userId}>{children}</DataLayer>;
};

// Completion date of a job: stamped when it is marked finished, cleared when it goes back to in progress.
const completionFields = (workStatus, current) => {
    if (workStatus === 'in_progress') return { completedAt: null };
    return current ? {} : { completedAt: todayIso() };
};

const DataLayer = ({ children, userId }) => {
    // States
    const [settings, setSettings] = useState({
        studioName: 'Zimam',
        theme: 'dark',
        language: 'ar',
        currency: 'EGP',
        invoicePrefix: 'INV-',
        logoDataUrl: '',
        signatureName: '',
    });
    
    const [clients, setClients] = useState([]);
    const [subClients, setSubClients] = useState([]);
    const [clientItems, setClientItems] = useState([]);
    const [debts, setDebts] = useState([]);
    const [expenses, setExpenses] = useState([]);
    const [invoices, setInvoices] = useState([]);
    const [payments, setPayments] = useState([]);
    const [negotiations, setNegotiations] = useState([]);
    const [priceNotices, setPriceNotices] = useState([]);
    const [sections, setSections] = useState([]);

    // Manage Sync State
    const [isSyncing, setIsSyncing] = useState(false);

    // Apply exact Theme
    useEffect(() => {
        const root = document.documentElement;
        if (settings.theme === 'dark') {
            root.classList.add('dark');
        } else {
            root.classList.remove('dark');
        }
    }, [settings.theme]);

    // Firestore Integration logic (Only runs if User is logged in)
    useEffect(() => {
        if (!userId) return;

        setIsSyncing(true);

        // Fetch Settings once, then update when setSettings runs (actually we can just listen to it too)
        const unsubSettings = onSnapshot(doc(db, `users`, userId), (docSnap) => {
            if (docSnap.exists() && docSnap.data().settings) {
                setSettings(docSnap.data().settings);
            }
        });

        const collectionGenerics = [
            { name: 'clients', setter: setClients },
            { name: 'subClients', setter: setSubClients },
            { name: 'clientItems', setter: setClientItems },
            { name: 'debts', setter: setDebts },
            { name: 'zimamSubscriptions', setter: setExpenses },
            { name: 'invoices', setter: setInvoices },
            { name: 'payments', setter: setPayments },
            { name: 'negotiations', setter: setNegotiations },
            { name: 'priceNotices', setter: setPriceNotices },
            { name: 'sections', setter: setSections },
        ];

        const unsubs = collectionGenerics.map(item => {
            return onSnapshot(collection(db, `users/${userId}/${item.name}`), (snapshot) => {
                const docsObj = snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id }));
                item.setter(docsObj);
            });
        });

        // Delay sync off spinner
        setTimeout(() => setIsSyncing(false), 800);

        return () => {
            unsubSettings();
            unsubs.forEach(unsub => unsub());
        };
    }, [userId]);

    // Generic Write Function
    const syncItemToCloud = async (collectionName, id, data) => {
        if (!userId) return;
        const targetDoc = doc(db, `users/${userId}/${collectionName}`, id);
        await setDoc(targetDoc, data, { merge: true });
    };

    const deleteItemFromCloud = async (collectionName, id) => {
        if (!userId) return;
        const targetDoc = doc(db, `users/${userId}/${collectionName}`, id);
        await deleteDoc(targetDoc);
    };

    // Special Settings Saver
    const handleSetSettings = async (newSettingsOrFn) => {
        const updatedSettings = typeof newSettingsOrFn === 'function' ? newSettingsOrFn(settings) : newSettingsOrFn;
        // Update local state instantly for UI responsiveness
        setSettings(updatedSettings);
        if (userId) {
            await setDoc(doc(db, 'users', userId), { settings: updatedSettings }, { merge: true });
        }
    };

    // -- CRUD: Clients --
    const addClient = async (clientData) => {
        const id = Date.now().toString();
        const data = { ...clientData, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
        await syncItemToCloud('clients', id, data);
        return id;
    };
    const updateClient = async (id, updates) => {
        await syncItemToCloud('clients', id, { ...updates, updatedAt: new Date().toISOString() });
    };
    const deleteClient = async (id) => {
        if (!userId) return;
        try {
            setIsSyncing(true);
            // 1) Delete sub-clients/branches belonging to this client
            const subsToDelete = subClients.filter(s => s.clientId === id);
            await Promise.all(subsToDelete.map(s => deleteItemFromCloud('subClients', s.id)));

            // 2) Delete invoices for this client (use existing deleteInvoice to ensure invoice-related cleanup)
            const invs = invoices.filter(inv => inv.clientId === id);
            for (const inv of invs) {
                // deleteInvoice handles linked clientItems and payments for that invoice
                await deleteInvoice(inv.id);
            }

            // 3) Delete client items that are not already tied to an invoice (orphan items)
            const orphanItems = clientItems.filter(item => item.clientId === id);
            await Promise.all(orphanItems.map(it => deleteItemFromCloud('clientItems', it.id)));

            // 4) Delete payments that are not tied to an invoice (direct payments)
            const directPayments = payments.filter(p => p.clientId === id && !p.invoiceId);
            await Promise.all(directPayments.map(p => deleteItemFromCloud('payments', p.id)));

            // 5) Delete negotiations related to this client
            const negs = negotiations.filter(n => n.clientId === id);
            await Promise.all(negs.map(n => deleteItemFromCloud('negotiations', n.id)));

            // 6) Finally delete the client document itself
            await deleteItemFromCloud('clients', id);
        } catch (e) {
            console.error('Failed to cascade-delete client', e);
            throw e;
        } finally {
            setIsSyncing(false);
        }
    };

    // -- CRUD: Sub Clients / Branches --
    const addSubClient = async (subClientData) => {
        const id = subClientData.id || Date.now().toString();
        const data = { ...subClientData, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
        await syncItemToCloud('subClients', id, data);
    };
    const updateSubClient = async (id, updates) => {
        await syncItemToCloud('subClients', id, { ...updates, updatedAt: new Date().toISOString() });
    };
    const deleteSubClient = async (id) => {
        await deleteItemFromCloud('subClients', id);
    };

    // -- Sections (user-created work folders, shared across clients) --
    const addSection = async (name, icon = null) => {
        const clean = String(name || '').replace(/\s+/g, ' ').trim();
        if (!clean) return null;
        const existing = sections.find((entry) => String(entry.name || '').replace(/\s+/g, ' ').trim().toLowerCase() === clean.toLowerCase());
        if (existing) return existing.id;
        const id = Date.now().toString();
        await syncItemToCloud('sections', id, { name: clean, icon: icon || null, createdAt: new Date().toISOString() });
        return id;
    };

    const updateSection = async (id, updates) => {
        await syncItemToCloud('sections', id, { ...updates, updatedAt: new Date().toISOString() });
    };

    // -- CRUD: Client Items --
    const addClientItem = async (itemData) => {
        const id = itemData.id || Date.now().toString();
        await syncItemToCloud('clientItems', id, { ...completionFields(itemData.workStatus, itemData.completedAt), ...itemData, createdAt: new Date().toISOString() });
    };
    const updateClientItem = async (id, updates) => {
        await syncItemToCloud('clientItems', id, updates);
    };
    const deleteClientItem = async (id) => {
        await deleteItemFromCloud('clientItems', id);
    };

    // -- CRUD: Debts --
    const addDebt = async (debtData) => {
        const id = Date.now().toString();
        await syncItemToCloud('debts', id, { ...debtData, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
    };
    const updateDebt = async (id, updates) => {
        await syncItemToCloud('debts', id, { ...updates, updatedAt: new Date().toISOString() });
    };
    const deleteDebt = async (id) => {
        await deleteItemFromCloud('debts', id);
    };

    // -- CRUD: Expenses (subscriptions). A new collection: nothing existing is touched. --
    const addExpense = async (expenseData) => {
        const id = Date.now().toString();
        await syncItemToCloud('zimamSubscriptions', id, { ...expenseData, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
    };
    const updateExpense = async (id, updates) => {
        await syncItemToCloud('zimamSubscriptions', id, { ...updates, updatedAt: new Date().toISOString() });
    };
    const deleteExpense = async (id) => {
        await deleteItemFromCloud('zimamSubscriptions', id);
    };

    // -- CRUD: Invoices --
    const addInvoice = async (invoiceData) => {
        const id = invoiceData.id || Date.now().toString();
        // Ensure clientId is set when possible (try infer from linked items)
        let clientId = invoiceData.clientId || null;
        let subClientId = invoiceData.subClientId || null;
        if (!clientId && Array.isArray(invoiceData.items)) {
            for (const it of invoiceData.items) {
                if (it.linkedItemId) {
                    const linked = clientItems.find(ci => ci.id === it.linkedItemId);
                    if (linked && linked.clientId) {
                        clientId = linked.clientId;
                        if (linked.subClientId) subClientId = linked.subClientId;
                        break;
                    }
                }
            }
        }
        const payload = { ...invoiceData, clientId, subClientId, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
        await syncItemToCloud('invoices', id, payload);
        return id;
    };
    const updateInvoice = async (id, updates) => {
        await syncItemToCloud('invoices', id, { ...updates, updatedAt: new Date().toISOString() });
    };
    const deleteInvoice = async (id) => {
        await deleteItemFromCloud('invoices', id);
        // Free up assigned clientItems
        clientItems.forEach(async (item) => {
            if (item.invoiceId === id) {
                await syncItemToCloud('clientItems', item.id, { invoiceId: null, isPaid: false });
            }
        });
        // Cleanup bound payments
        payments.forEach(async (payment) => {
            if (payment.invoiceId === id) {
                await deleteItemFromCloud('payments', payment.id);
            }
        });
    };

    // -- CRUD: Payments --
    // A client's item counts as paid when its invoice line was settled, or when the whole invoice is paid.
    const syncInvoiceItemsPaid = async (invoiceOrId, nextPayments = payments) => {
        const invoice = typeof invoiceOrId === 'string' ? invoices.find((item) => item.id === invoiceOrId) : invoiceOrId;
        if (!invoice) return;
        const wholePaid = calculateInvoiceFinancials(invoice, nextPayments).status === 'paid';
        const lines = invoice.items || [];
        await Promise.all(
            clientItems
                .filter((item) => item.invoiceId === invoice.id)
                .map((item) => {
                    const line = lines.find((entry) => entry.linkedItemId === item.id);
                    const isPaid = wholePaid || !!line?.settled;
                    return !!item.isPaid === isPaid ? null : syncItemToCloud('clientItems', item.id, { isPaid });
                })
        );
    };
    const addPayment = async (paymentData) => {
        const id = Date.now().toString();
        const payment = { ...paymentData, createdAt: new Date().toISOString() };
        await syncItemToCloud('payments', id, payment);
        await syncInvoiceItemsPaid(payment.invoiceId, [...payments, { ...payment, id }]);
    };
    const deletePayment = async (id) => {
        const payment = payments.find((item) => item.id === id);
        await deleteItemFromCloud('payments', id);
        if (payment?.invoiceId) {
            await syncInvoiceItemsPaid(payment.invoiceId, payments.filter((item) => item.id !== id));
        }
    };

    // -- Item settlement: the client pays for chosen lines, which are then "تم المحاسبة عليه" --
    const settleInvoiceItems = async (invoiceId, indexes, details = {}) => {
        const invoice = invoices.find((item) => item.id === invoiceId);
        if (!invoice) return;
        const picked = new Set(indexes);
        const items = (invoice.items || []).map((item, index) =>
            picked.has(index) && !item.settled
                ? {
                      ...item,
                      settled: true,
                      settledAt: details.date || todayIso(),
                      settleMethod: details.method || '',
                      settleNotes: details.notes || '',
                  }
                : item
        );
        await updateInvoice(invoiceId, { items });
        await syncInvoiceItemsPaid({ ...invoice, items });
    };
    const unsettleInvoiceItem = async (invoiceId, index) => {
        const invoice = invoices.find((item) => item.id === invoiceId);
        if (!invoice?.items?.[index]) return;
        const items = invoice.items.map((item, itemIndex) =>
            itemIndex === index ? { ...item, settled: false, settledAt: null, settleMethod: '', settleNotes: '' } : item
        );
        await updateInvoice(invoiceId, { items });
        await syncInvoiceItemsPaid({ ...invoice, items });
    };
    // From the client page: settles (or undoes) the invoice line behind a client's item.
    const setClientItemSettled = async (itemId, settled) => {
        const clientItem = clientItems.find((item) => item.id === itemId);
        if (!clientItem) return { ok: false };
        const invoice = clientItem.invoiceId ? invoices.find((item) => item.id === clientItem.invoiceId) : null;
        if (!invoice) {
            await updateClientItem(itemId, { isPaid: settled });
            return { ok: true };
        }
        const index = (invoice.items || []).findIndex((item) => item.linkedItemId === itemId);
        if (index < 0) return { ok: false };
        if (settled) await settleInvoiceItems(invoice.id, [index]);
        else if (invoice.items[index].settled) await unsettleInvoiceItem(invoice.id, index);
        else return { ok: false, reason: 'paid_by_payments' };
        return { ok: true };
    };

    // -- Invoice lines: every line is also one of the client's items, so it shows on the client page --
    const addInvoiceItem = async (invoiceId, workStatus, groupId = null) => {
        const invoice = invoices.find((item) => item.id === invoiceId);
        if (!invoice) return;
        const linkedItemId = invoice.clientId ? `${Date.now()}-${Math.random().toString(36).slice(2, 7)}` : null;
        const line = { itemName: '', quantity: 1, unitPrice: 0, workStatus, ...(workStatus === 'in_progress' ? {} : { completedAt: todayIso() }), ...(groupId ? { groupId } : {}), ...(linkedItemId ? { linkedItemId } : {}) };
        await updateInvoice(invoiceId, { items: [...(invoice.items || []), line] });
        if (linkedItemId) {
            await addClientItem({
                id: linkedItemId,
                clientId: invoice.clientId,
                subClientId: invoice.subClientId || null,
                itemName: '',
                quantity: 1,
                unitPrice: 0,
                discount: 0,
                isPaid: false,
                invoiceId,
                workStatus,
                createdFromInvoice: true,
            });
        }
    };
    const updateInvoiceItem = async (invoiceId, index, field, value) => {
        const invoice = invoices.find((item) => item.id === invoiceId);
        const target = invoice?.items?.[index];
        if (!target) return;
        const items = invoice.items.map((item, itemIndex) => (itemIndex === index ? { ...item, [field]: value } : item));
        await updateInvoice(invoiceId, { items });
        if (target.linkedItemId && ['itemName', 'quantity', 'unitPrice'].includes(field)) {
            const linkedValue = field === 'itemName' ? value : Number(value) || 0;
            await updateClientItem(target.linkedItemId, { [field]: linkedValue });
        }
    };
    // A line made inside the invoice is removed from the client too; one that came from the client page goes back to unbilled.
    const deleteInvoiceItem = async (invoiceId, index) => {
        const invoice = invoices.find((item) => item.id === invoiceId);
        const target = invoice?.items?.[index];
        if (!target) return;
        await updateInvoice(invoiceId, { items: invoice.items.filter((_, itemIndex) => itemIndex !== index) });
        const linked = target.linkedItemId ? clientItems.find((item) => item.id === target.linkedItemId) : null;
        if (!linked) return;
        if (linked.createdFromInvoice) await deleteClientItem(linked.id);
        else await updateClientItem(linked.id, { invoiceId: null, isPaid: false });
    };

    // From the client page: edits a client's item and, when it is on an invoice, the same line there.
    // invoiceExtras lets one submit compose a single invoice write (group assignment +
    // line edits), so sequential writes computed from the same stale snapshot can't
    // clobber each other.
    const editClientItemEverywhere = async (itemId, updates, invoiceExtras = {}) => {
        const clientItem = clientItems.find((item) => item.id === itemId);
        if (!clientItem) return;
        if ('workStatus' in updates && updates.workStatus !== getWorkStatus(clientItem)) updates = { ...updates, ...completionFields(updates.workStatus, null) };
        await updateClientItem(itemId, updates);
        const invoice = clientItem.invoiceId ? invoices.find((item) => item.id === clientItem.invoiceId) : null;
        if (!invoice) return;
        const lineFields = ['itemName', 'quantity', 'unitPrice', 'workStatus', 'completedAt', 'plannedMonth'];
        const items = (invoice.items || []).map((line) => {
            if (line.linkedItemId !== itemId) return line;
            const next = { ...line };
            lineFields.forEach((field) => {
                if (field in updates) next[field] = updates[field];
            });
            if ('groupId' in invoiceExtras) next.groupId = invoiceExtras.groupId;
            return next;
        });
        const invoiceUpdates = { items };
        if (invoiceExtras.groups) invoiceUpdates.groups = invoiceExtras.groups;
        // The invoice holds item discounts as one fixed amount, so a changed item discount moves it by the difference.
        if ('discount' in updates && (invoice.discountType || 'fixed') === 'fixed') {
            const delta = (Number(updates.discount) || 0) - (Number(clientItem.discount) || 0);
            if (delta) invoiceUpdates.discountValue = roundMoney(Math.max(0, (Number(invoice.discountValue) || 0) + delta));
        }
        await updateInvoice(invoice.id, invoiceUpdates);
    };
    // From the client page: deletes a client's item and takes its line off its invoice.
    const deleteClientItemEverywhere = async (itemId) => {
        const clientItem = clientItems.find((item) => item.id === itemId);
        if (!clientItem) return;
        const invoice = clientItem.invoiceId ? invoices.find((item) => item.id === clientItem.invoiceId) : null;
        if (invoice) {
            const updates = { items: (invoice.items || []).filter((line) => line.linkedItemId !== itemId) };
            const discount = Number(clientItem.discount) || 0;
            if (discount && (invoice.discountType || 'fixed') === 'fixed') {
                updates.discountValue = roundMoney(Math.max(0, (Number(invoice.discountValue) || 0) - discount));
            }
            await updateInvoice(invoice.id, updates);
        }
        await deleteClientItem(itemId);
    };

    // Older invoices may hold lines added inside the invoice with no client item behind them. Give each one a client item once.
    // v5: OFF. This repair writes to existing invoices and client items at login. It stays off so that signing in never changes saved data.
    const linkedRepairDone = useRef(new Set());
    useEffect(() => {
        if (!userId || !ENABLE_STARTUP_WRITES) return;
        invoices.forEach((invoice) => {
            if (!invoice.clientId || linkedRepairDone.current.has(invoice.id)) return;
            linkedRepairDone.current.add(invoice.id);
            const lines = invoice.items || [];
            if (!lines.some((line) => !line.linkedItemId)) return;
            const wholePaid = calculateInvoiceFinancials(invoice, payments).status === 'paid';
            const items = lines.map((line, index) => (line.linkedItemId ? line : { ...line, linkedItemId: `${invoice.id}-line-${index}` }));
            const writes = items
                .filter((line, index) => !lines[index].linkedItemId)
                .map((line) =>
                    syncItemToCloud('clientItems', line.linkedItemId, {
                        clientId: invoice.clientId,
                        subClientId: invoice.subClientId || null,
                        itemName: line.itemName || '',
                        quantity: Number(line.quantity) || 0,
                        unitPrice: Number(line.unitPrice) || 0,
                        discount: 0,
                        isPaid: wholePaid || !!line.settled,
                        invoiceId: invoice.id,
                        workStatus: line.workStatus || 'done',
                        createdFromInvoice: true,
                        createdAt: invoice.createdAt || new Date().toISOString(),
                    })
                );
            Promise.all(writes)
                .then(() => syncItemToCloud('invoices', invoice.id, { items }))
                .catch((error) => console.error('Linking invoice lines to client items failed', error));
        });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [invoices, userId]);

    // -- Debt payments: each one is recorded with its date and taken off what is left of the debt --
    const addDebtPayment = async (debtId, paymentData) => {
        const debt = debts.find((item) => item.id === debtId);
        if (!debt) return;
        const payment = {
            id: `${Date.now()}`,
            amount: roundMoney(Number(paymentData.amount) || 0),
            date: paymentData.date || todayIso(),
            notes: paymentData.notes || '',
            createdAt: new Date().toISOString(),
        };
        const nextPayments = [...(debt.payments || []), payment];
        const isPaid = getDebtFigures({ ...debt, status: 'open', payments: nextPayments }).isPaid;
        await updateDebt(debtId, { payments: nextPayments, status: isPaid ? 'paid' : 'open' });
    };
    const deleteDebtPayment = async (debtId, paymentId) => {
        const debt = debts.find((item) => item.id === debtId);
        if (!debt) return;
        const nextPayments = (debt.payments || []).filter((payment) => payment.id !== paymentId);
        const isPaid = getDebtFigures({ ...debt, status: 'open', payments: nextPayments }).isPaid;
        await updateDebt(debtId, { payments: nextPayments, status: isPaid ? 'paid' : 'open' });
    };

    // -- Work status: moves work between "in progress" and "finished" on both the invoice and the client's item --
    // -- Reporting: change the service section and/or the completion date (reporting month) of ONE job in place.
    // Nothing is copied: the same line and the same payments stay where they are, and totals are recomputed.
    // `service` is a service name: an existing section of that invoice with the same name is reused, otherwise it is added.
    // Setting a completion date also marks the job finished. Payment dates are never touched.
    const updateJobReporting = async ({ invoiceId = null, index = -1, linkedItemId = null, service, completedAt }) => {
        const dateChange = completedAt !== undefined && /^\d{4}-\d{2}-\d{2}$/.test(completedAt);
        if (invoiceId) {
            const invoice = invoices.find((item) => item.id === invoiceId);
            const target = invoice?.items?.[index];
            if (!target) return { ok: false };
            const patch = {};
            const updates = {};
            if (dateChange) Object.assign(patch, { completedAt, workStatus: 'done' });
            let groups = Array.isArray(invoice.groups) ? invoice.groups : [];
            if (service !== undefined) {
                const name = String(service || '').trim().replace(/\s+/g, ' ');
                if (!name || name === 'بدون قسم') patch.groupId = null;
                else {
                    let group = groups.find((entry) => String(entry.name || '').trim().replace(/\s+/g, ' ').toLowerCase() === name.toLowerCase());
                    if (!group) {
                        group = { id: `g${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, name };
                        groups = [...groups, group];
                        updates.groups = groups;
                    }
                    patch.groupId = group.id;
                }
            }
            updates.items = invoice.items.map((item, itemIndex) => {
                if (itemIndex !== index) return item;
                const next = { ...item, ...patch };
                if (next.groupId === null) delete next.groupId;
                return next;
            });
            await updateInvoice(invoiceId, updates);
            const linkId = linkedItemId || target.linkedItemId;
            if (linkId && dateChange) await updateClientItem(linkId, { completedAt, workStatus: 'done' });
            return { ok: true };
        }
        if (linkedItemId && dateChange) {
            await updateClientItem(linkedItemId, { completedAt, workStatus: 'done' });
            return { ok: true };
        }
        return { ok: false };
    };

    const setInvoiceItemWorkStatus = async (invoiceId, itemIndex, workStatus) => {
        const invoice = invoices.find((item) => item.id === invoiceId);
        const target = invoice?.items?.[itemIndex];
        if (!target) return;
        if (getWorkStatus(target) === workStatus) return;
        const stamp = completionFields(workStatus, null);
        const items = invoice.items.map((item, index) => (index === itemIndex ? { ...item, workStatus, ...stamp } : item));
        await updateInvoice(invoiceId, { items });
        if (target.linkedItemId) await updateClientItem(target.linkedItemId, { workStatus, ...stamp });
    };
    const setClientItemWorkStatus = async (itemId, workStatus) => {
        const clientItem = clientItems.find((item) => item.id === itemId);
        if (!clientItem) return;
        if (getWorkStatus(clientItem) === workStatus) return;
        const stamp = completionFields(workStatus, null);
        await updateClientItem(itemId, { workStatus, ...stamp });
        const invoice = clientItem.invoiceId ? invoices.find((item) => item.id === clientItem.invoiceId) : null;
        if (invoice) {
            const items = (invoice.items || []).map((item) => (item.linkedItemId === itemId ? { ...item, workStatus, ...stamp } : item));
            await updateInvoice(invoice.id, { items });
        }
    };

    // -- CRUD: Negotiations --
    const addNegotiation = async (negotiationData) => {
        const id = negotiationData.id || Date.now().toString();
        await syncItemToCloud('negotiations', id, {
            ...negotiationData,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
        });
        return id;
    };
    const updateNegotiation = async (id, updates) => {
        await syncItemToCloud('negotiations', id, {
            ...updates,
            updatedAt: new Date().toISOString(),
        });
    };
    const deleteNegotiation = async (id) => {
        await deleteItemFromCloud('negotiations', id);
    };

    // -- CRUD: Price Notices --
    const addPriceNotice = async (noticeData) => {
        const id = noticeData.id || Date.now().toString();
        await syncItemToCloud('priceNotices', id, {
            ...noticeData,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
        });
        return id;
    };
    const updatePriceNotice = async (id, updates) => {
        await syncItemToCloud('priceNotices', id, {
            ...updates,
            updatedAt: new Date().toISOString(),
        });
    };
    const deletePriceNotice = async (id) => {
        await deleteItemFromCloud('priceNotices', id);
    };

    // --- Migration System (LocalStorage -> Firestore) ---
    const runCloudMigration = async () => {
        if (!userId) return;
        setIsSyncing(true);
        try {
            // Read old LocalStorage keys matching the old generic schema
            const savedSettings = localStorage.getItem(`sdp_settings`);
            if (savedSettings) await setDoc(doc(db, 'users', userId), { settings: JSON.parse(savedSettings) }, { merge: true });

            const checkMigrate = async (colName, lsKey) => {
                const data = localStorage.getItem(lsKey);
                if (data) {
                    const parsed = JSON.parse(data);
                    if (Array.isArray(parsed) && parsed.length > 0) {
                        for (let row of parsed) {
                            await syncItemToCloud(colName, row.id || Date.now().toString(), row);
                        }
                    }
                    localStorage.removeItem(lsKey); // Clear tracking so we don't duplicate on reload
                }
            };

            await checkMigrate('clients', 'sdp_clients');
            await checkMigrate('subClients', 'sdp_subClients');
            await checkMigrate('clientItems', 'sdp_clientItems');
            await checkMigrate('invoices', 'sdp_invoices');
            await checkMigrate('payments', 'sdp_payments');
            await checkMigrate('negotiations', 'sdp_negotiations');
            await checkMigrate('priceNotices', 'sdp_priceNotices');

            // Also check for the user-scoped schema we created temporarily during Auth rollout
            await checkMigrate('clients', `sdp_${userId}_clients`);
            await checkMigrate('subClients', `sdp_${userId}_subClients`);
            await checkMigrate('clientItems', `sdp_${userId}_clientItems`);
            await checkMigrate('invoices', `sdp_${userId}_invoices`);
            await checkMigrate('payments', `sdp_${userId}_payments`);
            await checkMigrate('negotiations', `sdp_${userId}_negotiations`);
            await checkMigrate('priceNotices', `sdp_${userId}_priceNotices`);

            alert("تم رفع بياناتك السابقة السحابياً بنجاح!");
        } catch(e) {
            console.error('Migration failed', e);
        } finally {
            setIsSyncing(false);
        }
    };

    useEffect(() => {
        // Auto trigger migration if global data is detected right after fresh login
        if (userId && ENABLE_STARTUP_WRITES) {
            const hasPreshiftData = localStorage.getItem('sdp_clients') || localStorage.getItem(`sdp_${userId}_clients`);
            if (hasPreshiftData && JSON.parse(hasPreshiftData).length > 0) {
                runCloudMigration();
            }
        }
    }, [userId]);

    // Backup Functions overrides
    const exportData = () => {
        const payload = buildBackupPayload({ settings, clients, subClients, clientItems, debts, invoices, payments, negotiations, priceNotices, subscriptions: expenses });
        const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `backup_zimam_${new Date().toISOString().split('T')[0]}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    };

    const importData = async (jsonData) => {
        if (!userId) return false;
        try {
            const plan0 = planImport(jsonData);
            setIsSyncing(true);
            if (plan0.settings) await handleSetSettings(plan0.settings);
            
            const plan = planImport(jsonData);
            for (const write of plan.writes) {
                await syncItemToCloud(write.collection, write.id, write.data);
            }

            setIsSyncing(false);
            return true;
        } catch(e) {
            console.error('Failed to import to cloud', e);
            setIsSyncing(false);
            return false;
        }
    };

    // --- Data Repair Utilities ---
    // Fix invoices that are missing or have incorrect clientId by attempting several heuristics:
    // 1) Use linkedItemId inside invoice.items to find the clientId from clientItems
    // 2) Match invoice.subClientNameSnapshot to subClients or clients (case-insensitive)
    // If a match is found, update the invoice document in the cloud.
    const repairInvoicesAssignClients = async () => {
        if (!userId) return;
        setIsSyncing(true);
        try {
            for (const inv of invoices) {
                const hasValidClient = inv.clientId && clients.some(c => c.id === inv.clientId);
                if (hasValidClient) continue;

                let updates = {};

                // 1) Try linked item -> client lookup
                if (Array.isArray(inv.items)) {
                    for (const it of inv.items) {
                        if (it.linkedItemId) {
                            const linked = clientItems.find(ci => ci.id === it.linkedItemId);
                            if (linked && linked.clientId) {
                                updates.clientId = linked.clientId;
                                if (linked.subClientId) updates.subClientId = linked.subClientId;
                                break;
                            }
                        }
                    }
                }

                // 2) Try matching subClientNameSnapshot to subClients or clients
                if (!updates.clientId && inv.subClientNameSnapshot) {
                    const snap = (inv.subClientNameSnapshot || '').toString().trim().toLowerCase();
                    if (snap) {
                        const matchedSub = subClients.find(s => (s.name || '').toLowerCase() === snap);
                        if (matchedSub) {
                            updates.clientId = matchedSub.clientId;
                            updates.subClientId = matchedSub.id;
                        } else {
                            const matchedClient = clients.find(c => (c.name || '').toLowerCase() === snap || (c.companyBrand || '').toLowerCase() === snap);
                            if (matchedClient) updates.clientId = matchedClient.id;
                        }
                    }
                }

                // 3) As a last resort, try matching invoice items' text to client names (simple contains)
                if (!updates.clientId && Array.isArray(inv.items) && inv.items.length > 0) {
                    const itemsText = inv.items.map(i => (i.itemName || '').toLowerCase()).join(' ');
                    const matchedClient = clients.find(c => (c.name || '').toLowerCase() && itemsText.includes((c.name || '').toLowerCase().split(' ')[0]));
                    if (matchedClient) updates.clientId = matchedClient.id;
                }

                if (updates.clientId) {
                    updates.updatedAt = new Date().toISOString();
                    console.log('Repairing invoice', inv.id, '-> assign client', updates.clientId);
                    await syncItemToCloud('invoices', inv.id, updates);
                }
            }
        } catch (e) {
            console.error('repairInvoicesAssignClients failed', e);
        } finally {
            setIsSyncing(false);
        }
    };

    // Deduplicate invoices: groups invoices by (clientId || '') + '::' + invoiceNumber (fallback to createdAt/id) and keeps the oldest,
    // moving payments and linked clientItems from duplicates to the kept invoice, then deletes duplicates.
    const dedupeInvoices = async () => {
        if (!userId) return;
        setIsSyncing(true);
        try {
            const groups = {};
            for (const inv of invoices) {
                const key = `${inv.clientId || ''}::${inv.invoiceNumber || inv.id}`;
                groups[key] = groups[key] || [];
                groups[key].push(inv);
            }

            for (const key of Object.keys(groups)) {
                const arr = groups[key];
                if (arr.length <= 1) continue;
                // sort by createdAt (oldest first) then keep first
                arr.sort((a, b) => (a.createdAt || '').localeCompare(b.createdAt || ''));
                const keep = arr[0];
                const duplicates = arr.slice(1);

                for (const dup of duplicates) {
                    // move payments
                    const paymentsToMove = payments.filter(p => p.invoiceId === dup.id);
                    for (const p of paymentsToMove) {
                        await syncItemToCloud('payments', p.id, { ...p, invoiceId: keep.id, updatedAt: new Date().toISOString() });
                    }
                    // move clientItems
                    const itemsToMove = clientItems.filter(ci => ci.invoiceId === dup.id);
                    for (const it of itemsToMove) {
                        await syncItemToCloud('clientItems', it.id, { ...it, invoiceId: keep.id, updatedAt: new Date().toISOString() });
                    }
                    // delete duplicate invoice
                    await deleteItemFromCloud('invoices', dup.id);
                    console.log('Deleted duplicate invoice', dup.id, 'kept', keep.id);
                }
            }
        } catch (e) {
            console.error('dedupeInvoices failed', e);
        } finally {
            setIsSyncing(false);
        }
    };

    const value = {
        settings, setSettings: handleSetSettings, isSyncing,
        clients, addClient, updateClient, deleteClient,
        subClients, addSubClient, updateSubClient, deleteSubClient,
        clientItems, addClientItem, updateClientItem, deleteClientItem,
        debts, addDebt, updateDebt, deleteDebt,
        expenses, addExpense, updateExpense, deleteExpense,
        invoices, addInvoice, updateInvoice, deleteInvoice,
        payments, addPayment, deletePayment,
        settleInvoiceItems, unsettleInvoiceItem, setClientItemSettled,
        addInvoiceItem, updateInvoiceItem, deleteInvoiceItem,
        editClientItemEverywhere, deleteClientItemEverywhere,
        addDebtPayment, deleteDebtPayment,
        setInvoiceItemWorkStatus, setClientItemWorkStatus, updateJobReporting,
        negotiations, addNegotiation, updateNegotiation, deleteNegotiation,
        priceNotices, addPriceNotice, updatePriceNotice, deletePriceNotice,
        sections, addSection, updateSection,
        exportData, importData, runCloudMigration,
        // Repair utilities (admin)
        repairInvoicesAssignClients, dedupeInvoices
    };

    // Expose admin utilities temporarily on window for manual trigger from browser console (dev only)
    React.useEffect(() => {
        if (typeof window !== 'undefined' && userId) {
            window.zimamAdmin = {
                repairInvoicesAssignClients,
                dedupeInvoices,
                exportData,
            };
            console.info('zimanAdmin utilities exposed on window.zimamAdmin — use with caution');
        }
        return () => {
            if (typeof window !== 'undefined' && window.zimamAdmin) delete window.zimamAdmin;
        };
    }, [userId, repairInvoicesAssignClients, dedupeInvoices]);

    return (
        <DataContext.Provider value={value}>
            {children}
        </DataContext.Provider>
    );
};

