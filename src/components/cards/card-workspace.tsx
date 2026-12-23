"use client";

import { useActionState, useMemo, useState } from "react";
import {
  createCard,
  deleteCard,
  resetAppData,
  setActiveCard,
  updateCard,
  type CardActionState,
} from "@/app/actions/cards";
import { ALL_CARDS, CARD_TYPES, type CardType } from "@/lib/constants";
import { formatUzs } from "@/lib/format";
import { parseCardForm } from "@/lib/card-validation";
import {
  browserLedgerStorage,
  createLocalCard,
  deleteLocalCard,
  resetLocalLedger,
  setLocalActiveCard,
  updateLocalCard,
} from "@/lib/local-ledger";

export type CardRecord = {
  id: string;
  label: string;
  type: CardType;
  last4: string;
  initialBalance: number;
  balance: number;
  createdAt: string;
};

const emptyForm = {
  label: "",
  type: "HUMO" as CardType,
  last4: "",
  initialBalance: "0",
};

const initialState: CardActionState = {};

export function CardWorkspace({
  cards,
  activeCardId,
  localMode = false,
  onLocalChange,
}: {
  cards: CardRecord[];
  activeCardId: string;
  localMode?: boolean;
  onLocalChange?: () => void;
}) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const editingCard = cards.find((card) => card.id === editingId) ?? null;

  async function localCreateCard(
    _prev: CardActionState,
    formData: FormData,
  ): Promise<CardActionState> {
    const parsed = parseCardForm(formData);
    if ("error" in parsed) {
      return { error: parsed.error };
    }
    createLocalCard(browserLedgerStorage(), parsed);
    onLocalChange?.();
    return { success: "Karta qo'shildi." };
  }

  async function localUpdateCard(
    _prev: CardActionState,
    formData: FormData,
  ): Promise<CardActionState> {
    const id = String(formData.get("id") ?? "").trim();
    if (!id) {
      return { error: "Karta identifikatori yo'q." };
    }
    const parsed = parseCardForm(formData);
    if ("error" in parsed) {
      return { error: parsed.error };
    }
    try {
      updateLocalCard(browserLedgerStorage(), id, parsed);
      setEditingId(null);
      onLocalChange?.();
      return { success: "Karta yangilandi." };
    } catch (error) {
      return {
        error: error instanceof Error ? error.message : "Kartani yangilab bo'lmadi.",
      };
    }
  }

  const [createState, createAction, createPending] = useActionState(
    localMode ? localCreateCard : createCard,
    initialState,
  );
  const [updateState, updateAction, updatePending] = useActionState(
    localMode ? localUpdateCard : updateCard,
    initialState,
  );

  const visibleCards = useMemo(() => {
    if (activeCardId === ALL_CARDS) {
      return cards;
    }
    return cards.filter((card) => card.id === activeCardId);
  }, [activeCardId, cards]);

  const activeCard = cards.find((card) => card.id === activeCardId);
  const formDefaults = editingCard
    ? {
        label: editingCard.label,
        type: editingCard.type,
        last4: editingCard.last4,
        initialBalance: String(editingCard.initialBalance),
      }
    : emptyForm;

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-medium text-teal-800">Faol karta</p>
            <h2 className="text-xl font-semibold text-stone-900">
              {activeCard ? activeCard.label : "Barcha kartalar"}
            </h2>
            <p className="mt-1 text-sm text-stone-500">
              {activeCard
                ? `${activeCard.type} •••• ${activeCard.last4}`
                : `${cards.length} ta karta ko'rinmoqda`}
            </p>
          </div>
          <form
            action={
              localMode
                ? async (formData) => {
                    setLocalActiveCard(
                      browserLedgerStorage(),
                      String(formData.get("cardId") ?? ALL_CARDS),
                    );
                    onLocalChange?.();
                  }
                : setActiveCard
            }
            className="flex flex-col gap-2 sm:min-w-64"
          >
            <label htmlFor="cardId" className="text-sm font-medium text-stone-700">
              Kartani almashtirish
            </label>
            <select
              key={activeCardId}
              id="cardId"
              name="cardId"
              defaultValue={activeCardId}
              onChange={(event) => event.currentTarget.form?.requestSubmit()}
              className="rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 outline-none focus:border-teal-600"
            >
              <option value={ALL_CARDS}>Barcha kartalar</option>
              {cards.map((card) => (
                <option key={card.id} value={card.id}>
                  {card.label} · {card.type} •••• {card.last4}
                </option>
              ))}
            </select>
          </form>
        </div>
      </section>

      <section className="grid gap-6 lg:grid-cols-[minmax(0,22rem)_1fr]">
        <form
          key={editingCard?.id ?? "create"}
          action={editingCard ? updateAction : createAction}
          className="h-fit rounded-2xl border border-stone-200 bg-white p-5 shadow-sm"
        >
          <h2 className="text-lg font-semibold text-stone-900">
            {editingCard ? "Kartani tahrirlash" : "Karta qo'shish"}
          </h2>
          <p className="mt-1 text-sm text-stone-500">
            {"Faqat oxirgi 4 raqam saqlanadi. To'liq karta raqami, CVV va PIN hech qachon yozilmaydi."}
          </p>

          {editingCard ? <input type="hidden" name="id" value={editingCard.id} /> : null}

          <div className="mt-4 space-y-3">
            <label className="block text-sm font-medium text-stone-700">
              Nomi
              <input
                name="label"
                required
                maxLength={40}
                defaultValue={formDefaults.label}
                placeholder="Asosiy HUMO"
                className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm outline-none focus:border-teal-600"
              />
            </label>

            <label className="block text-sm font-medium text-stone-700">
              Turi
              <select
                name="type"
                defaultValue={formDefaults.type}
                className="mt-1 w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm outline-none focus:border-teal-600"
              >
                {CARD_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-sm font-medium text-stone-700">
              Oxirgi 4 raqam
              <input
                name="last4"
                required
                inputMode="numeric"
                pattern="\d{4}"
                maxLength={4}
                defaultValue={formDefaults.last4}
                placeholder="1234"
                className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm outline-none focus:border-teal-600"
              />
            </label>

            <label className="block text-sm font-medium text-stone-700">
              {"Boshlang'ich balans (UZS)"}
              <input
                name="initialBalance"
                required
                inputMode="numeric"
                defaultValue={formDefaults.initialBalance}
                className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm outline-none focus:border-teal-600"
              />
            </label>
          </div>

          {(editingCard ? updateState.error : createState.error) ? (
            <p className="mt-3 text-sm text-red-700">
              {editingCard ? updateState.error : createState.error}
            </p>
          ) : null}
          {(editingCard ? updateState.success : createState.success) ? (
            <p className="mt-3 text-sm text-teal-800">
              {editingCard ? updateState.success : createState.success}
            </p>
          ) : null}

          <div className="mt-4 flex gap-2">
            <button
              type="submit"
              disabled={editingCard ? updatePending : createPending}
              className="rounded-xl bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60"
            >
              {editingCard
                ? updatePending
                  ? "Saqlanmoqda..."
                  : "O'zgarishlarni saqlash"
                : createPending
                  ? "Qo'shilmoqda..."
                  : "Karta qo'shish"}
            </button>
            {editingCard ? (
              <button
                type="button"
                onClick={() => setEditingId(null)}
                className="rounded-xl border border-stone-300 px-4 py-2 text-sm font-medium text-stone-700 hover:bg-stone-50"
              >
                Bekor qilish
              </button>
            ) : null}
          </div>
        </form>

        <div className="space-y-3">
          {visibleCards.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-8 text-center text-sm text-stone-500">
              {"Hali karta yo'q. Boshlash uchun HUMO, UZCARD, VISA yoki naqd hamyon qo'shing."}
            </div>
          ) : (
            visibleCards.map((card) => (
              <article
                key={card.id}
                className={`rounded-2xl border bg-white p-5 shadow-sm ${
                  card.id === activeCardId
                    ? "border-teal-600"
                    : "border-stone-200"
                }`}
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-teal-800">
                      {card.type}
                    </p>
                    <h3 className="mt-1 text-lg font-semibold text-stone-900">
                      {card.label}
                    </h3>
                    <p className="mt-1 font-mono text-sm text-stone-500">
                      •••• {card.last4}
                    </p>
                    <p className="mt-3 text-base font-medium text-stone-800">
                      {formatUzs(card.balance)}
                    </p>
                    <p className="mt-1 text-sm text-stone-500">
                      {"Boshlang'ich:"} {formatUzs(card.initialBalance)}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingId(card.id)}
                      className="rounded-xl border border-stone-300 px-3 py-2 text-sm font-medium text-stone-700 hover:bg-stone-50"
                    >
                      Tahrirlash
                    </button>
                    <form
                      action={
                        localMode
                          ? async (formData) => {
                              deleteLocalCard(
                                browserLedgerStorage(),
                                String(formData.get("id") ?? ""),
                              );
                              onLocalChange?.();
                            }
                          : deleteCard
                      }
                    >
                      <input type="hidden" name="id" value={card.id} />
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
        </div>
      </section>

      <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
        <h2 className="text-lg font-semibold text-stone-900">{"Ma'lumotni tiklash"}</h2>
        <p className="mt-1 text-sm text-stone-500">
          {"Barcha kartalar, amallar va oylik byudjetlar o'chiriladi, keyin ikkita namuna karta qayta yaratiladi."}
        </p>
        <form
          action={
            localMode
              ? async () => {
                  resetLocalLedger(browserLedgerStorage());
                  onLocalChange?.();
                }
              : resetAppData
          }
          className="mt-4"
          onSubmit={(event) => {
            if (
              !window.confirm(
                "Barcha KartaHisob ma'lumotlari o'chirilib, namuna kartalar tiklansinmi?",
              )
            ) {
              event.preventDefault();
            }
          }}
        >
          <button
            type="submit"
            className="rounded-xl border border-stone-300 px-4 py-2 text-sm font-medium text-stone-800 hover:bg-stone-50"
          >
            {"Ma'lumotni tiklash"}
          </button>
        </form>
      </section>
    </div>
  );
}
