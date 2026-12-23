import { connection } from "next/server";
import { tryDb, databaseUnavailableResponse } from "@/lib/db-access";
import { prisma } from "@/lib/prisma";

export async function GET() {
  await connection();
  const data = await tryDb(async () => {
    const [cards, transactions] = await Promise.all([
      prisma.card.findMany({
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          label: true,
          type: true,
          last4: true,
          initialBalance: true,
          balance: true,
          createdAt: true,
        },
      }),
      prisma.transaction.findMany({
        orderBy: { occurredAt: "desc" },
        include: { card: { select: { label: true } } },
      }),
    ]);

    return {
      cards: cards.map((card) => ({
        ...card,
        createdAt: card.createdAt.toISOString(),
      })),
      transactions: transactions.map((transaction) => ({
        id: transaction.id,
        cardId: transaction.cardId,
        cardLabel: transaction.card.label,
        type: transaction.type,
        amount: transaction.amount,
        counterparty: transaction.counterparty,
        category: transaction.category,
        reason: transaction.reason,
        occurredAt: transaction.occurredAt.toISOString(),
      })),
    };
  });

  if (!data) {
    return databaseUnavailableResponse();
  }

  return Response.json(data);
}
