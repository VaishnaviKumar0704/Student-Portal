import { requireRole } from "@/lib/rbac";
import { ResultEntryForm, CsvResultsImporter } from "@/components/admin-forms";

export default async function AdminResultsPage() {
  await requireRole("ADMIN");
  return <main className="mx-auto grid max-w-7xl gap-6 px-5 py-10 sm:px-8"><div><h1 className="text-3xl font-semibold">Publish results</h1><p className="mt-2 text-slate-600">Grades and result status are computed when records are published.</p></div><ResultEntryForm/><CsvResultsImporter/></main>;
}
