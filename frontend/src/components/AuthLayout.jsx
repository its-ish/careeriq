export default function AuthLayout({ title, children, footer }) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-cream px-4 py-10">
      <p className="font-display text-2xl font-bold text-blood">CareerIQ</p>
      <div className="card mt-6 w-full max-w-md p-8">
        <h1 className="page-title">{title}</h1>
        <div className="mt-6">{children}</div>
        <p className="mt-6 text-center text-sm text-muted">{footer}</p>
      </div>
    </main>
  )
}