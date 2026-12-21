package embedassets

import "embed"

//go:embed tokens.json theme.css oniya.css oniya-lite.css oniya-widget.css oniya-mobile.css oniya-icons.css oniya-icons-line.css oniya-icons-light.css oniya.js oniya-embed.js oniya-router.js oniya-bind.js favicon.svg logo.svg manifest.json mobile.json icons.json recipes templates
var FS embed.FS
