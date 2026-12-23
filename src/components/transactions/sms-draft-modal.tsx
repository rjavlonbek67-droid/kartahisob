"use client";

import { useActionState, useEffect, useMemo, useState } from "react";
import {
  createTransaction,
  type TransactionActionState,
} from "@/app/actions/transactions";
import {
  TRANSACTION_CATEGORIES,
  type CardType,
  type TransactionCategory,
} from "@/lib/constants";
import { SMS_COMPANION_DISCLAIMER, typeLabel } from "@/lib/copy";
import { formatUzs } from "@/lib/format";
import { inferCategory } from "@/lib/quick-input";
import { parseSmsDraft } from "@/lib/sms-parser";
import { parseTransactionForm } from "@/lib/transaction-validation";
import {
  browserLedgerStorage,
  createLocalTransaction,
} from "@/lib/local-ledger";

type DraftCard = {
  id: string;
  label: string;
  type: CardType;
  last4: string;
  balance: number;
};

const initialState: TransactionActionState = {};

export function SmsDraftModal({
  cards,
  defaultCardId,
  defaultOccurredAt,
  localMode = false,
  onLocalChange,
}: {
  cards: DraftCard[];
  defaultCardId: string;
  defaultOccurredAt: string;
  localMode?: boolean;
  onLocalChange?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [raw, setRaw] = useState("");
  const [category, setCategory] = useState<TransactionCategory>("Boshqa");
  const [reason, setReason] = useState("");
  const [counterparty, setCounterparty] = useState("");
  const [cardId, setCardId] = useState(defaultCardId);

  async function localCreateFromDraft(
    formData: FormData,
  ): Promise<TransactionActionState> {
    const parsedForm = parseTransactionForm(formData);
    if ("error" in parsedForm) {
      return { error: parsedForm.error };
    }
    try {
      createLocalTransaction(browserLedgerStorage(), {
        ...parsedForm,
        occurredAt: parsedForm.occurredAt.toISOString(),
      });
      onLocalChange?.();
      return { success: "Amal saqlandi." };
    } catch (error) {
      return {
        error: error instanceof Error ? error.message : "Amalni saqlab bo'lmadi.",
      };
    }
  }

  const [state, action, pending] = useActionState(
    async (prev: TransactionActionState, formData: FormData) => {
      const result = localMode
        ? await localCreateFromDraft(formData)
        : await createTransaction(prev, formData);
      if (result.success) {
        setOpen(false);
        setRaw("");
        setReason("");
        setCounterparty("");
      }
      return result;
    },
    initialState,
  );

  const parsed = useMemo(() => (raw.trim() ? parseSmsDraft(raw) : null), [raw]);
  const matchedCards = useMemo(() => {
    if (!parsed?.ok || !parsed.draft.last4) {
      return [];
    }
    return cards.filter((card) => card.last4 === parsed.draft.last4);
  }, [cards, parsed]);

  function applyDraft(nextRaw: string) {
    setRaw(nextRaw);
    const next = nextRaw.trim() ? parseSmsDraft(nextRaw) : null;
    if (!next?.ok) {
      return;
    }
    setCounterparty(next.draft.counterparty ?? "");
    setCategory(inferCategory(next.draft.counterparty ?? nextRaw));
    const matches = next.draft.last4
      ? cards.filter((card) => card.last4 === next.draft.last4)
      : [];
    if (matches.length === 1) {
      setCardId(matches[0].id);
    }
  }

  useEffect(() => {
    if (!open) {
      return;
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const canSave =
    Boolean(parsed?.ok) &&
    Boolean(cardId) &&
    Boolean(counterparty.trim()) &&
    Boolean(reason.trim()) &&
    !pending;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="rounded-xl border border-stone-300 px-4 py-2 text-sm font-medium text-stone-800 hover:bg-stone-50"
      >
        SMS qoralama
      </button>

      {open ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-stone-900/40 p-4 sm:items-center"
          onClick={() => setOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="sms-draft-title"
            className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-stone-200 bg-white p-5 shadow-lg"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2
                  id="sms-draft-title"
                  className="text-lg font-semibold text-stone-900"
                >
                  SMS qoralama
                </h2>
                <p className="mt-1 text-sm text-stone-500">
                  Matnni joylashtiring, qoralamani tekshiring, keyin tasdiqlang.
                  Saqlash faqat tasdiqdan keyin amalga oshadi.
                </p>
                <p className="mt-2 text-xs text-amber-800">{SMS_COMPANION_DISCLAIMER}</p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg px-2 py-1 text-sm text-stone-500 hover:bg-stone-100"
              >
                Yopish
              </button>
            </div>

            <label className="mt-4 block text-sm font-medium text-stone-700">
              SMS yoki bildirishnoma
              <textarea
                value={raw}
                onChange={(event) => applyDraft(event.target.value)}
                rows={5}
                placeholder="To'lov: OSHXONA, karta ***1234. summa:15 000.00 UZS balans:2 485 000.00 UZS"
                className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm outline-none focus:border-teal-600"
              />
            </label>

            {parsed && !parsed.ok ? (
              <p className="mt-3 text-sm text-red-700">{parsed.error}</p>
            ) : null}

            {parsed?.ok ? (
              <form action={action} className="mt-4 space-y-3">
                <input type="hidden" name="type" value={parsed.draft.direction} />
                <input type="hidden" name="amount" value={parsed.draft.amount} />
                <input type="hidden" name="occurredAt" value={defaultOccurredAt} />
                <input type="hidden" name="category" value={category} />
                <input type="hidden" name="cardId" value={cardId} />
                <input type="hidden" name="counterparty" value={counterparty} />
                <input type="hidden" name="reason" value={reason} />

                <div className="rounded-xl border border-stone-200 bg-stone-50 p-4 text-sm">
                  <p className="font-medium text-stone-900">Qoralama</p>
                  <dl className="mt-2 grid gap-1 text-stone-700">
                    <div className="flex justify-between gap-3">
                      <dt>{"Yo'nalish"}</dt>
                      <dd>{typeLabel(parsed.draft.direction)}</dd>
                    </div>
                    <div className="flex justify-between gap-3">
                      <dt>Summa</dt>
                      <dd>{formatUzs(parsed.draft.amount)}</dd>
                    </div>
                    <div className="flex justify-between gap-3">
                      <dt>Karta oxiri</dt>
                      <dd>{parsed.draft.last4 ?? "Topilmadi"}</dd>
                    </div>
                    <div className="flex justify-between gap-3">
                      <dt>Kontragent</dt>
                      <dd>{parsed.draft.counterparty ?? "Topilmadi"}</dd>
                    </div>
                  </dl>
                  {parsed.draft.last4 && matchedCards.length === 0 ? (
                    <p className="mt-2 text-amber-800">
                      {"***"}
                      {parsed.draft.last4} {"bo'yicha karta topilmadi. Kartani qo'lda tanlang."}
                    </p>
                  ) : null}
                  {!parsed.draft.last4 ? (
                    <p className="mt-2 text-amber-800">
                      {"SMS da karta oxiri yo'q. Kartani qo'lda tanlang."}
                    </p>
                  ) : null}
                </div>

                <label className="block text-sm font-medium text-stone-700">
                  Karta
                  <select
                    value={cardId}
                    onChange={(event) => setCardId(event.target.value)}
                    className="mt-1 w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm outline-none focus:border-teal-600"
                  >
                    {cards.map((card) => (
                      <option key={card.id} value={card.id}>
                        {card.label} · •••• {card.last4}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block text-sm font-medium text-stone-700">
                  {parsed.draft.direction === "INCOME" ? "Kimdan" : "Kimga"}
                  <input
                    value={counterparty}
                    onChange={(event) => setCounterparty(event.target.value)}
                    required
                    className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm outline-none focus:border-teal-600"
                  />
                </label>

                <label className="block text-sm font-medium text-stone-700">
                  Toifa
                  <select
                    value={category}
                    onChange={(event) =>
                      setCategory(event.target.value as TransactionCategory)
                    }
                    className="mt-1 w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm outline-none focus:border-teal-600"
                  >
                    {TRANSACTION_CATEGORIES.map((item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block text-sm font-medium text-stone-700">
                  Nima uchun?
                  <input
                    value={reason}
                    onChange={(event) => setReason(event.target.value)}
                    required
                    placeholder="tushlik, taxi, oylik"
                    className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm outline-none focus:border-teal-600"
                  />
                </label>

                {state.error ? (
                  <p className="text-sm text-red-700">{state.error}</p>
                ) : null}

                <button
                  type="submit"
                  disabled={!canSave}
                  className="w-full rounded-xl bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60"
                >
                  {pending ? "Saqlanmoqda..." : "Tasdiqlash va saqlash"}
                </button>
              </form>
            ) : null}
          </div>
        </div>
      ) : null}
    </>
  );
}
