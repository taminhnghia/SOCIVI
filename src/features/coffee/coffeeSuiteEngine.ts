/**
 * SocialFlow V1.3 Coffee Business Suite (Optional Workspace Module).
 * - Gram <-> Kg unit conversion helpers.
 * - B2B Cafe Cup COGS, wastage %, gross margin, break-even cups & monthly kg demand.
 * - Repurchase cycle forecast (always clearly labeled as estimate/forecast).
 * - Catalog-grounded Coffee AI Consultant (never invents unverified origins/certifications/health claims).
 */

export const gramsToKg = (grams: number): number => Number((grams / 1000).toFixed(4));
export const kgToGrams = (kg: number): number => Math.round(kg * 1000);

export interface CafeProfitInput {
  coffeePricePerKgVnd: number;
  dosageGramsPerCup: number;
  wastagePct: number; // e.g. 5 for 5%
  milkCostPerCupVnd: number;
  iceCostPerCupVnd: number;
  extraIngredientsPerCupVnd: number;
  packagingCostPerCupVnd: number;
  sellingPricePerCupVnd: number;
  monthlyFixedCostVnd: number;
  expectedCupsPerDay: number;
}

export interface CafeProfitResult {
  effectiveGramsPerCup: number;
  coffeeCostPerCupVnd: number;
  totalVariableCostPerCupVnd: number;
  grossProfitPerCupVnd: number;
  grossMarginPct: number | null;
  breakEvenCupsPerMonth: number | null;
  breakEvenCupsPerDay: number | null;
  monthlyCoffeeDemandKg: number;
}

export function calculateB2BCafeProfit(input: CafeProfitInput): CafeProfitResult {
  const wastageFactor = 1 + Math.max(0, input.wastagePct) / 100;
  const effectiveGramsPerCup = Number((Math.max(0, input.dosageGramsPerCup) * wastageFactor).toFixed(2));
  const coffeeCostPerCupVnd = Math.round((input.coffeePricePerKgVnd / 1000) * effectiveGramsPerCup);

  const totalVariableCostPerCupVnd =
    coffeeCostPerCupVnd +
    Math.max(0, Math.round(input.milkCostPerCupVnd)) +
    Math.max(0, Math.round(input.iceCostPerCupVnd)) +
    Math.max(0, Math.round(input.extraIngredientsPerCupVnd)) +
    Math.max(0, Math.round(input.packagingCostPerCupVnd));

  const grossProfitPerCupVnd = Math.round(input.sellingPricePerCupVnd) - totalVariableCostPerCupVnd;
  const grossMarginPct =
    input.sellingPricePerCupVnd > 0
      ? Number(((grossProfitPerCupVnd / input.sellingPricePerCupVnd) * 100).toFixed(2))
      : null;

  const breakEvenCupsPerMonth =
    grossProfitPerCupVnd > 0
      ? Math.ceil(Math.max(0, input.monthlyFixedCostVnd) / grossProfitPerCupVnd)
      : null;
  const breakEvenCupsPerDay =
    breakEvenCupsPerMonth !== null ? Math.ceil(breakEvenCupsPerMonth / 30) : null;

  const monthlyCoffeeDemandKg = gramsToKg(effectiveGramsPerCup * Math.max(0, input.expectedCupsPerDay) * 30);

  return {
    effectiveGramsPerCup,
    coffeeCostPerCupVnd,
    totalVariableCostPerCupVnd,
    grossProfitPerCupVnd,
    grossMarginPct,
    breakEvenCupsPerMonth,
    breakEvenCupsPerDay,
    monthlyCoffeeDemandKg,
  };
}

export interface RepurchaseForecast {
  isForecast: true;
  labelVi: string;
  estimatedDaysToFinish: number;
  reminderDateIso: string;
  marketingAllowed: boolean;
}

export function forecastRepurchaseCycle(input: {
  purchasedWeightKg: number;
  estimatedDailyGrams: number;
  purchaseDateIso: string;
  remindDaysBefore?: number;
  marketingConsent: boolean;
}): RepurchaseForecast {
  const totalGrams = kgToGrams(Math.max(0, input.purchasedWeightKg));
  const daily = Math.max(1, input.estimatedDailyGrams);
  const estimatedDaysToFinish = Math.max(1, Math.floor(totalGrams / daily));
  const remindBefore = Math.min(estimatedDaysToFinish - 1, Math.max(0, input.remindDaysBefore ?? 5));

  const baseMs = Date.parse(input.purchaseDateIso) || Date.now();
  const reminderMs = baseMs + (estimatedDaysToFinish - remindBefore) * 86_400_000;

  return {
    isForecast: true,
    labelVi: "Dự báo chu kỳ tiêu thụ (tham khảo)",
    estimatedDaysToFinish,
    reminderDateIso: new Date(reminderMs).toISOString().slice(0, 10),
    marketingAllowed: input.marketingConsent,
  };
}

export interface CoffeeCatalogProduct {
  sku: string;
  name: string;
  roastLevel: string;
  brewMethods: string[];
  flavorNotes: string[];
  retailPriceVnd: number;
  wholesalePriceVnd?: number;
  stockQty: number;
  originVerified?: boolean;
  origin?: string;
}

export function recommendCoffeeFromCatalog(
  catalog: CoffeeCatalogProduct[],
  preference: { brewMethod?: string; maxBudgetVnd?: number; isB2B?: boolean },
): { matches: CoffeeCatalogProduct[]; disclaimerVi: string } {
  const inStock = catalog.filter((p) => p.stockQty > 0);
  const matches = inStock.filter((p) => {
    if (preference.brewMethod && !p.brewMethods.some((m) => m.toLowerCase().includes(preference.brewMethod!.toLowerCase()))) {
      return false;
    }
    const price = preference.isB2B && p.wholesalePriceVnd ? p.wholesalePriceVnd : p.retailPriceVnd;
    if (preference.maxBudgetVnd && price > preference.maxBudgetVnd) {
      return false;
    }
    return true;
  });

  return {
    matches,
    disclaimerVi:
      "Gợi ý dựa strictly trên tồn kho & thông tin đã khai báo trong catalog. Không tự tạo nguồn gốc, chứng nhận hoặc công dụng sức khỏe.",
  };
}
