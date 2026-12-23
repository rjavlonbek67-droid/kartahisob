"use server";

import { revalidatePath } from "next/cache";
import { seedHistory } from "@/lib/history-seed";
import { prisma } from "@/lib/prisma";

function refreshDashboard() {
  revalidatePath("/");
  revalidatePath("/cards");
  revalidatePath("/transactions");
}

export async function saveMonthlyBudget(formData: FormData) {
  const amountRaw = String(formData.get("amount") ?? "").trim();
  const year = Number(formData.get("year"));
  const month = Number(formData.get("month"));

  if (!/^\d+$/.test(amountRaw) || Number(amountRaw) <= 0) {
    return;
  }

  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) {
    return;
  }

  try {
    await prisma.monthlyBudget.upsert({
      where: { year_month: { year, month } },
      update: { amount: Number(amountRaw) },
      create: { year, month, amount: Number(amountRaw) },
    });
  } catch {
    return;
  }
  refreshDashboard();
}

export async function seedFourteenMonths() {
  try {
    await seedHistory(prisma);
  } catch {
    return;
  }
  refreshDashboard();
}
