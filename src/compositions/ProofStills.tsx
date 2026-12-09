import React from "react";
import { AbsoluteFill } from "remotion";

export const ProofGitHubStill: React.FC = () => {
  const rows = [
    { icon: "📁", name: ".agents/skills/produce-youtube-pack", msg: "feat: reusable 6-stage Antigravity skill + herk-edit-kit pacing", age: "just now" },
    { icon: "📁", name: "channels/channel-1-default", msg: "brand-voice.md + theme.json (Calm Insider Analyst)", age: "just now" },
    { icon: "📁", name: "episode", msg: "spec.example.json (real episodes strictly gitignored)", age: "just now" },
    { icon: "📁", name: "scripts", msg: "tts_and_align.py, fetch_broll.mjs, render_episode.mjs, upload_to_drive.mjs", age: "just now" },
    { icon: "📁", name: "src", msg: "Remotion 16:9, 9:16, A/B Stills + dark graph-paper glass cards", age: "just now" },
    { icon: "📄", name: ".env.example", msg: "Optional PEXELS_API_KEY + zero-key fallback config", age: "just now" },
    { icon: "📄", name: ".gitignore", msg: "Excludes .env, .venv/, out/, public/audio/, episode/*", age: "just now" },
    { icon: "📄", name: "README.md", msg: "5-minute quickstart + $0/mo local-first architecture", age: "just now" },
  ];

  return (
    <AbsoluteFill
      style={{
        backgroundColor: "#0D1117",
        color: "#E6EDF3",
        fontFamily: "Inter, system-ui, sans-serif",
        padding: "48px 80px",
        display: "flex",
        flexDirection: "column",
        gap: 28,
      }}
    >
      {/* GitHub top header bar */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: 999,
              backgroundColor: "#10B981",
              color: "#0D1117",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontWeight: 900,
              fontSize: 22,
            }}
          >
            GH
          </div>
          <div style={{ fontSize: 30, fontWeight: 700 }}>
            <span style={{ color: "#58A6FF" }}>Skillodev</span> /{" "}
            <span style={{ color: "#F8FAFC", fontWeight: 800 }}>yt-studio-standalone</span>
          </div>
          <span
            style={{
              padding: "4px 14px",
              borderRadius: 999,
              border: "1px solid #30363D",
              color: "#8B949E",
              fontSize: 18,
              fontWeight: 600,
            }}
          >
            Public
          </span>
        </div>
        <div style={{ display: "flex", gap: 14 }}>
          <span style={{ padding: "8px 18px", borderRadius: 8, backgroundColor: "#21262D", border: "1px solid #30363D", fontSize: 18, fontWeight: 600 }}>
            main
          </span>
          <span style={{ padding: "8px 20px", borderRadius: 8, backgroundColor: "#238636", color: "#FFFFFF", fontSize: 18, fontWeight: 700 }}>
            &lt;&gt; Code ▾
          </span>
        </div>
      </div>

      {/* Repo File Tree Table */}
      <div
        style={{
          border: "1px solid #30363D",
          borderRadius: 12,
          overflow: "hidden",
          backgroundColor: "#0D1117",
        }}
      >
        <div
          style={{
            backgroundColor: "#161B22",
            padding: "16px 24px",
            borderBottom: "1px solid #30363D",
            display: "flex",
            justifyContent: "space-between",
            fontSize: 19,
            color: "#8B949E",
          }}
        >
          <span><strong style={{ color: "#E6EDF3" }}>Skillodev</strong> feat: scaffold standalone YouTube Production Studio</span>
          <span style={{ fontFamily: "JetBrains Mono, Consolas, monospace", color: "#10B981" }}>100% Local · $0/mo</span>
        </div>
        {rows.map((r, i) => (
          <div
            key={r.name}
            style={{
              display: "flex",
              alignItems: "center",
              padding: "16px 24px",
              borderBottom: i < rows.length - 1 ? "1px solid #21262D" : "none",
              fontSize: 21,
            }}
          >
            <div style={{ width: 490, fontWeight: 600, color: "#58A6FF" }}>
              {r.icon} {r.name}
            </div>
            <div style={{ flex: 1, color: "#8B949E" }}>{r.msg}</div>
            <div style={{ width: 130, textAlign: "right", color: "#8B949E", fontSize: 18 }}>{r.age}</div>
          </div>
        ))}
      </div>

      {/* README Preview Card */}
      <div
        style={{
          border: "1px solid #30363D",
          borderRadius: 12,
          padding: "24px 30px",
          backgroundColor: "#161B22",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <div>
          <div style={{ fontSize: 16, fontFamily: "JetBrains Mono, Consolas, monospace", color: "#10B981", marginBottom: 6 }}>
            README.md // QUICKSTART
          </div>
          <div style={{ fontSize: 28, fontWeight: 800, color: "#F8FAFC" }}>
            Antigravity Standalone YouTube Production Studio (Zero n8n)
          </div>
        </div>
        <div
          style={{
            padding: "12px 22px",
            borderRadius: 10,
            backgroundColor: "#0D1117",
            border: "1px solid #10B981",
            fontFamily: "JetBrains Mono, Consolas, monospace",
            fontSize: 19,
            color: "#10B981",
          }}
        >
          git clone https://github.com/Skillodev/yt-studio-standalone.git
        </div>
      </div>
    </AbsoluteFill>
  );
};

export const ProofDriveStill: React.FC = () => {
  const files = [
    { name: "long_form.mp4", kind: "MP4 Video · 1920x1080 H.264", badge: "16:9 MAIN", color: "#10B981" },
    { name: "short_1.mp4", kind: "MP4 Video · 1080x1920 H.264", badge: "9:16 SHORT", color: "#F59E0B" },
    { name: "short_2.mp4", kind: "MP4 Video · 1080x1920 H.264", badge: "9:16 SHORT", color: "#F59E0B" },
    { name: "thumbnail_A.png", kind: "PNG Image · 1280x720 Hybrid", badge: "A/B THUMB", color: "#38BDF8" },
    { name: "thumbnail_B.png", kind: "PNG Image · 1280x720 Hybrid", badge: "A/B THUMB", color: "#38BDF8" },
    { name: "metadata.md", kind: "Markdown · 5 Titles, Chapters, Tags", badge: "SEO PACK", color: "#A78BFA" },
    { name: "research_benchmark.md", kind: "Markdown · Outlier Formulas", badge: "RESEARCH", color: "#A78BFA" },
  ];

  return (
    <AbsoluteFill
      style={{
        backgroundColor: "#131314",
        color: "#E3E3E3",
        fontFamily: "Inter, system-ui, sans-serif",
        padding: "48px 80px",
        display: "flex",
        flexDirection: "column",
        gap: 28,
      }}
    >
      {/* Breadcrumb bar */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 26, fontWeight: 700 }}>
          <span style={{ color: "#9AA0A6" }}>My Drive</span>
          <span style={{ color: "#5F6368" }}>›</span>
          <span style={{ color: "#9AA0A6" }}>YouTube Content Factory</span>
          <span style={{ color: "#5F6368" }}>›</span>
          <span style={{ color: "#FFFFFF" }}>YYYY-MM-DD - Episode Title...</span>
        </div>
        <div
          style={{
            padding: "8px 18px",
            borderRadius: 999,
            backgroundColor: "rgba(16, 185, 129, 0.16)",
            border: "1px solid #10B981",
            color: "#10B981",
            fontFamily: "JetBrains Mono, Consolas, monospace",
            fontSize: 18,
            fontWeight: 700,
          }}
        >
          PACK READY · 7/7 FILES
        </div>
      </div>

      {/* Drive File List */}
      <div
        style={{
          border: "1px solid #3C4043",
          borderRadius: 16,
          overflow: "hidden",
          backgroundColor: "#1E1F20",
        }}
      >
        <div
          style={{
            display: "flex",
            padding: "16px 28px",
            borderBottom: "1px solid #3C4043",
            fontSize: 18,
            fontWeight: 700,
            color: "#9AA0A6",
          }}
        >
          <div style={{ width: 420 }}>Name</div>
          <div style={{ flex: 1 }}>Format &amp; Resolution</div>
          <div style={{ width: 220, textAlign: "right" }}>Status</div>
        </div>
        {files.map((f, i) => (
          <div
            key={f.name}
            style={{
              display: "flex",
              alignItems: "center",
              padding: "20px 28px",
              borderBottom: i < files.length - 1 ? "1px solid #2D2E30" : "none",
              fontSize: 22,
            }}
          >
            <div style={{ width: 420, fontWeight: 700, color: "#FFFFFF" }}>{f.name}</div>
            <div style={{ flex: 1, color: "#BDC1C6" }}>{f.kind}</div>
            <div style={{ width: 220, display: "flex", justifyContent: "flex-end" }}>
              <span
                style={{
                  padding: "6px 14px",
                  borderRadius: 999,
                  backgroundColor: `${f.color}22`,
                  border: `1px solid ${f.color}`,
                  color: f.color,
                  fontFamily: "JetBrains Mono, Consolas, monospace",
                  fontSize: 16,
                  fontWeight: 800,
                }}
              >
                ✓ {f.badge}
              </span>
            </div>
          </div>
        ))}
      </div>
    </AbsoluteFill>
  );
};
