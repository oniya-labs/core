// {{NAME}} — NioJS (TypeScript + Rust worker runtime) backend for Oniya UI
import { get, post } from "nio.js";

get("/api/health", () => ({ ok: true, runtime: "nio-js", app: "{{NAME}}" }));

post("/api/chat", async (req: Request) => {
  const { prompt = "Hello from NioJS!" } = await req.json().catch(() => ({}));
  const words = `Oniya + NioJS streaming response for: ${prompt}`.split(" ");
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      for (const word of words) {
        controller.enqueue(encoder.encode(`event: token\ndata: ${JSON.stringify({ text: word + " " })}\n\n`));
        await new Promise((r) => setTimeout(r, 40));
      }
      controller.enqueue(encoder.encode(`event: done\ndata: {}\n\n`));
      controller.close();
    },
  });

  return new Response(stream, {
    headers: {
      "content-type": "text/event-stream",
      "cache-control": "no-cache",
    },
  });
});
