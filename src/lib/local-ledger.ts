import {
  ALL_CARDS,
  CARD_TYPES,
  TRANSACTION_CATEGORIES,
  TRANSACTION_TYPES,
  type CardType,
  type TransactionCategory,
  type TransactionType,
} from "@/lib/constants";
import { SAMPLE_CARDS } from "@/lib/seed-data";
import { signedAmount } from "@/lib/transaction-validation";

export type LocalTransactionFilters = {
  card: string;
  type: string;
  category: string;
  counterparty: string;
  from: string;
  to: string;
  q: string;
};

export const LOCAL_LEDGER_KEY = "kartahisob-local-ledger-v1";
export const LOCAL_LEDGER_EVENT = "kartahisob-local-ledger";

export type LocalCard = {
  id: string;
  label: string;
  type: CardType;
  last4: string;
  initialBalance: number;
  balance: number;
  createdAt: string;
};

export type LocalTransaction = {
  id: string;
  cardId: string;
  type: TransactionType;
  amount: number;
  counterparty: string;
  category: TransactionCategory;
  reason: string;
  occurredAt: string;
  createdAt: string;
};

export type LocalBudget = {
  year: number;
  month: number;
  amount: number;
};

export type LocalLedger = {
  cards: LocalCard[];
  transactions: LocalTransaction[];
  budgets: LocalBudget[];
  activeCardId: string;
};

export type LedgerStorage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
};

function emptyLedger(): LocalLedger {
  return {
    cards: [],
    transactions: [],
    budgets: [],
    activeCardId: ALL_CARDS,
  };
}

function createId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `local-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function isCardType(value: string): value is CardType {
  return CARD_TYPES.includes(value as CardType);
}

function isTransactionType(value: string): value is TransactionType {
  return TRANSACTION_TYPES.includes(value as TransactionType);
}

function isCategory(value: string): value is TransactionCategory {
  return TRANSACTION_CATEGORIES.includes(value as TransactionCategory);
}

export function readLocalLedger(storage: LedgerStorage): LocalLedger {
  const raw = storage.getItem(LOCAL_LEDGER_KEY);
  if (!raw) {
    return emptyLedger();
  }

  try {
    const parsed = JSON.parse(raw) as Partial<LocalLedger>;
    return {
      cards: Array.isArray(parsed.cards) ? parsed.cards.filter(isStoredCard) : [],
      transactions: Array.isArray(parsed.transactions)
        ? parsed.transactions.filter(isStoredTransaction)
        : [],
      budgets: Array.isArray(parsed.budgets)
        ? parsed.budgets.filter(isStoredBudget)
        : [],
      activeCardId:
        typeof parsed.activeCardId === "string" ? parsed.activeCardId : ALL_CARDS,
    };
  } catch {
    return emptyLedger();
  }
}

function isStoredCard(card: LocalCard) {
  return (
    Boolean(card?.id) &&
    Boolean(card?.label) &&
    isCardType(card.type) &&
    /^\d{4}$/.test(card.last4)
  );
}

function isStoredTransaction(transaction: LocalTransaction) {
  return (
    Boolean(transaction?.id) &&
    Boolean(transaction?.cardId) &&
    isTransactionType(transaction.type) &&
    isCategory(transaction.category)
  );
}

function isStoredBudget(budget: LocalBudget) {
  return (
    Number.isInteger(budget?.year) &&
    Number.isInteger(budget?.month) &&
    Number.isInteger(budget?.amount)
  );
}

export function writeLocalLedger(storage: LedgerStorage, ledger: LocalLedger) {
  storage.setItem(LOCAL_LEDGER_KEY, JSON.stringify(ledger));
}

function notifyLocalLedger() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(LOCAL_LEDGER_EVENT));
  }
}

export function saveLocalLedger(storage: LedgerStorage, ledger: LocalLedger) {
  writeLocalLedger(storage, ledger);
  notifyLocalLedger();
  return ledger;
}

export function browserLedgerStorage(): LedgerStorage {
  return window.localStorage;
}

function recomputeBalances(ledger: LocalLedger): LocalLedger {
  const totals = new Map(ledger.cards.map((card) => [card.id, card.initialBalance]));
  for (const transaction of ledger.transactions) {
    const current = totals.get(transaction.cardId);
    if (current === undefined) {
      continue;
    }
    totals.set(
      transaction.cardId,
      current + signedAmount(transaction.type, transaction.amount),
    );
  }

  return {
    ...ledger,
    cards: ledger.cards.map((card) => ({
      ...card,
      balance: totals.get(card.id) ?? card.initialBalance,
    })),
  };
}

export function createLocalCard(
  storage: LedgerStorage,
  input: {
    label: string;
    type: CardType;
    last4: string;
    initialBalance: number;
  },
) {
  const ledger = readLocalLedger(storage);
  const card: LocalCard = {
    id: createId(),
    ...input,
    balance: input.initialBalance,
    createdAt: new Date().toISOString(),
  };
  return saveLocalLedger(storage, {
    ...ledger,
    cards: [...ledger.cards, card],
  });
}

export function updateLocalCard(
  storage: LedgerStorage,
  id: string,
  input: {
    label: string;
    type: CardType;
    last4: string;
    initialBalance: number;
  },
) {
  const ledger = readLocalLedger(storage);
  if (!ledger.cards.some((card) => card.id === id)) {
    throw new Error("Karta topilmadi.");
  }

  return saveLocalLedger(
    storage,
    recomputeBalances({
      ...ledger,
      cards: ledger.cards.map((card) =>
        card.id === id ? { ...card, ...input } : card,
      ),
    }),
  );
}

export function deleteLocalCard(storage: LedgerStorage, id: string) {
  const ledger = readLocalLedger(storage);
  return saveLocalLedger(storage, {
    ...ledger,
    cards: ledger.cards.filter((card) => card.id !== id),
    transactions: ledger.transactions.filter((item) => item.cardId !== id),
    activeCardId: ledger.activeCardId === id ? ALL_CARDS : ledger.activeCardId,
  });
}

export function setLocalActiveCard(storage: LedgerStorage, cardId: string) {
  const ledger = readLocalLedger(storage);
  const activeCardId =
    cardId !== ALL_CARDS && ledger.cards.some((card) => card.id === cardId)
      ? cardId
      : ALL_CARDS;
  return saveLocalLedger(storage, { ...ledger, activeCardId });
}

export function createLocalTransaction(
  storage: LedgerStorage,
  input: Omit<LocalTransaction, "id" | "createdAt">,
) {
  const ledger = readLocalLedger(storage);
  if (!ledger.cards.some((card) => card.id === input.cardId)) {
    throw new Error("Karta topilmadi.");
  }

  return saveLocalLedger(
    storage,
    recomputeBalances({
      ...ledger,
      transactions: [
        {
          ...input,
          id: createId(),
          createdAt: new Date().toISOString(),
        },
        ...ledger.transactions,
      ],
    }),
  );
}

export function updateLocalTransaction(
  storage: LedgerStorage,
  id: string,
  input: Omit<LocalTransaction, "id" | "createdAt">,
) {
  const ledger = readLocalLedger(storage);
  if (!ledger.transactions.some((item) => item.id === id)) {
    throw new Error("Amal topilmadi.");
  }
  if (!ledger.cards.some((card) => card.id === input.cardId)) {
    throw new Error("Karta topilmadi.");
  }

  return saveLocalLedger(
    storage,
    recomputeBalances({
      ...ledger,
      transactions: ledger.transactions.map((item) =>
        item.id === id ? { ...item, ...input } : item,
      ),
    }),
  );
}

export function deleteLocalTransaction(storage: LedgerStorage, id: string) {
  const ledger = readLocalLedger(storage);
  return saveLocalLedger(
    storage,
    recomputeBalances({
      ...ledger,
      transactions: ledger.transactions.filter((item) => item.id !== id),
    }),
  );
}

export function saveLocalBudget(
  storage: LedgerStorage,
  year: number,
  month: number,
  amount: number,
) {
  const ledger = readLocalLedger(storage);
  const budgets = ledger.budgets.filter(
    (budget) => !(budget.year === year && budget.month === month),
  );
  budgets.push({ year, month, amount });
  return saveLocalLedger(storage, { ...ledger, budgets });
}

export function resetLocalLedger(storage: LedgerStorage) {
  const now = new Date().toISOString();
  const cards: LocalCard[] = SAMPLE_CARDS.map((card) => ({
    id: createId(),
    ...card,
    balance: card.initialBalance,
    createdAt: now,
  }));

  const transactions: LocalTransaction[] = [
    {
      id: createId(),
      cardId: cards[0].id,
      type: "EXPENSE",
      amount: 15_000,
      counterparty: "Oshxona",
      category: "Ovqatlanish",
      reason: "tushlik",
      occurredAt: new Date("2026-12-20T13:10:00").toISOString(),
      createdAt: now,
    },
    {
      id: createId(),
      cardId: cards[1].id,
      type: "INCOME",
      amount: 500_000,
      counterparty: "Ish joyi",
      category: "Oylik",
      reason: "oylik",
      occurredAt: new Date("2026-12-21T09:00:00").toISOString(),
      createdAt: now,
    },
  ];

  return saveLocalLedger(
    storage,
    recomputeBalances({
      cards,
      transactions,
      budgets: [],
      activeCardId: ALL_CARDS,
    }),
  );
}

export function filterLocalTransactions(
  ledger: LocalLedger,
  filters: LocalTransactionFilters,
) {
  return ledger.transactions
    .filter((transaction) => {
      const card = ledger.cards.find((item) => item.id === transaction.cardId);
      if (filters.card && filters.card !== ALL_CARDS && transaction.cardId !== filters.card) {
        return false;
      }
      if (filters.type && transaction.type !== filters.type) {
        return false;
      }
      if (filters.category && transaction.category !== filters.category) {
        return false;
      }
      if (
        filters.counterparty &&
        !transaction.counterparty
          .toLowerCase()
          .includes(filters.counterparty.toLowerCase())
      ) {
        return false;
      }
      if (filters.from && transaction.occurredAt < `${filters.from}T00:00:00`) {
        return false;
      }
      if (filters.to && transaction.occurredAt > `${filters.to}T23:59:59.999`) {
        return false;
      }
      if (filters.q) {
        const haystack = [
          transaction.reason,
          transaction.counterparty,
          transaction.category,
          card?.label ?? "",
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(filters.q.toLowerCase())) {
          return false;
        }
      }
      return true;
    })
    .sort((left, right) => right.occurredAt.localeCompare(left.occurredAt));
}
