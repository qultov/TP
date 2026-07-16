import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Parse JSON bodies
  app.use(express.json());

  // API route to shorten a URL server-side
  app.post("/api/shorten", async (req, res) => {
    try {
      const { url } = req.body;
      if (!url) {
        return res.status(400).json({ error: "URL is required" });
      }

      console.log(`[API] Shortening URL: ${url}`);
      const clckUrl = `https://clck.ru/--?url=${encodeURIComponent(url)}`;
      
      const response = await fetch(clckUrl);
      if (response.ok) {
        const text = await response.text();
        if (text && text.includes('clck.ru')) {
          return res.json({ shortUrl: text.trim() });
        }
      }
      
      throw new Error(`clck.ru returned status ${response.status}`);
    } catch (error: any) {
      console.error("[API] Error shortening URL:", error.message || error);
      res.status(500).json({ error: "Failed to shorten URL", details: error.message });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
