import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const explainerPath = resolve(projectRoot, "docs/project-explainer.md");
const reviewPath = resolve(projectRoot, "docs/website-review.md");
const outputPath = resolve(projectRoot, "output/pdf/SoraSignals_Website_Review.pdf");
const previewDir = process.env.SORA_PDF_PREVIEW_DIR ? resolve(process.env.SORA_PDF_PREVIEW_DIR) : null;
const [explainer, review] = await Promise.all([
  readFile(explainerPath, "utf8"),
  readFile(reviewPath, "utf8")
]);

const PAGE_WIDTH = 612;
const PAGE_HEIGHT = 792;
const COLORS = {
  ink: "#17291F",
  muted: "#5D7064",
  green: "#2A7950",
  greenDark: "#193B2A",
  mint: "#EAF4EC",
  paper: "#F8FAF7",
  white: "#FFFFFF",
  line: "#D8E2D9",
  soft: "#F0F4F0",
  amber: "#F7F0E2",
  amberInk: "#775B29",
  paleGreen: "#D8EBDD"
};

function sectionLines(markdown, title) {
  const lines = markdown.split(/\r?\n/);
  const start = lines.findIndex(line => line.trim() === `## ${title}`);
  if (start < 0) throw new Error(`Missing source section: ${title}`);
  const content = [];
  for (let index = start + 1; index < lines.length; index += 1) {
    if (lines[index].startsWith("## ")) break;
    content.push(lines[index]);
  }
  return content;
}

function plainText(value) {
  return value
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/[\u2010-\u2015\u2212]/g, "-")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u00B7/g, " - ")
    .replace(/[^\x20-\x7E]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function paragraphFrom(markdown, title) {
  return plainText(sectionLines(markdown, title).filter(line => line.trim()).join(" "));
}

function listFrom(markdown, title, kind) {
  const prefix = kind === "number" ? /^\d+\.\s+/ : /^-\s+/;
  return sectionLines(markdown, title)
    .map(line => line.trim())
    .filter(line => prefix.test(line))
    .map(line => plainText(line.replace(prefix, "")));
}

function parseHldItems() {
  return sectionLines(explainer, "High-level design components")
    .map(line => line.trim())
    .filter(line => line.startsWith("- "))
    .map(line => {
      const value = plainText(line.slice(2));
      const separator = value.indexOf(":");
      return separator < 0
        ? { title: "Demo component", body: value }
        : { title: value.slice(0, separator), body: value.slice(separator + 1).trim() };
    });
}

function charWidthFactor(char, bold = false) {
  if (char === " ") return 0.278;
  if ("ilI.,:;'!|".includes(char)) return bold ? 0.29 : 0.25;
  if ("mwMW@%&".includes(char)) return bold ? 0.82 : 0.78;
  if ("()[]{}".includes(char)) return 0.34;
  if ("0123456789".includes(char)) return 0.56;
  if (/[A-Z]/.test(char)) return bold ? 0.68 : 0.66;
  if ("-_/".includes(char)) return 0.32;
  return bold ? 0.56 : 0.52;
}

function textWidth(text, size, bold = false) {
  return [...text].reduce((sum, char) => sum + charWidthFactor(char, bold) * size, 0);
}

function wrapText(text, maxWidth, size, bold = false) {
  const words = text.split(" ");
  const lines = [];
  let current = "";
  for (const word of words) {
    if (textWidth(word, size, bold) > maxWidth) {
      if (current) { lines.push(current); current = ""; }
      let part = "";
      for (const char of word) {
        if (part && textWidth(part + char, size, bold) > maxWidth) { lines.push(part); part = char; }
        else part += char;
      }
      current = part;
      continue;
    }
    const candidate = current ? `${current} ${word}` : word;
    if (textWidth(candidate, size, bold) <= maxWidth) current = candidate;
    else { lines.push(current); current = word; }
  }
  if (current) lines.push(current);
  return lines;
}

function pdfEscape(text) {
  return text.replace(/([\\()])/g, "\\$1");
}

function pdfColor(hex) {
  const raw = hex.slice(1);
  const channels = [0, 2, 4].map(offset => parseInt(raw.slice(offset, offset + 2), 16) / 255);
  return channels.map(channel => channel.toFixed(3)).join(" ");
}

function xmlEscape(text) {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

class Page {
  constructor() {
    this.commands = [];
    this.svg = [];
    this.rect(0, 0, PAGE_WIDTH, PAGE_HEIGHT, COLORS.paper, null);
    this.rect(0, 0, PAGE_WIDTH, 7, COLORS.green, null);
  }

  text(x, baseline, value, size = 10, bold = false, fill = COLORS.ink) {
    const text = plainText(value);
    if (!text) return;
    const font = bold ? "F2" : "F1";
    const pdfY = PAGE_HEIGHT - baseline;
    this.commands.push(`${pdfColor(fill)} rg BT /${font} ${size.toFixed(2)} Tf 1 0 0 1 ${x.toFixed(2)} ${pdfY.toFixed(2)} Tm (${pdfEscape(text)}) Tj ET`);
    this.svg.push(`<text x="${x.toFixed(2)}" y="${baseline.toFixed(2)}" font-family="Arial, Helvetica, sans-serif" font-size="${size.toFixed(2)}" font-weight="${bold ? "700" : "400"}" fill="${fill}">${xmlEscape(text)}</text>`);
  }

  rect(x, top, width, height, fill, stroke = COLORS.line, lineWidth = 0.8) {
    const bottom = PAGE_HEIGHT - top - height;
    if (fill) this.commands.push(`${pdfColor(fill)} rg ${x.toFixed(2)} ${bottom.toFixed(2)} ${width.toFixed(2)} ${height.toFixed(2)} re f`);
    if (stroke) this.commands.push(`${pdfColor(stroke)} RG ${lineWidth.toFixed(2)} w ${x.toFixed(2)} ${bottom.toFixed(2)} ${width.toFixed(2)} ${height.toFixed(2)} re S`);
    this.svg.push(`<rect x="${x.toFixed(2)}" y="${top.toFixed(2)}" width="${width.toFixed(2)}" height="${height.toFixed(2)}" fill="${fill || "none"}"${stroke ? ` stroke="${stroke}" stroke-width="${lineWidth}"` : ""}/>`);
  }

  line(x1, y1, x2, y2, stroke = COLORS.line, width = 0.8) {
    this.commands.push(`${pdfColor(stroke)} RG ${width.toFixed(2)} w ${x1.toFixed(2)} ${(PAGE_HEIGHT - y1).toFixed(2)} m ${x2.toFixed(2)} ${(PAGE_HEIGHT - y2).toFixed(2)} l S`);
    this.svg.push(`<line x1="${x1.toFixed(2)}" y1="${y1.toFixed(2)}" x2="${x2.toFixed(2)}" y2="${y2.toFixed(2)}" stroke="${stroke}" stroke-width="${width}"/>`);
  }

  polygon(points, fill) {
    const pdfPoints = points.map(([x, y]) => `${x.toFixed(2)} ${(PAGE_HEIGHT - y).toFixed(2)}`).join(" l ");
    this.commands.push(`${pdfColor(fill)} rg ${pdfPoints.split(" l ")[0]} m ${pdfPoints.split(" l ").slice(1).join(" l ")} l h f`);
    this.svg.push(`<polygon points="${points.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(" ")}" fill="${fill}"/>`);
  }

  arrow(x1, y1, x2, y2, stroke = COLORS.green, width = 1.5) {
    this.line(x1, y1, x2, y2, stroke, width);
    const angle = Math.atan2(y2 - y1, x2 - x1);
    const length = 6;
    const spread = 4;
    const baseX = x2 - length * Math.cos(angle);
    const baseY = y2 - length * Math.sin(angle);
    const left = [baseX + spread * Math.sin(angle), baseY - spread * Math.cos(angle)];
    const right = [baseX - spread * Math.sin(angle), baseY + spread * Math.cos(angle)];
    this.polygon([[x2, y2], left, right], stroke);
  }

  circle(cx, cy, radius, fill) {
    const pdfY = PAGE_HEIGHT - cy;
    const k = 0.5522847498 * radius;
    this.commands.push(`${pdfColor(fill)} rg ${cx + radius} ${pdfY} m ${cx + radius} ${pdfY + k} ${cx + k} ${pdfY + radius} ${cx} ${pdfY + radius} c ${cx - k} ${pdfY + radius} ${cx - radius} ${pdfY + k} ${cx - radius} ${pdfY} c ${cx - radius} ${pdfY - k} ${cx - k} ${pdfY - radius} ${cx} ${pdfY - radius} c ${cx + k} ${pdfY - radius} ${cx + radius} ${pdfY - k} ${cx + radius} ${pdfY} c f`);
    this.svg.push(`<circle cx="${cx}" cy="${cy}" r="${radius}" fill="${fill}"/>`);
  }

  toPdfStream() {
    return this.commands.join("\n");
  }

  toSvg() {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${PAGE_WIDTH}" height="${PAGE_HEIGHT}" viewBox="0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}">${this.svg.join("\n")}</svg>`;
  }
}

function paragraph(page, value, x, top, width, size = 10.5, leading = 14.5, fill = COLORS.ink, bold = false) {
  const lines = wrapText(plainText(value), width, size, bold);
  lines.forEach((line, index) => page.text(x, top + size + index * leading, line, size, bold, fill));
  return top + lines.length * leading;
}

function bullet(page, value, x, top, width, size = 9.8, leading = 12.6, fill = COLORS.ink) {
  page.circle(x + 3, top + size * 0.63, 2.0, COLORS.green);
  const bottom = paragraph(page, value, x + 12, top, width - 12, size, leading, fill);
  return bottom + 3.5;
}

function sectionHeading(page, label, x, baseline) {
  page.text(x, baseline, label, 12.2, true, COLORS.green);
}

function header(page, title, subtitle, number) {
  page.text(48, 30, "SORASIGNALS  /  PLAIN-LANGUAGE GUIDE + WEBSITE REVIEW", 8.2, true, COLORS.muted);
  page.text(48, 65, title, 23.5, true, COLORS.ink);
  paragraph(page, subtitle, 48, 76, 510, 9.4, 12.2, COLORS.muted);
  page.line(48, 101, 564, 101, COLORS.line, 0.8);
  page.line(48, 751, 564, 751, COLORS.line, 0.7);
  page.text(48, 770, "SoraSignals assignment  -  public information and sample demo", 8.0, false, COLORS.muted);
  page.text(531, 770, `${number} / 3`, 8.0, true, COLORS.muted);
}

function createPageOne() {
  const page = new Page();
  header(page, "SoraSignals, in plain language", "A short guide for readers who are new to crypto trading", 1);

  sectionHeading(page, "The idea in one sentence", 48, 123);
  paragraph(page, paragraphFrom(explainer, "Plain-language explanation"), 48, 134, 516, 10.8, 14.7);

  page.rect(48, 211, 516, 101, COLORS.white, COLORS.line, 0.8);
  page.text(61, 231, "A small example with made-up numbers", 10.4, true, COLORS.greenDark);
  const amounts = [
    ["Buy on Venue A", "$100", COLORS.mint],
    ["Sell on Venue B", "$102", COLORS.mint],
    ["Estimated costs", "-$1.20", COLORS.soft],
    ["Left after costs", "$0.80", COLORS.paleGreen]
  ];
  const boxWidth = 111;
  const gap = 12;
  amounts.forEach(([label, amount, fill], index) => {
    const x = 61 + index * (boxWidth + gap);
    page.rect(x, 240, boxWidth, 42, fill, null);
    page.text(x + 7, 256, label, 8.4, false, COLORS.muted);
    page.text(x + 7, 275, amount, 12.0, true, COLORS.ink);
  });
  paragraph(page, paragraphFrom(explainer, "A small made-up example"), 61, 286, 490, 8.0, 9.6, COLORS.muted);

  sectionHeading(page, "How one opportunity is checked", 48, 338);
  const steps = listFrom(explainer, "Opportunity flow", "number");
  const cardWidth = 92;
  const cardHeight = 127;
  const cardGap = 11;
  const startX = 54;
  steps.forEach((step, index) => {
    const x = startX + index * (cardWidth + cardGap);
    page.rect(x, 352, cardWidth, cardHeight, index === 4 ? COLORS.greenDark : COLORS.white, index === 4 ? COLORS.greenDark : COLORS.line, 0.8);
    const textColor = index === 4 ? COLORS.white : COLORS.ink;
    const subColor = index === 4 ? COLORS.mint : COLORS.muted;
    page.text(x + 9, 372, `0${index + 1}`, 9.2, true, index === 4 ? "#B6E4C2" : COLORS.green);
    const pieces = step.split(":");
    const title = pieces.length > 1 ? pieces[0] : ["Compare", "Check", "Subtract", "Review", "Decide"][index];
    const body = pieces.length > 1 ? pieces.slice(1).join(":").trim() : step;
    const titleLines = wrapText(title, cardWidth - 18, 9.1, true);
    titleLines.slice(0, 2).forEach((line, lineIndex) => page.text(x + 9, 392 + lineIndex * 11, line, 9.1, true, textColor));
    paragraph(page, body, x + 9, 402 + titleLines.slice(0, 2).length * 11, cardWidth - 18, 8.5, 10.5, subColor);
    if (index < steps.length - 1) page.arrow(x + cardWidth + 1.2, 416, x + cardWidth + cardGap - 1.2, 416, COLORS.green, 1.2);
  });

  sectionHeading(page, "Words you may see", 48, 509);
  const terms = listFrom(explainer, "Terms you may see", "bullet");
  terms.forEach((term, index) => {
    const column = index % 3;
    const row = Math.floor(index / 3);
    const x = 48 + column * 176;
    const top = 522 + row * 62;
    page.rect(x, top, 164, 53, index === 4 ? COLORS.amber : COLORS.white, COLORS.line, 0.7);
    const separator = term.indexOf(":");
    const title = separator >= 0 ? term.slice(0, separator) : "Term";
    const body = separator >= 0 ? term.slice(separator + 1).trim() : term;
    page.text(x + 10, top + 17, title, 9.2, true, index === 4 ? COLORS.amberInk : COLORS.greenDark);
    paragraph(page, body, x + 10, top + 23, 144, 8.2, 9.8, COLORS.muted);
  });

  page.rect(48, 656, 516, 65, COLORS.amber, null);
  page.text(61, 677, "Remember", 9.5, true, COLORS.amberInk);
  paragraph(page, "A positive estimate can still disappear. Prices move, trades may not fill, and a transfer can take time. Always check current fees and route details yourself.", 61, 684, 490, 9.0, 11.0, COLORS.ink);
  return page;
}

function componentByTitle(components, search) {
  return components.find(component => component.title.toLowerCase().includes(search.toLowerCase()));
}

function createPageTwo() {
  const page = new Page();
  header(page, "How the demo is put together", "A simple map of the frontend, backend, and shared sample data", 2);
  paragraph(page, paragraphFrom(explainer, "HLD definition"), 48, 115, 516, 9.8, 13.2, COLORS.muted);

  const components = parseHldItems();
  const browser = componentByTitle(components, "browser frontend");
  const api = componentByTitle(components, "node api");
  const shared = componentByTitle(components, "shared sample data");
  const fallback = componentByTitle(components, "browser fallback");
  if (!browser || !api || !shared || !fallback) throw new Error("HLD source needs Browser frontend, Node API backend, Shared sample data, and Browser fallback entries.");

  const node = (x, top, width, height, number, title, body, fill = COLORS.white) => {
    page.rect(x, top, width, height, fill, COLORS.line, 0.9);
    page.rect(x, top, 5, height, COLORS.green, null);
    page.text(x + 17, top + 22, `${number}. ${title}`, 11.0, true, COLORS.greenDark);
    paragraph(page, body, x + 17, top + 31, width - 31, 9.0, 11.8, COLORS.muted);
  };

  node(103, 174, 406, 101, 1, browser.title, `${browser.body} ${fallback.body}`, COLORS.white);
  node(135, 335, 342, 90, 2, api.title, api.body, COLORS.white);
  node(167, 486, 278, 77, 3, shared.title, shared.body, COLORS.mint);

  page.arrow(270, 279, 270, 327, COLORS.green, 1.35);
  page.arrow(337, 327, 337, 279, COLORS.green, 1.35);
  page.text(282, 300, "request", 8.0, true, COLORS.green);
  page.text(347, 313, "response", 8.0, true, COLORS.green);
  page.arrow(304, 482, 304, 431, COLORS.green, 1.35);
  page.text(319, 461, "API reads the shared routes", 8.0, false, COLORS.muted);

  page.rect(60, 584, 492, 87, COLORS.amber, null);
  page.text(74, 606, "Services not connected in this demo", 10.0, true, COLORS.amberInk);
  const missing = paragraphFrom(explainer, "Services not connected");
  paragraph(page, missing, 74, 614, 460, 9.0, 11.8, COLORS.ink);

  const next = paragraphFrom(explainer, "Possible next step");
  page.text(60, 699, "What could come next?", 9.0, true, COLORS.greenDark);
  paragraph(page, next, 60, 705, 492, 8.3, 10.3, COLORS.muted);
  return page;
}

function createPageThree() {
  const page = new Page();
  header(page, "Review of the public website", "What works, what may confuse a new visitor, and what to improve first", 3);

  page.rect(48, 113, 516, 68, COLORS.mint, null);
  page.text(61, 134, "First impression", 10.0, true, COLORS.greenDark);
  paragraph(page, paragraphFrom(review, "First impression"), 61, 142, 490, 9.2, 12.2, COLORS.ink);

  const leftX = 48;
  const rightX = 315;
  const leftWidth = 246;
  const rightWidth = 249;
  sectionHeading(page, "Pros", leftX, 206);
  let leftY = 216;
  for (const item of listFrom(review, "Pros", "bullet")) leftY = bullet(page, item, leftX, leftY, leftWidth, 9.1, 11.6);

  sectionHeading(page, "Cons", leftX, leftY + 8);
  let consY = leftY + 18;
  for (const item of listFrom(review, "Cons", "bullet")) consY = bullet(page, item, leftX, consY, leftWidth, 8.8, 11.3);

  sectionHeading(page, "Top five improvements", rightX, 206);
  page.text(rightX, 222, "Ranked by trust and ease of understanding", 8.2, false, COLORS.muted);
  let topY = 235;
  listFrom(review, "Top five improvements, ranked", "number").forEach((item, index) => {
    page.rect(rightX, topY, 24, 24, index === 0 ? COLORS.green : COLORS.mint, null);
    page.text(rightX + 7, topY + 16, String(index + 1), 9.6, true, index === 0 ? COLORS.white : COLORS.greenDark);
    const bottom = paragraph(page, item, rightX + 34, topY, rightWidth - 34, 8.9, 11.5, COLORS.ink);
    topY = Math.max(topY + 31, bottom + 7);
  });

  page.rect(48, 640, 516, 80, COLORS.soft, null);
  page.text(61, 659, "What could not be checked", 9.2, true, COLORS.greenDark);
  paragraph(page, "This review used public pages only. Signup, signed-in opportunity tools, mobile behavior, and load speed were not tested in an interactive browser, so those are follow-up checks rather than observed defects.", 61, 666, 490, 8.3, 10.7, COLORS.ink);
  paragraph(page, "Sources: sorasignals.com/ - /pricing/ - /proofs - scanning guide - arbitrage risks guide. Reviewed 14 Dec 2026.", 61, 700, 490, 7.5, 9.0, COLORS.muted);

  if (leftY > 610 || consY > 628 || topY > 623) {
    throw new Error(`Page 3 content overlaps the source note (Pros ${leftY.toFixed(1)}, Cons ${consY.toFixed(1)}, top five ${topY.toFixed(1)}).`);
  }
  return page;
}

function streamObject(id, data) {
  return `${id} 0 obj\n<< /Length ${Buffer.byteLength(data, "ascii")} >>\nstream\n${data}\nendstream\nendobj\n`;
}

function makePdf(pages) {
  const firstPageObject = 5;
  const pageObjects = pages.map((_, index) => firstPageObject + index * 2);
  const objects = [
    `1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n`,
    `2 0 obj\n<< /Type /Pages /Kids [${pageObjects.map(id => `${id} 0 R`).join(" ")}] /Count ${pages.length} >>\nendobj\n`,
    `3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n`,
    `4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj\n`
  ];
  pages.forEach((page, index) => {
    const pageId = firstPageObject + index * 2;
    const streamId = pageId + 1;
    objects.push(`${pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${streamId} 0 R >>\nendobj\n`);
    objects.push(streamObject(streamId, page.toPdfStream()));
  });
  const infoId = firstPageObject + pages.length * 2;
  objects.push(`${infoId} 0 obj\n<< /Title (SoraSignals plain-language guide and website review) /Author (SoraSignals Assignment Review) /Subject (Product flow, demo high-level design, and public website review) >>\nendobj\n`);

  let pdf = "%PDF-1.4\n% ASCII document\n";
  const offsets = [0];
  for (const object of objects) {
    offsets.push(Buffer.byteLength(pdf, "ascii"));
    pdf += object;
  }
  const xrefOffset = Buffer.byteLength(pdf, "ascii");
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets.slice(1)) pdf += `${String(offset).padStart(10, "0")} 00000 n \n`;
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info ${infoId} 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return Buffer.from(pdf, "ascii");
}

const pages = [createPageOne(), createPageTwo(), createPageThree()];
const pdfBuffer = makePdf(pages);
await mkdir(dirname(outputPath), { recursive: true });
await writeFile(outputPath, pdfBuffer);

if (previewDir) {
  await mkdir(previewDir, { recursive: true });
  await Promise.all(pages.map((page, index) => writeFile(resolve(previewDir, `review-page-${index + 1}.svg`), page.toSvg(), "ascii")));
}

process.stdout.write(`Created ${outputPath} (${pdfBuffer.length} bytes, ${pages.length} pages)\n`);

