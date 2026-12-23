import { Suspense } from "react";
import { cookies } from "next/headers";
import { io } from "next/cache";
import { DashboardScreen } from "@/components/dashboard/dashboard-screen";
import { ACTIVE_CARD_COOKIE, ALL_CARDS } from "@/lib/constants";
import { tryDb } from "@/lib/db-access";
import { loadDashboardAnalytics } from "@/lib/analytics-data";
import { prisma } from "@/lib/prisma";

export default function HomePage() {
  return (
    <Suspense fallback={<p className="text-sm text-stone-500">Asosiy sahifa yuklanmoqda...</p>}>
      <Dashboard />
    </Suspense>
  );
}

async function Dashboard() {
  await io();
  const now = new Date();
  const cookieStore = await cookies();
  const requestedCardId = cookieStore.get(ACTIVE_CARD_COOKIE)?.value ?? ALL_CARDS;
  const data = await tryDb(async () => {
    const cards = await prisma.card.findMany({
      orderBy: { createdAt: "asc" },
      select: { id: true, label: true },
    });
    const activeCardId =
      requestedCardId !== ALL_CARDS && cards.some((card) => card.id === requestedCardId)
        ? requestedCardId
        : ALL_CARDS;
    const analytics = await loadDashboardAnalytics(activeCardId, now);
    return { cards, activeCardId, analytics };
  });

  return (
    <DashboardScreen
      cards={data?.cards ?? []}
      activeCardId={data?.activeCardId ?? ALL_CARDS}
      analytics={data?.analytics ?? null}
      year={now.getFullYear()}
      month={now.getMonth() + 1}
      serverAvailable={Boolean(data)}
    />
  );
}
