import fs from "node:fs";
import path from "node:path";
import { execFile } from "node:child_process";
import { chromium } from "playwright";

const artifactsDir = process.env.ARTIFACTS_DIR || "/artifacts";
const galleryDir = path.join(artifactsDir, "gallery");
fs.mkdirSync(galleryDir, { recursive: true });

const TARGET_URL = process.env.TARGET_URL || "https://aom.livive.net/?fb=high";
const VIEWPORT = { width: 1280, height: 720 };
const TARGET_DEMO_MS = 30800; // ~30.8 seconds

const runCmd = (cmd, args) =>
  new Promise((resolve, reject) => {
    execFile(cmd, args, { maxBuffer: 1 << 26 }, (err, stdout, stderr) => {
      if (err) {
        console.error(`Command failed: ${cmd} ${args.join(" ")}`, stderr);
        return resolve(false);
      }
      resolve(true);
    });
  });

async function main() {
  console.log(`Starting Age of Mycology showcase capture against ${TARGET_URL}...`);

  const browser = await chromium.launch({
    headless: true,
    args: [
      "--no-sandbox",
      "--disable-setuid-sandbox",
      "--autoplay-policy=no-user-gesture-required",
      "--disable-web-security",
      "--use-gl=angle",
      "--use-angle=swiftshader"
    ],
  });

  const context = await browser.newContext({
    viewport: VIEWPORT,
    deviceScaleFactor: 1,
    recordVideo: {
      dir: artifactsDir,
      size: VIEWPORT,
    },
  });

  const page = await context.newPage();
  page.setDefaultTimeout(120000);

  console.log("Navigating to page...");
  await page.goto(TARGET_URL, { waitUntil: "domcontentloaded", timeout: 120000 });

  // 1. Wait for Pygbag loading to complete
  console.log("Waiting for Pygbag WASM / assets download...");
  try {
    // Wait for infobox to be visible or loading to finish
    await page.waitForFunction(() => {
      const infobox = document.getElementById("infobox");
      const loading = document.getElementById("aom-loading");
      return (
        (infobox && (infobox.innerText.includes("Ready to start") || infobox.style.display !== "none")) ||
        (loading && loading.classList.contains("is-hiding")) ||
        (window.MM && window.MM.UME)
      );
    }, { timeout: 90000 });
  } catch (err) {
    console.log("Infobox wait timed out or proceed anyway, checking canvas...");
  }

  await page.waitForTimeout(1000);

  // Click on canvas / document to trigger media engagement gate
  console.log("Clicking canvas to engage user media and dismiss loader...");
  const canvas = await page.$("#canvas");
  if (canvas) {
    await canvas.click({ force: true }).catch(() => {});
  } else {
    await page.mouse.click(640, 360).catch(() => {});
  }

  // Wait for loading screen to completely dismiss
  console.log("Waiting for game canvas to become active...");
  try {
    await page.waitForFunction(() => {
      const loading = document.getElementById("aom-loading");
      return !loading || loading.style.display === "none" || loading.classList.contains("is-hiding") || window.getComputedStyle(loading).opacity === "0";
    }, { timeout: 30000 });
  } catch (e) {
    console.log("Loading dismiss check passed or timed out:", e.message);
  }

  // Give Pygame title screen ~3.5 seconds to fully fade in
  await page.waitForTimeout(3500);

  console.log("--- Recording Timeline Begins ---");
  const timelineStart = Date.now();

  // Helper to log timeline elapsed
  const logStep = (name) => {
    const elapsed = ((Date.now() - timelineStart) / 1000).toFixed(1);
    console.log(`[T+${elapsed}s] ${name}`);
  };

  // BEAT 1 & STILL 1: Title Screen
  logStep("Capturing 01-title-screen.png");
  await page.mouse.move(640, 400);
  await page.waitForTimeout(800);
  await page.screenshot({ path: path.join(galleryDir, "01-title-screen.png") });

  // Open Options Menu (press 'O' or click Options button at 640, 612)
  logStep("Opening Options Menu");
  await page.keyboard.press("KeyO");
  await page.waitForTimeout(1600);

  // BEAT 2 & STILL 2: Options & Graphics Drawer
  logStep("Capturing 02-options-and-graphics.png");
  await page.screenshot({ path: path.join(galleryDir, "02-options-and-graphics.png") });

  // Close Options Menu
  await page.keyboard.press("Escape");
  await page.waitForTimeout(1000);

  // Start Game (click Start button at 440, 612 or press Enter)
  logStep("Starting Game from Title Screen");
  await page.keyboard.press("Enter");
  await page.waitForTimeout(1800);

  // Let awakening cinematic run for ~2.5 seconds
  logStep("Cinematic awakening pulse running...");
  await page.waitForTimeout(2500);

  // Skip the remainder of locked cinematic directly to cavern
  logStep("Skipping cinematic to reveal cavern world");
  await page.keyboard.press("Space");
  await page.waitForTimeout(1500);

  // BEAT 3: Exploration & Lumen Harvesting
  logStep("Exploring cavern floor and collecting lumens");
  // Walk right and down
  await page.keyboard.down("KeyD");
  await page.waitForTimeout(1200);
  await page.keyboard.up("KeyD");

  await page.keyboard.down("KeyS");
  await page.waitForTimeout(1200);
  await page.keyboard.up("KeyS");

  await page.mouse.move(720, 380);
  await page.waitForTimeout(800);

  // STILL 3: Cavern Exploration & Lumens
  logStep("Capturing 03-cavern-exploration-lumens.png");
  await page.screenshot({ path: path.join(galleryDir, "03-cavern-exploration-lumens.png") });

  // BEAT 4: Open Stone Build Menu (press 'B')
  logStep("Opening Carved Stone Build Menu (B)");
  await page.keyboard.press("KeyB");
  await page.waitForTimeout(1500);

  // STILL 4: Stone Build Menu
  logStep("Capturing 04-stone-build-menu.png");
  await page.screenshot({ path: path.join(galleryDir, "04-stone-build-menu.png") });

  // BEAT 5: Select structure and enter placement mode
  logStep("Entering Substrate Grid Placement mode");
  await page.keyboard.press("Enter");
  await page.waitForTimeout(800);
  await page.mouse.move(580, 420);
  await page.waitForTimeout(1000);

  // STILL 5: Structure Placement Grid
  logStep("Capturing 05-structure-placement-grid.png");
  await page.screenshot({ path: path.join(galleryDir, "05-structure-placement-grid.png") });

  // Cancel placement mode
  await page.keyboard.press("Escape");
  await page.waitForTimeout(800);

  // BEAT 6: Open 3D Item Inspection Drawer
  // Click on the bottom stone dock / lumen icon (around x: 260, y: 685)
  logStep("Opening 3D Item Inspection Drawer");
  await page.mouse.click(260, 685);
  await page.waitForTimeout(1500);

  // STILL 6: 3D Item Inspection Drawer & Economy
  logStep("Capturing 06-item-drawer-and-economy.png");
  await page.screenshot({ path: path.join(galleryDir, "06-item-drawer-and-economy.png") });

  // Close item drawer
  await page.keyboard.press("Escape");
  await page.waitForTimeout(800);

  // Final Action: Continue exploration & time acceleration
  logStep("Accelerating time speed and exploring cavern");
  await page.keyboard.press("F9"); // Cycle time speed
  await page.waitForTimeout(500);
  await page.keyboard.down("KeyA");
  await page.waitForTimeout(1000);
  await page.keyboard.up("KeyA");
  await page.keyboard.down("KeyW");
  await page.waitForTimeout(1000);
  await page.keyboard.up("KeyW");

  // Pad recording to target duration (~30.8s)
  const totalElapsed = Date.now() - timelineStart;
  const remaining = TARGET_DEMO_MS - totalElapsed;
  if (remaining > 0) {
    logStep(`Padding remaining ${remaining}ms to hit target video duration...`);
    await page.waitForTimeout(remaining);
  }

  logStep("Finishing video recording and closing browser context...");
  const video = page.video();
  await context.close();
  await browser.close();

  const rawVideoPath = video ? await video.path() : null;
  console.log("Raw video recorded at:", rawVideoPath);

  if (rawVideoPath && fs.existsSync(rawVideoPath)) {
    const outWebm = path.join(artifactsDir, "demo.webm");
    console.log("Transcoding with ffmpeg to high quality 720p VP8 demo.webm...");
    const ffArgs = [
      "-y",
      "-i", rawVideoPath,
      "-an",
      "-c:v", "libvpx",
      "-b:v", "900k",
      "-crf", "28",
      "-cpu-used", "2",
      "-deadline", "good",
      "-vf", "scale=1280:720",
      outWebm
    ];
    const okFf = await runCmd("ffmpeg", ffArgs);
    if (okFf && fs.existsSync(outWebm)) {
      console.log("demo.webm successfully created! Size:", fs.statSync(outWebm).size);
    } else {
      console.log("Fallback: keeping raw video as demo.webm");
      fs.copyFileSync(rawVideoPath, outWebm);
    }

    // Generate poster thumbnail (card thumbnail 640x400 webp)
    const outWebp = path.join(artifactsDir, "aom.webp");
    console.log("Generating 640x400 aom.webp thumbnail from demo video...");
    const thumbArgs = [
      "-y",
      "-i", outWebm,
      "-ss", "00:00:11.5",
      "-vframes", "1",
      "-vf", "scale=640:400:force_original_aspect_ratio=increase,crop=640:400",
      outWebp
    ];
    await runCmd("ffmpeg", thumbArgs);
    if (fs.existsSync(outWebp)) {
      console.log("aom.webp created successfully! Size:", fs.statSync(outWebp).size);
    }
  }

  console.log("Age of Mycology showcase capture workflow complete!");
}

main().catch((err) => {
  console.error("Runner failed with error:", err);
  process.exit(1);
});
