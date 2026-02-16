export interface Ingredient {
  id: number;
  userId?: number;
  name: string;
  details?: { price?: number; dryMatter?: number; days?: number };
  currentStock: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface GroupReport {
  animals: number;
  totalMilk: number;
  avgMilk: number;
  sevenDayAvgMilk: number;
  tmrFed: number;
  tmrDM: number;
  leftover: number;
  leftoverPercent: number;
  tmrIntake: number;
  perAnimalTmr: number;
  avgDMIntake: number;
  sevenDayAvgDMI: number;
  dmiPerLiterMilk: number;
  tmrCost: number;
  tmrCostPerDay: number;
  feedCostPerLiter: number;
  avgDailyGain: number;
  // Group 4 specific
  avgMilkFed?: number;
  avgCalfStarter?: number;
  avgGrassFed?: number;
  avgDryFodder?: number;
}
export interface DailyFeedEfficiencyReport {
  date: string;
  totalHerdStrength: number;
  totalMilkingCows: number;
  totalMilkYield: number;
  farmAvgMilk: number;
  daysInMilk: number;
  totalFeedCost: number;
  feedCostPerLiter: number;
  totalDryMatter: number;
  dmiPerLiter: number;
  groups: Record<string, GroupReport>;
}
interface CowMilkRow {
  date: string;
  milk: number;
}

interface CowWiseMilkReport {
  cowNo: string;
  from: string;
  to: string;
  rows: CowMilkRow[];
  avg7Day: number;
}
export interface SelectedIngredient {
  ingredientId: number;
  name: string;
  qtyPerAnimal: number;
  qtyForGroup: number;
  plannedKg: number;
  actualKg: number;
  accuracy: number;
}
