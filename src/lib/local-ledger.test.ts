import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  createLocalCard,
  createLocalTransaction,
  readLocalLedger,
  resetLocalLedger,
  type LedgerStorage,
} from "./local-ledger";

function memoryStorage(): LedgerStorage {
  const data = new Map<string, string>();
  return {
    getItem(key) {
      return data.get(key) ?? null;
    },
    setItem(key, value) {
      data.set(key, value);
    },
  };
}

describe("local ledger fallback", () => {
  it("stores cards and updates balances from transactions", () => {
    const storage = memoryStorage();
    const withCard = createLocalCard(storage, {
      label: "Asosiy HUMO",
      type: "HUMO",
      last4: "1234",
      initialBalance: 100_000,
    });
    const cardId = withCard.cards[0].id;

    const next = createLocalTransaction(storage, {
      cardId,
      type: "EXPENSE",
      amount: 15_000,
      counterparty: "Oshxona",
      category: "Ovqatlanish",
      reason: "tushlik",
      occurredAt: "2026-12-20T13:10:00.000Z",
    });

    assert.equal(next.cards[0].balance, 85_000);
    assert.equal(readLocalLedger(storage).transactions.length, 1);
  });

  it("resets to the two sample cards", () => {
    const storage = memoryStorage();
    const ledger = resetLocalLedger(storage);
    assert.equal(ledger.cards.length, 2);
    assert.equal(ledger.transactions.length, 2);
  });
});
