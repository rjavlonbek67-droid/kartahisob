import { cookies } from "next/headers";
import { io } from "next/cache";
import { TransactionsScreen } from "@/components/transactions/transactions-screen";
import {
  ACTIVE_CARD_COOKIE,
  ALL_CARDS,
  type CardType,
  type TransactionCategory,
  type TransactionType,
} from "@/lib/constants";
import { tryDb } from "@/lib/db-access";
import { prisma } from "@/lib/prisma";
import {
  buildTransactionWhere,
  filtersToSearchParams,
  parseTransactionFilters,
} from "@/lib/transaction-query";

export default async function TransactionsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  await io();
  const cookieStore = await cookies();
  const activeCardId = cookieStore.get(ACTIVE_CARD_COOKIE)?.value ?? ALL_CARDS;
  const filters = parseTransactionFilters(params, activeCardId);
  const startComposer = params.yangi === "1";

  const data = await tryDb(async () => {
    const cards = await prisma.card.findMany({
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        label: true,
        type: true,
        last4: true,
        balance: true,
      },
    });

    const transactions = await prisma.transaction.findMany({
      where: buildTransactionWhere(filters),
      orderBy: { occurredAt: "desc" },
      include: { card: { select: { label: true } } },
    });

    return { cards, transactions };
  });

  const exportQuery = filtersToSearchParams(filters).toString();
  const exportHref = exportQuery
    ? `/api/transactions/export?${exportQuery}`
    : "/api/transactions/export";

  return (
    <TransactionsScreen
      filters={filters}
      startComposer={startComposer}
      exportHref={exportHref}
      serverAvailable={Boolean(data)}
      cards={(data?.cards ?? []).map((card) => ({
        ...card,
        type: card.type as CardType,
      }))}
      transactions={(data?.transactions ?? []).map((transaction) => ({
        id: transaction.id,
        cardId: transaction.cardId,
        cardLabel: transaction.card.label,
        type: transaction.type as TransactionType,
        amount: transaction.amount,
        counterparty: transaction.counterparty,
        category: transaction.category as TransactionCategory,
        reason: transaction.reason,
        occurredAt: transaction.occurredAt.toISOString(),
      }))}
    />
  );
}
