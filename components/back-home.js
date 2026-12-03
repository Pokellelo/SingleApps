// back-home component
// Usage in an app page: a script tag with src="../components/back-home.js"
// (the closing tag is never written in this file: if this code is ever pasted
// inline into a page, that text would end the script early)
// Adds a fixed top-right "🏠 Index" link back to the hub.
//
// Self-contained on purpose: the styles live here (no extra .css request) and
// the link does not depend on this script's own URL. Both matter on
// html-preview.github.io, which injects scripts inline (so their URL is
// unknown) and only rewrites the files written in the HTML.
//
// Optional: add data-home="../../index.html" to the script tag for pages that
// are not exactly one folder below index.html.
(function () {
  const script = document.currentScript;
  const homePath = (script && script.dataset.home) || "../index.html";

  /* ---- Link target ----
     html-preview: https://html-preview.github.io/?url=<github file URL>
       → resolve the hub against the GitHub URL and wrap it in the preview URL.
     Anywhere else (file opened locally, any web server)
       → resolve the hub against the page itself. */
  const homeHref = () => {
    const previewed = new URLSearchParams(location.search).get("url");
    if (location.hostname === "html-preview.github.io" && previewed) {
      const target = new URL(homePath, previewed).href;
      return location.origin + location.pathname + "?url=" + target;
    }
    return new URL(homePath, location.href).href;
  };

  /* ---- Styles ---- */
  const style = document.createElement("style");
  style.textContent = `
    .back-home {
      position: fixed;
      top: 10px;
      right: 10px;
      z-index: 1000;
      padding: 8px 14px;
      border-radius: 20px;
      background: rgba(0, 0, 0, 0.6);
      color: white;
      font-family: sans-serif;
      font-size: 14px;
      text-decoration: none;
      box-shadow: 0px 10px 25px -10px rgba(0, 0, 0, 0.75);
      transition: filter 150ms;
    }
    .back-home:hover {
      filter: brightness(1.4);
    }`;
  document.head.append(style);

  /* ---- Link ---- */
  const addLink = () => {
    const a = document.createElement("a");
    a.className = "back-home";
    a.href = homeHref();
    a.innerText = "🏠 Index";
    document.body.prepend(a);
  };

  if (document.body) addLink();
  else document.addEventListener("DOMContentLoaded", addLink);
})();
