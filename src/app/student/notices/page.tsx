import { getStudentNotices } from "@/lib/student-data";

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("en", { month: "long", day: "numeric", year: "numeric" }).format(date);
}

export default async function StudentNoticesPage() {
  const notices = await getStudentNotices();
  return (
    <main className="mx-auto max-w-4xl px-5 py-9 sm:px-8 sm:py-12">
      <p className="text-sm font-medium text-indigo-700">University updates</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight">Notices</h1>
      <p className="mt-2 text-slate-600">Current announcements for Northfield University students.</p>
      {notices.length === 0 ? (
        <p className="mt-8 rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-slate-600">There are no active notices right now. Check back later.</p>
      ) : (
        <ul className="mt-8 space-y-4">
          {notices.map((notice) => (
            <li key={notice.id} className="rounded-xl border border-slate-200 bg-white p-6">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-lg font-semibold">{notice.title}</h2>
                <time className="text-sm text-slate-500" dateTime={notice.publishedAt.toISOString()}>{formatDate(notice.publishedAt)}</time>
              </div>
              <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-slate-700">{notice.body}</p>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
