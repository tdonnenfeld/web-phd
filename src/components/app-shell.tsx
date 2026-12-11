const sections = [
  ["/", "Journal"],
  ["/experiments", "Experiments"],
  ["/results", "Results"],
  ["/findings", "Findings"],
  ["/datasets", "Datasets"],
  ["/literature", "Literature"],
];

export function AppShell({children}: {children: React.ReactNode}) {
  return (
    <div className="workbench">
      <header>
        <strong>PhD research</strong>
        <nav aria-label="Main navigation">
          {sections.map(([href, label]) => <a key={href} href={href}>{label}</a>)}
        </nav>
      </header>
      <main className="workbench-content">{children}</main>
      <footer className="workbench-content muted small">
        <a href="/knowledge/">Obsidian notes</a> · <a href="/repositories">Code</a> · <a href="/tasks">Tasks</a> · <a href="/calendar">Calendar</a>
      </footer>
    </div>
  );
}
