import { spawn } from "node:child_process";
import { once } from "node:events";
function node(file, env = {}) {
  return spawn(process.execPath, [file], {
    stdio: "inherit",
    env: { ...process.env, ...env },
  });
}
async function run(file, env) {
  const [code] = await once(node(file, env), "exit");
  if (code !== 0) throw new Error(file + " failed");
}
await run("tests.js");
await run("voice-test.js");
await run("authority-test.js");
await run("build.js", { DEBUG_GAME: "1" });
const server = node("server.js", { PORT: "8090" });
try {
  await new Promise((resolve) => setTimeout(resolve, 1200));
  await run("render-test.js");
  await run("asset-test.js");
  await run("reactions-test.js");
  await run("district-test.js");
  await run("touch-test.js");
  await run("room-test.js");
  await run("dedicated-browser-test.js");
  await run("webrtc-test.js");
  await run("capacity-test.js");
} finally {
  server.kill();
  await run("build.js", { DEBUG_GAME: "0" });
}
await run("finalcheck.js");
