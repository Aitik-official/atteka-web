import { VehicleIncomeExpenseReport } from "@/components/reports/VehicleIncomeExpenseReport";

export default function VehicleIncomeExpensePage() {
  return (
    <VehicleIncomeExpenseReport
      mode="vehicle"
      title="Vehicle Wise Income Vs. Expense"
      subtitle="Aggregated freight revenue, fuel cost, and trip margin per vehicle"
    />
  );
}
