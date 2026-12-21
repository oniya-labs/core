package embedassets

import "embed"

//go:embed tokens.json theme.css oniya.css oniya-lite.css oniya-widget.css oniya-icons.css oniya-icons-line.css oniya-icons-light.css oniya.js oniya-embed.js favicon.svg logo.svg manifest.json icons.json recipes templates
var FS embed.FS
