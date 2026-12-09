const sections = [
  ["/", "Home"], ["/findings", "Findings"], ["/experiments", "Experiments"],
  ["/results", "Results"], ["/datasets", "Datasets"], ["/journal", "Journal"],
  ["/literature", "Literature"], ["/knowledge/", "Notes"], ["/repositories", "Code"],
  ["/tasks", "Tasks"], ["/calendar", "Calendar"],
];
export function AppShell({ children }: { children: React.ReactNode }) {
  return <div className="workbench">
    <header><strong>PhD research</strong>
      <nav aria-label="Main navigation">{sections.map(([href,label]) =>
        <a key={href} href={href}>{label}</a>)}</nav>
    </header>
    <main className="workbench-content">{children}</main>
  </div>;
}
