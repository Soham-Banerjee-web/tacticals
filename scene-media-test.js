// Exercise the two media paths independently of the 3D renderer.
import { chromium } from "playwright";
import express from "express";
import assert from "node:assert/strict";
const server = express()
  .get("/", (_req, res) => res.send('<body><div id="layer"></div></body>'))
  .use("/scenes", express.static("docs/scenes"))
  .use(express.static("src"))
  .listen(8167);
const b = await chromium.launch({
  executablePath: process.env.CHROME,
  args: ["--no-sandbox"],
});
try {
  const p = await b.newPage();
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  // A bad/missing preferred file should automatically select the alternate.
  await p.route("**/*.mp4", (r) =>
    r.fulfill({ contentType: "video/mp4", body: "damaged" }),
  );
  await p.goto("http://localhost:8167/");
  await p.evaluate(async () => {
    const { sceneryFilm } = await import("./scenes.js");
    window.movie = sceneryFilm(document.getElementById("layer"));
  });
  for (const id of [4, 5, 7]) {
    await p.evaluate((id) => movie.select(id), id);
    await p.waitForFunction(
      () =>
        document.body.dataset.film &&
        document.querySelector("video")?.currentTime > 0.1,
    );
    const media = await p.evaluate(() => {
      const v = document.querySelector("video");
      return [
        v.currentSrc.split("/").pop(),
        v.videoWidth,
        v.videoHeight,
        v.duration,
        v.muted,
        v.loop,
      ];
    });
    assert.deepEqual(media, [
      { 4: "mill-creek", 5: "arctic-station", 7: "neon-exchange" }[id] +
        ".webm",
      960,
      540,
      8,
      true,
      true,
    ]);
    console.log("PASS WebM fallback", media[0]);
  }
  await p.evaluate(() => {
    movie.select(4);
    movie.select(7);
    movie.select(5);
    movie.select(null);
  });
  assert.equal(await p.locator("video").count(), 0);
  await p.evaluate(() => {
    HTMLMediaElement.prototype.play = () =>
      Promise.reject(new DOMException("Blocked", "NotAllowedError"));
    movie.select(4);
  });
  await p.waitForFunction(() => !document.querySelector("video"));
  assert.equal(await p.evaluate(() => movie.background(null)), false);
  assert.deepEqual(errors, []);
  console.log("PASS rapid selection, leaving, autoplay denial");
} finally {
  await b.close();
  server.close();
}
