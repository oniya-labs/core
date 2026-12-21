import http from "node:http";

const port = Number(process.env.PORT || 4003);

http.createServer((req, res) => {
  if (req.url === "/health") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ status: "ok", service: "{{NAME}}-node-api" }));
    return;
  }
  res.writeHead(200, { "Content-Type": "text/plain" });
  res.end("{{NAME}} API (Node/Bun)");
}).listen(port, "127.0.0.1", () => {
  console.log(`{{NAME}} API listening on http://127.0.0.1:${port}`);
});
