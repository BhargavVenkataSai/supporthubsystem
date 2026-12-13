export default function AuthShell({ title, subtitle, children, footer }) {
  return (
    <main className="grid min-h-screen place-items-center px-4 py-10 sm:px-8">
      <div className="w-full max-w-md">
        <p className="brand mb-7 justify-center" translate="no"><img width="36" height="36" src="/favicon.svg" alt="" />Ticket System</p>
        <section className="card p-6 sm:p-9">
          <h1 className="page-title">{title}</h1>
          <p className="mb-7 mt-2 text-sm text-muted-foreground">{subtitle}</p>
          {children}
          <div className="mt-6 text-center border-t border-border pt-5">{footer}</div>
        </section>
      </div>
    </main>
  );
}
