/* kiyas.me/card — quick contact card, and /card.vcf — the same
   details as a vCard ("Save contact"). Data comes from the "card"
   section, falling back to Hero and Contact. */

import { esc, safeUrl, cvFile } from "./render.js";

const has = (v) => String(v ?? "").trim() !== "";
const arr = (v) => (Array.isArray(v) ? v : []);
const pick = (...vals) => vals.find(has) ?? "";
const digits = (v) => String(v || "").replace(/[^\d+]/g, "");

export function cardData(c) {
  const card = c.card || {};
  const hero = c.hero || {};
  const contact = c.contact || {};
  const site = c.site || {};
  return {
    name: pick(card.name, hero.name),
    title: pick(card.title, hero.role),
    subtitle: card.subtitle || "",
    organization: card.organization || "",
    status: card.status || "",
    photo: safeUrl(pick(card.photo, hero.portrait)),
    cover: safeUrl(card.cover),
    phone: pick(card.phone, contact.phone),
    whatsapp: pick(card.whatsapp, card.phone, contact.phone),
    email: pick(card.email, contact.email, hero.email),
    location: pick(card.location, contact.location),
    showCall: card.showCall !== false,
    showWhatsapp: card.showWhatsapp !== false,
    showEmail: card.showEmail !== false,
    showPortfolio: card.showPortfolio !== false,
    showCv: card.showCv !== false && !!safeUrl(site.cvUrl),
    cvName: cvFile(site),
    links: arr(card.links).filter((l) => safeUrl(l.url)),
  };
}

/* ---------------- vCard 3.0 ---------------- */

const vEsc = (s) => String(s ?? "").replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/([,;])/g, "\\$1");

// RFC 6350 line folding: 75 octets, continuation lines start with a space.
function fold(line) {
  const bytes = new TextEncoder().encode(line);
  if (bytes.length <= 75) return line;
  const out = [];
  let cur = "";
  let curLen = 0;
  for (const ch of line) {
    const n = new TextEncoder().encode(ch).length;
    if (curLen + n > (out.length ? 74 : 75)) {
      out.push(cur);
      cur = "";
      curLen = 0;
    }
    cur += ch;
    curLen += n;
  }
  out.push(cur);
  return out.join("\r\n ");
}

export function vcard(d, origin, photo) {
  const parts = String(d.name || "").trim().split(/\s+/);
  const last = parts.length > 1 ? parts.pop() : "";
  const first = parts.join(" ");
  const lines = [
    "BEGIN:VCARD",
    "VERSION:3.0",
    `N:${vEsc(last)};${vEsc(first)};;;`,
    `FN:${vEsc(d.name)}`,
  ];
  if (has(d.organization)) lines.push(`ORG:${vEsc(d.organization)}`);
  if (has(d.title)) lines.push(`TITLE:${vEsc(d.title)}`);
  if (has(d.phone)) lines.push(`TEL;TYPE=CELL,VOICE:${digits(d.phone)}`);
  if (has(d.email)) lines.push(`EMAIL;TYPE=INTERNET,PREF:${vEsc(d.email)}`);
  lines.push(`URL:${origin}/`);
  for (const l of d.links) lines.push(`URL:${safeUrl(l.url)}`);
  if (has(d.location)) lines.push(`ADR;TYPE=WORK:;;;${vEsc(d.location)};;;`);
  lines.push(`NOTE:${vEsc(`Contact card: ${origin}/card`)}`);
  if (photo) lines.push(`PHOTO;ENCODING=b;TYPE=${photo.type}:${photo.b64}`);
  lines.push("END:VCARD");
  return lines.map(fold).join("\r\n") + "\r\n";
}

/* ---------------- page ---------------- */

const LINK_ICON = {
  linkedin: "fab fa-linkedin-in",
  scholar: "fa-solid fa-graduation-cap",
  github: "fab fa-github",
  website: "fa-solid fa-globe",
  other: "fa-solid fa-link",
};

const b64 = (s) => btoa(String(s || "").replace(/[^\x20-\x7e]/g, ""));

export function renderCard(d, origin) {
  const quick = [];
  // phone-based buttons are filled in by script (data-p holds the number
  // base64-encoded) so plain scrapers don't read it from the HTML.
  if (d.showCall && has(d.phone)) quick.push(`<a class="q" data-tel href="#" aria-label="Call"><i class="fa-solid fa-phone" aria-hidden="true"></i>Call</a>`);
  if (d.showWhatsapp && has(d.whatsapp)) quick.push(`<a class="q wa" data-wa href="#" target="_blank" rel="noopener" aria-label="WhatsApp"><i class="fab fa-whatsapp" aria-hidden="true"></i>WhatsApp</a>`);
  if (d.showEmail && has(d.email)) quick.push(`<a class="q" href="mailto:${esc(d.email)}" aria-label="Email"><i class="fa-solid fa-envelope" aria-hidden="true"></i>Email</a>`);
  if (d.showPortfolio) quick.push(`<a class="q" href="/" aria-label="Portfolio"><i class="fa-solid fa-globe" aria-hidden="true"></i>Portfolio</a>`);

  const rows = [];
  if (has(d.phone))
    rows.push(`<div class="row"><span class="ic"><i class="fa-solid fa-phone" aria-hidden="true"></i></span><span class="tx"><small>Phone</small><a data-tel data-show href="#">Tap to show</a></span><button class="copy" type="button" data-copy-phone aria-label="Copy phone" title="Copy"><i class="fa-regular fa-copy" aria-hidden="true"></i></button></div>`);
  if (has(d.email))
    rows.push(`<div class="row"><span class="ic"><i class="fa-solid fa-envelope" aria-hidden="true"></i></span><span class="tx"><small>Email</small><a href="mailto:${esc(d.email)}">${esc(d.email).replace("@", "@<wbr>")}</a></span><button class="copy" type="button" data-copy="${esc(d.email)}" aria-label="Copy email" title="Copy"><i class="fa-regular fa-copy" aria-hidden="true"></i></button></div>`);
  if (has(d.location))
    rows.push(`<div class="row"><span class="ic"><i class="fa-solid fa-location-dot" aria-hidden="true"></i></span><span class="tx"><small>Based in</small><span>${esc(d.location)}</span></span></div>`);

  const links = d.links.map(
    (l) => `<a class="link" href="${esc(safeUrl(l.url))}" target="_blank" rel="noopener"><span class="ic"><i class="${LINK_ICON[l.type] || LINK_ICON.other}" aria-hidden="true"></i></span><span class="tx"><b>${esc(l.label || l.type)}</b>${has(l.sub) ? `<small>${esc(l.sub)}</small>` : ""}</span><i class="fa-solid fa-arrow-right go" aria-hidden="true"></i></a>`
  );
  if (d.showCv)
    links.push(`<a class="link" href="/cv" download="${esc(d.cvName)}"><span class="ic"><i class="fa-solid fa-file-arrow-down" aria-hidden="true"></i></span><span class="tx"><b>Download CV</b><small>${esc(d.cvName)}</small></span><i class="fa-solid fa-arrow-right go" aria-hidden="true"></i></a>`);

  const cardUrl = `${origin}/card`;
  const coverStyle = d.cover ? ` style="background-image:linear-gradient(180deg,rgba(6,8,15,.15),rgba(6,8,15,.55)),url('${esc(d.cover)}')"` : "";
  const photoAbs = d.photo ? (d.photo.startsWith("/") ? origin + d.photo : d.photo) : "";

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(d.name)} · Contact card</title>
<meta name="description" content="${esc([d.title, d.subtitle].filter(has).join(" · "))}">
<meta name="robots" content="noindex">
<meta name="theme-color" content="#06080f">
<meta property="og:type" content="profile">
<meta property="og:url" content="${esc(cardUrl)}">
<meta property="og:title" content="${esc(d.name)} · Contact card">
<meta property="og:description" content="${esc(d.title)}">
${photoAbs ? `<meta property="og:image" content="${esc(photoAbs)}">` : ""}
<meta name="twitter:card" content="summary">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect x='1' y='1' width='30' height='30' rx='7' fill='%230b0f1c' stroke='%23f0a64b' stroke-width='1.5'/%3E%3Cpath d='M10 8v16M10 16l9-8M13 13.5L21 24' fill='none' stroke='%23f0a64b' stroke-width='2.6' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Unbounded:wght@700&family=Schibsted+Grotesk:wght@400;500;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.0/css/all.min.css">
<link rel="stylesheet" href="/card.css">
</head>
<body>
<div class="grid" aria-hidden="true"></div>
<div class="glow" aria-hidden="true"></div>

<main class="stage">
  <article class="card" aria-label="${esc(d.name)} contact card">
    <div class="cover${d.cover ? " has-img" : ""}"${coverStyle}>
      <div class="cover-top">
        <a class="brand" href="/"><i></i>${esc(new URL(origin).hostname)}</a>
        ${has(d.status) ? `<span class="status">${esc(d.status)}</span>` : ""}
      </div>
    </div>

    <div class="id">
      ${
        d.photo
          ? `<img class="avatar" src="${esc(d.photo)}" alt="${esc(d.name)}" width="116" height="116">`
          : `<span class="avatar avatar-mono" aria-hidden="true">${esc(
              String(d.name)
                .split(/\s+/)
                .map((w) => w[0] || "")
                .join("")
                .slice(0, 2)
            )}</span>`
      }
      <h1>${esc(d.name)}</h1>
      ${has(d.title) ? `<p class="role">${esc(d.title)}</p>` : ""}
      ${has(d.subtitle) ? `<p class="org">${esc(d.subtitle)}</p>` : ""}
    </div>

    <div class="primary">
      <a class="btn btn-save" href="/card.vcf"><i class="fa-solid fa-user-plus" aria-hidden="true"></i> Save contact</a>
      <button class="btn btn-share" id="shareBtn" type="button" aria-label="Share card" title="Share card"><i class="fa-solid fa-share-nodes" aria-hidden="true"></i></button>
    </div>

    ${quick.length ? `<div class="quick" style="--n:${quick.length}">${quick.join("")}</div>` : ""}
    ${rows.length ? `<div class="details">${rows.join("")}</div>` : ""}
    ${links.length ? `<div class="links">${links.join("")}</div>` : ""}

    <div class="foot">
      <div class="qr" id="qr" aria-label="QR code for this card"></div>
      <p><b>Scan to get this card</b>Show this screen in person, or <button class="linkish" id="qrDownload" type="button">download the QR</button> for your CV and posters.</p>
    </div>
  </article>
</main>

<div class="toast" id="toast" role="status"></div>

<script id="cardData" type="application/json">${JSON.stringify({ p: b64(digits(d.phone)), w: b64(digits(d.whatsapp).replace(/^\+/, "")), url: cardUrl, name: d.name }).replace(/</g, "\\u003c")}</script>
<script src="https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js"></script>
<script src="/card-page.js"></script>
</body>
</html>`;
}
