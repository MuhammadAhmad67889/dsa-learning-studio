// Sets the theme before first paint so a saved dark choice never
// flashes light (and the other way round). The saved choice wins;
// otherwise the operating system preference decides. Keep the storage
// key in sync with THEME_STORAGE_KEY in src/lib/theme.ts.
(function () {
  try {
    var stored = window.localStorage.getItem("dsa-theme");
    var dark =
      stored === "dark" ||
      (stored !== "light" &&
        window.matchMedia("(prefers-color-scheme: dark)").matches);
    document.documentElement.setAttribute(
      "data-theme",
      dark ? "dark" : "light"
    );
  } catch {
    document.documentElement.setAttribute("data-theme", "light");
  }
})();
