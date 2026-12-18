import React from 'react';
import {
  AbsoluteFill,
  Audio,
  Img,
  Sequence,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import manifest from './voiceover_manifest.json';

type SceneMeta = (typeof manifest.scenes)[number];

const EMERALD = '#10b981';
const EMERALD_BRIGHT = '#34d399';
const BG_DARK = '#07110d';
const CARD_BG = 'rgba(12, 23, 19, 0.84)';
const BORDER_EMERALD = '1px solid rgba(16, 185, 129, 0.32)';

const fontSans = 'Inter, "Segoe UI", system-ui, -apple-system, sans-serif';
const fontMono = '"JetBrains Mono", Consolas, "Courier New", monospace';

const useSceneFade = (durationInFrames: number) => {
  const frame = useCurrentFrame();
  const fadeIn = interpolate(frame, [0, 14], [0, 1], { extrapolateRight: 'clamp' });
  const fadeOut = interpolate(
    frame,
    [Math.max(0, durationInFrames - 14), durationInFrames],
    [1, 0],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
  );
  return Math.min(fadeIn, fadeOut);
};

const GlassCard: React.FC<{
  children: React.ReactNode;
  style?: React.CSSProperties;
}> = ({ children, style }) => (
  <div
    style={{
      background: CARD_BG,
      border: BORDER_EMERALD,
      borderRadius: 22,
      boxShadow: '0 24px 60px rgba(0, 0, 0, 0.55)',
      backdropFilter: 'blur(12px)',
      ...style,
    }}
  >
    {children}
  </div>
);

const Pill: React.FC<{
  label: string;
  color?: string;
  bg?: string;
  border?: string;
}> = ({
  label,
  color = '#a7f3d0',
  bg = 'rgba(16, 185, 129, 0.16)',
  border = '1px solid rgba(52, 211, 153, 0.4)',
}) => (
  <span
    style={{
      display: 'inline-flex',
      alignItems: 'center',
      gap: 8,
      padding: '8px 16px',
      borderRadius: 999,
      background: bg,
      border,
      color,
      fontFamily: fontMono,
      fontSize: 18,
      fontWeight: 700,
      letterSpacing: '0.04em',
      textTransform: 'uppercase',
    }}
  >
    {label}
  </span>
);

const BrowserFrame: React.FC<{
  src: string;
  url: string;
  zoomFrom?: number;
  zoomTo?: number;
  panXFrom?: number;
  panXTo?: number;
  panYFrom?: number;
  panYTo?: number;
  durationInFrames: number;
}> = ({
  src,
  url,
  zoomFrom = 1,
  zoomTo = 1.07,
  panXFrom = 0,
  panXTo = 0,
  panYFrom = 0,
  panYTo = 0,
  durationInFrames,
}) => {
  const frame = useCurrentFrame();
  const scale = interpolate(frame, [0, durationInFrames], [zoomFrom, zoomTo], {
    extrapolateRight: 'clamp',
  });
  const tx = interpolate(frame, [0, durationInFrames], [panXFrom, panXTo], {
    extrapolateRight: 'clamp',
  });
  const ty = interpolate(frame, [0, durationInFrames], [panYFrom, panYTo], {
    extrapolateRight: 'clamp',
  });

  return (
    <div
      style={{
        borderRadius: 22,
        overflow: 'hidden',
        border: '1px solid rgba(52, 211, 153, 0.38)',
        background: '#08120e',
        boxShadow: '0 32px 80px rgba(0, 0, 0, 0.65)',
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
      }}
    >
      {/* Browser Top Chrome */}
      <div
        style={{
          height: 44,
          background: 'rgba(11, 20, 17, 0.96)',
          borderBottom: '1px solid rgba(16, 185, 129, 0.22)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 18px',
          flexShrink: 0,
        }}
      >
        <div style={{ display: 'flex', gap: 8 }}>
          <span style={{ width: 12, height: 12, borderRadius: '50%', background: '#fb7185' }} />
          <span style={{ width: 12, height: 12, borderRadius: '50%', background: '#fbbf24' }} />
          <span style={{ width: 12, height: 12, borderRadius: '50%', background: '#34d399' }} />
        </div>
        <div
          style={{
            padding: '5px 22px',
            borderRadius: 999,
            background: 'rgba(255,255,255,0.06)',
            border: '1px solid rgba(255,255,255,0.1)',
            color: '#a7f3d0',
            fontFamily: fontMono,
            fontSize: 15,
          }}
        >
          {url}
        </div>
        <div style={{ fontFamily: fontMono, fontSize: 14, color: EMERALD_BRIGHT }}>● LIVE</div>
      </div>

      <div style={{ position: 'relative', flex: 1, overflow: 'hidden' }}>
        <Img
          src={staticFile(src)}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            objectPosition: 'top center',
            transform: `scale(${scale}) translate(${tx}px, ${ty}px)`,
            transformOrigin: 'center center',
          }}
        />
      </div>
    </div>
  );
};

/* ─── SCENE 1: INTRO ─────────────────────────────────────────── */
const IntroScene: React.FC<{ scene: SceneMeta }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const opacity = useSceneFade(scene.durationInFrames);

  const titleSpring = spring({ frame, fps, config: { damping: 14 } });
  const cardsSpring = spring({ frame: Math.max(0, frame - 22), fps, config: { damping: 15 } });
  const scanY = ((frame * 5) % 240) - 20;

  const specimens = [
    { img: 'assets/tomato_blight.jpg', name: 'Tomato Early Blight', tag: 'Fungal' },
    { img: 'assets/wheat_rust.jpg', name: 'Wheat Yellow Rust', tag: 'PK Staple' },
    { img: 'assets/rice_blast.jpg', name: 'Rice Leaf Blast', tag: 'Basmati' },
    { img: 'assets/cotton_blight.jpg', name: 'Cotton Blight', tag: 'Cash Crop' },
  ];

  const metrics = [
    { value: 'Up to 30%', label: 'Crop Loss from Late Detection', color: '#fb7185' },
    { value: '13–45 ms', label: 'In-Browser Edge ONNX Inference', color: '#34d399' },
    { value: '51 Classes', label: '17 Global & Pakistani Crops', color: '#38bdf8' },
  ];

  return (
    <AbsoluteFill style={{ opacity, padding: '104px 72px 170px', justifyContent: 'space-between' }}>
      <div style={{ display: 'flex', gap: 48, alignItems: 'center', flex: 1 }}>
        {/* Left Hero Typography */}
        <div
          style={{
            flex: 1.15,
            transform: `translateY(${interpolate(titleSpring, [0, 1], [35, 0])}px)`,
          }}
        >
          <Pill label="Offline-First Edge AI • Precision Agriculture" />
          <h1
            style={{
              margin: '24px 0 18px',
              fontFamily: fontSans,
              fontSize: 82,
              fontWeight: 900,
              lineHeight: 1.03,
              letterSpacing: '-0.03em',
              color: '#ffffff',
            }}
          >
            AgriVision <span style={{ color: EMERALD_BRIGHT }}>AI</span>
          </h1>
          <p
            style={{
              margin: 0,
              fontSize: 30,
              lineHeight: 1.4,
              color: '#d1fae5',
              maxWidth: 760,
              fontWeight: 500,
            }}
          >
            Instant crop leaf disease diagnosis, Grad-CAM lesion localization, satellite field
            mapping &amp; localized PKR spray prescriptions — right in the browser.
          </p>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, 1fr)',
              gap: 18,
              marginTop: 38,
              transform: `translateY(${interpolate(cardsSpring, [0, 1], [28, 0])}px)`,
              opacity: cardsSpring,
            }}
          >
            {metrics.map((m) => (
              <GlassCard key={m.label} style={{ padding: '20px 22px' }}>
                <div
                  style={{
                    fontFamily: fontMono,
                    fontSize: 34,
                    fontWeight: 900,
                    color: m.color,
                  }}
                >
                  {m.value}
                </div>
                <div style={{ fontSize: 17, color: '#a7f3d0', marginTop: 6, lineHeight: 1.3 }}>
                  {m.label}
                </div>
              </GlassCard>
            ))}
          </div>
        </div>

        {/* Right Floating Leaf Specimen Matrix */}
        <div
          style={{
            flex: 0.85,
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: 20,
          }}
        >
          {specimens.map((s, idx) => {
            const sp = spring({ frame: Math.max(0, frame - 10 - idx * 8), fps, config: { damping: 14 } });
            return (
              <GlassCard
                key={s.name}
                style={{
                  padding: 14,
                  transform: `scale(${interpolate(sp, [0, 1], [0.88, 1])})`,
                  opacity: sp,
                  position: 'relative',
                  overflow: 'hidden',
                }}
              >
                <div style={{ position: 'relative', height: 210, borderRadius: 14, overflow: 'hidden' }}>
                  <Img
                    src={staticFile(s.img)}
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                  {/* Active AI Scanline */}
                  <div
                    style={{
                      position: 'absolute',
                      left: 0,
                      right: 0,
                      top: scanY,
                      height: 3,
                      background: 'linear-gradient(90deg, transparent, #34d399, transparent)',
                      boxShadow: '0 0 18px #34d399',
                    }}
                  />
                  <span
                    style={{
                      position: 'absolute',
                      top: 10,
                      right: 10,
                      padding: '4px 10px',
                      borderRadius: 999,
                      background: 'rgba(6, 15, 11, 0.85)',
                      border: '1px solid rgba(52, 211, 153, 0.45)',
                      color: '#6ee7b7',
                      fontFamily: fontMono,
                      fontSize: 13,
                      fontWeight: 700,
                    }}
                  >
                    {s.tag}
                  </span>
                </div>
                <div
                  style={{
                    marginTop: 12,
                    fontSize: 19,
                    fontWeight: 700,
                    color: '#ffffff',
                    textAlign: 'center',
                  }}
                >
                  {s.name}
                </div>
              </GlassCard>
            );
          })}
        </div>
      </div>
    </AbsoluteFill>
  );
};

/* ─── SCENE 2: ARCHITECTURE ──────────────────────────────────── */
const ArchitectureScene: React.FC<{ scene: SceneMeta }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const opacity = useSceneFade(scene.durationInFrames);

  const stages = [
    {
      step: '01',
      title: '~67K Multi-Tier Dataset',
      desc: 'PlantVillage (38) + PlantDoc + BCDD Rice & Wheat + Cotton Leaf Disease',
      badge: '51 Classes • 17 Crops',
    },
    {
      step: '02',
      title: 'MobileNetV3-Small Transfer Learning',
      desc: 'Two-phase fine-tuning with inverse-frequency class weighting & leaf-group split',
      badge: '94.0% Val Acc • 89.4% F1',
    },
    {
      step: '03',
      title: 'Dual-Output Web Grad-CAM ONNX',
      desc: 'Single forward pass outputs class logits [1,51] + 7×7 spatial CAM [1,1,7,7]',
      badge: '6.29 MB FP32 • 1.65 MB INT8',
    },
    {
      step: '04',
      title: 'Zero-Cloud Browser WASM',
      desc: 'ONNX Runtime Web executes directly on device — works even without internet',
      badge: 'Offline Capable',
    },
  ];

  return (
    <AbsoluteFill style={{ opacity, padding: '104px 72px 170px' }}>
      <div style={{ marginBottom: 20 }}>
        <Pill label="02 • Neural Architecture & Training Pipeline" />
        <h2 style={{ margin: '14px 0 0', fontSize: 48, fontWeight: 900, color: '#fff' }}>
          From 67,000 Leaf Images to In-Browser Edge AI
        </h2>
      </div>

      <div style={{ display: 'flex', gap: 36, flex: 1, alignItems: 'stretch' }}>
        {/* Left Pipeline Steps */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 16 }}>
          {stages.map((st, i) => {
            const sp = spring({ frame: Math.max(0, frame - i * 28), fps, config: { damping: 14 } });
            return (
              <GlassCard
                key={st.step}
                style={{
                  padding: '20px 24px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 20,
                  transform: `translateX(${interpolate(sp, [0, 1], [-40, 0])}px)`,
                  opacity: sp,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
                  <div
                    style={{
                      width: 52,
                      height: 52,
                      borderRadius: 14,
                      background: 'rgba(16, 185, 129, 0.2)',
                      border: '1px solid rgba(52, 211, 153, 0.45)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontFamily: fontMono,
                      fontSize: 22,
                      fontWeight: 900,
                      color: EMERALD_BRIGHT,
                      flexShrink: 0,
                    }}
                  >
                    {st.step}
                  </div>
                  <div>
                    <div style={{ fontSize: 24, fontWeight: 800, color: '#fff' }}>{st.title}</div>
                    <div style={{ fontSize: 17, color: '#a7f3d0', marginTop: 4 }}>{st.desc}</div>
                  </div>
                </div>
                <span
                  style={{
                    padding: '8px 14px',
                    borderRadius: 12,
                    background: 'rgba(6, 15, 11, 0.85)',
                    border: '1px solid rgba(52, 211, 153, 0.35)',
                    color: '#6ee7b7',
                    fontFamily: fontMono,
                    fontSize: 15,
                    fontWeight: 700,
                    whiteSpace: 'nowrap',
                  }}
                >
                  {st.badge}
                </span>
              </GlassCard>
            );
          })}
        </div>

        {/* Right Training Curves Artifact */}
        <GlassCard style={{ flex: 0.92, padding: 24, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontFamily: fontMono, fontSize: 16, color: EMERALD_BRIGHT, fontWeight: 700 }}>
              PYTORCH TRAINING &amp; CONVERGENCE CURVES
            </div>
            <div style={{ fontSize: 26, fontWeight: 800, color: '#fff', marginTop: 6 }}>
              51-Class MobileNetV3-Small Checkpoint
            </div>
          </div>

          <div
            style={{
              borderRadius: 16,
              overflow: 'hidden',
              background: '#ffffff',
              padding: 8,
              margin: '16px 0',
            }}
          >
            <Img
              src={staticFile('assets/training_curves.png')}
              style={{ width: '100%', height: 350, objectFit: 'contain' }}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: fontMono, fontSize: 17, color: '#d1fae5' }}>
            <span>Checkpoint: mobilenetv3_best.pth</span>
            <span style={{ color: EMERALD_BRIGHT }}>Web ONNX: 6.29 MB</span>
          </div>
        </GlassCard>
      </div>
    </AbsoluteFill>
  );
};

/* ─── SCENE 3: LIVE SCANNER ──────────────────────────────────── */
const ScannerScene: React.FC<{ scene: SceneMeta }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const opacity = useSceneFade(scene.durationInFrames);

  const features = [
    { title: 'Crop-Fields Glass HUD', detail: 'Lush aerial crop fields visible behind translucent dark telemetry cards' },
    { title: 'Multi-Source Input', detail: 'Drag & drop, Ctrl+V paste, live camera reticle, HEIC auto-conversion' },
    { title: 'Adaptive Deblurring', detail: 'Laplacian sharpness check (<110) triggers unsharp mask restoration' },
    { title: '3× Test-Time Augmentation', detail: 'Original + horizontal flip + 82% center crop blended when confidence < 88%' },
  ];

  return (
    <AbsoluteFill style={{ opacity, padding: '104px 72px 170px' }}>
      <div style={{ display: 'flex', gap: 36, flex: 1, alignItems: 'stretch' }}>
        <div style={{ flex: 1.35 }}>
          <BrowserFrame
            src="assets/ui_landing.jpg"
            url="agrivision-ai.vercel.app • Field Scanner"
            zoomFrom={1.0}
            zoomTo={1.05}
            durationInFrames={scene.durationInFrames}
          />
        </div>

        <div style={{ flex: 0.72, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <div>
            <Pill label="03 • AgriLab Precision Pro UI" />
            <h2 style={{ margin: '16px 0 8px', fontSize: 42, fontWeight: 900, color: '#fff', lineHeight: 1.12 }}>
              Built for Fast Field Acquisition
            </h2>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {features.map((f, i) => {
              const sp = spring({ frame: Math.max(0, frame - 10 - i * 22), fps, config: { damping: 14 } });
              return (
                <GlassCard
                  key={f.title}
                  style={{
                    padding: '18px 20px',
                    transform: `translateX(${interpolate(sp, [0, 1], [36, 0])}px)`,
                    opacity: sp,
                  }}
                >
                  <div style={{ fontSize: 21, fontWeight: 800, color: EMERALD_BRIGHT }}>{f.title}</div>
                  <div style={{ fontSize: 16, color: '#d1fae5', marginTop: 4, lineHeight: 1.35 }}>{f.detail}</div>
                </GlassCard>
              );
            })}
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

/* ─── SCENE 4: GRAD-CAM & SEVERITY ───────────────────────────── */
const GradCamScene: React.FC<{ scene: SceneMeta }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const opacity = useSceneFade(scene.durationInFrames);

  const callouts = [
    { label: 'INFERENCE LATENCY', value: '45.4 ms', sub: 'ONNX WASM + 3× TTA' },
    { label: 'GRAD-CAM OVERLAY', value: '7×7 JET', sub: 'Highlights active blight lesions' },
    { label: 'DISEASE RATE', value: '12.4%', sub: '5.2% Necrosis • 7.1% Chlorosis' },
    { label: 'CLINICAL PROTOCOL', value: 'FRAC M05', sub: 'Stage 2/4 • 12h Safe Re-Entry' },
  ];

  return (
    <AbsoluteFill style={{ opacity, padding: '104px 72px 170px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 16 }}>
        <div>
          <Pill label="04 • Explainable AI & Pixel Severity" />
          <h2 style={{ margin: '10px 0 0', fontSize: 42, fontWeight: 900, color: '#fff' }}>
            3-Column Bento Telemetry &amp; Grad-CAM Lesion Localization
          </h2>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 28, flex: 1, minHeight: 0 }}>
        <div style={{ flex: 1.45 }}>
          <BrowserFrame
            src="assets/ui_hud.jpg"
            url="agrivision-ai.vercel.app • #AG-86239 (Tomato Early Blight)"
            zoomFrom={1.0}
            zoomTo={1.06}
            panXFrom={10}
            panXTo={-10}
            durationInFrames={scene.durationInFrames}
          />
        </div>

        <div style={{ flex: 0.62, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 12 }}>
          {callouts.map((c, idx) => {
            const sp = spring({ frame: Math.max(0, frame - 10 - idx * 24), fps, config: { damping: 14 } });
            return (
              <GlassCard
                key={c.label}
                style={{
                  padding: '18px 22px',
                  transform: `translateY(${interpolate(sp, [0, 1], [24, 0])}px)`,
                  opacity: sp,
                }}
              >
                <div style={{ fontFamily: fontMono, fontSize: 13, color: '#6ee7b7', fontWeight: 700 }}>
                  {c.label}
                </div>
                <div style={{ fontFamily: fontMono, fontSize: 34, fontWeight: 900, color: '#fff', marginTop: 4 }}>
                  {c.value}
                </div>
                <div style={{ fontSize: 16, color: '#a7f3d0', marginTop: 2 }}>{c.sub}</div>
              </GlassCard>
            );
          })}
        </div>
      </div>
    </AbsoluteFill>
  );
};

/* ─── SCENE 5: SATELLITE & PAKISTANI MARKET ──────────────────── */
const SatelliteMarketScene: React.FC<{ scene: SceneMeta }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const opacity = useSceneFade(scene.durationInFrames);

  const cards = [
    { k: 'Water Required', v: '200 L', sub: '10 × 20-Liter Spray Tanks', color: '#38bdf8' },
    { k: 'Exact Medicine', v: '212 ml', sub: 'Scaled to 12.4% disease rate', color: '#c084fc' },
    { k: 'Dealer Med Cost', v: 'Rs. 1,750', sub: '1 × 250 ml pack (Syngenta Score)', color: '#34d399' },
    { k: 'Total Field Expense', v: 'Rs. 2,450', sub: 'Includes Rs. 700 spray labor', color: '#fbbf24' },
  ];

  return (
    <AbsoluteFill style={{ opacity, padding: '104px 72px 170px' }}>
      <div style={{ marginBottom: 16 }}>
        <Pill label="05 • Sentinel-2 Satellite & Pakistani Market Engine" />
        <h2 style={{ margin: '10px 0 0', fontSize: 42, fontWeight: 900, color: '#fff' }}>
          Exact Water, Medicine &amp; PKR Expense Calculator + Urdu Prescriptions
        </h2>
      </div>

      <div style={{ display: 'flex', gap: 28, flex: 1, minHeight: 0 }}>
        <div style={{ flex: 0.78, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
          {cards.map((c, idx) => {
            const sp = spring({ frame: Math.max(0, frame - idx * 20), fps, config: { damping: 14 } });
            return (
              <GlassCard
                key={c.k}
                style={{
                  padding: '22px 22px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'center',
                  transform: `scale(${interpolate(sp, [0, 1], [0.9, 1])})`,
                  opacity: sp,
                }}
              >
                <div style={{ fontFamily: fontMono, fontSize: 14, color: c.color, fontWeight: 700, textTransform: 'uppercase' }}>
                  {c.k}
                </div>
                <div style={{ fontFamily: fontMono, fontSize: 40, fontWeight: 900, color: '#fff', marginTop: 8 }}>
                  {c.v}
                </div>
                <div style={{ fontSize: 16, color: '#d1fae5', marginTop: 8, lineHeight: 1.3 }}>{c.sub}</div>
              </GlassCard>
            );
          })}

          <GlassCard style={{ gridColumn: '1 / -1', padding: '20px 24px' }}>
            <div style={{ fontFamily: fontMono, fontSize: 15, color: '#38bdf8', fontWeight: 700 }}>
              FREE SATELLITE &amp; WEATHER TELEMETRY
            </div>
            <div style={{ fontSize: 20, color: '#ffffff', fontWeight: 700, marginTop: 6 }}>
              Trace field polygons on Esri &amp; Sentinel-2 maps • Check live wind safety (&lt;10 km/h) • Print Urdu Spray Parchi &amp; Desi remedies
            </div>
          </GlassCard>
        </div>

        <div style={{ flex: 1.22 }}>
          <BrowserFrame
            src="assets/ui_prescriptions.jpg"
            url="agrivision-ai.vercel.app • Pakistani Brands & Desi Remedies"
            zoomFrom={1.0}
            zoomTo={1.07}
            durationInFrames={scene.durationInFrames}
          />
        </div>
      </div>
    </AbsoluteFill>
  );
};

/* ─── SCENE 6: CLOUD AI & SYNC ───────────────────────────────── */
const CloudAiScene: React.FC<{ scene: SceneMeta }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const opacity = useSceneFade(scene.durationInFrames);

  const stack = [
    {
      name: 'NVIDIA NIM Vision',
      detail: 'nvidia/nemotron-3.5-super-vl-120b-a12b & cosmos-reason2-8b multimodal second opinion',
      tag: 'NVIDIA_API_KEY',
      color: '#76b900',
    },
    {
      name: 'Google Gemini Agronomist',
      detail: 'Automatic fallback for bilingual English + Urdu (اردو) leaf verification & advice',
      tag: 'GEMINI_API_KEY',
      color: '#38bdf8',
    },
    {
      name: 'Neon Postgres + Vercel Blob',
      detail: 'Serverless cloud persistence for scan logs, severity trends & leaf images',
      tag: 'CLOUD SYNC',
      color: '#34d399',
    },
  ];

  return (
    <AbsoluteFill style={{ opacity, padding: '104px 72px 170px' }}>
      <div style={{ marginBottom: 16 }}>
        <Pill label="06 • Hybrid Cloud Intelligence & History" />
        <h2 style={{ margin: '10px 0 0', fontSize: 42, fontWeight: 900, color: '#fff' }}>
          NVIDIA NIM Vision + Gemini Bilingual Agronomist &amp; Cloud Sync
        </h2>
      </div>

      <div style={{ display: 'flex', gap: 28, flex: 1, minHeight: 0 }}>
        <div style={{ flex: 1.25 }}>
          <BrowserFrame
            src="assets/ui_history.jpg"
            url="agrivision-ai.vercel.app • Diagnostic Scan History"
            zoomFrom={1.0}
            zoomTo={1.05}
            durationInFrames={scene.durationInFrames}
          />
        </div>

        <div style={{ flex: 0.78, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 14 }}>
          {stack.map((item, idx) => {
            const sp = spring({ frame: Math.max(0, frame - idx * 24), fps, config: { damping: 14 } });
            return (
              <GlassCard
                key={item.name}
                style={{
                  padding: '22px 24px',
                  transform: `translateX(${interpolate(sp, [0, 1], [30, 0])}px)`,
                  opacity: sp,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ fontSize: 25, fontWeight: 800, color: '#fff' }}>{item.name}</div>
                  <span
                    style={{
                      padding: '4px 10px',
                      borderRadius: 8,
                      background: 'rgba(255,255,255,0.06)',
                      border: `1px solid ${item.color}`,
                      color: item.color,
                      fontFamily: fontMono,
                      fontSize: 13,
                      fontWeight: 700,
                    }}
                  >
                    {item.tag}
                  </span>
                </div>
                <div style={{ fontSize: 17, color: '#d1fae5', marginTop: 8, lineHeight: 1.4 }}>{item.detail}</div>
              </GlassCard>
            );
          })}
        </div>
      </div>
    </AbsoluteFill>
  );
};

/* ─── SCENE 7: OUTRO ─────────────────────────────────────────── */
const OutroScene: React.FC<{ scene: SceneMeta }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const opacity = useSceneFade(scene.durationInFrames);
  const pop = spring({ frame, fps, config: { damping: 13 } });

  const pillars = [
    '51-Class Edge ONNX (13–45ms)',
    'Grad-CAM + Pixel Disease Rate',
    'Sentinel-2 + PKR Spray Estimator',
    'NVIDIA NIM + Gemini + Neon Postgres',
  ];

  return (
    <AbsoluteFill
      style={{
        opacity,
        alignItems: 'center',
        justifyContent: 'center',
        padding: '96px 80px 170px',
      }}
    >
      <GlassCard
        style={{
          padding: '54px 68px',
          maxWidth: 1220,
          width: '100%',
          textAlign: 'center',
          transform: `scale(${interpolate(pop, [0, 1], [0.92, 1])})`,
        }}
      >
        <Pill label="Open Source • Live on Vercel" />
        <h1
          style={{
            margin: '24px 0 14px',
            fontSize: 74,
            fontWeight: 900,
            color: '#fff',
            letterSpacing: '-0.03em',
          }}
        >
          AgriVision <span style={{ color: EMERALD_BRIGHT }}>AI</span>
        </h1>
        <p style={{ margin: 0, fontSize: 30, color: '#d1fae5', fontWeight: 500 }}>
          Instant Crop Protection at the Edge — Built for Global &amp; Pakistani Growers
        </p>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(2, 1fr)',
            gap: 16,
            marginTop: 36,
          }}
        >
          {pillars.map((p) => (
            <div
              key={p}
              style={{
                padding: '16px 22px',
                borderRadius: 14,
                background: 'rgba(16, 185, 129, 0.14)',
                border: '1px solid rgba(52, 211, 153, 0.35)',
                color: '#ecfdf5',
                fontSize: 21,
                fontWeight: 700,
              }}
            >
              ✓ {p}
            </div>
          ))}
        </div>

        <div
          style={{
            marginTop: 34,
            display: 'inline-block',
            padding: '14px 28px',
            borderRadius: 14,
            background: '#08120e',
            border: '1px solid rgba(52, 211, 153, 0.4)',
            fontFamily: fontMono,
            fontSize: 22,
            color: EMERALD_BRIGHT,
            fontWeight: 700,
          }}
        >
          github.com/dropgaming786-collab/crop
        </div>
      </GlassCard>
    </AbsoluteFill>
  );
};

/* ─── MAIN COMPOSITION ───────────────────────────────────────── */
export const AgriVisionDemo: React.FC = () => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const scenes = manifest.scenes;

  const activeScene =
    scenes.find((s) => frame >= s.startFrame && frame < s.startFrame + s.durationInFrames) ||
    scenes[scenes.length - 1];

  const bgScale = interpolate(frame, [0, durationInFrames], [1.02, 1.12], {
    extrapolateRight: 'clamp',
  });
  const progressPct = Math.min(100, (frame / durationInFrames) * 100);

  return (
    <AbsoluteFill style={{ backgroundColor: BG_DARK, fontFamily: fontSans }}>
      {/* Animated Crop Fields Backdrop */}
      <AbsoluteFill style={{ overflow: 'hidden' }}>
        <Img
          src={staticFile('assets/crop-fields-bg.jpg')}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            transform: `scale(${bgScale})`,
            filter: 'brightness(0.55) saturate(1.1)',
          }}
        />
        <AbsoluteFill
          style={{
            background:
              'radial-gradient(circle at 50% 40%, rgba(7, 20, 15, 0.45) 0%, rgba(5, 12, 9, 0.85) 100%)',
          }}
        />
      </AbsoluteFill>

      {/* Persistent Top Telemetry Bar */}
      <div
        style={{
          position: 'absolute',
          top: 28,
          left: 72,
          right: 72,
          height: 56,
          borderRadius: 16,
          background: 'rgba(9, 18, 14, 0.82)',
          border: '1px solid rgba(16, 185, 129, 0.28)',
          backdropFilter: 'blur(10px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 24px',
          zIndex: 30,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <span
            style={{
              width: 12,
              height: 12,
              borderRadius: '50%',
              background: EMERALD_BRIGHT,
              boxShadow: '0 0 12px #34d399',
            }}
          />
          <span style={{ fontSize: 20, fontWeight: 800, color: '#fff' }}>
            AgriVision <span style={{ color: EMERALD_BRIGHT }}>AI</span>
          </span>
          <span style={{ fontFamily: fontMono, fontSize: 15, color: '#6ee7b7' }}>
            // {activeScene.title}
          </span>
        </div>
        <div style={{ fontFamily: fontMono, fontSize: 16, color: '#a7f3d0', fontWeight: 700 }}>
          0{activeScene.index} / 0{scenes.length}
        </div>
      </div>

      {/* Synchronized Voiceover Scenes */}
      {scenes.map((scene) => (
        <Sequence
          key={scene.id}
          from={scene.startFrame}
          durationInFrames={scene.durationInFrames}
        >
          <Audio src={staticFile(scene.audioFile)} />
          {scene.id === 'intro' && <IntroScene scene={scene} />}
          {scene.id === 'architecture' && <ArchitectureScene scene={scene} />}
          {scene.id === 'scanner' && <ScannerScene scene={scene} />}
          {scene.id === 'gradcam' && <GradCamScene scene={scene} />}
          {scene.id === 'satellite_market' && <SatelliteMarketScene scene={scene} />}
          {scene.id === 'cloud_ai' && <CloudAiScene scene={scene} />}
          {scene.id === 'outro' && <OutroScene scene={scene} />}
        </Sequence>
      ))}

      {/* Persistent Synchronized Narration Caption + Timeline Progress Bar */}
      <div
        style={{
          position: 'absolute',
          left: 72,
          right: 72,
          bottom: 22,
          zIndex: 40,
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
        }}
      >
        <div
          style={{
            background: 'rgba(6, 14, 11, 0.88)',
            border: '1px solid rgba(52, 211, 153, 0.3)',
            borderRadius: 16,
            padding: '12px 24px',
            backdropFilter: 'blur(12px)',
            textAlign: 'center',
            color: '#ecfdf5',
            fontSize: 19,
            lineHeight: 1.35,
            fontWeight: 500,
            boxShadow: '0 10px 30px rgba(0, 0, 0, 0.45)',
          }}
        >
          {activeScene.text}
        </div>
        <div
          style={{
            height: 6,
            borderRadius: 999,
            background: 'rgba(255, 255, 255, 0.12)',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              height: '100%',
              width: `${progressPct}%`,
              background: 'linear-gradient(90deg, #10b981, #34d399, #38bdf8)',
            }}
          />
        </div>
      </div>
    </AbsoluteFill>
  );
};
