package embedassets

import "embed"

//go:embed tokens.json theme.css oniya.css oniya-lite.css oniya-widget.css oniya.js oniya-embed.js favicon.svg logo.svg manifest.json recipes templates
var FS embed.FS
