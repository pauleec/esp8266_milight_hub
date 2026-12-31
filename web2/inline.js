const fs = require("fs");
const zlib = require("zlib");
const crypto = require("crypto");
const path = require("path");
const { execFileSync } = require("child_process");

function gzipBest(content) {
  try {
    return execFileSync(
      "python",
      ["-c", "import sys,zopfli.gzip; sys.stdout.buffer.write(zopfli.gzip.compress(sys.stdin.buffer.read(), numiterations=15))"],
      { input: content, maxBuffer: 10 * 1024 * 1024 }
    );
  } catch (_) {
    return zlib.gzipSync(content, { level: 9 });
  }
}

const html = `
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>MiLight Hub</title>
<link href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='8' fill='%230e7490'/%3E%3Ccircle cx='16' cy='16' r='7' fill='%23e0f2fe'/%3E%3C/svg%3E" rel="icon" type="image/svg+xml" />
<style>
  body { margin: 0; background: #07111d; color: #e2e8f0; }
  #loading {
    position: fixed;
    inset: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 12px;
    font: 700 14px/1.3 system-ui, -apple-system, sans-serif;
    letter-spacing: 0.02em;
  }
  .mbx-sp {
    width: 34px;
    height: 34px;
    border-radius: 50%;
    border: 3px solid rgba(56, 189, 248, 0.22);
    border-top-color: #38bdf8;
    animation: mbx-spin 0.8s linear infinite;
  }
  @keyframes mbx-spin { to { transform: rotate(360deg); } }
</style>
<script>${fs.readFileSync("src/pageload.js")}</script>
</head>
<body class="dark">
<div id="page">
<div id="loading"><div class="mbx-sp" aria-hidden="true"></div><div>MiBOXER®</div><div style="font-size:12px;font-weight:500;opacity:.72">Connecting to hub…</div></div>
</div>
</body>
</html>
`;

function generateGzippedHeader(inputFile, variableName) {
  const content = fs.readFileSync(inputFile);
  const gzipped = gzipBest(content);
  const gzippedLength = gzipped.length;

  // Calculate hash of the content
  const hash = crypto
    .createHash("md5")
    .update(content)
    .digest("hex")
    .slice(0, 8);

  // Append hash to the output filename
  const outputFile = `dist/compiled/${path.basename(inputFile)}.gz`;
  const [baseName, extension] = path.basename(inputFile).split(".");
  const serverFilename = `dist/${baseName}.${hash}.${extension}`;

  fs.writeFileSync(outputFile, gzipped);
  fs.writeFileSync(
    `${outputFile}.h`,
    `#define ${variableName}_gz_len ${gzippedLength}\n` +
      `static const char ${variableName}_filename[] = "/${serverFilename}";\n` +
      `static const char ${variableName}_gz[] PROGMEM = {` +
      gzipped.map((byte) => byte.toString()).join(",") +
      "};\n"
  );

  // for development
  fs.copyFileSync(inputFile, `dist/compiled/${path.basename(serverFilename)}`);

  console.log(`Generated ${outputFile}.h (${gzippedLength / 1024} KB)`);

  const variables = {};
  variables[`${variableName}:cdn_filename`] = path.basename(inputFile);
  variables[`${variableName}:local_filename`] = serverFilename;
  variables[`${variableName}:size`] = gzippedLength;

  return variables;
}

  if (fs.existsSync("dist/compiled")) {
    fs.rmSync("dist/compiled", { recursive: true });
  }
  fs.mkdirSync("dist/compiled");

// Generate gzipped files and headers
const version = require("./package.json").version;
const variables = {
  ...generateGzippedHeader("dist/build/bundle.css", "bundle_css"),
  ...generateGzippedHeader("dist/build/bundle.js", "bundle_js"),
  "env": process.env.NODE_ENV || "development",
  "tag": version
};

let outputHtml = html;
Object.entries(variables).forEach(([key, value]) => {
    outputHtml = outputHtml.replace(`{{${key}}}`, value);
})

fs.writeFileSync(
  "dist/build/index.html",
  outputHtml
);
generateGzippedHeader("dist/build/index.html", "index_html");

console.log("Finished compiling all files.");

if (process.env.NODE_ENV === "production") {
  const version = require("./package.json").version;
  console.log("Creating CDN release...");

  fs.mkdirSync(`dist/versions/${version}`, { recursive: true });
  for (const file of fs.readdirSync("dist/build")) {
    fs.copyFileSync(`dist/build/${file}`, `dist/versions/${version}/${file}`);
  }

}

for (const file of fs.readdirSync("dist/compiled")) {
  if (file.endsWith(".h")) {
    fs.copyFileSync(`dist/compiled/${file}`, `../dist/${file}`);
  }
}

