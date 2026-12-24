interface PlaceholderPageProps {
  title: string
  description: string
  endpoint: string
}

export function PlaceholderPage({ title, description, endpoint }: PlaceholderPageProps) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-bold text-slate-900">{title}</h1>
        <span className="rounded-full bg-indigo-50 px-3 py-1 font-mono text-xs text-indigo-700">
          {endpoint}
        </span>
      </div>
      <p className="mt-2 text-sm text-slate-600">{description}</p>
    </div>
  )
} 