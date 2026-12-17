import { VehicleIncomeExpenseReport } from "@/components/reports/VehicleIncomeExpenseReport";

export default function TripIncomeExpensePage() {
  return (
    <VehicleIncomeExpenseReport
      mode="trip"
      title="Trip Wise Income Vs. Expense"
      subtitle="Freight income vs diesel, toll, crew, and settlement expenses per tripsheet"
    />
  );
}
