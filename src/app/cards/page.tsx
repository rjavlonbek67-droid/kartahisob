import { cookies } from "next/headers";
import { CardsScreen } from "@/components/cards/cards-screen";
import { ACTIVE_CARD_COOKIE, ALL_CARDS, type CardType } from "@/lib/constants";
import { tryDb } from "@/lib/db-access";
import { prisma } from "@/lib/prisma";

export default async function CardsPage() {
  const cookieStore = await cookies();
  const requestedCardId = cookieStore.get(ACTIVE_CARD_COOKIE)?.value ?? ALL_CARDS;

  const cards = await tryDb(() =>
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
  );

  const activeCardId =
    cards &&
    requestedCardId !== ALL_CARDS &&
    cards.some((card) => card.id === requestedCardId)
      ? requestedCardId
      : ALL_CARDS;

  return (
    <CardsScreen
      activeCardId={activeCardId}
      serverAvailable={Boolean(cards)}
      cards={(cards ?? []).map((card) => ({
        ...card,
        type: card.type as CardType,
        createdAt: card.createdAt.toISOString(),
      }))}
    />
  );
}
