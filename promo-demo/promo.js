const iconPath = "../assets/icon-v2.png";

// ── Inline SVG icons (Lucide MIT, stroke-based, 24×24 viewBox) ──────────────
const SVG = {
  home:        '<path d="M3 9L12 2L21 9V20C21 20.55 20.55 21 20 21H15V15H9V21H4C3.45 21 3 20.55 3 20V9Z"/>',
  shield:      '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/>',
  warning:     '<path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
  warningFill: '<path fill="currentColor" stroke="none" d="M12 2L1.5 19.5h21L12 2z"/><line x1="12" y1="10" x2="12" y2="14"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
  plus:        '<circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/>',
  person:      '<circle cx="12" cy="8" r="4"/><path d="M6 20v-2a4 4 0 014-4h4a4 4 0 014 4v2"/>',
  personCircle:'<circle cx="12" cy="12" r="10"/><circle cx="12" cy="10" r="3"/><path d="M6.17 18.78A7 7 0 0112 16a7 7 0 015.83 2.78"/>',
  link:        '<path d="M10 13a5 5 0 007.54.54l3-3a5 5 0 00-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 00-7.54-.54l-3 3a5 5 0 007.07 7.07l1.71-1.71"/>',
  keypad:      '<rect x="3" y="3" width="4" height="4" rx="1"/><rect x="10" y="3" width="4" height="4" rx="1"/><rect x="17" y="3" width="4" height="4" rx="1"/><rect x="3" y="10" width="4" height="4" rx="1"/><rect x="10" y="10" width="4" height="4" rx="1"/><rect x="17" y="10" width="4" height="4" rx="1"/><rect x="3" y="17" width="4" height="4" rx="1"/><rect x="10" y="17" width="4" height="4" rx="1"/>',
  chat:        '<path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/>',
  camera:      '<path d="M23 19a2 2 0 01-2 2H3a2 2 0 01-2-2V8a2 2 0 012-2h4l2-3h6l2 3h4a2 2 0 012 2z"/><circle cx="12" cy="13" r="4"/>',
  mail:        '<path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/>',
  alertCircle: '<circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>',
  bulb:        '<line x1="9" y1="18" x2="15" y2="18"/><line x1="10" y1="22" x2="14" y2="22"/><path d="M15.09 14c.18-.98.65-1.74 1.41-2.5A4.65 4.65 0 0018 8 6 6 0 006 8c0 1 .23 2.23 1.5 3.5A4.61 4.61 0 018.91 14"/>',
  search:      '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
  list:        '<line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/>',
  eye:         '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>',
  check:       '<polyline points="20 6 9 17 4 12"/>',
  checkCircle: '<path d="M22 11.08V12a10 10 0 11-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>',
  globe:       '<circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 014 10 15.3 15.3 0 01-4 10 15.3 15.3 0 01-4-10 15.3 15.3 0 014-10z"/>',
  phone:       '<path d="M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07A19.5 19.5 0 013.07 8.84 19.79 19.79 0 01.45 2.18 2 2 0 012.43.17h3a2 2 0 012 1.72c.127.96.361 1.903.7 2.81a2 2 0 01-.45 2.11L6.91 7.91a16 16 0 006 6l1.27-1.27a2 2 0 012.11-.45 12.84 12.84 0 002.81.7A2 2 0 0122 16.92z"/>',
  flag:        '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/>',
  share:       '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/>',
  refresh:     '<polyline points="1 4 1 10 7 10"/><polyline points="23 20 23 14 17 14"/><path d="M20.49 9A9 9 0 005.64 5.64L1 10m22 4l-4.64 4.36A9 9 0 013.51 15"/>',
  bell:        '<path d="M18 8A6 6 0 006 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 01-3.46 0"/>',
  xCircle:     '<circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/>',
  clipboard:   '<path d="M16 4h2a2 2 0 012 2v14a2 2 0 01-2 2H6a2 2 0 01-2-2V6a2 2 0 012-2h2"/><rect x="8" y="2" width="8" height="4" rx="1" ry="1"/>',
  qr:          '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="5" y="5" width="3" height="3"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="16" y="5" width="3" height="3"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="5" y="16" width="3" height="3"/><line x1="14" y1="14" x2="14" y2="14"/><line x1="17" y1="14" x2="21" y2="14"/><line x1="21" y1="17" x2="21" y2="17"/><line x1="14" y1="17" x2="17" y2="17"/><line x1="17" y1="20" x2="21" y2="20"/><line x1="14" y1="20" x2="14" y2="21"/>',
};

function icon(name, size = 18) {
  const paths = SVG[name] || SVG.alertCircle;
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
}

// ── Alert data ───────────────────────────────────────────────────────────────
const alertSets = {
  Belgium: [
    ["SAFEONWEB", "Valse bankmails opnieuw actief", "Oplichters doen zich voor als grote Belgische banken en vragen via e-mail om je bankgegevens te bevestigen. Controleer nooit je bankrekening via een link uit een bericht."],
    ["SAFEONWEB", "Pakketfraude met kleine betaling", "Valse sms-berichten circuleren over een pakje dat vastgehouden wordt. Open de officiële bezorgapp of website rechtstreeks."],
  ],
  Netherlands: [
    ["FRAUDEHELPDESK", "Valse sms over blokkeren betaalpas", "Criminelen sturen valse sms-berichten die lijken te komen van je bank. Ze beweren dat je pas geblokkeerd wordt en vragen je in te loggen via een link.", true],
    ["FRAUDEHELPDESK", "DigiD-bericht vraagt om herstelactie", "Phishingmails doen zich voor als DigiD en vragen om je account te 'herstellen'. Gebruik de officiële DigiD-app of website."],
  ],
  Luxembourg: [
    ["GOVCERT.LU", "CCSS phishing campagne", "An active phishing campaign is impersonating the CCSS social security portal and asking for personal details and credit card credentials. Do not follow links from unsolicited messages."],
    ["GOVCERT.LU", "LuxTrust copycat waarschuwing", "Fraudulent websites mimicking the LuxTrust login page are being used to harvest authentication codes. Do not share LuxTrust codes after following a message link."],
  ],
};

// ── Shared UI helpers ────────────────────────────────────────────────────────
function badge(iconName, cls = "", size = "md") {
  const sizes = { sm: 28, md: 36, lg: 44, xl: 56 };
  const iconSizes = { sm: 14, md: 18, lg: 22, xl: 28 };
  const s = sizes[size] ?? 36;
  const is = iconSizes[size] ?? 18;
  return `<div class="icon-badge ${size} ${cls}" aria-hidden="true">${icon(iconName, is)}</div>`;
}

function topbar(label = "KlikNiet", showBell = false) {
  return `
    <div class="topbar">
      <div class="brand">
        <img src="${iconPath}" alt="" />
        <span>${label}</span>
      </div>
      <div class="topbar-right">
        ${showBell ? `${badge("bell", "soft", "md")}` : ""}
        <div class="topbar-avatar">KW</div>
      </div>
    </div>`;
}

function tabbar(active) {
  const tabs = [
    { label: "Home",    name: "home" },
    { label: "Check",   name: "shield" },
    { label: "Alerts",  name: "warning" },
    { label: "Help",    name: "plus" },
    { label: "Profile", name: "personCircle" },
  ];
  return `
    <nav class="tabbar" aria-label="Demo tabs">
      ${tabs.map(({ label, name }) => `
        <span class="${label === active ? "active" : ""}">
          ${icon(name, 20)}
          ${label}
        </span>`).join("")}
    </nav>`;
}

function toolTile(title, desc, iconName, wide = false) {
  return `
    <article class="tool ${wide ? "wide" : ""}">
      ${badge(iconName, "primary-soft", "md")}
      <div>
        <h3>${title}</h3>
        <p class="body">${desc}</p>
      </div>
    </article>`;
}

function checkItem(text) {
  return `
    <div class="check-item">
      ${badge("check", "success", "sm")}
      <span>${text}</span>
    </div>`;
}

function resultRow(iconName, cls, bold, detail = "") {
  return `
    <div class="result-row">
      ${badge(iconName, cls, "sm")}
      <div class="result-row-body">
        <strong>${bold}</strong>
        ${detail ? `<span>${detail}</span>` : ""}
      </div>
    </div>`;
}

function detailRow(label, value, flagged = false) {
  return `
    <div class="detail-row">
      <span class="detail-label">${label}</span>
      <span class="detail-value ${flagged ? "flagged" : ""}">${value}</span>
    </div>`;
}

function resultSection(iconName, cls, title, children) {
  return `
    <div class="result-section">
      <div class="result-section-head">
        ${badge(iconName, cls, "md")}
        <h3>${title}</h3>
      </div>
      ${children}
    </div>`;
}

function alertCard(source, title, summary, lead = false) {
  return `
    <article class="alert-card ${lead ? "lead" : ""}">
      <div class="alert-header-row">
        ${badge("warning", lead ? "" : "primary-soft", lead ? "md" : "sm")}
        <div style="flex:1;min-width:0;">
          <div class="alert-tag">${source}</div>
          <h3 style="margin-top:1px;">${title}</h3>
        </div>
        <span style="font-size:11px;color:var(--text-muted);flex-shrink:0;">Vandaag</span>
      </div>
      <p class="body" style="font-size:13px;">${summary}</p>
    </article>`;
}

function homeAlertPreview(source, title, summary) {
  return `
    <div class="alert-preview-card">
      ${badge("warning", "primary-soft", "md")}
      <div class="alert-preview-body">
        <div class="alert-tag">${source}</div>
        <div class="alert-preview-title">${title}</div>
        <div class="alert-preview-source">${summary}</div>
      </div>
      <span style="font-size:11px;color:var(--text-muted);flex-shrink:0;">Vandaag</span>
    </div>`;
}

function onboardingSlide(iconName, eyebrow, headline, body) {
  return `
    <div class="onboarding-slide">
      <div class="onboarding-icon">${icon(iconName, 28)}</div>
      <p class="eyebrow">${eyebrow}</p>
      <h1>${headline}</h1>
      <p class="body" style="margin-top:2px;">${body}</p>
    </div>`;
}

function alertsScene(country) {
  const alerts = alertSets[country];
  const label = { Belgium: "België", Netherlands: "Nederland", Luxembourg: "Luxembourg" }[country];
  const src   = { Belgium: "Safeonweb.be", Netherlands: "Fraudehelpdesk.nl", Luxembourg: "GOVCERT.LU" }[country];
  return `
    <section class="screen" style="overflow-y:auto;scrollbar-width:none;">
      ${topbar(`${label} Alerts`)}
      <div class="screen-header">
        <p class="eyebrow">Alerts</p>
        <h1 style="font-size:26px;line-height:1.1;">Actuele waarschuwingen</h1>
        <p class="body" style="font-size:13px;">Officiële berichten van ${src}.</p>
      </div>
      <div class="alert-stack">
        ${alertCard(alerts[0][0], alerts[0][1], alerts[0][2], true)}
        ${alertCard(alerts[1][0], alerts[1][1], alerts[1][2], false)}
      </div>
      ${tabbar("Alerts")}
    </section>`;
}

// ── Scenes ──────────────────────────────────────────────────────────────────
const scenes = [
  {
    id: "onboarding",
    title: "Onboarding",
    render: () => `
      <section class="screen" style="overflow-y:auto;scrollbar-width:none;">
        ${topbar("KlikNiet")}
        ${onboardingSlide("shield", "Welcome", "Stay one click ahead", "KlikNiet is your calm second opinion before you click, scan, reply or pay. No account needed.")}
        ${onboardingSlide("search", "Tools", "Six essential checks", "Link, number, message, QR code, screenshot, and email header analysis — all on-device by default.")}
        ${onboardingSlide("eye", "Privacy first", "Nothing leaves your device", "No GPS tracking. No account. Your scan history stays private. You choose your country for local guidance.")}
        ${onboardingSlide("flag", "Your country", "Local alerts and reporting", "Belgium, Netherlands or Luxembourg. Get official fraud warnings and know who to report to in your region.")}
        <div class="onboarding-dots">
          <div class="onboarding-dot active"></div>
          <div class="onboarding-dot"></div>
          <div class="onboarding-dot"></div>
          <div class="onboarding-dot"></div>
        </div>
        <div class="onboarding-footer">
          <div class="input-scene-panel" style="padding:14px 18px;gap:10px;">
            <div class="flag-row" style="border-bottom:0;padding-bottom:0;">
              ${badge("flag", "", "md")}
              <div class="flag-row-body">
                <h3>Country</h3>
                <p class="body" style="font-size:12px;">Select your region for local alerts.</p>
              </div>
            </div>
            <div class="segmented">
              <span class="segment active">Belgium</span>
              <span class="segment">Netherlands</span>
              <span class="segment">Luxembourg</span>
            </div>
          </div>
          <div class="primary-button">
            ${icon("shield", 16)}&nbsp; Get started
          </div>
        </div>
        <div class="bottom-spacer"></div>
        ${tabbar("Home")}
      </section>`,
  },
  {
    id: "home",
    title: "Home",
    render: () => `
      <section class="screen" style="overflow-y:auto;scrollbar-width:none;">
        ${topbar("KlikNiet", true)}
        <div class="app-hero" style="padding-top:12px;">
          <img class="hero-mark" src="${iconPath}" alt="" />
          <p class="eyebrow">Stay safe</p>
          <h1>Good morning, Alex</h1>
          <div class="safe-line">
            ${badge("check", "success", "sm")}
            <span>All safe — ready to scan</span>
          </div>
        </div>
        <div class="cta-card">
          <div class="cta-heading">
            ${badge("bulb", "", "md")}
            <div>
              <h3>Check links safely</h3>
              <p class="body" style="font-size:13px;margin-top:2px;">Paste a URL and KlikNiet scans for phishing.</p>
            </div>
          </div>
          <div class="primary-button">
            ${icon("link", 16)}&nbsp; Check a link
          </div>
        </div>
        <h2 class="section-title" style="font-size:17px;margin-top:4px;margin-bottom:0;">Essential tools</h2>
        <div class="tools-grid">
          ${toolTile("Link", "Suspicious URL", "link")}
          ${toolTile("Number", "Unknown caller", "keypad")}
          ${toolTile("Message", "SMS · chat · email", "chat")}
          ${toolTile("QR code", "Scan before opening", "qr")}
          ${toolTile("Screenshot", "Inspect fake login", "camera")}
          ${toolTile("Email header", "Analyse headers", "mail")}
        </div>
        <div style="margin-top:4px;">
          ${toolTile("Emergency", "Something went wrong?", "alertCircle", true)}
        </div>
        <h2 class="section-title" style="font-size:17px;margin-top:8px;margin-bottom:0;">Active alerts · Belgium</h2>
        <div class="alerts-preview">
          ${homeAlertPreview("SAFEONWEB", "Valse bankmails opnieuw actief", "Oplichters doen zich voor als grote Belgische banken en vragen via e-mail om je gegevens.")}
          ${homeAlertPreview("SAFEONWEB", "Pakketfraude met kleine betaling", "Valse sms-berichten circuleren over een pakje dat vastgehouden wordt.")}
        </div>
        <div class="bottom-spacer"></div>
        ${tabbar("Home")}
      </section>`,
  },
  {
    id: "link-check",
    title: "Link check input",
    render: () => `
      <section class="screen" style="overflow-y:auto;scrollbar-width:none;">
        ${topbar("Link check")}
        <div class="screen-title">
          <p class="eyebrow">Link check</p>
          <h1>Check a link</h1>
          <p class="body">Paste a URL — KlikNiet checks for phishing and brand spoofing.</p>
        </div>
        <div class="input-scene-panel">
          <div class="input-scene-header">
            ${badge("link", "", "lg")}
            <div>
              <h3>Suspicious link</h3>
              <p style="font-size:12px;color:var(--text-muted);">Paste the link below</p>
            </div>
          </div>
          <div class="text-field">https://ing-secure-login.eu/verify</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <div class="ghost-btn">${icon("clipboard", 14)} Paste</div>
            <div class="ghost-btn" style="color:var(--text-muted);">Load example</div>
          </div>
          <div class="primary-button" style="margin-top:4px;">
            ${icon("shield", 16)}&nbsp; Analyse link
          </div>
        </div>
        <div class="what-we-check">
          <div class="what-we-check-head">
            ${badge("eye", "primary-soft", "md")}
            <h3>What we check</h3>
          </div>
          ${checkItem("Brand name in a non-official domain")}
          ${checkItem("Urgency and login pressure")}
          ${checkItem("Known phishing domain patterns")}
        </div>
        ${tabbar("Check")}
      </section>`,
  },
  {
    id: "message-check",
    title: "Message check input",
    render: () => `
      <section class="screen" style="overflow-y:auto;scrollbar-width:none;">
        ${topbar("Message check")}
        <div class="screen-title">
          <p class="eyebrow">Message check</p>
          <h1>Scan a message</h1>
          <p class="body">Works for SMS, chat, and email-style messages.</p>
        </div>
        <div class="input-scene-panel">
          <div class="input-scene-header">
            ${badge("chat", "", "lg")}
            <div>
              <h3>Message channel</h3>
              <p style="font-size:12px;color:var(--text-muted);">Select the source</p>
            </div>
          </div>
          <div class="segmented-5">
            <span class="segment-5 active">SMS</span>
            <span class="segment-5">WhatsApp</span>
            <span class="segment-5">E-mail</span>
            <span class="segment-5">Messenger</span>
            <span class="segment-5">Other</span>
          </div>
          <div class="text-field multiline">
            Uw rekening wordt vandaag geblokkeerd. Klik hier om uw gegevens te bevestigen: bit.ly/bank-verify
          </div>
          <div class="primary-button" style="margin-top:2px;">
            ${icon("shield", 16)}&nbsp; Analyse message
          </div>
        </div>
        <div class="what-we-check">
          <div class="what-we-check-head">
            ${badge("eye", "primary-soft", "md")}
            <h3>What we check</h3>
          </div>
          ${checkItem("Urgency and account threats")}
          ${checkItem("Payment or credential requests")}
          ${checkItem("Suspicious links inside the message")}
        </div>
        ${tabbar("Check")}
      </section>`,
  },
  {
    id: "number-check",
    title: "Number check input",
    render: () => `
      <section class="screen" style="overflow-y:auto;scrollbar-width:none;">
        ${topbar("Number check")}
        <div class="screen-title">
          <p class="eyebrow">Number check</p>
          <h1>Check a phone number</h1>
          <p class="body">Verify unknown callers against fraud databases — works for Belgium, Netherlands and Luxembourg.</p>
        </div>
        <div class="input-scene-panel">
          <div class="input-scene-header">
            ${badge("keypad", "", "lg")}
            <div>
              <h3>Unknown caller</h3>
              <p style="font-size:12px;color:var(--text-muted);">Enter the phone number below</p>
            </div>
          </div>
          <div class="text-field">+32 2 123 45 67</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <div class="ghost-btn">${icon("clipboard", 14)} Paste</div>
            <div class="ghost-btn" style="color:var(--text-muted);">Recent call</div>
          </div>
          <div class="primary-button" style="margin-top:4px;">
            ${icon("shield", 16)}&nbsp; Analyse number
          </div>
        </div>
        <div class="what-we-check">
          <div class="what-we-check-head">
            ${badge("eye", "primary-soft", "md")}
            <h3>What we check</h3>
          </div>
          ${checkItem("Reported as scam or spam by community")}
          ${checkItem("Linked to known phishing operations")}
          ${checkItem("Premium-rate or spoofed caller ID")}
        </div>
        ${tabbar("Check")}
      </section>`,
  },
  {
    id: "qr-check",
    title: "QR check input",
    render: () => `
      <section class="screen" style="overflow-y:auto;scrollbar-width:none;">
        ${topbar("QR check")}
        <div class="screen-title">
          <p class="eyebrow">QR check</p>
          <h1>Scan a QR code</h1>
          <p class="body">QR codes can hide phishing links. KlikNiet scans the destination before you open it.</p>
        </div>
        <div class="input-scene-panel">
          <div class="input-scene-header">
            ${badge("qr", "", "lg")}
            <div>
              <h3>QR code scanner</h3>
              <p style="font-size:12px;color:var(--text-muted);">Point camera at a QR code</p>
            </div>
          </div>
          <div style="border-radius:16px;background:var(--surface-soft);min-height:140px;display:grid;place-items:center;gap:8px;">
            ${icon("camera", 28)}
            <p style="font-size:12px;color:var(--text-muted);">Camera viewfinder</p>
          </div>
          <div class="primary-button" style="margin-top:4px;">
            ${icon("shield", 16)}&nbsp; Scan & analyse
          </div>
        </div>
        <div class="what-we-check">
          <div class="what-we-check-head">
            ${badge("eye", "primary-soft", "md")}
            <h3>What we check</h3>
          </div>
          ${checkItem("Hidden phishing URLs behind QR codes")}
          ${checkItem("Fake payment or login pages")}
          ${checkItem("Malicious redirect chains")}
        </div>
        ${tabbar("Check")}
      </section>`,
  },
  {
    id: "screenshot-check",
    title: "Screenshot check input",
    render: () => `
      <section class="screen" style="overflow-y:auto;scrollbar-width:none;">
        ${topbar("Screenshot check")}
        <div class="screen-title">
          <p class="eyebrow">Screenshot check</p>
          <h1>Inspect a screenshot</h1>
          <p class="body">Got a suspicious login screen? Upload a screenshot and KlikNiet checks for phishing patterns.</p>
        </div>
        <div class="input-scene-panel">
          <div class="input-scene-header">
            ${badge("camera", "", "lg")}
            <div>
              <h3>Screenshot of suspicious screen</h3>
              <p style="font-size:12px;color:var(--text-muted);">Upload or paste from clipboard</p>
            </div>
          </div>
          <div style="border-radius:16px;background:var(--surface-soft);min-height:100px;display:grid;place-items:center;gap:4px;border:2px dashed var(--border);">
            ${icon("camera", 24)}
            <p style="font-size:12px;color:var(--text-muted);">Tap to upload screenshot</p>
          </div>
          <div class="primary-button" style="margin-top:2px;">
            ${icon("shield", 16)}&nbsp; Analyse screenshot
          </div>
        </div>
        <div class="what-we-check">
          <div class="what-we-check-head">
            ${badge("eye", "primary-soft", "md")}
            <h3>What we check</h3>
          </div>
          ${checkItem("Fake bank or DigiD login screens")}
          ${checkItem("Brand spoofing in app interfaces")}
          ${checkItem("Suspicious URL bars and domain names")}
        </div>
        ${tabbar("Check")}
      </section>`,
  },
  {
    id: "email-header-check",
    title: "Email header check input",
    render: () => `
      <section class="screen" style="overflow-y:auto;scrollbar-width:none;">
        ${topbar("Email header")}
        <div class="screen-title">
          <p class="eyebrow">Email header check</p>
          <h1>Analyse email headers</h1>
          <p class="body">Paste raw email headers to check SPF, DKIM, DMARC and sender authentication.</p>
        </div>
        <div class="input-scene-panel">
          <div class="input-scene-header">
            ${badge("mail", "", "lg")}
            <div>
              <h3>Raw email headers</h3>
              <p style="font-size:12px;color:var(--text-muted);">Copy from original message</p>
            </div>
          </div>
          <div class="text-field multiline">
            Return-Path: support@ing-secure.eu<br>
            Received: from mail-suspicious.xyz<br>
            DKIM-Signature: none<br>
            SPF: softfail<br>
            DMARC: fail
          </div>
          <div class="primary-button" style="margin-top:2px;">
            ${icon("shield", 16)}&nbsp; Analyse headers
          </div>
        </div>
        <div class="what-we-check">
          <div class="what-we-check-head">
            ${badge("eye", "primary-soft", "md")}
            <h3>What we check</h3>
          </div>
          ${checkItem("SPF, DKIM and DMARC authentication")}
          ${checkItem("Sender domain spoofing")}
          ${checkItem("Reply-to and return-path mismatches")}
        </div>
        ${tabbar("Check")}
      </section>`,
  },
  {
    id: "profile",
    title: "Profile",
    render: () => `
      <section class="screen" style="overflow-y:auto;scrollbar-width:none;">
        ${topbar("Profile")}
        <div class="profile-hero">
          <div class="avatar-circle">KW</div>
          <div class="avatar-badge">
            ${icon("checkCircle", 14)} Beschermd
          </div>
          <h2 style="margin-top:6px;font-size:20px;">KlikNiet Waeter</h2>
        </div>

        <p class="profile-section-heading">Local protection</p>
        <div class="input-scene-panel">
          <div class="flag-row">
            ${badge("flag", "", "md")}
            <div class="flag-row-body">
              <h3>Country</h3>
              <p class="body" style="font-size:13px;">Alerts and reporting guidance.</p>
            </div>
          </div>
          <div class="segmented">
            <span class="segment active">Belgium</span>
            <span class="segment">Netherlands</span>
            <span class="segment">Luxembourg</span>
          </div>
        </div>

        <p class="profile-section-heading" style="margin-top:12px;">Account</p>
        <div style="display:grid;gap:7px;">
          <div class="input-panel">
            ${badge("person", "", "md")}
            <div class="input-panel-content">
              <div class="input-field-label">Name</div>
              <div class="input-field-value">KlikNiet Waeter</div>
            </div>
          </div>
          <div class="input-panel">
            ${badge("mail", "", "md")}
            <div class="input-panel-content">
              <div class="input-field-label">Email</div>
              <div class="input-field-value" style="color:var(--text-muted);">Add email address</div>
            </div>
          </div>
          <div class="input-panel">
            ${badge("phone", "", "md")}
            <div class="input-panel-content">
              <div class="input-field-label">Phone</div>
              <div class="input-field-value" style="color:var(--text-muted);">Add phone number</div>
            </div>
          </div>
        </div>

        <p class="profile-section-heading" style="margin-top:12px;">Version history</p>
        <div class="version-entry">
          <div style="display:flex;align-items:center;justify-content:space-between;">
            <div class="version-badge">v1.0.2</div>
            <span style="font-size:12px;color:var(--text-muted);">May 2025</span>
          </div>
          <div style="display:grid;gap:5px;margin-top:4px;">
            <div class="version-change">${badge("check", "success", "sm")} Benelux country alerts added</div>
            <div class="version-change">${badge("check", "success", "sm")} Version history and changelog</div>
            <div class="version-change">${badge("check", "success", "sm")} Profile screen redesign</div>
          </div>
        </div>

        <div style="text-align:center;padding:12px 0 4px;">
          <p style="font-size:11px;color:var(--text-muted);">KlikNiet v1.0.2 · Beta · A calm second opinion.</p>
        </div>
        ${tabbar("Profile")}
      </section>`,
  },
  {
    id: "belgium-alerts",
    title: "Belgium alerts",
    render: () => alertsScene("Belgium"),
  },
  {
    id: "netherlands-alerts",
    title: "Netherlands alerts",
    render: () => alertsScene("Netherlands"),
  },
  {
    id: "luxembourg-alerts",
    title: "Luxembourg alerts",
    render: () => alertsScene("Luxembourg"),
  },
  {
    id: "link-result",
    title: "Link scan result",
    render: () => `
      <section class="screen" style="overflow-y:auto;scrollbar-width:none;">
        ${topbar("Result")}
        <div class="result-hero">
          <div class="result-hero-top">
            ${badge("alertCircle", "danger", "xl")}
            <span class="risk-pill">High risk</span>
          </div>
          <div>
            <p class="risk-label">Link check</p>
            <h2>Strong warning signs found</h2>
            <p class="body" style="margin-top:4px;font-size:13px;">The domain resembles ING but does not match any official website. Do not log in.</p>
          </div>
        </div>
        ${resultSection("search", "primary-soft", "Why we think so", `
          ${resultRow("alertCircle", "danger", "Brand name in non-official domain", "ing-secure-login.eu")}
          ${resultRow("warning", "danger", "Login pressure and urgency language", "Detected in page content")}
          ${resultRow("flag", "caution", "Domain registered 3 days ago", "Very recently created")}
        `)}
        ${resultSection("list", "primary-soft", "Observed details", `
          ${detailRow("Domain", "ing-secure-login.eu", true)}
          ${detailRow("Registered", "3 days ago", true)}
          ${detailRow("Official ING domain", "ing.be / ing.nl")}
        `)}
        ${resultSection("shield", "primary-soft", "Best actions", `
          ${resultRow("xCircle", "danger", "Do not open this link", "Close the message or email")}
          ${resultRow("globe", "primary-soft", "Open official site yourself", "Type ing.be in your browser")}
          ${resultRow("flag", "caution", "Report to Safeonweb", "verdacht@safeonweb.be")}
        `)}
        <div class="ghost-buttons">
          <div class="ghost-btn">${icon("share", 14)} Share</div>
          <div class="ghost-btn">${icon("flag", 14)} Report</div>
          <div class="ghost-btn">${icon("refresh", 14)} Check another</div>
        </div>
        ${tabbar("Check")}
      </section>`,
  },
  {
    id: "message-result",
    title: "Message scan result",
    render: () => `
      <section class="screen" style="overflow-y:auto;scrollbar-width:none;">
        ${topbar("Result")}
        <div class="result-hero caution">
          <div class="result-hero-top">
            ${badge("warning", "caution", "xl")}
            <span class="risk-pill caution">Suspicious</span>
          </div>
          <div>
            <p class="risk-label">Message check · SMS</p>
            <h2>Pause before replying</h2>
            <p class="body" style="margin-top:4px;font-size:13px;">Urgency pressure and a shortened link detected. Verify via the official channel first.</p>
          </div>
        </div>
        ${resultSection("search", "primary-soft", "Why we think so", `
          ${resultRow("warning", "caution", "Urgency language detected", '"Vandaag geblokkeerd"')}
          ${resultRow("warning", "caution", "Account threat present", "Implies suspension")}
          ${resultRow("link", "caution", "Shortened link inside the message", "bit.ly redirect")}
        `)}
        ${resultSection("list", "primary-soft", "Observed details", `
          ${detailRow("Urgency score", "High", true)}
          ${detailRow("Link detected", "bit.ly/bank-verify", true)}
          ${detailRow("Credential request", "Yes", true)}
        `)}
        ${resultSection("shield", "primary-soft", "Best actions", `
          ${resultRow("xCircle", "danger", "Do not click the link", "Shortened links can lead anywhere")}
          ${resultRow("globe", "primary-soft", "Log in via the official app", "Never via a link in a message")}
          ${resultRow("phone", "caution", "Call your bank if in doubt", "Number on back of your card")}
        `)}
        <div class="ghost-buttons">
          <div class="ghost-btn">${icon("share", 14)} Share</div>
          <div class="ghost-btn">${icon("flag", 14)} Report</div>
          <div class="ghost-btn">${icon("refresh", 14)} Check another</div>
        </div>
        ${tabbar("Check")}
      </section>`,
  },
  {
    id: "number-result",
    title: "Number scan result",
    render: () => `
      <section class="screen" style="overflow-y:auto;scrollbar-width:none;">
        ${topbar("Result")}
        <div class="result-hero caution">
          <div class="result-hero-top">
            ${badge("warning", "caution", "xl")}
            <span class="risk-pill caution">Suspicious</span>
          </div>
          <div>
            <p class="risk-label">Number check</p>
            <h2>Reported by community</h2>
            <p class="body" style="margin-top:4px;font-size:13px;">This number has been reported multiple times for unsolicited calls. Let it go to voicemail.</p>
          </div>
        </div>
        ${resultSection("search", "primary-soft", "Why we think so", `
          ${resultRow("warning", "caution", "Flagged by fraud databases", "Tellows community reports")}
          ${resultRow("warning", "caution", "Caller pretends to be your bank", "Common phishing tactic")}
          ${resultRow("flag", "caution", "Premium-rate number detected", "Belgian prefix hijacked")}
        `)}
        ${resultSection("list", "primary-soft", "Observed details", `
          ${detailRow("Number", "+32 2 123 45 67", true)}
          ${detailRow("Reports", "12 complaints in 24h", true)}
          ${detailRow("Caller ID", "Spoofed — BNP Paribas Fortis")}
        `)}
        ${resultSection("shield", "primary-soft", "Best actions", `
          ${resultRow("xCircle", "danger", "Do not call back", "Let unknown numbers go to voicemail")}
          ${resultRow("globe", "primary-soft", "Call your bank directly", "Use number on your card")}
          ${resultRow("phone", "caution", "Block the number", "Report to your carrier")}
        `)}
        <div class="ghost-buttons">
          <div class="ghost-btn">${icon("share", 14)} Share</div>
          <div class="ghost-btn">${icon("flag", 14)} Report</div>
          <div class="ghost-btn">${icon("refresh", 14)} Check another</div>
        </div>
        ${tabbar("Check")}
      </section>`,
  },
  {
    id: "qr-result",
    title: "QR scan result",
    render: () => `
      <section class="screen" style="overflow-y:auto;scrollbar-width:none;">
        ${topbar("Result")}
        <div class="result-hero low">
          <div class="result-hero-top">
            ${badge("check", "success", "xl")}
            <span class="risk-pill" style="color:var(--success);background:var(--success-soft);">Low risk</span>
          </div>
          <div>
            <p class="risk-label">QR check</p>
            <h2>No threat detected</h2>
            <p class="body" style="margin-top:4px;font-size:13px;">The QR code points to a known safe domain. No redirection or spoofing detected.</p>
          </div>
        </div>
        ${resultSection("search", "primary-soft", "Why we think so", `
          ${resultRow("check", "success", "Destination is known safe domain", "Official website confirmed")}
          ${resultRow("check", "success", "No redirect chain detected", "Direct link to target")}
          ${resultRow("check", "success", "SSL certificate valid", "HTTPS with trusted issuer")}
        `)}
        ${resultSection("list", "primary-soft", "Observed details", `
          ${detailRow("URL", "https://www.belgium.be")}
          ${detailRow("Domain age", "Registered 1996")}
          ${detailRow("Scan time", "Just now")}
        `)}
        ${resultSection("shield", "primary-soft", "Best actions", `
          ${resultRow("check", "success", "Safe to open", "Verified official government domain")}
          ${resultRow("globe", "primary-soft", "Always verify in browser", "Type URLs directly when in doubt")}
        `)}
        <div class="ghost-buttons">
          <div class="ghost-btn">${icon("share", 14)} Share</div>
          <div class="ghost-btn">${icon("refresh", 14)} Check another</div>
        </div>
        ${tabbar("Check")}
      </section>`,
  },
  {
    id: "screenshot-result",
    title: "Screenshot scan result",
    render: () => `
      <section class="screen" style="overflow-y:auto;scrollbar-width:none;">
        ${topbar("Result")}
        <div class="result-hero">
          <div class="result-hero-top">
            ${badge("alertCircle", "danger", "xl")}
            <span class="risk-pill">High risk</span>
          </div>
          <div>
            <p class="risk-label">Screenshot check</p>
            <h2>Fake login page detected</h2>
            <p class="body" style="margin-top:4px;font-size:13px;">This screenshot shows a login page impersonating itsme. The domain and branding are fake.</p>
          </div>
        </div>
        ${resultSection("search", "primary-soft", "Why we think so", `
          ${resultRow("alertCircle", "danger", "Brand impersonation detected", "Fake itsme login screen")}
          ${resultRow("warning", "danger", "Login URL does not match official", "itsme-login.eu vs itsme.be")}
          ${resultRow("flag", "caution", "Recent domain registration", "3 days ago")}
        `)}
        ${resultSection("list", "primary-soft", "Observed details", `
          ${detailRow("Brand", "itsme", true)}
          ${detailRow("URL in screenshot", "itsme-login.eu", true)}
          ${detailRow("Official domain", "itsme.be")}
        `)}
        ${resultSection("shield", "primary-soft", "Best actions", `
          ${resultRow("xCircle", "danger", "Do not enter credentials", "Close this page immediately")}
          ${resultRow("globe", "primary-soft", "Open the official app", "Itsme never asks login via browser")}
          ${resultRow("flag", "caution", "Report to Safeonweb", "verdacht@safeonweb.be")}
        `)}
        <div class="ghost-buttons">
          <div class="ghost-btn">${icon("share", 14)} Share</div>
          <div class="ghost-btn">${icon("flag", 14)} Report</div>
          <div class="ghost-btn">${icon("refresh", 14)} Check another</div>
        </div>
        ${tabbar("Check")}
      </section>`,
  },
  {
    id: "email-header-result",
    title: "Email header scan result",
    render: () => `
      <section class="screen" style="overflow-y:auto;scrollbar-width:none;">
        ${topbar("Result")}
        <div class="result-hero">
          <div class="result-hero-top">
            ${badge("alertCircle", "danger", "xl")}
            <span class="risk-pill">High risk</span>
          </div>
          <div>
            <p class="risk-label">Email header check</p>
            <h2>Authentication failures</h2>
            <p class="body" style="margin-top:4px;font-size:13px;">SPF fails, DKIM missing, and DMARC rejects this email. The sender is not who they claim to be.</p>
          </div>
        </div>
        ${resultSection("search", "primary-soft", "Why we think so", `
          ${resultRow("alertCircle", "danger", "SPF check failed", "server not authorized to send for this domain")}
          ${resultRow("warning", "danger", "DKIM signature missing", "Email integrity cannot be verified")}
          ${resultRow("xCircle", "danger", "DMARC policy: reject", "Domain owner blocks unauthenticated mail")}
        `)}
        ${resultSection("list", "primary-soft", "Observed details", `
          ${detailRow("From", "support@ing-secure.eu", true)}
          ${detailRow("Reply-To", "phishing@mail-suspicious.xyz", true)}
          ${detailRow("SPF", "Softfail", true)}
          ${detailRow("DKIM", "None", true)}
          ${detailRow("DMARC", "Fail", true)}
        `)}
        ${resultSection("shield", "primary-soft", "Best actions", `
          ${resultRow("xCircle", "danger", "Do not reply or click links", "Delete this email immediately")}
          ${resultRow("globe", "primary-soft", "Verify via official channel", "Log in directly, never via email link")}
          ${resultRow("flag", "caution", "Forward to suspicious@safeonweb.be", "Help protect others")}
        `)}
        <div class="ghost-buttons">
          <div class="ghost-btn">${icon("share", 14)} Share</div>
          <div class="ghost-btn">${icon("flag", 14)} Report</div>
          <div class="ghost-btn">${icon("refresh", 14)} Check another</div>
        </div>
        ${tabbar("Check")}
      </section>`,
  },
  {
    id: "privacy",
    title: "Privacy / local-first",
    render: () => `
      <section class="screen" style="overflow-y:auto;scrollbar-width:none;">
        ${topbar("Privacy")}
        <div class="app-hero compact">
          <img class="hero-mark" src="${iconPath}" alt="" />
          <p class="eyebrow">Privacy-first beta</p>
          <h1>No GPS. No account. Your history stays on your device.</h1>
          <div class="safe-line">
            ${badge("check", "success", "sm")}
            <span>You choose the country yourself</span>
          </div>
        </div>
        <div class="privacy-list">
          <article class="privacy-card">
            <h3>Country choice, not location</h3>
            <p class="body">Belgium, Netherlands or Luxembourg drives local guidance — no GPS permission needed.</p>
          </article>
          <article class="privacy-card">
            <h3>Private by default</h3>
            <p class="body">Scan history stays on the device unless you choose to share or report.</p>
          </article>
          <article class="privacy-card">
            <h3>Cautious guidance</h3>
            <p class="body">Low risk never means guaranteed safe. When in doubt, verify directly.</p>
          </article>
        </div>
        ${tabbar("Profile")}
      </section>`,
  },
  {
    id: "emergency",
    title: "Emergency guidance",
    render: () => `
      <section class="screen" style="overflow-y:auto;scrollbar-width:none;">
        ${topbar("Help now")}
        <div class="screen-header">
          <p class="eyebrow">Emergency</p>
          <h1 style="font-size:24px;line-height:1.1;">Emergency assistance</h1>
          <p class="body" style="font-size:13px;">If money or credentials may be involved, act now through official channels only.</p>
        </div>
        <p class="profile-section-heading">Safety checklist</p>
        <div class="checklist-steps">
          <div class="checklist-step">
            <div class="step-number">1</div>
            <div><h3>Stop all contact</h3><p class="body" style="font-size:13px;">Do not reply and do not call back unknown numbers.</p></div>
          </div>
          <div class="checklist-step">
            <div class="step-number">2</div>
            <div><h3>Contact your bank immediately</h3><p class="body" style="font-size:13px;">Use the number on your card — not a number from the message.</p></div>
          </div>
          <div class="checklist-step">
            <div class="step-number">3</div>
            <div><h3>Change compromised passwords</h3><p class="body" style="font-size:13px;">If you entered credentials, change them now on a trusted device.</p></div>
          </div>
          <div class="checklist-step">
            <div class="step-number">4</div>
            <div><h3>Report to authorities</h3><p class="body" style="font-size:13px;">File a report with your local cyber reporting centre and police.</p></div>
          </div>
        </div>
        <p class="profile-section-heading" style="margin-top:12px;">Official resources</p>
        <div class="action-buttons">
          <div class="action-btn">${icon("globe", 16)} Safeonweb.be (Belgium)</div>
          <div class="action-btn">${icon("globe", 16)} Fraudehelpdesk.nl (Netherlands)</div>
          <div class="action-btn">${icon("globe", 16)} BEE SECURE / GOVCERT.LU (Luxembourg)</div>
          <div class="action-btn danger">${icon("phone", 16)} Emergency: 112</div>
        </div>
        <div class="safety-tips" style="margin-bottom:4px;">
          <div class="safety-cell">
            ${badge("shield", "primary-soft", "md")}
            <div><h3 style="font-size:14px;">Use safe channels</h3><p class="body" style="font-size:13px;">Only use contacts you already know — not from the suspicious message.</p></div>
          </div>
          <div class="safety-cell">
            ${badge("bell", "primary-soft", "md")}
            <div><h3 style="font-size:14px;">Verify first</h3><p class="body" style="font-size:13px;">When in doubt, hang up and call the official number directly.</p></div>
          </div>
        </div>
        ${tabbar("Help")}
      </section>`,
  },
  {
    id: "closing",
    title: "Closing",
    render: () => `
      <section class="screen" style="overflow-y:auto;scrollbar-width:none;">
        ${topbar()}
        <div class="app-hero" style="min-height:220px;display:grid;align-content:center;">
          <img class="hero-mark" src="${iconPath}" alt="" />
          <p class="eyebrow">KlikNiet beta</p>
          <h1>Download and stay safer.</h1>
          <div class="safe-line">
            ${badge("check", "success", "sm")}
            <span>A calm second opinion before you click, scan, reply or pay.</span>
          </div>
        </div>
        <div class="cards-stack" style="display:grid;gap:10px;">
          <div class="card" style="padding:16px 20px;display:flex;align-items:center;gap:12px;">
            ${badge("checkCircle", "success", "md")}
            <div>
              <h3 style="font-size:16px;">Six scan tools built in</h3>
              <p class="body" style="font-size:12px;">Link, number, message, QR, screenshot and email header checks.</p>
            </div>
          </div>
          <div class="card" style="padding:16px 20px;display:flex;align-items:center;gap:12px;">
            ${badge("checkCircle", "success", "md")}
            <div>
              <h3 style="font-size:16px;">Benelux fraud alerts</h3>
              <p class="body" style="font-size:12px;">Official warnings from Safeonweb, Fraudehelpdesk and GOVCERT.LU.</p>
            </div>
          </div>
          <div class="card" style="padding:16px 20px;display:flex;align-items:center;gap:12px;">
            ${badge("checkCircle", "success", "md")}
            <div>
              <h3 style="font-size:16px;">Private by design</h3>
              <p class="body" style="font-size:12px;">No GPS. No account. Scan history stays on your device.</p>
            </div>
          </div>
          <div class="card" style="padding:16px 20px;display:flex;align-items:center;gap:12px;">
            ${badge("checkCircle", "success", "md")}
            <div>
              <h3 style="font-size:16px;">Emergency guidance</h3>
              <p class="body" style="font-size:12px;">Step-by-step help if you think money or credentials are at risk.</p>
            </div>
          </div>
        </div>
        <div class="primary-button" style="margin-top:4px;">
          ${icon("globe", 16)}&nbsp; Available for Beta testing
        </div>
        <div style="text-align:center;padding:6px 0;">
          <p style="font-size:11px;color:var(--text-muted);">Belgium · Netherlands · Luxembourg · Anonymous & local-first</p>
        </div>
        <div class="bottom-spacer"></div>
        ${tabbar("Home")}
      </section>`,
  },
];

// ── Runtime ──────────────────────────────────────────────────────────────────
let sceneIndex = sceneIndexFromUrl();
let autoTimer = null;
let onboardingTimer = null;

const screenEl   = document.querySelector("#phone-screen");
const sceneList  = document.querySelector("#scene-list");
const prevButton = document.querySelector("#prev-scene");
const nextButton = document.querySelector("#next-scene");
const autoButton = document.querySelector("#toggle-auto");

function render() {
  const scene = scenes[sceneIndex];
  screenEl.innerHTML = scene.render();
  [...sceneList.children].forEach((b, i) => b.classList.toggle("active", i === sceneIndex));
  updateUrl();

  if (onboardingTimer) { clearInterval(onboardingTimer); onboardingTimer = null; }
  if (scenes[sceneIndex].id === "onboarding") {
    let dotIndex = 0;
    const dots = () => screenEl.querySelectorAll(".onboarding-dot");
    onboardingTimer = setInterval(() => {
      const d = dots();
      if (!d.length) return;
      d.forEach((dot) => dot.classList.remove("active"));
      d[dotIndex % d.length].classList.add("active");
      dotIndex++;
    }, 2200);
  }
}

function renderSceneButtons() {
  sceneList.innerHTML = scenes.map((s, i) =>
    `<button type="button" class="scene-chip" data-scene="${i}">${String(i + 1).padStart(2, "0")} ${s.title}</button>`
  ).join("");
  sceneList.addEventListener("click", e => {
    const b = e.target.closest("[data-scene]");
    if (b) { sceneIndex = Number(b.dataset.scene); render(); }
  });
}

function sceneIndexFromUrl() {
  const id = new URLSearchParams(window.location.search).get("scene");
  const i = scenes.findIndex(s => s.id === id);
  return i >= 0 ? i : 0;
}

function updateUrl() {
  const u = new URL(window.location.href);
  u.searchParams.set("scene", scenes[sceneIndex].id);
  window.history.replaceState(null, "", u);
}

function step(d) {
  sceneIndex = (sceneIndex + d + scenes.length) % scenes.length;
  render();
}

function toggleAuto() {
  if (autoTimer) {
    clearInterval(autoTimer); autoTimer = null;
    autoButton.classList.remove("primary"); autoButton.textContent = "Auto";
    return;
  }
  autoButton.classList.add("primary"); autoButton.textContent = "Stop";
  autoTimer = setInterval(() => step(1), 3600);
}

prevButton.addEventListener("click", () => step(-1));
nextButton.addEventListener("click", () => step(1));
autoButton.addEventListener("click", toggleAuto);
window.addEventListener("keydown", e => {
  if (e.key === "ArrowRight") step(1);
  if (e.key === "ArrowLeft")  step(-1);
  if (e.key === " ")          toggleAuto();
});

// ── Theme toggle ──────────────────────────────────────────────────────────────
const themeButton = document.querySelector("#toggle-theme");

function applyTheme(dark) {
  if (dark) {
    document.documentElement.setAttribute("data-theme", "dark");
    themeButton.textContent = "Light";
  } else {
    document.documentElement.removeAttribute("data-theme");
    themeButton.textContent = "Dark";
  }
}

function loadTheme() {
  const stored = localStorage.getItem("klikniet-demo-theme");
  if (stored) {
    applyTheme(stored === "dark");
  }
}

function toggleTheme() {
  const isDark = document.documentElement.hasAttribute("data-theme");
  const next = !isDark;
  localStorage.setItem("klikniet-demo-theme", next ? "dark" : "light");
  applyTheme(next);
}

themeButton.addEventListener("click", toggleTheme);

loadTheme();

renderSceneButtons();
render();
