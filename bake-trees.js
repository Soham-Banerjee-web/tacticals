// Optional regeneration of the foliage sprites included with the game.
import { chromium } from "playwright";
import { writeFileSync } from "node:fs";
const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  args: ["--no-sandbox", "--disable-gpu"],
});
try {
  const page = await browser.newPage();
  const data = await page.evaluate(() => {
    function tex(n, draw) {
      const image = document.createElement("canvas");
      image.width = image.height = n;
      draw(image.getContext("2d", { willReadFrequently: true }), n);
      return image.toDataURL("image/webp", 0.84).split(",")[1];
    }
    // A tapered, irregular spray of needles with its stem at the bottom of the card.
    function bough(rand) {
      return tex(512, (c, n) => {
        function twig(x, y, angle, l, level) {
          const dx = Math.sin(angle),
            dy = -Math.cos(angle);
          const k = l * (0.08 + rand() * 0.21);
          const at = (t) => [x + l * dx * t, y + l * dy * t + k * t * t];
          const [a, b] = at(1);
          c.strokeStyle =
            level === 2 ? "#473a2b" : level === 1 ? "#253321" : "#33462b";
          c.lineWidth = level === 2 ? 5 : level === 1 ? 2 : 1;
          c.beginPath();
          c.moveTo(x, y);
          c.quadraticCurveTo(x + 0.5 * l * dx, y + 0.5 * l * dy, a, b);
          c.stroke();
          const count = [19, 12, 24][level];
          for (let j = 0; j < count; j++) {
            let t = (j + rand()) / count,
              s = j % 2 ? 1 : -1;
            const [u, v] = at(t),
              r = angle + s * (0.44 + rand() * 0.94);
            if (level)
              twig(
                u,
                v,
                r,
                l * (0.25 + 0.28 * rand()) * (1 - 0.79 * t),
                level - 1,
              );
            else {
              c.strokeStyle = [
                "#243423",
                "#3a5030",
                "#51683a",
                "#677844",
                "#263726",
              ][Math.floor(rand() * 5)];
              c.lineWidth = 1.5 + rand() * 2.2;
              c.beginPath();
              c.moveTo(u, v);
              c.lineTo(u + Math.sin(r) * 12, v - Math.cos(r) * 13);
              c.stroke();
            }
          }
        }
        twig(256, 512, 0.01, 482, 2);
        twig(257, 469, 0.25, 295, 2);
      });
    }

    // A second, crossed layer of fine shoots fills the distant treeline without
    // thousands of individual branch meshes. Its lower edge sits above sight lines.
    function crown(rand) {
      return tex(768, (ctx, n) => {
        const shade = ["#182720", "#263829", "#394531", "#435334", "#5e6544"];
        function branch(x, y, dx, dy, len, level) {
          const endX = x + dx * len,
            endY = y + dy * len;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.quadraticCurveTo(
            x + dx * len * 0.48,
            y + dy * len * 0.84 + len * 0.22,
            endX,
            endY,
          );
          ctx.strokeStyle = shade[level > 1 ? 0 : Math.floor(rand() * 5)];
          ctx.lineWidth = level === 2 ? 3 : 1.75;
          ctx.stroke();
          const count = level === 2 ? 16 : level ? 8 : 9;
          for (let j = 0; j < count; j++) {
            const t = (j + rand()) / count,
              s = j % 2 ? 1 : -1;
            const u = x + dx * len * t,
              v = y + len * (dy * t + 0.38 * t * (1 - t));
            if (level)
              branch(
                u,
                v,
                dx * 0.32 + s * (0.16 + 0.63 * rand()),
                0.34 + rand() * 0.95,
                len * (0.11 + rand() * 0.26) * (1 - 0.66 * t),
                level - 1,
              );
            else ctx.fillRect(u, v, 2 + rand() * 5, 2 + rand() * 5);
          }
        }
        for (let i = 0; i < 122; i++) {
          const y = 20 + rand() * 650,
            t = y / 680;
          branch(
            384,
            y,
            i % 2 ? 1 : -1,
            0.12 + 0.66 * rand(),
            (18 + Math.pow(t, 0.68) * 315) * (0.3 + 0.81 * rand()),
            2,
          );
        }
      });
    }

    let seed = 4485;
    const rand = () =>
      (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    return { crown: crown(rand), bough: bough(rand) };
  });
  for (const [name, dataUrl] of Object.entries(data))
    writeFileSync(
      "src/terrain/" + name + ".webp",
      Buffer.from(dataUrl, "base64"),
    );
} finally {
  await browser.close();
}
