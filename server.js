const express = require("express");
const path = require("path");
const cheerio = require("cheerio");

const app = express();
const PORT = process.env.PORT || 3000;

// PERMITIR CONEXIONES DESDE SN UPO
app.use((req, res, next) => {
  res.header("Access-Control-Allow-Origin", "*");
  res.header("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.header("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    return res.sendStatus(204);
  }

  next();
});

// BUSCADOR DUCKDUCKGO
async function buscarDDG(q) {
  const response = await fetch(
    "https://html.duckduckgo.com/html/?q=" +
    encodeURIComponent(q),
    {
      headers: {
        "User-Agent": "Mozilla/5.0"
      },
      signal: AbortSignal.timeout(12000)
    }
  );

  if (!response.ok) {
    throw new Error("DuckDuckGo: " + response.status);
  }

  const $ = cheerio.load(await response.text());
  const results = [];

  $(".result").each((i, el) => {
    const a = $(el).find(".result__a");
    const href = a.attr("href");

    if (!href) return;

    try {
      const link = new URL(
        href,
        "https://duckduckgo.com"
      );

      const url = new URL(
        link.searchParams.get("uddg") || link.href
      );

      if (!["https:", "http:"].includes(url.protocol)) {
        return;
      }

      results.push({
        title: a.text().trim(),
        url: url.href,
        description: $(el)
          .find(".result__snippet")
          .text()
          .trim()
      });

    } catch (e) {}
  });

  return results;
}

// BUSCADOR ALTERNATIVO BING
async function buscarBing(q) {
  const response = await fetch(
    "https://www.bing.com/search?format=rss&q=" +
    encodeURIComponent(q),
    {
      headers: {
        "User-Agent": "Mozilla/5.0"
      },
      signal: AbortSignal.timeout(12000)
    }
  );

  if (!response.ok) {
    throw new Error("Bing: " + response.status);
  }

  const $ = cheerio.load(
    await response.text(),
    { xmlMode: true }
  );

  const results = [];

  $("item").each((i, el) => {
    const url = $(el).find("link").text().trim();

    if (!/^https?:\/\//i.test(url)) return;

    results.push({
      title: $(el).find("title").text().trim(),
      url: url,
      description: $(el)
        .find("description")
        .text()
        .trim()
    });
  });

  return results;
}

// API DE SN UPO
app.get("/api/search", async (req, res) => {
  const q = String(req.query.q || "").trim();

  if (!q || q.length > 200) {
    return res.status(400).json({
      error: "Búsqueda inválida",
      results: []
    });
  }

  try {
    let results = [];

    try {
      results = await buscarDDG(q);
    } catch (error) {
      console.error("DuckDuckGo:", error.message);
    }

    if (results.length === 0) {
      results = await buscarBing(q);
    }

    if (results.length === 0) {
      return res.status(503).json({
        error: "Buscador no disponible",
        results: []
      });
    }

    res.json({
      results: results.slice(0, 20)
    });

  } catch (error) {
    console.error("Error del buscador:", error.message);

    res.status(503).json({
      error: "Buscador no disponible",
      results: []
    });
  }
});

// COMPROBAR EL SERVIDOR
app.get("/health", (req, res) => {
  res.json({
    status: "online",
    project: "SN UPO"
  });
});

// ARCHIVOS HTML
app.use(express.static(__dirname));

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

app.listen(PORT, "0.0.0.0", () => {
  console.log("SN UPO funcionando en puerto " + PORT);
});
