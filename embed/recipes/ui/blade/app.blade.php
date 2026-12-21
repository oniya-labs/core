<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>{{ $title ?? '{{NAME}}' }} — Oniya UI</title>
  <link rel="stylesheet" href="/oniya/oniya.css" />
</head>
<body>
  <div class="on-shell">
    <aside class="on-sidebar">
      <nav aria-label="Main" class="on-stack">
        <strong>{{NAME}}</strong>
        <span class="on-muted">Laravel Blade + Oniya</span>
      </nav>
    </aside>
    <main class="on-main on-stack">
      <header class="on-row">
        <h1 style="margin:0">{{ $heading ?? '{{NAME}}' }}</h1>
        <span class="on-badge" data-variant="success">Blade</span>
      </header>
      <section class="on-card">
        <h2 class="on-card-title">Zero Build Step</h2>
        <p class="on-card-desc">Serve /oniya/oniya.css directly or pair with Vite + Tailwind v4.</p>
      </section>
    </main>
  </div>
  <script src="/oniya/oniya.js" defer></script>
</body>
</html>
