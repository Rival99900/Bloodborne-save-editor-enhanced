// Records a scene as an animated WebP: frames come from the Chrome screencast
// (sent only when the page changes, each with its time), a drawn cursor shows
// where the scene clicks, and ffmpeg encodes the frames with their durations.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
export const assets = path.join(here, "../../assets");

/** Cursor drawn in the page; it follows the mouse and pulses on clicks. */
export const cursorScript = `
  window.addEventListener("DOMContentLoaded", () => {
    const cursor = document.createElement("div");
    cursor.id = "readme-cursor";
    cursor.innerHTML = '<svg width="22" height="26" viewBox="0 0 22 26"><path d="M2 2 L2 21 L7 16.5 L10.5 24 L14 22.5 L10.6 15 L17.5 15 Z" fill="#f4ead2" stroke="#120f0c" stroke-width="1.6" stroke-linejoin="round"/></svg>';
    Object.assign(cursor.style, {
      position: "fixed", left: "0", top: "0", zIndex: "2147483647", pointerEvents: "none",
      transform: "translate(-200px, -200px)", filter: "drop-shadow(0 1px 2px rgba(0,0,0,.6))",
    });
    const ring = document.createElement("div");
    Object.assign(ring.style, {
      position: "fixed", width: "30px", height: "30px", marginLeft: "-15px", marginTop: "-15px",
      border: "2px solid #d8b56a", borderRadius: "50%", pointerEvents: "none", zIndex: "2147483646",
      opacity: "0", transition: "opacity .35s, transform .35s", left: "-100px", top: "-100px",
    });
    document.body.append(ring, cursor);
    window.addEventListener("mousemove", (e) => {
      cursor.style.transform = "translate(" + (e.clientX - 2) + "px," + (e.clientY - 2) + "px)";
    }, true);
    window.addEventListener("mousedown", (e) => {
      ring.style.transition = "none"; ring.style.left = e.clientX + "px"; ring.style.top = e.clientY + "px";
      ring.style.opacity = "1"; ring.style.transform = "scale(.5)";
      requestAnimationFrame(() => { ring.style.transition = "opacity .45s, transform .45s"; ring.style.opacity = "0"; ring.style.transform = "scale(1.4)"; });
    }, true);
  });
`;

export async function startRecording(page) {
  const client = await page.context().newCDPSession(page);
  const frames = [];
  client.on("Page.screencastFrame", async (frame) => {
    frames.push({ data: frame.data, time: frame.metadata.timestamp });
    await client.send("Page.screencastFrameAck", { sessionId: frame.sessionId }).catch(() => {});
  });
  const size = page.viewportSize();
  await client.send("Page.startScreencast", {
    format: "jpeg",
    quality: 92,
    maxWidth: size.width,
    maxHeight: size.height,
  });
  return {
    /** Stops and writes assets/<name>.webp. */
    async save(name, { hold = 1.6 } = {}) {
      await page.waitForTimeout(300);
      await client.send("Page.stopScreencast");
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), `readme-${name}-`));
      const lines = [];
      frames.forEach((frame, index) => {
        const file = path.join(dir, `${String(index).padStart(5, "0")}.jpg`);
        fs.writeFileSync(file, Buffer.from(frame.data, "base64"));
        const next = frames[index + 1];
        const duration = next ? Math.max(0.02, next.time - frame.time) : hold;
        lines.push(`file '${file}'`, `duration ${duration.toFixed(3)}`);
      });
      // The concat demuxer needs the last file twice for its duration to count.
      lines.push(`file '${path.join(dir, `${String(frames.length - 1).padStart(5, "0")}.jpg`)}'`);
      fs.writeFileSync(path.join(dir, "list.txt"), lines.join("\n"));
      execFileSync("ffmpeg", [
        "-y",
        "-loglevel",
        "error",
        "-f",
        "concat",
        "-safe",
        "0",
        "-i",
        path.join(dir, "list.txt"),
        "-vf",
        "fps=12,scale=900:473:flags=lanczos",
        "-c:v",
        "libwebp_anim",
        "-lossless",
        "0",
        "-q:v",
        "72",
        "-compression_level",
        "6",
        "-loop",
        "0",
        path.join(assets, `${name}.webp`),
      ]);
      fs.rmSync(dir, { recursive: true, force: true });
    },
  };
}

/** Moves the drawn cursor to the middle of `locator` like a hand would, then clicks. */
export async function point(page, locator, { click = true, pause = 350 } = {}) {
  await locator.scrollIntoViewIfNeeded();
  const box = await locator.boundingBox();
  if (!box) throw new Error("No box for the element to point at");
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 14 });
  await page.waitForTimeout(pause);
  if (click) await locator.click();
}

/** Types like a person, one key at a time. */
export async function type(page, locator, text) {
  await point(page, locator);
  // Typing replaces the selected value (a cleared number field would show 0).
  await locator.selectText().catch(() => {});
  await locator.pressSequentially(text, { delay: 70 });
}
