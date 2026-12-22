const express = require("express");
const path = require("path");
const cheerio = require("cheerio");

const app = express();
const PORT = process.env.PORT || 3000;

app.get("/api/search", async (req, res) => {
  const q = String(req.query.q || "").trim();

  if (!q || q.length > 200) {
    return res.status(400).json({ results: [] });
  }

  try {
    const response = await fetch(
      "https://html.duckduckgo.com/html/?q=" +
      encodeURIComponent(q),
      {
        headers: {
          "User-Agent": "Mozilla/5.0"
        },
        signal: AbortSignal.timeout(10000)
      }
    );

    if (!response.ok) {
      throw new Error("Error de búsqueda");
    }

    const html = await response.text();
    const $ = cheerio.load(html);
    const results = [];

    $(".result").each((i, el) => {
      const title = $(el).find(".result__a");
      let url = title.attr("href");

      if (!url) return;

      try {
        const link = new URL(
          url,
          "https://duckduckgo.com"
        );

        url = link.searchParams.get("uddg")
          || link.href;

        const parsed = new URL(url);

        if (!["http:", "https:"].includes(
          parsed.protocol
        )) return;

        results.push({
          title: title.text().trim(),
          url: parsed.href,
          description: $(el)
            .find(".result__snippet")
            .text().trim()
        });

      } catch (e) {}
    });

    res.json({
      results: results.slice(0, 20)
    });

  } catch (error) {
    res.status(503).json({
      error: "Buscador no disponible",
      results: []
    });
  }
});

app.use(express.static(__dirname));

app.get("/", (req, res) => {
  res.sendFile(
    path.join(__dirname, "index.html")
  );
});

app.listen(PORT, "0.0.0.0", () => {
  console.log("SN UPO funcionando");
});
