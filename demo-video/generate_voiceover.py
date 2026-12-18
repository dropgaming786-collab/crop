import asyncio
import json
from pathlib import Path
import edge_tts
from mutagen.mp3 import MP3

VOICE = "en-US-AndrewNeural"
FPS = 30
PAD_AFTER_SEC = 0.7

SCENES = [
    {
        "id": "intro",
        "title": "The Agricultural Challenge & AgriVision AI",
        "text": (
            "Every season, farmers lose up to thirty percent of their harvest to late disease detection, "
            "slow lab delays, and blind chemical spraying. "
            "Meet AgriVision AI: an offline-first, precision edge crop diagnostic platform "
            "built to put instant plant pathology in every grower's hands."
        ),
    },
    {
        "id": "architecture",
        "title": "51-Class MobileNetV3 & Edge ONNX Architecture",
        "text": (
            "Under the hood, AgriVision AI runs a custom transfer-learned MobileNetV3-Small model "
            "trained across fifty-one disease and health classes and seventeen crops, "
            "combining PlantVillage, PlantDoc, and Pakistani Wheat, Rice, and Cotton datasets totaling around sixty-seven thousand images. "
            "Exported to WebAssembly ONNX, it runs directly inside any browser with zero cloud dependency."
        ),
    },
    {
        "id": "scanner",
        "title": "Live Crop-Field HUD & Specimen Acquisition",
        "text": (
            "The AgriLab Precision Pro interface layers translucent telemetry cards over lush crop fields. "
            "Growers can drag and drop any leaf photo, capture live with a phone camera, or test calibration specimens. "
            "When photos are blurry, adaptive Laplacian deblurring and three-view test-time augmentation sharpen accuracy before classification."
        ),
    },
    {
        "id": "gradcam",
        "title": "Grad-CAM Explainability & Pixel Severity Gauge",
        "text": (
            "Within milliseconds, the three-column Bento HUD delivers a clinical confidence gate and visual explainability. "
            "Column one overlays a seven-by-seven Grad-CAM heatmap directly onto the leaf to pinpoint exact lesions. "
            "Column two quantifies pixel-level disease severity, separating necrosis, chlorosis, and healthy tissue alongside FRAC chemical groups."
        ),
    },
    {
        "id": "satellite_market",
        "title": "Satellite Polygon Area & Pakistani Market Engine",
        "text": (
            "Column three connects pathology directly to farm economics. "
            "Growers can trace their field polygon for free on Sentinel-2 satellite imagery, check wind-safe spray conditions, "
            "and compute exact water tanks, medicine dosage, and Pakistani Rupee costs, "
            "complete with local brands, Urdu spray cards, and organic remedies."
        ),
    },
    {
        "id": "cloud_ai",
        "title": "NVIDIA NIM Vision, Gemini & Cloud Telemetry",
        "text": (
            "For bilingual second opinions, AgriVision AI integrates NVIDIA NIM Vision and Google Gemini "
            "as an English and Urdu Chief Agronomist, while Neon Postgres and Vercel Blob synchronize scan history across devices, "
            "live on Vercel and open-source on GitHub."
        ),
    },
    {
        "id": "outro",
        "title": "AgriVision AI — Precision Edge Diagnostics",
        "text": (
            "Fast edge neural inference, explainable Grad-CAM, satellite field mapping, "
            "and localized farmer economics in one unified workspace. "
            "AgriVision AI: instant crop protection at the edge."
        ),
    },
]


async def main():
    root = Path(__file__).resolve().parent
    pub_audio = root / "public" / "audio"
    pub_audio.mkdir(parents=True, exist_ok=True)
    src_dir = root / "src"
    src_dir.mkdir(parents=True, exist_ok=True)

    manifest = []
    cursor_frame = 0

    for idx, scene in enumerate(SCENES, start=1):
        out_mp3 = pub_audio / f"vo_{idx}_{scene['id']}.mp3"
        communicate = edge_tts.Communicate(scene["text"], VOICE, rate="+8%")
        await communicate.save(str(out_mp3))

        audio_info = MP3(str(out_mp3))
        duration_sec = float(audio_info.info.length)
        pad = 1.0 if idx == len(SCENES) else PAD_AFTER_SEC
        scene_frames = int(round((duration_sec + pad) * FPS))

        manifest.append(
            {
                "index": idx,
                "id": scene["id"],
                "title": scene["title"],
                "text": scene["text"],
                "audioFile": f"audio/vo_{idx}_{scene['id']}.mp3",
                "audioDurationSec": round(duration_sec, 2),
                "startFrame": cursor_frame,
                "durationInFrames": scene_frames,
                "startSec": round(cursor_frame / FPS, 2),
                "endSec": round((cursor_frame + scene_frames) / FPS, 2),
            }
        )
        cursor_frame += scene_frames
        print(f"Scene {idx} ({scene['id']}): audio={duration_sec:.2f}s, frames={scene_frames}")

    total_sec = cursor_frame / FPS
    payload = {
        "fps": FPS,
        "width": 1920,
        "height": 1080,
        "totalFrames": cursor_frame,
        "totalDurationSec": round(total_sec, 2),
        "voice": VOICE,
        "scenes": manifest,
    }
    (src_dir / "voiceover_manifest.json").write_text(json.dumps(payload, indent=2), encoding="utf-8")
    print(f"TOTAL VIDEO DURATION: {total_sec:.2f}s ({cursor_frame} frames @ {FPS}fps)")


if __name__ == "__main__":
    asyncio.run(main())
