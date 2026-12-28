(function () {
  const files = [
    { type: "stylesheet", localPath: "{{bundle_css:local_filename}}" },
    { type: "script", localPath: "{{bundle_js:local_filename}}" },
  ];

  function loadItem(file, attempt) {
    const href = "/" + file.localPath.replace(/^\/+/, "");
    return new Promise((resolve) => {
      const el = document.createElement(file.type === "stylesheet" ? "link" : "script");
      if (file.type === "stylesheet") {
        el.rel = "stylesheet";
        el.href = href;
      } else {
        el.src = href;
        el.defer = true;
      }
      let settled = false;
      const done = (ok) => {
        if (settled) return;
        settled = true;
        resolve(ok);
      };
      el.onload = () => done(true);
      el.onerror = () => {
        try { el.remove(); } catch (_) {}
        if (attempt < 1) {
          setTimeout(() => loadItem(file, attempt + 1).then(resolve), 600);
        } else {
          done(false);
        }
      };
      document.head.appendChild(el);
    });
  }

  function loadPage() {
    let idx = 0;
    function next() {
      if (idx >= files.length) {
        const ld = document.getElementById("loading");
        if (ld) ld.style.display = "none";
        return;
      }
      loadItem(files[idx++], 0).then(next);
    }
    next();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", loadPage);
  } else {
    loadPage();
  }
})();
