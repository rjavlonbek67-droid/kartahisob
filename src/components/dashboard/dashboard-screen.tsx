"use client";

import { useEffect, useMemo, useState } from "react";
import { saveMonthlyBudget } from "@/app/actions/analytics";
import { DashboardCharts } from "@/components/dashboard/dashboard-charts";
import { SeedHistoryButton } from "@/components/dashboard/seed-history-button";
import { LocalModeBanner } from "@/components/ledger/local-mode-banner";
import {
  buildAnalytics,
  MISSING_HISTORY_MESSAGE,
  type AnalyticsSnapshot,
} from "@/lib/analytics";
import { ALL_CARDS } from "@/lib/constants";
import { formatUzs } from "@/lib/format";
import {
  browserLedgerStorage,
  saveLocalBudget,
} from "@/lib/local-ledger";
import { probeLedgerApi, useLocalLedger } from "@/lib/use-local-ledger";

function formatRatio(result: { available: true; percent: number } | { available: false; label: string }) {
  if (!result.available) {
    return result.label;
  }
  return `${result.percent.toFixed(1)}%`;
}

function formatDelta(percent: number) {
  const sign = percent > 0 ? "+" : "";
  return `${sign}${percent.toFixed(1)}%`;
}

export function DashboardScreen({
  cards,
  activeCardId,
  analytics,
  year,
  month,
  serverAvailable,
}: {
  cards: Array<{ id: string; label: string }>;
  activeCardId: string;
  analytics: AnalyticsSnapshot | null;
  year: number;
  month: number;
  serverAvailable: boolean;
}) {
  const [localMode, setLocalMode] = useState(!serverAvailable);
  const { ledger, refresh } = useLocalLedger(localMode);
  const now = useMemo(() => new Date(), []);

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

  const localActiveId =
    ledger &&
    ledger.activeCardId !== ALL_CARDS &&
    ledger.cards.some((card) => card.id === ledger.activeCardId)
      ? ledger.activeCardId
      : ALL_CARDS;
  const visibleCards = localMode
    ? (ledger?.cards.map((card) => ({ id: card.id, label: card.label })) ?? [])
    : cards;
  const visibleActiveId = localMode ? localActiveId : activeCardId;
  const activeCard = visibleCards.find((card) => card.id === visibleActiveId);
  const localBudget =
    ledger?.budgets.find((budget) => budget.year === year && budget.month === month)
      ?.amount ?? null;
  const localAnalytics = useMemo(() => {
    if (!ledger) {
      return null;
    }
    const entries = ledger.transactions
      .filter((transaction) =>
        visibleActiveId === ALL_CARDS ? true : transaction.cardId === visibleActiveId,
      )
      .map((transaction) => ({
        type: transaction.type,
        amount: transaction.amount,
        category: transaction.category,
        occurredAt: new Date(transaction.occurredAt),
      }));
    return buildAnalytics(entries, localBudget, now);
  }, [ledger, localBudget, now, visibleActiveId]);

  const snapshot = localMode ? localAnalytics : analytics;

  if (!snapshot) {
    return (
      <div className="rounded-2xl border border-stone-200 bg-white p-8 text-sm text-stone-500">
        Asosiy sahifa yuklanmoqda...
      </div>
    );
  }

  const budgetAmount = snapshot.monthBudget ?? 0;
  const kpis = [
    { label: "Bugungi kirim", value: formatUzs(snapshot.todayIncome) },
    { label: "Bugungi chiqim", value: formatUzs(snapshot.todayExpense) },
    {
      label: "Bugungi sarf / oylik byudjet",
      value: formatRatio(snapshot.todaySpendOfBudget),
    },
    {
      label: "Bugungi sarf / oylik daromad",
      value: formatRatio(snapshot.todaySpendOfIncome),
    },
    { label: "Oy boshidan sarf", value: formatUzs(snapshot.monthToDateSpend) },
    {
      label: "Yillik taqqoslash",
      value: snapshot.yoy.available
        ? formatDelta(snapshot.yoy.percent)
        : snapshot.yoy.label,
    },
  ];

  return (
    <div className="space-y-6">
      {localMode ? <LocalModeBanner /> : null}
      <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-sm font-medium text-teal-800">KartaHisob</p>
            <h1 className="mt-1 text-3xl font-semibold tracking-tight text-stone-900">
              Asosiy
            </h1>
            <p className="mt-2 text-sm text-stone-500">
              {activeCard
                ? `${activeCard.label} ko'rsatilmoqda`
                : "Barcha kartalar ko'rsatilmoqda"}{" "}
              · {year}-{String(month).padStart(2, "0")}
            </p>
          </div>
          {localMode ? (
            <p className="text-sm text-stone-500">
              14 oylik namuna server bazasida ishlaydi. Mahalliy rejimda kartalar
              sahifasidagi tiklash tugmasidan foydalaning.
            </p>
          ) : (
            <SeedHistoryButton />
          )}
        </div>
        <p className="mt-3 text-sm text-stone-500">
          {"Namuna ma'lumot kartalar, amallar va byudjetlarni 14 oylik UZS harakatlari bilan almashtiradi, shunda yillik taqqoslash ishlaydi."}
        </p>
      </section>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {kpis.map((kpi) => (
          <article
            key={kpi.label}
            className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm"
          >
            <p className="text-sm text-stone-500">{kpi.label}</p>
            <p className="mt-2 text-xl font-semibold text-stone-900">{kpi.value}</p>
          </article>
        ))}
      </section>

      <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
        <h2 className="text-lg font-semibold text-stone-900">Oylik byudjet</h2>
        <p className="mt-1 text-sm text-stone-500">
          Joriy byudjet:{" "}
          {snapshot.monthBudget === null
            ? "belgilanmagan"
            : formatUzs(snapshot.monthBudget)}
          . Oy daromadi: {formatUzs(snapshot.monthIncome)}.
        </p>
        <form
          action={
            localMode
              ? async (formData) => {
                  const amountRaw = String(formData.get("amount") ?? "").trim();
                  if (!/^\d+$/.test(amountRaw) || Number(amountRaw) <= 0) {
                    return;
                  }
                  saveLocalBudget(
                    browserLedgerStorage(),
                    year,
                    month,
                    Number(amountRaw),
                  );
                  refresh();
                }
              : saveMonthlyBudget
          }
          className="mt-4 flex flex-col gap-3 sm:flex-row"
        >
          <input type="hidden" name="year" value={year} />
          <input type="hidden" name="month" value={month} />
          <label className="block flex-1 text-sm font-medium text-stone-700">
            Shu oy (UZS)
            <input
              name="amount"
              required
              inputMode="numeric"
              defaultValue={budgetAmount > 0 ? String(budgetAmount) : ""}
              placeholder="6000000"
              className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm outline-none focus:border-teal-600"
            />
          </label>
          <button
            type="submit"
            className="self-end rounded-xl bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800"
          >
            Byudjetni saqlash
          </button>
        </form>
      </section>

      <DashboardCharts
        categories={snapshot.categoryBreakdown}
        dailySpend={snapshot.dailySpend}
        yoyDaily={snapshot.yoyDaily}
        yoyAvailable={snapshot.yoy.available}
        yoyMessage={snapshot.yoy.available ? "" : MISSING_HISTORY_MESSAGE}
      />
    </div>
  );
}
