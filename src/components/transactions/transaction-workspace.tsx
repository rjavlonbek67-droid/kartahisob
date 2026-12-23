"use client";

import { useActionState, useMemo, useRef, useState } from "react";
import {
  createTransaction,
  deleteTransaction,
  updateTransaction,
  type TransactionActionState,
} from "@/app/actions/transactions";
import {
  ALL_CARDS,
  TRANSACTION_CATEGORIES,
  TRANSACTION_TYPES,
  type CardType,
  type TransactionCategory,
  type TransactionType,
} from "@/lib/constants";
import { typeLabel } from "@/lib/copy";
import { formatDateTimeLocal, formatLedgerDate, formatUzs } from "@/lib/format";
import { parseQuickInput } from "@/lib/quick-input";
import { parseTransactionForm } from "@/lib/transaction-validation";
import {
  browserLedgerStorage,
  createLocalTransaction,
  deleteLocalTransaction,
  updateLocalTransaction,
} from "@/lib/local-ledger";
import { SmsDraftModal } from "@/components/transactions/sms-draft-modal";

export type LedgerCard = {
  id: string;
  label: string;
  type: CardType;
  last4: string;
  balance: number;
};

export type LedgerTransaction = {
  id: string;
  cardId: string;
  cardLabel: string;
  type: TransactionType;
  amount: number;
  counterparty: string;
  category: TransactionCategory;
  reason: string;
  occurredAt: string;
};

const initialState: TransactionActionState = {};

function emptyForm(defaultCardId: string, occurredAt: string) {
  return {
    cardId: defaultCardId,
    type: "EXPENSE" as TransactionType,
    amount: "",
    counterparty: "",
    category: "Boshqa" as TransactionCategory,
    reason: "",
    occurredAt,
  };
}

export function TransactionWorkspace({
  cards,
  transactions,
  defaultCardId,
  defaultOccurredAt,
  startComposer = false,
  localMode = false,
  onLocalChange,
}: {
  cards: LedgerCard[];
  transactions: LedgerTransaction[];
  defaultCardId: string;
  defaultOccurredAt: string;
  startComposer?: boolean;
  localMode?: boolean;
  onLocalChange?: () => void;
}) {
  const fallbackCardId =
    defaultCardId !== ALL_CARDS && cards.some((card) => card.id === defaultCardId)
      ? defaultCardId
      : (cards[0]?.id ?? "");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [quickInput, setQuickInput] = useState("");
  const [quickError, setQuickError] = useState("");
  const [form, setForm] = useState(() =>
    emptyForm(fallbackCardId, defaultOccurredAt),
  );
  const composerScrolled = useRef(false);
  const editing = transactions.find((item) => item.id === editingId) ?? null;

  async function localCreateTransaction(
    _prev: TransactionActionState,
    formData: FormData,
  ): Promise<TransactionActionState> {
    const parsed = parseTransactionForm(formData);
    if ("error" in parsed) {
      return { error: parsed.error };
    }
    try {
      createLocalTransaction(browserLedgerStorage(), {
        ...parsed,
        occurredAt: parsed.occurredAt.toISOString(),
      });
      onLocalChange?.();
      return { success: "Amal saqlandi." };
    } catch (error) {
      return {
        error: error instanceof Error ? error.message : "Amalni saqlab bo'lmadi.",
      };
    }
  }

  async function localUpdateTransaction(
    _prev: TransactionActionState,
    formData: FormData,
  ): Promise<TransactionActionState> {
    const id = String(formData.get("id") ?? "").trim();
    if (!id) {
      return { error: "Amal identifikatori yo'q." };
    }
    const parsed = parseTransactionForm(formData);
    if ("error" in parsed) {
      return { error: parsed.error };
    }
    try {
      updateLocalTransaction(browserLedgerStorage(), id, {
        ...parsed,
        occurredAt: parsed.occurredAt.toISOString(),
      });
      setEditingId(null);
      onLocalChange?.();
      return { success: "Amal yangilandi." };
    } catch (error) {
      return {
        error:
          error instanceof Error ? error.message : "Amalni yangilab bo'lmadi.",
      };
    }
  }

  const [createState, createAction, createPending] = useActionState(
    localMode ? localCreateTransaction : createTransaction,
    initialState,
  );
  const [updateState, updateAction, updatePending] = useActionState(
    localMode ? localUpdateTransaction : updateTransaction,
    initialState,
  );

  const selectedCard = useMemo(
    () => cards.find((card) => card.id === form.cardId) ?? null,
    [cards, form.cardId],
  );

  function applyQuickInput() {
    const parsed = parseQuickInput(quickInput);
    if ("error" in parsed) {
      setQuickError(parsed.error);
      return;
    }

    setQuickError("");
    setForm((current) => ({
      ...current,
      type: parsed.type,
      amount: String(parsed.amount),
      reason: parsed.reason,
      category: parsed.category,
    }));
  }

  function startEdit(transaction: LedgerTransaction) {
    setEditingId(transaction.id);
    setQuickError("");
    setForm({
      cardId: transaction.cardId,
      type: transaction.type,
      amount: String(transaction.amount),
      counterparty: transaction.counterparty,
      category: transaction.category,
      reason: transaction.reason,
      occurredAt: formatDateTimeLocal(transaction.occurredAt),
    });
  }

  function cancelEdit() {
    setEditingId(null);
    setForm(emptyForm(fallbackCardId, defaultOccurredAt));
  }

  return (
    <div className="space-y-6">
      <section
        id="yangi-amal"
        ref={(node) => {
          if (startComposer && node && !composerScrolled.current) {
            composerScrolled.current = true;
            node.scrollIntoView({ block: "start" });
          }
        }}
        className={`rounded-2xl border bg-white p-5 shadow-sm ${
          startComposer ? "border-teal-600" : "border-stone-200"
        }`}
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-stone-900">
              {editing ? "Amalni tahrirlash" : "Kirim yoki chiqim yozish"}
            </h2>
            <p className="mt-1 text-sm text-stone-500">
              Tez kiritish: <code>-15000 tushlik</code> yoki{" "}
              <code>+500000 oylik</code>.{" "}
              {"Keyin kimdan yoki kimga maydonini to'ldirib saqlang."}
            </p>
          </div>
          {!editing ? (
            <SmsDraftModal
              cards={cards}
              defaultCardId={fallbackCardId}
              defaultOccurredAt={defaultOccurredAt}
              localMode={localMode}
              onLocalChange={onLocalChange}
            />
          ) : null}
        </div>

        {!editing ? (
          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
            <input
              value={quickInput}
              onChange={(event) => setQuickInput(event.target.value)}
              placeholder="-15000 tushlik"
              className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm outline-none focus:border-teal-600"
            />
            <button
              type="button"
              onClick={applyQuickInput}
              className="rounded-xl border border-stone-300 px-4 py-2 text-sm font-medium text-stone-800 hover:bg-stone-50"
            >
              Tahlil
            </button>
          </div>
        ) : null}
        {quickError ? <p className="mt-2 text-sm text-red-700">{quickError}</p> : null}

        <form
          action={editing ? updateAction : createAction}
          className="mt-4 grid gap-3 sm:grid-cols-2"
        >
          {editing ? <input type="hidden" name="id" value={editing.id} /> : null}

          <label className="block text-sm font-medium text-stone-700">
            Karta
            <select
              name="cardId"
              required
              value={form.cardId}
              onChange={(event) =>
                setForm((current) => ({ ...current, cardId: event.target.value }))
              }
              className="mt-1 w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm outline-none focus:border-teal-600"
            >
              {cards.map((card) => (
                <option key={card.id} value={card.id}>
                  {card.label} · {formatUzs(card.balance)}
                </option>
              ))}
            </select>
          </label>

          <label className="block text-sm font-medium text-stone-700">
            Turi
            <select
              name="type"
              value={form.type}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  type: event.target.value as TransactionType,
                }))
              }
              className="mt-1 w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm outline-none focus:border-teal-600"
            >
              {TRANSACTION_TYPES.map((type) => (
                <option key={type} value={type}>
                  {typeLabel(type)}
                </option>
              ))}
            </select>
          </label>

          <label className="block text-sm font-medium text-stone-700">
            Summa (UZS)
            <input
              name="amount"
              required
              inputMode="numeric"
              value={form.amount}
              onChange={(event) =>
                setForm((current) => ({ ...current, amount: event.target.value }))
              }
              className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm outline-none focus:border-teal-600"
            />
          </label>

          <label className="block text-sm font-medium text-stone-700">
            {form.type === "INCOME" ? "Kimdan" : "Kimga"}
            <input
              name="counterparty"
              required
              value={form.counterparty}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  counterparty: event.target.value,
                }))
              }
              className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm outline-none focus:border-teal-600"
            />
          </label>

          <label className="block text-sm font-medium text-stone-700">
            Toifa
            <select
              name="category"
              value={form.category}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  category: event.target.value as TransactionCategory,
                }))
              }
              className="mt-1 w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm outline-none focus:border-teal-600"
            >
              {TRANSACTION_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
          </label>

          <label className="block text-sm font-medium text-stone-700">
            Nima uchun?
            <input
              name="reason"
              required
              value={form.reason}
              onChange={(event) =>
                setForm((current) => ({ ...current, reason: event.target.value }))
              }
              className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm outline-none focus:border-teal-600"
            />
          </label>

          <label className="block text-sm font-medium text-stone-700 sm:col-span-2">
            Sana va vaqt
            <input
              type="datetime-local"
              name="occurredAt"
              required
              value={form.occurredAt}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  occurredAt: event.target.value,
                }))
              }
              className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm outline-none focus:border-teal-600"
            />
          </label>

          {selectedCard ? (
            <p className="text-sm text-stone-500 sm:col-span-2">
              Joriy balans: {formatUzs(selectedCard.balance)}
            </p>
          ) : null}

          {(editing ? updateState.error : createState.error) ? (
            <p className="text-sm text-red-700 sm:col-span-2">
              {editing ? updateState.error : createState.error}
            </p>
          ) : null}
          {(editing ? updateState.success : createState.success) ? (
            <p className="text-sm text-teal-800 sm:col-span-2">
              {editing ? updateState.success : createState.success}
            </p>
          ) : null}

          <div className="flex gap-2 sm:col-span-2">
            <button
              type="submit"
              disabled={editing ? updatePending : createPending}
              className="rounded-xl bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60"
            >
              {editing
                ? updatePending
                  ? "Saqlanmoqda..."
                  : "O'zgarishlarni saqlash"
                : createPending
                  ? "Saqlanmoqda..."
                  : "Amalni saqlash"}
            </button>
            {editing ? (
              <button
                type="button"
                onClick={cancelEdit}
                className="rounded-xl border border-stone-300 px-4 py-2 text-sm font-medium text-stone-700 hover:bg-stone-50"
              >
                Bekor qilish
              </button>
            ) : null}
          </div>
        </form>
      </section>

      <section className="space-y-3">
        {transactions.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-8 text-center text-sm text-stone-500">
            {"Joriy filtrlarga mos amal yo'q."}
          </div>
        ) : (
          transactions.map((transaction) => (
            <article
              key={transaction.id}
              className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm"
            >
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-teal-800">
                    {typeLabel(transaction.type)} · {transaction.category}
                  </p>
                  <h3 className="mt-1 text-lg font-semibold text-stone-900">
                    {transaction.reason}
                  </h3>
                  <p className="mt-1 text-sm text-stone-500">
                    {transaction.cardLabel} ·{" "}
                    {transaction.type === "INCOME" ? "Kimdan" : "Kimga"}{" "}
                    {transaction.counterparty}
                  </p>
                  <p className="mt-1 text-sm text-stone-500">
                    {formatLedgerDate(transaction.occurredAt)}
                  </p>
                  <p
                    className={`mt-3 text-base font-medium ${
                      transaction.type === "INCOME"
                        ? "text-teal-800"
                        : "text-red-700"
                    }`}
                  >
                    {transaction.type === "INCOME" ? "+" : "-"}
                    {formatUzs(transaction.amount)}
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => startEdit(transaction)}
                    className="rounded-xl border border-stone-300 px-3 py-2 text-sm font-medium text-stone-700 hover:bg-stone-50"
                  >
                    Tahrirlash
                  </button>
                  <form
                    action={
                      localMode
                        ? async (formData) => {
                            deleteLocalTransaction(
                              browserLedgerStorage(),
                              String(formData.get("id") ?? ""),
                            );
                            onLocalChange?.();
                          }
                        : deleteTransaction
                    }
                  >
                    <input type="hidden" name="id" value={transaction.id} />
                    <button
                      type="submit"
                      className="rounded-xl border border-red-200 px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-50"
                    >
                      {"O'chirish"}
                    </button>
                  </form>
                </div>
              </div>
            </article>
          ))
        )}
      </section>
    </div>
  );
}
