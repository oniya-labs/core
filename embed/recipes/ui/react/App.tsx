import React from "react";

export function App() {
  return (
    <div className="on-shell">
      <aside className="on-sidebar">
        <nav aria-label="Main" className="on-stack">
          <strong>{{NAME}}</strong>
          <span className="on-muted">React + Oniya UI</span>
        </nav>
      </aside>
      <main className="on-main on-stack">
        <header className="on-row">
          <h1 style={{ margin: 0 }}>{{NAME}}</h1>
          <span className="on-badge" data-variant="accent">React</span>
        </header>
        <section className="on-card">
          <h2 className="on-card-title">Tailwind v4 Ready</h2>
          <p className="on-card-desc">
            Import @oniya-labs/ui/theme.css after @import "tailwindcss";
          </p>
        </section>
      </main>
    </div>
  );
}

export default App;
