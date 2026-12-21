---
title: {{NAME}}
palette: blue
layout: shell
---

:::nav
- [Overview](#overview)
- [Services](#services)
- [Contact](#contact)
:::

# {{NAME}}

Built with **Oniya Markdown UI** (`.oniya.md`) — edit `pages/index.oniya.md` and run `oniya render -o web/index.html pages/index.oniya.md`.

:::grid-4
:::stat label="Revenue" value="$12,480" badge="+14%" variant="success"
:::stat label="Users" value="328" badge="+29" variant="accent"
:::stat label="Uptime" value="99.98%" badge="SLA Met" variant="success"
:::stat label="Latency" value="24ms" badge="Fast"
:::

## Services

| Service | Stack | Status |
| --- | --- | --- |
| web | Oniya Markdown UI | Live |
| api | Optional Go / Rust / Node | Ready |

## Contact

:::form action="/api/contact" method="post"
:::input name="email" label="Work Email" type="email" placeholder="team@example.com" required="true"
:::textarea name="message" label="Message" placeholder="How can we help?"
:::switch name="updates" label="Send product updates" checked="true"
:::button label="Send Message" variant="primary" type="submit"
:::
