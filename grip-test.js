import { chromium } from "playwright";
import fs from "node:fs";
import { build } from "esbuild";
const out = await build({
  banner: { js: fs.readFileSync("src/manifest.js", "utf8") },
  entryPoints: ["grip-lab.js"],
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
  p.on("pageerror", console.error);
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
    (video) => run(video),
    !!process.env.CAPTURE,
  );
  console.log(JSON.stringify(report));
  pictures.forEach((data, i) =>
    fs.writeFileSync(
      (process.env.CAPTURE || "results/grip") + i + ".jpg",
      Buffer.from(data, "base64"),
    ),
  );
  if (
    report.failures ||
    report.maxGripError > 0.001 ||
    report.maxSoleError > 0.005 ||
    report.swing > 1e-5 ||
    report.seating > 0.055 ||
    report.aim > 1e-5
  )
    process.exitCode = 1;
} finally {
  await b.close();
}
