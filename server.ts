import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";
import fs from "fs";
import { extractDeclarationInfo } from "./server/gemini.ts";

// Resolve paths for ESM
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '10mb' }));

  // API routes
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  app.post("/api/extract-declaration", async (req, res) => {
    try {
      const { text, images } = req.body ?? {};
      const hasValidText = typeof text === "string" && text.trim().length > 0;
      const hasValidImages =
        Array.isArray(images) &&
        images.length > 0 &&
        images.every((img: unknown) => typeof img === "string");

      if (!hasValidText && !hasValidImages) {
        return res.status(400).json({ error: "Conteúdo não fornecido" });
      }

      const result = await extractDeclarationInfo(
        hasValidText ? text : undefined,
        hasValidImages ? images : undefined
      );
      res.json(result);
    } catch (error: any) {
      console.error("Extraction error:", error);
      const status =
        typeof error?.status === "number" && error.status >= 400 && error.status < 600
          ? error.status
          : 500;
      res.status(status).json({ error: error?.message || "Erro na extração" });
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
    const distPath = path.join(process.cwd(), "dist");
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get("*", (req, res) => {
        res.sendFile(path.join(distPath, "index.html"));
      });
    }
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
