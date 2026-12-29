const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  http = require("node:http"),
  fs = require("node:fs");
let delayed = 0;
const server = http.createServer((req, res) => {
  const url = req.url.split("?")[0];
  if (url === "/favicon.ico") return res.writeHead(204).end();
  if (!/^\/tacticals\/(assets\/[a-z]+\.(glb|hdr))?$/.test(url))
    return res.writeHead(404).end();
  const html = url.endsWith("/");
  const data = fs.readFileSync("docs/" + (html ? "index.html" : url.slice(11)));
  const send = () => {
    res.writeHead(200, {
      "Content-Type": html ? "text/html" : "application/octet-stream",
    });
    res.end(data);
  };
  if (url.endsWith("soldier.glb")) {
    delayed = Date.now();
    setTimeout(send, 17500);
  } else send();
});
server.listen(8232, "127.0.0.1", async () => {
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
    let p = await b.newPage({
      hasTouch: true,
      viewport: { width: 780, height: 420 },
    });
    const errors = [],
      requests = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("request", (r) => {
      if (/\.(glb|hdr)$/.test(r.url())) requests.push(r.url());
    });
    await p.goto("http://127.0.0.1:8232/tacticals/", { timeout: 90000 });
    await p.waitForFunction(
      () => document.querySelector("#bootCount").textContent === "13 / 13",
      null,
      { timeout: 90000 },
    );
    assert(delayed && Date.now() - delayed >= 17500);
    console.log("Late response:", Date.now() - delayed, "ms", requests.length);
    assert.equal(requests.length, 13);
    assert(requests.every((u) => u.includes("/tacticals/assets/")));
    assert(await p.locator("#boot").isHidden());
    assert.equal(await p.locator("#touch button svg").count(), 12);
    await p.locator("#solo").click({ timeout: 60000 });
    await p.waitForFunction(
      () => document.getElementById("ammo").innerText.includes("AK-47"),
      null,
      { timeout: 60000 },
    );
    assert.deepEqual(errors, []);
    console.log(
      "PASS Slow soldier download completed, 13 local assets, icons and bot mode",
    );
  } finally {
    await b.close();
    server.close();
  }
});
