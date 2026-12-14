import { readFile, mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const sourcePath = resolve(root, "docs/website-review.md");
const outputPath = resolve(root, "output/pdf/SoraSignals_Website_Review.pdf");
const markdown = await readFile(sourcePath, "utf8");

function plainText(value) {
  return value
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/[\u2010-\u2015\u2212]/g, "-")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[^\x20-\x7E]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function getSection(title) {
  const lines = markdown.split(/\r?\n/);
  const start = lines.findIndex(line => line.trim() === `## ${title}`);
  if (start < 0) throw new Error(`Missing review section: ${title}`);
  const output = [];
  for (let i = start + 1; i < lines.length; i += 1) {
    if (lines[i].startsWith("## ")) break;
    const line = lines[i].trim();
    if (!line) continue;
    if (line.startsWith("- ")) output.push({ kind: "bullet", text: plainText(line.slice(2)) });
    else if (/^\d+\. /.test(line)) output.push({ kind: "number", text: plainText(line.replace(/^\d+\. /, "")) });
    else output.push({ kind: "paragraph", text: plainText(line) });
  }
  return output;
}

function fontWidthFactor(char, bold = false) {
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
  return [...text].reduce((sum, char) => sum + fontWidthFactor(char, bold) * size, 0);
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
    const next = current ? `${current} ${word}` : word;
    if (textWidth(next, size, bold) <= maxWidth) current = next;
    else { lines.push(current); current = word; }
  }
  if (current) lines.push(current);
  return lines;
}

function pdfEscape(text) {
  return text.replace(/([\\()])/g, "\\$1");
}

function makePage({ title, subtitle, sections, number }) {
  const commands = [];
  const left = 52;
  const right = 560;
  let y = 744;
  const color = (r, g, b) => `${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)}`;
  function drawText(text, x, baseline, size, font = "F1", fill = color(.12, .19, .15)) {
    commands.push(`${fill} rg BT /${font} ${size} Tf 1 0 0 1 ${x.toFixed(2)} ${baseline.toFixed(2)} Tm (${pdfEscape(text)}) Tj ET`);
  }
  function drawLine(x1, y1, x2, y2, stroke = color(.83, .88, .84), width = .7) {
    commands.push(`${stroke} RG ${width} w ${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S`);
  }

  commands.push(`${color(.16,.51,.31)} rg ${left} 768 30 4 re f`);
  drawText("SORASIGNALS  /  WEBSITE REVIEW", left, 754, 8.5, "F2", color(.32,.47,.37));
  drawText(title, left, y, number === 1 ? 23 : 20, "F2", color(.10,.22,.15));
  y -= number === 1 ? 24 : 23;
  if (subtitle) {
    drawText(subtitle, left, y, 9.5, "F1", color(.38,.45,.40));
    y -= 22;
  }
  drawLine(left, y, right, y);
  y -= 20;

  for (const section of sections) {
    drawText(section.heading, left, y, 13.4, "F2", color(.16,.48,.29));
    y -= 11;
    drawLine(left, y, right, y, color(.88,.91,.88), .5);
    y -= 13;

    for (const item of section.items) {
      if (item.kind === "bullet" || item.kind === "number") {
        const prefix = item.kind === "number" ? `${item.index}. ` : "";
        const available = right - left - 17;
        const lines = wrapText(`${prefix}${item.text}`, available, 9.6, false);
        if (item.kind === "bullet") commands.push(`${color(.26,.61,.38)} rg ${left + 3} ${(y + 3).toFixed(2)} 3 3 re f`);
        let offsetX = item.kind === "bullet" ? 16 : 0;
        for (const line of lines) {
          drawText(line, left + offsetX, y, 9.6, "F1", color(.18,.25,.20));
          y -= 12.7;
          offsetX = item.kind === "number" ? 0 : 16;
        }
        y -= 4.5;
      } else {
        const lines = wrapText(item.text, right - left, 9.7, false);
        for (const line of lines) {
          drawText(line, left, y, 9.7, "F1", color(.18,.25,.20));
          y -= 13.2;
        }
        y -= 4;
      }
    }
    y -= 2;
  }

  if (y < 66) throw new Error(`Page ${number} content overflow: final baseline ${y.toFixed(1)}pt`);
  drawLine(left, 45, right, 45, color(.83,.88,.84), .6);
  drawText("Public page review - checked 14 Dec 2026", left, 31, 8.3, "F1", color(.45,.52,.47));
  drawText(`${number} / 2`, right - 28, 31, 8.3, "F2", color(.32,.47,.37));
  return commands.join("\n");
}

const pageOneSections = [
  { heading: "Scope and method", items: getSection("Scope and method") },
  { heading: "Pros", items: getSection("Pros") },
  { heading: "Cons", items: getSection("Cons") }
];
const pageTwoSections = [
  { heading: "Top five improvements, ranked", items: getSection("Top five improvements, ranked").map((item, index) => ({ ...item, kind: "number", index: index + 1 })) },
  { heading: "Evidence notes", items: getSection("Evidence notes") },
  { heading: "Sources consulted", items: [
    { kind: "bullet", text: "sorasignals.com/ - Homepage and FAQ" },
    { kind: "bullet", text: "sorasignals.com/pricing/ - Public plan descriptions" },
    { kind: "bullet", text: "sorasignals.com/proofs - Product, venue, and execution claims" },
    { kind: "bullet", text: "sorasignals.com/blog/how-to-scan-for-crypto-arbitrage-opportunities/ - Scanning guide" },
    { kind: "bullet", text: "sorasignals.com/blog/crypto-arbitrage-risks/ - Risk guide" }
  ] }
];

const pageOne = makePage({
  title: "SoraSignals website review",
  subtitle: "Reviewed 14 December 2026  |  Public marketing, pricing, and educational pages",
  sections: pageOneSections,
  number: 1
});
const pageTwo = makePage({
  title: "What to improve first",
  subtitle: "Ranked by trust, clarity, and the new-user decision path",
  sections: pageTwoSections,
  number: 2
});

function streamObject(id, data) {
  return `${id} 0 obj\n<< /Length ${Buffer.byteLength(data, "ascii")} >>\nstream\n${data}\nendstream\nendobj\n`;
}

const objects = [
  `1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n`,
  `2 0 obj\n<< /Type /Pages /Kids [5 0 R 7 0 R] /Count 2 >>\nendobj\n`,
  `3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n`,
  `4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj\n`,
  `5 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents 6 0 R >>\nendobj\n`,
  streamObject(6, pageOne),
  `7 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents 8 0 R >>\nendobj\n`,
  streamObject(8, pageTwo),
  `9 0 obj\n<< /Title (SoraSignals website review) /Author (SoraSignals Assignment Review) /Subject (Public website review) >>\nendobj\n`
];

let pdf = "%PDF-1.4\n% ASCII document\n";
const offsets = [0];
for (const object of objects) {
  offsets.push(Buffer.byteLength(pdf, "ascii"));
  pdf += object;
}
const xrefOffset = Buffer.byteLength(pdf, "ascii");
pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
for (const offset of offsets.slice(1)) pdf += `${String(offset).padStart(10, "0")} 00000 n \n`;
pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info 9 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

await mkdir(dirname(outputPath), { recursive: true });
await writeFile(outputPath, Buffer.from(pdf, "ascii"));
process.stdout.write(`Created ${outputPath} (${Buffer.byteLength(pdf, "ascii")} bytes)\n`);
