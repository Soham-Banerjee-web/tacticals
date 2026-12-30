import { chromium } from "playwright";
import fs from "node:fs";
import { build } from "esbuild";
const out = await build({
  banner: { js: fs.readFileSync("src/manifest.js", "utf8") },
  entryPoints: ["sleeve-lab.js"],
  loader: { ".webp": "dataurl" },
  bundle: true,
  write: false,
});
const b = await chromium.launch({
  executablePath: process.env.CHROME,
  args: [
    "--no-sandbox",
    "--enable-unsafe-swiftshader",
    "--use-angle=swiftshader",
    "--disable-dev-shm-usage",
  ],
});
try {
  const p = await b.newPage();
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await p.route("**/lab.html", (r) =>
    r.fulfill({ contentType: "text/html", body: "<body></body>" }),
  );
  await p.route("**/assets/*", (r) => {
    const file = new URL(r.request().url()).pathname.split("/").pop();
    return r.fulfill({ path: "docs/assets/" + file });
  });
  await p.goto("http://localhost/lab.html");
  await p.addScriptTag({ content: out.outputFiles[0].text });
  const { pictures, ...report } = await p.evaluate(
    ([capture, onlyCapture]) => run(capture, onlyCapture),
    [!!process.env.CAPTURE, !!process.env.QUICK],
  );
  console.log(JSON.stringify(report));
  pictures.forEach((data, i) =>
    fs.writeFileSync(
      (process.env.CAPTURE || ".motion-action") + i + ".jpg",
      Buffer.from(data, "base64"),
    ),
  );
  if (errors.length) throw Error(errors.join("\n"));
  if (
    !report.frames ||
    report.arms !== 2 * report.frames ||
    report.endLeaks ||
    report.adsError > 1e-5
  )
    throw Error("Visibility or ADS failure");
} finally {
  await b.close();
}
