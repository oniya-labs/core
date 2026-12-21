<script setup lang="ts">
// Oniya UI works with pure CSS classes + Tailwind v4 @theme preset.
</script>

<template>
  <div class="on-shell">
    <aside class="on-sidebar">
      <nav aria-label="Main" class="on-stack">
        <strong>{{NAME}}</strong>
        <span class="on-muted">Vue + Oniya UI</span>
      </nav>
    </aside>
    <main class="on-main on-stack">
      <header class="on-row">
        <h1 style="margin:0">{{NAME}}</h1>
        <span class="on-badge" data-variant="success">Vue</span>
      </header>
      <section class="on-card">
        <h2 class="on-card-title">Tailwind v4 Ready</h2>
        <p class="on-card-desc">
          Import @oniya-labs/ui/theme.css after @import "tailwindcss";
        </p>
      </section>
    </main>
  </div>
</template>
