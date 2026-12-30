// Main hub: list of every app, rendered as cards.
// To add an app, add an entry here (ref is relative to index.html).
const apps = [
  {
    name: "Carmod",
    ref: "carmod/carmod.html",
    text: "Pick a JDM or muscle car and change everything on it, in 3D",
    icon: "🏎️",
    color: "#e5383b",
    tag: "tool",
    isNew: true,
  },
  {
    name: "Sheet Helper",
    ref: "sheethelper/sheethelper.html",
    text: "Open piano sheet music and follow it in time with a moving cursor",
    icon: "🎹",
    color: "#ff6f91",
    tag: "tool",
    isNew: true,
  },
  {
    name: "Sitpatch",
    ref: "sitpatch/sitpatch.html",
    text: "Sketch an aerial map of your place: drag, resize and name each spot",
    icon: "🗺️",
    color: "#4fc38a",
    tag: "tool",
    isNew: true,
  },
  {
    name: "Egg me",
    ref: "eggme/eggme.html",
    text: "Crack the giant egg and collect what hatches",
    icon: "🥚",
    color: "#ffb347",
    tag: "game",
  },
  {
    name: "AD game",
    ref: "adgame/adgame.html",
    text: "Eat the smaller fish, dodge the bigger ones",
    icon: "🐊",
    color: "#3ddc84",
    tag: "game",
  },
  {
    name: "Befriend them",
    ref: "befriendthem/befriendthem.html",
    text: "Feed the pets until they become your friends",
    icon: "🐄",
    color: "#7fc46a",
    tag: "game",
  },
  {
    name: "Just a clicker",
    ref: "clickme/clickme.html",
    text: "Simplistic exponential clicker",
    icon: "🐻",
    color: "#1d88df",
    tag: "game",
  },
  {
    name: "Allium Chinese",
    ref: "allium/allium.html",
    text: "You are just an onion",
    icon: "🧅",
    color: "#c58cff",
    tag: "game",
  },
  {
    name: "Lost characters",
    ref: "characters/characters.html",
    text: "Those special characters you don't know how to input",
    icon: "⌨️",
    color: "#5ec8f2",
    tag: "tool",
  },
  {
    name: "Shrimp",
    ref: "shrimp/shrimp.html",
    text: "¿Are you a shrimp?",
    icon: "🦐",
    color: "#ff6a3d",
    tag: "silly",
  },
];

const tagLabels = { game: "Game", tool: "Tool", silly: "Silly" };

// Link to an app, relative to this page.
// html-preview: https://html-preview.github.io/?url=<github URL of index.html>
//   → resolve the app against the GitHub URL and wrap it in the preview URL.
// Anywhere else (file opened locally, any web server) → resolve against the page.
const appHref = (ref) => {
  const previewed = new URLSearchParams(location.search).get("url");
  if (location.hostname === "html-preview.github.io" && previewed) {
    return location.origin + location.pathname + "?url=" + new URL(ref, previewed).href;
  }
  return new URL(ref, location.href).href;
};

const main = document.getElementById("main");

const render = (filter) => {
  main.innerHTML = "";
  apps
    .filter((a) => filter === "all" || a.tag === filter)
    .forEach((app, i) => {
      const card = document.createElement("a");
      card.className = "card";
      card.href = appHref(app.ref);
      card.style.setProperty("--accent", app.color);
      card.style.animationDelay = i * 60 + "ms";
      card.innerHTML = `
        <div class="card-icon">${app.icon}</div>
        <div class="card-body">
          <div class="card-top">
            <h2>${app.name}</h2>
            ${app.isNew ? '<span class="card-new">NEW</span>' : ""}
          </div>
          <p>${app.text}</p>
          <span class="card-tag">${tagLabels[app.tag]}</span>
        </div>
        <span class="card-arrow">→</span>`;
      main.appendChild(card);
    });
};

document.querySelectorAll(".filter").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".filter").forEach((b) => b.classList.toggle("active", b === btn));
    render(btn.dataset.filter);
  });
});

// cards follow the mouse with a soft spotlight
main.addEventListener("pointermove", (e) => {
  const card = e.target.closest(".card");
  if (!card) return;
  const r = card.getBoundingClientRect();
  card.style.setProperty("--mx", e.clientX - r.left + "px");
  card.style.setProperty("--my", e.clientY - r.top + "px");
});

document.getElementById("app-count").innerText = apps.length + " apps";
render("all");
