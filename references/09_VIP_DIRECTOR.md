# VIP Director Standards (Long & Shorts Edition: 45–90 s)

1. **Pacing & Duration (45–90 s):**
   - **YouTube Shorts / IG Reels (under 1 min):** Target **45–58 s** (`1,350–1,740` frames at 30 fps).
   - **Longer Shorts / TikTok / YT 3-min Shorts (60–90 s):** Target **60–90 s** (`1,800–2,700` frames at 30 fps).
   - Always open with a visual + verbal hook in the **first 3 seconds** (never start on a static wide shot).
   - For **60–90 s** stories, add a **mid-story escalation / re-hook beat every 15–20 s** (twist, new character reaction, sudden obstacle, or camera push-in) so retention never drops.
2. **9:16 Vertical Framing:** Use a wider vertical-friendly FOV (**52–58°**) and leave breathing room above heads and below captions so characters never feel cramped on mobile screens.
3. **Zero-Tolerance Gates:** Clear **both** `hard=0` and `warnings=0` in `gates.ts` before shipping final renders.
4. **Proven Indoor + Outdoor Light Targets (20-frame check):**
   - **Brightness:** `55–62 / 100`
   - **Shadow Area:** `15–23%`
   - **Saturation:** `45–48%`
   - **Contrast:** `21–23`
   - For any roofed/indoor set, pair warm ceiling `pointLight`s (`intensity ~8.5`, `distance ~8.5`, `decay ~1.55`) with a stage `pool` (`gain ~0.14`, `edge ~0.30`, `radius ~0.45`) and `REMOTION_LOOK=full` (`--crf 18`) for crisp depth.
5. **Parallel Cloud Render (60–90 s Safe):** `code/.github/workflows/render.yml` automatically splits the video into **2 parallel GitHub Actions jobs** and stitches them with `ffmpeg` into one final MP4 (`Video` 1080×1920, `VideoWide` 1920×1080, or `VideoSquare` 1080×1080), so even 90-second (`2,700`-frame) videos finish within the 6-hour cloud job limit.
