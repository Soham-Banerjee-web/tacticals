import fs from "node:fs";
import { build } from "esbuild";
const js = await build({
  entryPoints: ["src/app.js"],
  bundle: true,
  loader: { ".webp": "dataurl" },
  minify: true,
  write: false,
  legalComments: "inline",
  define: { DEBUG: process.env.DEBUG_GAME === "1" ? "true" : "false" },
});
let html = fs.readFileSync("src/index.html", "utf8");
html = html.replace("COMBAT_CSS", () =>
  fs.readFileSync("src/combat.css", "utf8"),
);
html = html.replace("CONSOLE_CSS", () =>
  fs.readFileSync("src/console.css", "utf8"),
);
html = html.replace("ASSET_CONFIG", () =>
  fs.readFileSync("src/manifest.js", "utf8"),
);
let assets = {
  FONT_TITLE:
    "node_modules/@fontsource/anton/files/anton-latin-400-normal.woff2",
  FONT_UI:
    "node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-700-normal.woff2",
  OPERATOR_DATA: "src/operator.webp",
  GRIT: "src/grit.png",
};
for (let [key, path] of Object.entries(assets))
  html = html.replace(key, () => fs.readFileSync(path).toString("base64"));
html = html.replace("GAME_JS", () =>
  js.outputFiles[0].text.replace(/<\/script/gi, "<\\/script"),
);
for (let i = 0; i < 9; i++)
  if (fs.existsSync("src/" + i + ".jpg"))
    html = html.replace("MAPIMG" + i, () =>
      fs.readFileSync("src/" + i + ".jpg").toString("base64"),
    );
fs.mkdirSync("dist", { recursive: true });
if (fs.existsSync("docs/scenes"))
  fs.cpSync("docs/scenes", "dist/scenes", { recursive: true });
fs.writeFileSync("dist/Tacticals.html", html);
const libs = [
  "three",
  "peerjs",
  "@msgpack/msgpack",
  "peerjs-js-binarypack",
  "eventemitter3",
  "sdp",
  "webrtc-adapter",
  "@fontsource/anton",
  "@fontsource/barlow-condensed",
];
const licenses = libs
  .map((lib) => {
    const path = "node_modules/" + lib + "/LICENSE";
    return (
      lib +
      "\n" +
      fs.readFileSync(fs.existsSync(path) ? path : path + ".md", "utf8")
    );
  })
  .join("\n\n");
fs.appendFileSync(
  "dist/Tacticals.html",
  "\n<!-- Third-party notices\nMeshoptimizer (MIT) Copyright (C) 2016-2024, by Arseny Kapoulkine. The MIT terms below apply.\n" +
    licenses.replaceAll("-->", "-- >") +
    "\n-->\n",
);
if (process.env.DEBUG_GAME !== "1") {
  fs.mkdirSync("docs", { recursive: true });
  fs.copyFileSync("dist/Tacticals.html", "docs/index.html");
  fs.writeFileSync("docs/.nojekyll", "");
}
