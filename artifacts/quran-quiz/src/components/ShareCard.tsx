import { forwardRef } from "react";

interface ShareCardProps {
  score: number;
  correctCount: number;
  totalQuestions: number;
  questionResults: boolean[];
  mode: string;
  difficulty: string;
  challengeUrl: string;
}

const modeLabel: Record<string, string> = {
  surah: "Guess the Surah",
  reciter: "Guess the Reciter",
  both: "Guess Both",
  continue: "Continue the Ayah",
};

const diffLabel: Record<string, string> = {
  easy: "Easy",
  normal: "Normal",
  hard: "Hafiz Mode",
};

const ShareCard = forwardRef<HTMLDivElement, ShareCardProps>(
  ({ score, correctCount, totalQuestions, questionResults, mode, difficulty, challengeUrl }, ref) => {
    const pct = Math.round((correctCount / totalQuestions) * 100);

    return (
      <div
        ref={ref}
        style={{
          width: 360,
          background: "linear-gradient(145deg, #052e16 0%, #14532d 55%, #0a3d1e 100%)",
          borderRadius: 20,
          padding: "28px 24px 22px",
          fontFamily: "'Segoe UI', system-ui, sans-serif",
          color: "#ffffff",
          position: "relative",
          overflow: "hidden",
          boxSizing: "border-box",
        }}
      >
        {/* Decorative circles */}
        <div style={{
          position: "absolute", top: -60, right: -60,
          width: 200, height: 200,
          borderRadius: "50%",
          background: "rgba(255,255,255,0.04)",
          pointerEvents: "none",
        }} />
        <div style={{
          position: "absolute", bottom: -40, left: -40,
          width: 150, height: 150,
          borderRadius: "50%",
          background: "rgba(255,255,255,0.03)",
          pointerEvents: "none",
        }} />

        {/* Header */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 20 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ fontSize: 22 }}>📖</span>
            <span style={{ fontSize: 16, fontWeight: 700, letterSpacing: "0.04em", color: "#86efac" }}>
              QuranQuiz
            </span>
          </div>
          <span style={{
            fontSize: 10, fontWeight: 600, letterSpacing: "0.12em",
            color: "#6ee7b7", textTransform: "uppercase",
          }}>
            quran.quiz
          </span>
        </div>

        {/* Ornamental divider */}
        <div style={{ textAlign: "center", marginBottom: 16, opacity: 0.5 }}>
          <span style={{ fontSize: 18, color: "#fbbf24", letterSpacing: "0.3em" }}>✦ ❖ ✦</span>
        </div>

        {/* Score section */}
        <div style={{ textAlign: "center", marginBottom: 18 }}>
          <div style={{
            fontSize: 76, fontWeight: 800, lineHeight: 1,
            background: "linear-gradient(180deg, #ffffff 0%, #86efac 100%)",
            WebkitBackgroundClip: "text",
            WebkitTextFillColor: "transparent",
            backgroundClip: "text",
            marginBottom: 4,
          }}>
            {score}
          </div>
          <div style={{ fontSize: 13, letterSpacing: "0.22em", color: "#6ee7b7", fontWeight: 600, textTransform: "uppercase" }}>
            Points Scored
          </div>
          <div style={{
            marginTop: 10, display: "inline-block",
            background: "rgba(255,255,255,0.1)",
            borderRadius: 999,
            padding: "5px 18px",
            fontSize: 14, fontWeight: 600, color: "#ffffff",
          }}>
            {correctCount} / {totalQuestions} correct &nbsp;·&nbsp; {pct}%
          </div>
        </div>

        {/* Emoji results row */}
        <div style={{
          display: "flex", justifyContent: "center", gap: 4,
          marginBottom: 16, fontSize: 20,
        }}>
          {questionResults.map((r, i) => (
            <span key={i}>{r ? "🟩" : "🟥"}</span>
          ))}
        </div>

        {/* Mode + difficulty pills */}
        <div style={{
          display: "flex", justifyContent: "center", gap: 8,
          marginBottom: 20,
        }}>
          {[modeLabel[mode] ?? mode, diffLabel[difficulty] ?? difficulty].map((label, i) => (
            <span key={i} style={{
              fontSize: 11, fontWeight: 600, letterSpacing: "0.06em",
              background: "rgba(255,255,255,0.12)",
              borderRadius: 999,
              padding: "4px 12px",
              color: "#d1fae5",
            }}>
              {label}
            </span>
          ))}
        </div>

        {/* Ornamental divider */}
        <div style={{ textAlign: "center", marginBottom: 14, opacity: 0.4 }}>
          <span style={{ fontSize: 14, color: "#fbbf24", letterSpacing: "0.3em" }}>✦ ❖ ✦</span>
        </div>

        {/* Challenge CTA */}
        <div style={{ textAlign: "center" }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: "#fbbf24", marginBottom: 4, letterSpacing: "0.04em" }}>
            🏆 Can you beat my score?
          </div>
          <div style={{
            fontSize: 10, color: "#86efac", opacity: 0.8,
            wordBreak: "break-all", letterSpacing: "0.02em",
          }}>
            {challengeUrl.replace(/^https?:\/\//, "")}
          </div>
        </div>
      </div>
    );
  }
);

ShareCard.displayName = "ShareCard";
export default ShareCard;
