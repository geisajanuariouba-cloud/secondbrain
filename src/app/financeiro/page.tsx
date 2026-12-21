import { FinancePage } from "./finance-page";

export default async function FinanceiroPage({
  searchParams,
}: {
  searchParams: Promise<{ exemplo?: string | string[] }>;
}) {
  const { exemplo } = await searchParams;
  const example = exemplo === "1";
  return <FinancePage key={example ? "example" : "personal"} example={example} />;
}
