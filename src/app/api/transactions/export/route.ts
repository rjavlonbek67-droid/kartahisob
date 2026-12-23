import { cookies } from "next/headers";
import { ACTIVE_CARD_COOKIE, ALL_CARDS } from "@/lib/constants";
import { toCsv } from "@/lib/csv";
import { databaseUnavailableResponse, tryDb } from "@/lib/db-access";
import { formatLedgerDate } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import {
  buildTransactionWhere,
  parseTransactionFilters,
} from "@/lib/transaction-query";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const cookieStore = await cookies();
  const activeCardId = cookieStore.get(ACTIVE_CARD_COOKIE)?.value ?? ALL_CARDS;
  const filters = parseTransactionFilters(
    Object.fromEntries(url.searchParams.entries()),
    activeCardId,
  );

  const transactions = await tryDb(() =>
    prisma.transaction.findMany({
      where: buildTransactionWhere(filters),
      orderBy: { occurredAt: "desc" },
      include: { card: { select: { label: true, last4: true, type: true } } },
    }),
  );

  if (!transactions) {
    return databaseUnavailableResponse();
  }

  const csv = toCsv([
    [
      "occurredAt",
      "card",
      "type",
      "amount",
      "counterparty",
      "category",
      "reason",
    ],
    ...transactions.map((transaction) => [
      formatLedgerDate(transaction.occurredAt),
      `${transaction.card.label} (${transaction.card.type} ${transaction.card.last4})`,
      transaction.type,
      transaction.amount,
      transaction.counterparty,
      transaction.category,
      transaction.reason,
    ]),
  ]);

  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="kartahisob-transactions.csv"',
    },
  });
}
