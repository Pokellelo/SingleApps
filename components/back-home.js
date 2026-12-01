// back-home component
// Usage in a game page: <script src="../components/back-home.js"></script>
// Adds a fixed top-right link back to the index, and loads its own stylesheet.
(function () {
  const script = document.currentScript;
  const base = script.src.slice(0, script.src.lastIndexOf("/") + 1);

  const css = document.createElement("link");
  css.rel = "stylesheet";
  css.href = base + "back-home.css";
  document.head.append(css);

  const addLink = () => {
    const a = document.createElement("a");
    a.className = "back-home";
    a.href = base + "../index.html";
    a.innerText = "🏠 Index";
    document.body.prepend(a);
  };

  if (document.body) addLink();
  else document.addEventListener("DOMContentLoaded", addLink);
})();
