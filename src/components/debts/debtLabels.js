/** A receivable is money owed to the studio, so it is billed. A payable is acknowledged. */
export const debtDocumentLabels = {
    receivable: { ar: 'فاتورة مديونية', en: 'DEBT INVOICE', party: 'فاتورة إلى', description: 'مديونية مستحقة السداد' },
    payable: { ar: 'إقرار مديونية', en: 'DEBT ACKNOWLEDGMENT', party: 'مستحق لصالح', description: 'مبلغ مستحق علينا' },
};

export const debtReference = (debt) => `DEBT-${String(debt.id || '').slice(-6).toUpperCase() || '000000'}`;

export const debtIssueDate = (debt) => (debt.createdAt || new Date().toISOString()).slice(0, 10);
