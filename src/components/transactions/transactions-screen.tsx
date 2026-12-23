"use client";

import { useEffect, useMemo, useState } from "react";
import { LocalModeBanner } from "@/components/ledger/local-mode-banner";
import {
  TransactionWorkspace,
  type LedgerCard,
  type LedgerTransaction,
} from "@/components/transactions/transaction-workspace";
import {
  ALL_CARDS,
  TRANSACTION_CATEGORIES,
  TRANSACTION_TYPES,
  type CardType,
  type TransactionCategory,
  type TransactionType,
} from "@/lib/constants";
import { toCsv } from "@/lib/csv";
import { formatDateTimeLocal, formatLedgerDate } from "@/lib/format";
import { filterLocalTransactions } from "@/lib/local-ledger";
import type { TransactionFilters } from "@/lib/transaction-query";
import { probeLedgerApi, useLocalLedger } from "@/lib/use-local-ledger";

export function TransactionsScreen({
  cards,
  transactions,
  filters,
  startComposer,
  exportHref,
  serverAvailable,
}: {
  cards: LedgerCard[];
  transactions: LedgerTransaction[];
  filters: TransactionFilters;
  startComposer: boolean;
  exportHref: string;
  serverAvailable: boolean;
}) {
  const [localMode, setLocalMode] = useState(!serverAvailable);
  const { ledger, refresh } = useLocalLedger(localMode);

  useEffect(() => {
    if (!serverAvailable) {
      setLocalMode(true);
      return;
    }

    let cancelled = false;
    void probeLedgerApi().then((ok) => {
      if (!cancelled && !ok) {
        setLocalMode(true);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [serverAvailable]);

  const localCards = ledger?.cards ?? [];
  const localTransactions = useMemo(() => {
    if (!ledger) {
      return [];
    }
    return filterLocalTransactions(ledger, filters).map((transaction) => ({
      ...transaction,
      cardLabel:
        ledger.cards.find((card) => card.id === transaction.cardId)?.label ??
        "Karta",
      type: transaction.type as TransactionType,
      category: transaction.category as TransactionCategory,
    }));
  }, [filters, ledger]);

  function downloadLocalCsv() {
    if (!ledger) {
      return;
    }
    const csv = toCsv([
      ["occurredAt", "card", "type", "amount", "counterparty", "category", "reason"],
      ...localTransactions.map((transaction) => {
        const card = ledger.cards.find((item) => item.id === transaction.cardId);
        return [
          formatLedgerDate(transaction.occurredAt),
          card ? `${card.label} (${card.type} ${card.last4})` : transaction.cardLabel,
          transaction.type,
          transaction.amount,
          transaction.counterparty,
          transaction.category,
          transaction.reason,
        ];
      }),
    ]);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "kartahisob-transactions.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  const visibleCards = localMode
    ? localCards.map((card) => ({
        id: card.id,
        label: card.label,
        type: card.type as CardType,
        last4: card.last4,
        balance: card.balance,
      }))
    : cards;
  const visibleTransactions = localMode ? localTransactions : transactions;
  const defaultCardId =
    filters.card !== ALL_CARDS && visibleCards.some((card) => card.id === filters.card)
      ? filters.card
      : (visibleCards[0]?.id ?? ALL_CARDS);

  if (localMode && !ledger) {
    return (
      <div className="rounded-2xl border border-stone-200 bg-white p-8 text-sm text-stone-500">
        Mahalliy amallar yuklanmoqda...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {localMode ? <LocalModeBanner /> : null}
      <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold text-stone-900">Amallar</h1>
            <p className="mt-1 text-sm text-stone-500">
              Amallarni filtrlang, qidiring va CSV ga eksport qiling.
            </p>
          </div>
          {localMode ? (
            <button
              type="button"
              onClick={downloadLocalCsv}
              className="inline-flex rounded-xl border border-stone-300 px-4 py-2 text-sm font-medium text-stone-800 hover:bg-stone-50"
            >
              CSV eksport
            </button>
          ) : (
            <a
              href={exportHref}
              className="inline-flex rounded-xl border border-stone-300 px-4 py-2 text-sm font-medium text-stone-800 hover:bg-stone-50"
            >
              CSV eksport
            </a>
          )}
        </div>

        <form className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="block text-sm font-medium text-stone-700">
            Karta
            <select
              name="card"
              defaultValue={filters.card}
              className="mt-1 w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm outline-none focus:border-teal-600"
            >
              <option value={ALL_CARDS}>Barcha kartalar</option>
              {visibleCards.map((card) => (
                <option key={card.id} value={card.id}>
                  {card.label}
                </option>
              ))}
            </select>
          </label>

          <label className="block text-sm font-medium text-stone-700">
            Turi
            <select
              name="type"
              defaultValue={filters.type}
              className="mt-1 w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm outline-none focus:border-teal-600"
            >
              <option value="">Barcha turlar</option>
              {TRANSACTION_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type === "INCOME" ? "Kirim" : "Chiqim"}
                </option>
              ))}
            </select>
          </label>

          <label className="block text-sm font-medium text-stone-700">
            Toifa
            <select
              name="category"
              defaultValue={filters.category}
              className="mt-1 w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm outline-none focus:border-teal-600"
            >
              <option value="">Barcha toifalar</option>
              {TRANSACTION_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
          </label>

          <label className="block text-sm font-medium text-stone-700">
            Kontragent
            <input
              name="counterparty"
              defaultValue={filters.counterparty}
              placeholder="Kimdan / kimga"
              className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm outline-none focus:border-teal-600"
            />
          </label>

          <label className="block text-sm font-medium text-stone-700">
            Dan
            <input
              type="date"
              name="from"
              defaultValue={filters.from}
              className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm outline-none focus:border-teal-600"
            />
          </label>

          <label className="block text-sm font-medium text-stone-700">
            Gacha
            <input
              type="date"
              name="to"
              defaultValue={filters.to}
              className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm outline-none focus:border-teal-600"
            />
          </label>

          <label className="block text-sm font-medium text-stone-700 lg:col-span-2">
            Qidiruv
            <input
              name="q"
              defaultValue={filters.q}
              placeholder="Sabab, kontragent, toifa, karta"
              className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm outline-none focus:border-teal-600"
            />
          </label>

          <div className="flex gap-2 sm:col-span-2 lg:col-span-4">
            <button
              type="submit"
              className="rounded-xl bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800"
            >
              Filtrlash
            </button>
            <a
              href="/transactions?card=all"
              className="rounded-xl border border-stone-300 px-4 py-2 text-sm font-medium text-stone-700 hover:bg-stone-50"
            >
              Tozalash
            </a>
          </div>
        </form>
      </section>

      {visibleCards.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-8 text-center text-sm text-stone-500">
          {"Amal yozishdan oldin karta qo'shing."}
        </div>
      ) : (
        <TransactionWorkspace
          key={localMode ? "local-transactions" : "server-transactions"}
          defaultCardId={defaultCardId}
          defaultOccurredAt={formatDateTimeLocal(new Date())}
          startComposer={startComposer}
          cards={visibleCards}
          transactions={visibleTransactions}
          localMode={localMode}
          onLocalChange={refresh}
        />
      )}
    </div>
  );
}
