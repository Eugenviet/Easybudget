import type { PaymentMethod, Transaction } from '../types/budget';

export type TransferDirection = 'bank_to_cash' | 'cash_to_bank';

export function resolveBankAndCashAccounts(paymentMethods: PaymentMethod[]): {
  bankAccount?: PaymentMethod;
  cashAccount?: PaymentMethod;
} {
  let cashAccount = paymentMethods.find((pm) => pm.type === 'cash');
  let bankAccount = paymentMethods.find((pm) => pm.type === 'bank' || pm.type === 'card');

  if (!bankAccount && cashAccount) {
    bankAccount = paymentMethods.find((pm) => pm.id !== cashAccount!.id);
  }
  if (!cashAccount && bankAccount) {
    cashAccount = paymentMethods.find((pm) => pm.id !== bankAccount!.id);
  }
  if (!bankAccount && !cashAccount && paymentMethods.length >= 2) {
    bankAccount = paymentMethods[0];
    cashAccount = paymentMethods[1];
  }

  if (bankAccount && cashAccount && bankAccount.id === cashAccount.id) {
    return {};
  }

  return { bankAccount, cashAccount };
}

export function detectTransferDirection(
  transaction: Transaction,
  paymentMethods: PaymentMethod[]
): TransferDirection {
  const fromPm = paymentMethods.find((pm) => pm.id === transaction.paymentMethodId);
  const toPm = transaction.toPaymentMethodId
    ? paymentMethods.find((pm) => pm.id === transaction.toPaymentMethodId)
    : undefined;

  if (fromPm?.type === 'cash') {
    return 'cash_to_bank';
  }
  if (toPm && (toPm.type === 'bank' || toPm.type === 'card') && fromPm?.type !== 'bank' && fromPm?.type !== 'card') {
    return 'cash_to_bank';
  }
  return 'bank_to_cash';
}

export function resolveTransferAccountIds(
  direction: TransferDirection,
  paymentMethods: PaymentMethod[],
  existingTransaction?: Transaction | null
): { fromId: string; toId: string } {
  if (
    existingTransaction &&
    existingTransaction.type === 'transfer' &&
    existingTransaction.paymentMethodId &&
    existingTransaction.toPaymentMethodId
  ) {
    const savedDirection = detectTransferDirection(existingTransaction, paymentMethods);
    if (direction === savedDirection) {
      return {
        fromId: existingTransaction.paymentMethodId,
        toId: existingTransaction.toPaymentMethodId,
      };
    }
    return {
      fromId: existingTransaction.toPaymentMethodId,
      toId: existingTransaction.paymentMethodId,
    };
  }

  const { bankAccount, cashAccount } = resolveBankAndCashAccounts(paymentMethods);
  if (!bankAccount || !cashAccount) {
    return { fromId: '', toId: '' };
  }

  return direction === 'bank_to_cash'
    ? { fromId: bankAccount.id, toId: cashAccount.id }
    : { fromId: cashAccount.id, toId: bankAccount.id };
}
