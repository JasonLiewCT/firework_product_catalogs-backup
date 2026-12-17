import fs from "node:fs";
import path from "node:path";

const MEDIA_PATH = "2026/media/";

function parseCSV(text) {
    const rows = [];
    let row = [], field = "", quoted = false;
    text = text.replace(/^\uFEFF/, "");

    for (let i = 0; i < text.length; i++) {
        const char = text[i];
        if (quoted) {
            if (char === '"' && text[i + 1] === '"') {
                field += '"';
                i++;
            } else if (char === '"') {
                quoted = false;
            } else {
                field += char;
            }
        } else if (char === '"' && field.length === 0) {
            quoted = true;
        } else if (char === ",") {
            row.push(field.trim());
            field = "";
        } else if (char === "\n") {
            row.push(field.trim());
            if (row.some(Boolean)) rows.push(row);
            row = [];
            field = "";
        } else if (char !== "\r") {
            field += char;
        }
    }

    row.push(field.trim());
    if (row.some(Boolean)) rows.push(row);
    const headers = rows.shift() || [];
    return rows.map(values => Object.fromEntries(headers.map((header, i) => [header, values[i] || ""])));
}

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[char]);
}

export default function handler(req, res) {
    try {
        const host = req.headers.host;
        if (typeof host !== "string" || !/^[a-z0-9.-]+(?::\d{1,5})?$/i.test(host)) {
            return res.status(400).send("Invalid host.");
        }
        const origin = new URL(`https://${host}`).origin;

        const csvPath = path.join(process.cwd(), "public", "2026", "data", "products.csv");
        if (!fs.existsSync(csvPath)) return res.status(500).send("Products CSV not found.");

        const products = parseCSV(fs.readFileSync(csvPath, "utf8"));
        const requestedId = String(req.query.code || "").trim();
        const id = /^\d+$/.test(requestedId) ? `P${requestedId.padStart(3, "0")}` : requestedId;
        const product = requestedId && products.find(p => p.id === id);
        if (!product) return res.status(404).send("Product not found.");
        if (!product.code || !product.name) return res.status(500).send("Product code or product name is missing.");

        const productId = encodeURIComponent(product.id);
        const title = escapeHTML(product.name);
        const description = escapeHTML(product.desc || product.name);
        const image = escapeHTML(`${origin}/${MEDIA_PATH}fireworks/images/${encodeURIComponent(product.code)}.jpg`);
        const shareURL = escapeHTML(`${origin}/share/${productId}`);
        const target = escapeHTML(`/#product-${productId}`);

        res.setHeader("Cache-Control", "public, max-age=0, s-maxage=300");
        res.setHeader("Content-Type", "text/html; charset=utf-8");
        res.setHeader("X-Robots-Tag", "index, follow");

        return res.status(200).send(`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<meta name="description" content="${description}">
<link rel="canonical" href="${shareURL}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Firework Product Catalogue">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${description}">
<meta property="og:url" content="${shareURL}">
<meta property="og:image" content="${image}">
<meta property="og:image:secure_url" content="${image}">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:image:alt" content="${title}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${title}">
<meta name="twitter:description" content="${description}">
<meta name="twitter:image" content="${image}">
<meta http-equiv="refresh" content="1;url=${target}">
</head>
<body>
<p><a href="${target}">View ${title}</a></p>
</body>
</html>`);
    } catch (error) {
        console.error("Share route error:", error);
        return res.status(500).send("Unable to load product.");
    }
}