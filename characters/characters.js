// Lost characters
// c: character, n: name, alt: Windows Alt code, mac: Mac (US) shortcut,
// html: HTML entity, k: extra search keywords, show: label for invisible chars
const CATEGORIES = [
  {
    id: "code",
    name: "Programming",
    icon: "💻",
    chars: [
      { c: "\\", n: "Backslash", alt: "92", html: "&bsol;", k: "inverted slash barra invertida" },
      { c: "~", n: "Tilde", alt: "126", html: "&tilde;", k: "curve virgulilla" },
      { c: "@", n: "At sign", alt: "64", html: "&commat;", k: "arroba email" },
      { c: "`", n: "Backtick", alt: "96", html: "&grave;", k: "grave inverted accent acento" },
      { c: "|", n: "Pipe", alt: "124", html: "&vert;", k: "vertical bar barra" },
      { c: "^", n: "Caret", alt: "94", html: "&Hat;", k: "circumflex hat" },
      { c: "{", n: "Left brace", alt: "123", html: "&lbrace;", k: "curly bracket llave" },
      { c: "}", n: "Right brace", alt: "125", html: "&rbrace;", k: "curly bracket llave" },
      { c: "[", n: "Left bracket", alt: "91", html: "&lbrack;", k: "square corchete" },
      { c: "]", n: "Right bracket", alt: "93", html: "&rbrack;", k: "square corchete" },
      { c: "<", n: "Less than", alt: "60", html: "&lt;", k: "angle menor" },
      { c: ">", n: "Greater than", alt: "62", html: "&gt;", k: "angle mayor" },
      { c: "#", n: "Hash", alt: "35", html: "&num;", k: "number sign pound almohadilla numeral" },
      { c: "&", n: "Ampersand", alt: "38", html: "&amp;", k: "and" },
      { c: "_", n: "Underscore", alt: "95", html: "&lowbar;", k: "guion bajo low line" },
      { c: "¬", n: "Not sign", alt: "0172", mac: "⌥ L", html: "&not;", k: "negation" },
      { c: "¦", n: "Broken bar", alt: "0166", html: "&brvbar;", k: "pipe" },
    ],
  },
  {
    id: "spanish",
    name: "Spanish & accents",
    icon: "🌎", // flag emojis don't render on Windows
    chars: [
      { c: "ñ", n: "n tilde", alt: "164", mac: "⌥ N, N", html: "&ntilde;", k: "eñe enye spanish" },
      { c: "Ñ", n: "N tilde", alt: "165", mac: "⌥ N, ⇧ N", html: "&Ntilde;", k: "eñe enye spanish" },
      { c: "¿", n: "Inverted question", alt: "168", mac: "⌥ ⇧ ?", html: "&iquest;", k: "pregunta interrogacion" },
      { c: "¡", n: "Inverted exclamation", alt: "173", mac: "⌥ 1", html: "&iexcl;", k: "exclamacion" },
      { c: "á", n: "a acute", alt: "160", mac: "⌥ E, A", html: "&aacute;", k: "tilde acento" },
      { c: "é", n: "e acute", alt: "130", mac: "⌥ E, E", html: "&eacute;", k: "tilde acento" },
      { c: "í", n: "i acute", alt: "161", mac: "⌥ E, I", html: "&iacute;", k: "tilde acento" },
      { c: "ó", n: "o acute", alt: "162", mac: "⌥ E, O", html: "&oacute;", k: "tilde acento" },
      { c: "ú", n: "u acute", alt: "163", mac: "⌥ E, U", html: "&uacute;", k: "tilde acento" },
      { c: "ü", n: "u diaeresis", alt: "129", mac: "⌥ U, U", html: "&uuml;", k: "dieresis umlaut pinguino" },
      { c: "ç", n: "c cedilla", alt: "135", mac: "⌥ C", html: "&ccedil;", k: "cedilla" },
      { c: "º", n: "Ordinal (masc.)", alt: "0186", mac: "⌥ 0", html: "&ordm;", k: "primero numero" },
      { c: "ª", n: "Ordinal (fem.)", alt: "0170", mac: "⌥ 9", html: "&ordf;", k: "primera" },
    ],
  },
  {
    id: "typo",
    name: "Typography",
    icon: "✒️",
    chars: [
      { c: "—", n: "Em dash", alt: "0151", mac: "⌥ ⇧ -", html: "&mdash;", k: "raya long dash guion largo" },
      { c: "–", n: "En dash", alt: "0150", mac: "⌥ -", html: "&ndash;", k: "range dash guion medio" },
      { c: "…", n: "Ellipsis", alt: "0133", mac: "⌥ ;", html: "&hellip;", k: "three dots puntos suspensivos" },
      { c: "«", n: "Left guillemet", alt: "174", mac: "⌥ \\", html: "&laquo;", k: "comillas angulares quotes" },
      { c: "»", n: "Right guillemet", alt: "175", mac: "⌥ ⇧ \\", html: "&raquo;", k: "comillas angulares quotes" },
      { c: "“", n: "Left double quote", alt: "0147", mac: "⌥ [", html: "&ldquo;", k: "smart curly comillas" },
      { c: "”", n: "Right double quote", alt: "0148", mac: "⌥ ⇧ [", html: "&rdquo;", k: "smart curly comillas" },
      { c: "‘", n: "Left single quote", alt: "0145", mac: "⌥ ]", html: "&lsquo;", k: "smart curly apostrophe" },
      { c: "’", n: "Right single quote", alt: "0146", mac: "⌥ ⇧ ]", html: "&rsquo;", k: "smart curly apostrophe" },
      { c: "•", n: "Bullet", alt: "0149", mac: "⌥ 8", html: "&bull;", k: "dot punto lista" },
      { c: "·", n: "Middle dot", alt: "0183", mac: "⌥ ⇧ 9", html: "&middot;", k: "interpunct punto medio" },
      { c: "°", n: "Degree", alt: "0176", mac: "⌥ ⇧ 8", html: "&deg;", k: "grados temperature" },
      { c: "′", n: "Prime", html: "&prime;", k: "minutes feet minutos" },
      { c: "″", n: "Double prime", html: "&Prime;", k: "seconds inches segundos" },
      { c: "§", n: "Section", alt: "0167", mac: "⌥ 6", html: "&sect;", k: "paragraph legal" },
      { c: "¶", n: "Pilcrow", alt: "0182", mac: "⌥ 7", html: "&para;", k: "paragraph parrafo" },
      { c: "†", n: "Dagger", alt: "0134", mac: "⌥ T", html: "&dagger;", k: "obelisk cruz" },
      { c: "‡", n: "Double dagger", alt: "0135", html: "&Dagger;", k: "cruz" },
    ],
  },
  {
    id: "math",
    name: "Math",
    icon: "➗",
    chars: [
      { c: "±", n: "Plus-minus", alt: "0177", mac: "⌥ ⇧ =", html: "&plusmn;", k: "mas menos" },
      { c: "×", n: "Multiply", alt: "0215", html: "&times;", k: "times por" },
      { c: "÷", n: "Divide", alt: "0247", mac: "⌥ /", html: "&divide;", k: "entre division" },
      { c: "≠", n: "Not equal", mac: "⌥ =", html: "&ne;", k: "distinto diferente" },
      { c: "≈", n: "Almost equal", mac: "⌥ X", html: "&asymp;", k: "approximately aproximado" },
      { c: "≤", n: "Less or equal", mac: "⌥ ,", html: "&le;", k: "menor igual" },
      { c: "≥", n: "Greater or equal", mac: "⌥ .", html: "&ge;", k: "mayor igual" },
      { c: "∞", n: "Infinity", mac: "⌥ 5", html: "&infin;", k: "infinito" },
      { c: "√", n: "Square root", mac: "⌥ V", html: "&radic;", k: "raiz" },
      { c: "π", n: "Pi", mac: "⌥ P", html: "&pi;", k: "greek" },
      { c: "∑", n: "Sum", mac: "⌥ W", html: "&sum;", k: "sigma suma" },
      { c: "∆", n: "Delta", mac: "⌥ J", html: "&#8710;", k: "increment change triangle" },
      { c: "µ", n: "Micro", alt: "0181", mac: "⌥ M", html: "&micro;", k: "mu greek" },
      { c: "²", n: "Squared", alt: "0178", html: "&sup2;", k: "superscript two cuadrado" },
      { c: "³", n: "Cubed", alt: "0179", html: "&sup3;", k: "superscript three cubo" },
      { c: "½", n: "One half", alt: "0189", html: "&frac12;", k: "fraction medio" },
      { c: "¼", n: "One quarter", alt: "0188", html: "&frac14;", k: "fraction cuarto" },
      { c: "¾", n: "Three quarters", alt: "0190", html: "&frac34;", k: "fraction" },
      { c: "‰", n: "Per mille", alt: "0137", mac: "⌥ ⇧ R", html: "&permil;", k: "per thousand por mil" },
      { c: "∅", n: "Empty set", html: "&empty;", k: "null vacio" },
      { c: "∈", n: "Element of", html: "&isin;", k: "belongs pertenece" },
      { c: "∀", n: "For all", html: "&forall;", k: "para todo" },
      { c: "∃", n: "There exists", html: "&exist;", k: "existe" },
    ],
  },
  {
    id: "money",
    name: "Currency",
    icon: "💰",
    chars: [
      { c: "€", n: "Euro", alt: "0128", mac: "⌥ ⇧ 2", html: "&euro;", k: "money currency" },
      { c: "£", n: "Pound", alt: "0163", mac: "⌥ 3", html: "&pound;", k: "sterling libra" },
      { c: "¥", n: "Yen / Yuan", alt: "0165", mac: "⌥ Y", html: "&yen;", k: "japan china" },
      { c: "¢", n: "Cent", alt: "0162", mac: "⌥ 4", html: "&cent;", k: "centavo" },
      { c: "₿", n: "Bitcoin", html: "&#8383;", k: "crypto btc" },
      { c: "₹", n: "Rupee", html: "&#8377;", k: "india" },
      { c: "₩", n: "Won", html: "&#8361;", k: "korea" },
      { c: "₽", n: "Ruble", html: "&#8381;", k: "russia" },
      { c: "₱", n: "Peso (PHP)", html: "&#8369;", k: "philippines" },
      { c: "¤", n: "Generic currency", alt: "0164", html: "&curren;", k: "money" },
    ],
  },
  {
    id: "arrows",
    name: "Arrows & keys",
    icon: "➡️",
    chars: [
      { c: "→", n: "Right arrow", html: "&rarr;", k: "flecha derecha" },
      { c: "←", n: "Left arrow", html: "&larr;", k: "flecha izquierda" },
      { c: "↑", n: "Up arrow", html: "&uarr;", k: "flecha arriba" },
      { c: "↓", n: "Down arrow", html: "&darr;", k: "flecha abajo" },
      { c: "↔", n: "Left-right arrow", html: "&harr;", k: "flecha" },
      { c: "⇒", n: "Implies", html: "&rArr;", k: "double arrow implica" },
      { c: "⇔", n: "If and only if", html: "&hArr;", k: "double arrow equivalent" },
      { c: "↵", n: "Return", html: "&crarr;", k: "enter carriage" },
      { c: "⌘", n: "Command", html: "&#8984;", k: "mac cmd" },
      { c: "⌥", n: "Option", html: "&#8997;", k: "mac alt" },
      { c: "⇧", n: "Shift", html: "&#8679;", k: "mac mayus" },
      { c: "⌃", n: "Control", html: "&#8963;", k: "mac ctrl" },
      { c: "⌫", n: "Delete", html: "&#9003;", k: "backspace borrar" },
      { c: "⏎", n: "Enter", html: "&#9166;", k: "return" },
    ],
  },
  {
    id: "symbols",
    name: "Symbols",
    icon: "✨",
    chars: [
      { c: "©", n: "Copyright", alt: "0169", mac: "⌥ G", html: "&copy;", k: "derechos" },
      { c: "®", n: "Registered", alt: "0174", mac: "⌥ R", html: "&reg;", k: "trademark marca" },
      { c: "™", n: "Trademark", alt: "0153", mac: "⌥ 2", html: "&trade;", k: "marca" },
      { c: "№", n: "Numero", html: "&numero;", k: "number numero" },
      { c: "℃", n: "Celsius", html: "&#8451;", k: "degrees temperature" },
      { c: "✓", n: "Check", html: "&check;", k: "tick ok yes" },
      { c: "✗", n: "Cross", html: "&cross;", k: "x no wrong" },
      { c: "★", n: "Black star", html: "&starf;", k: "estrella rating" },
      { c: "☆", n: "White star", html: "&star;", k: "estrella rating" },
      { c: "♥", n: "Heart", html: "&hearts;", k: "love corazon" },
      { c: "♪", n: "Music note", html: "&#9834;", k: "nota musica" },
      { c: "☺", n: "Smiley", alt: "1", html: "&#9786;", k: "face cara" },
      { c: "♀", n: "Female", alt: "12", html: "&female;", k: "venus mujer" },
      { c: "♂", n: "Male", alt: "11", html: "&male;", k: "mars hombre" },
      { c: "∴", n: "Therefore", html: "&there4;", k: "por lo tanto" },
      { c: "¯\\_(ツ)_/¯", n: "Shrug", html: "", k: "kaomoji meh dunno" },
    ],
  },
  {
    id: "invisible",
    name: "Invisible",
    icon: "👻",
    chars: [
      { c: " ", n: "Non-breaking space", show: "NBSP", alt: "0160", mac: "⌥ Space", html: "&nbsp;", k: "espacio duro" },
      { c: "​", n: "Zero-width space", show: "ZWSP", html: "&#8203;", k: "invisible empty" },
      { c: " ", n: "Em space", show: "EM", html: "&emsp;", k: "wide espacio" },
      { c: " ", n: "Thin space", show: "THIN", html: "&thinsp;", k: "espacio fino" },
      { c: "­", n: "Soft hyphen", show: "SHY", alt: "0173", html: "&shy;", k: "guion invisible" },
      { c: "ㅤ", n: "Hangul filler", show: "BLANK", html: "&#12644;", k: "empty name invisible nick" },
    ],
  },
];

const RECENT_KEY = "characters-recent";
const MAX_RECENT = 10;

const main = document.getElementById("main");
const search = document.getElementById("search");
const empty = document.getElementById("empty");
const toast = document.getElementById("toast");

let activeCategory = "all";
let recent = [];
try {
  recent = JSON.parse(localStorage.getItem(RECENT_KEY)) || [];
} catch (e) {}

const allChars = CATEGORIES.flatMap((cat) => cat.chars.map((ch) => ({ ...ch, cat: cat.id })));

/* ---- Copy ---- */
const copyText = async (text) => {
  try {
    await navigator.clipboard.writeText(text);
  } catch (e) {
    // fallback for pages without clipboard permission
    const ta = document.createElement("textarea");
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    ta.remove();
  }
};

let toastTimer;
const showToast = (html) => {
  toast.innerHTML = html;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 1400);
};

const copyChar = (ch, card) => {
  copyText(ch.c);
  showToast(`<b>${ch.show || escapeHtml(ch.c)}</b> copied!`);
  if (card) {
    card.classList.remove("copied");
    void card.offsetWidth;
    card.classList.add("copied");
  }
  recent = [ch.c, ...recent.filter((c) => c !== ch.c)].slice(0, MAX_RECENT);
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(recent));
  } catch (e) {}
  renderRecent();
};

const escapeHtml = (s) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/* ---- Render ---- */
const makeCard = (ch) => {
  const card = document.createElement("button");
  card.className = "card" + (ch.show ? " invisible" : "") + (ch.c.length > 3 ? " wide" : "");
  card.title = "Click to copy " + ch.n;

  const hints = [];
  if (ch.alt) hints.push(`<span class="hint"><b>Alt</b> ${ch.alt}</span>`);
  if (ch.mac) hints.push(`<span class="hint">${ch.mac}</span>`);
  if (ch.html) hints.push(`<span class="hint code">${escapeHtml(ch.html)}</span>`);

  card.innerHTML = `
    <span class="glyph">${ch.show ? `<span class="ghost">${ch.show}</span>` : escapeHtml(ch.c)}</span>
    <span class="name">${ch.n}</span>
    <span class="hints">${hints.join("")}</span>`;
  card.onclick = () => copyChar(ch, card);
  return card;
};

const matches = (ch, q) =>
  !q ||
  ch.c.toLowerCase() === q ||
  ch.n.toLowerCase().includes(q) ||
  (ch.k || "").toLowerCase().includes(q) ||
  (ch.html || "").toLowerCase().includes(q);

const render = () => {
  const q = search.value.trim().toLowerCase();
  main.innerHTML = "";
  let shown = 0;

  CATEGORIES.forEach((cat) => {
    if (activeCategory !== "all" && activeCategory !== cat.id) return;
    const list = cat.chars.filter((ch) => matches(ch, q));
    if (!list.length) return;
    shown += list.length;

    const section = document.createElement("section");
    section.className = "group";
    section.innerHTML = `<h2>${cat.icon} ${cat.name} <small>${list.length}</small></h2>`;
    const grid = document.createElement("div");
    grid.className = "grid";
    list.forEach((ch) => grid.appendChild(makeCard(ch)));
    section.appendChild(grid);
    main.appendChild(section);
  });

  empty.classList.toggle("hidden", shown > 0);
};

const renderCategories = () => {
  const box = document.getElementById("categories");
  const all = [{ id: "all", name: "All", icon: "🌐" }, ...CATEGORIES];
  box.innerHTML = "";
  all.forEach((cat) => {
    const b = document.createElement("button");
    b.className = "chip" + (cat.id === activeCategory ? " active" : "");
    b.innerHTML = `${cat.icon} ${cat.name}`;
    b.onclick = () => {
      activeCategory = cat.id;
      renderCategories();
      render();
    };
    box.appendChild(b);
  });
};

const renderRecent = () => {
  const wrap = document.getElementById("recent-wrap");
  const box = document.getElementById("recent");
  box.innerHTML = "";
  recent.forEach((c) => {
    const ch = allChars.find((x) => x.c === c);
    if (!ch) return;
    const b = document.createElement("button");
    b.className = "recent-chip";
    b.title = ch.n;
    b.innerHTML = ch.show ? `<small>${ch.show}</small>` : escapeHtml(ch.c);
    b.onclick = () => copyChar(ch);
    box.appendChild(b);
  });
  wrap.classList.toggle("hidden", recent.length === 0);
};

/* ---- Input ---- */
search.addEventListener("input", render);

window.addEventListener("keydown", (e) => {
  if (e.key === "/" && document.activeElement !== search) {
    e.preventDefault();
    search.focus();
  }
  if (e.key === "Escape") {
    search.value = "";
    render();
    search.blur();
  }
});

/* ---- Start ---- */
renderCategories();
renderRecent();
render();
