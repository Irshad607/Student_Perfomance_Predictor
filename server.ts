import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: "10mb" })); // raised for base64 image payloads

  // ─── Health check ─────────────────────────────────────────────────────────
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok", timestamp: new Date().toISOString() });
  });

  // ─── Chatbot endpoint (multi-turn, intelligent) ───────────────────────────
  // Accepts: { message, context, history }
  // Returns: { reply }
  app.post("/api/chat", async (req, res) => {
    try {
      const { message, context, history } = req.body as {
        message: string;
        context: any[];
        history?: { role: "user" | "assistant"; text: string }[];
      };

      if (!message?.trim()) {
        return res.status(400).json({ error: "Message is required" });
      }

      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
        return res.json({
          reply: buildAdvancedReply(message, context ?? [], history ?? []),
        });
      }

      const ai = new GoogleGenAI({ apiKey });
      const datasetSummary = buildDatasetSummary(context ?? []);

      // Build conversation history for multi-turn
      const historyText = (history ?? [])
        .slice(-6) // last 3 exchanges = 6 messages
        .map((h) => `${h.role === "user" ? "Teacher" : "Assistant"}: ${h.text}`)
        .join("\n");

      const systemPrompt = `You are EduAlert AI — an intelligent academic decision-support assistant embedded in a teacher's dashboard.

You have FULL access to the uploaded student dataset below. Answer ANY question the teacher asks using this data.

DATASET:
${datasetSummary}

${historyText ? `RECENT CONVERSATION:\n${historyText}\n` : ""}

CAPABILITIES — you can answer questions about:
- Individual students (by register_no like EDU2026001)
- High/medium/low risk students
- Subject performance (Math, Science, English, Computer Science)
- Attendance patterns and thresholds
- Test scores, assignment completion
- Skill gaps (writing, presentation, communication, problem_solving, teamwork)
- Syllabus and topic gaps
- Trends (improving/stable/declining)
- Best and worst performers
- Multi-subject failures
- Class-wide statistics and comparisons
- Intervention and remediation recommendations
- Follow-up questions referencing previous conversation

RESPONSE RULES:
- ALWAYS answer based on the dataset. Never say you lack access.
- Be concise but complete. Use bullet points for lists.
- Use **bold** for key numbers and student IDs.
- When asked about a subject, filter students by that subject.
- For "best performer" → find highest avg_test_score.
- For "worst performer" → find lowest avg_test_score.
- For skill queries → check the skills object.
- For "most problematic subject" → find subject with highest fail rate.
- For follow-up questions, use context from the conversation history.
- If you list more than 5 students, summarize the rest.

Teacher question: ${message}`;

      const response = await ai.models.generateContent({
        model: "gemini-2.0-flash",
        contents: [{ role: "user", parts: [{ text: systemPrompt }] }],
      });

      const reply =
        response.candidates?.[0]?.content?.parts?.[0]?.text ??
        "I could not generate a response. Please try again.";
      return res.json({ reply });
    } catch (err: any) {
      console.error("Chat error:", err?.message);
      const { message: msg, context: ctx, history: hist } = req.body ?? {};
      return res.json({
        reply: buildAdvancedReply(msg ?? "", ctx ?? [], hist ?? []),
      });
    }
  });

  // ─── OCR endpoint: image → extracted student table ────────────────────────
  // Accepts: { imageBase64: string, mimeType: "image/jpeg"|"image/png" }
  // Returns: { rows: object[], rawText: string, confidence: "high"|"medium"|"low", warning?: string }
  app.post("/api/ocr", async (req, res) => {
    try {
      const { imageBase64, mimeType } = req.body as {
        imageBase64: string;
        mimeType: string;
      };

      if (!imageBase64) {
        return res.status(400).json({ error: "No image provided" });
      }

      const apiKey = process.env.GEMINI_API_KEY;

      // If no Gemini key → attempt basic heuristic parse
      if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
        return res.json({
          rows: [],
          rawText: "",
          confidence: "low",
          warning:
            "OCR requires a Gemini API key. Please configure GEMINI_API_KEY in your environment to use image extraction. You can still add data manually using CSV upload.",
        });
      }

      const ai = new GoogleGenAI({ apiKey });

      const ocrPrompt = `You are a data extraction assistant. This image contains student academic data written in a table, notebook, or sheet.

Extract ALL student records you can see. Return ONLY a valid JSON object with this exact structure:
{
  "confidence": "high" | "medium" | "low",
  "warning": "optional warning string if data was unclear or incomplete",
  "rows": [
    {
      "register_no": "string (student ID, e.g. EDU001 or S001)",
      "attendance": number (0-100, percentage),
      "test_score": number (0-100),
      "assignments": number (0-100, completion percentage),
      "subject": "string (if present, else empty string)",
      "notes": "string (any other relevant info)"
    }
  ]
}

RULES:
- Extract every row of data you can find, even if some columns are missing.
- Convert any raw marks to percentages if max marks is visible (e.g. 45/50 → 90).
- If attendance is written as days (e.g. 38/50), convert to percentage.
- If a field is missing or unreadable, use null for that field.
- Set confidence: "high" if most data is clear, "medium" if some parts unclear, "low" if very hard to read.
- Add a warning if data seems incomplete or ambiguous.
- Return ONLY the JSON — no explanation, no markdown, no backticks.`;

      const response = await ai.models.generateContent({
        model: "gemini-2.0-flash",
        contents: [
          {
            role: "user",
            parts: [
              {
                inlineData: {
                  mimeType: mimeType || "image/jpeg",
                  data: imageBase64,
                },
              },
              { text: ocrPrompt },
            ],
          },
        ],
      });

      const rawText =
        response.candidates?.[0]?.content?.parts?.[0]?.text ?? "";

      // Parse JSON from response
      let parsed: any;
      try {
        // Strip any accidental markdown fences
        const cleaned = rawText
          .replace(/```json/g, "")
          .replace(/```/g, "")
          .trim();
        parsed = JSON.parse(cleaned);
      } catch {
        // If JSON parse fails, return low confidence with raw text
        return res.json({
          rows: [],
          rawText,
          confidence: "low",
          warning:
            "Unable to read image clearly. The data format was not recognizable. Please upload a clearer image or use CSV upload instead.",
        });
      }

      return res.json({
        rows: parsed.rows ?? [],
        rawText,
        confidence: parsed.confidence ?? "medium",
        warning: parsed.warning,
      });
    } catch (err: any) {
      console.error("OCR error:", err?.message);
      return res.status(500).json({
        rows: [],
        rawText: "",
        confidence: "low",
        warning:
          "Unable to read image clearly. Please upload a clearer image or use CSV upload instead.",
      });
    }
  });

  // ─── Vite dev middleware ───────────────────────────────────────────────────
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`EduAlert Server running on http://localhost:${PORT}`);
  });
}

// ─── Build rich dataset summary for Gemini ────────────────────────────────
function buildDatasetSummary(students: any[]): string {
  if (!students.length) return "No dataset loaded yet.";

  const high = students.filter((s) => s.risk_level === "High");
  const med = students.filter((s) => s.risk_level === "Medium");
  const low = students.filter((s) => s.risk_level === "Low");
  const failing = students.filter((s) => s.prediction === "FAIL");
  const multiFail = students.filter((s) => s.multi_subject_fail);
  const declining = students.filter((s) => s.trendLabel === "Declining");
  const improving = students.filter((s) => s.trendLabel === "Improving");
  const lowAtt = students.filter((s) => s.avg_attendance < 75);

  const avgAtt = Math.round(students.reduce((a, s) => a + s.avg_attendance, 0) / students.length);
  const avgScore = Math.round(students.reduce((a, s) => a + s.avg_test_score, 0) / students.length);
  const avgAssign = Math.round(students.reduce((a, s) => a + s.avg_assignments, 0) / students.length);

  // Subject breakdown
  const subjects = ["Math", "Science", "English", "Computer Science"];
  const subjectStats = subjects.map((sub) => {
    const inSub = students.filter((s) =>
      s.subjects?.some((sr: any) => sr.subject === sub)
    );
    const failed = inSub.filter((s) =>
      s.subjects?.find((sr: any) => sr.subject === sub)?.prediction === "FAIL"
    );
    const scores = inSub.flatMap((s) =>
      s.subjects?.filter((sr: any) => sr.subject === sub).map((sr: any) => sr.test_score) ?? []
    );
    const avg = scores.length ? Math.round(scores.reduce((a: number, b: number) => a + b, 0) / scores.length) : 0;
    return `${sub}: ${inSub.length} students, ${failed.length} failing, avg score ${avg}%`;
  });

  // Skill averages
  const skillKeys = ["writing", "presentation", "communication", "problem_solving", "teamwork"];
  const skillAvgs = skillKeys.map((k) => {
    const vals = students.map((s) => s.skills?.[k] ?? 65).filter((v) => !isNaN(v));
    const avg = vals.length ? Math.round(vals.reduce((a: number, b: number) => a + b, 0) / vals.length) : 0;
    return `${k}: ${avg}%`;
  });

  // Full student records
  const records = students.map((s) => {
    const skillStr = s.skills
      ? Object.entries(s.skills).map(([k, v]) => `${k}=${v}`).join(",")
      : "";
    const reasons = s.reasons?.map((r: any) => r.message).join("; ") ?? "";
    const actions = s.interventions?.slice(0, 2).map((iv: any) => iv.action).join("; ") ?? "";
    const failedSubs = s.failed_subjects?.join(",") ?? "";
    const weakTopics = s.weak_topics?.join(",") ?? "";
    return [
      s.register_no,
      s.risk_level,
      s.prediction,
      `att=${s.avg_attendance}%`,
      `score=${s.avg_test_score}%`,
      `assign=${s.avg_assignments}%`,
      `trend=${s.trendLabel}`,
      `subject=${s.primary_subject}`,
      `multifail=${s.multi_subject_fail ? "yes" : "no"}`,
      failedSubs ? `failed_in=${failedSubs}` : "",
      weakTopics ? `weak_topics=${weakTopics}` : "",
      skillStr ? `skills=[${skillStr}]` : "",
      reasons ? `reasons=[${reasons}]` : "",
      actions ? `actions=[${actions}]` : "",
    ]
      .filter(Boolean)
      .join(" | ");
  });

  return [
    `=== CLASS OVERVIEW ===`,
    `Total: ${students.length} | Pass: ${students.length - failing.length} | Fail: ${failing.length}`,
    `Risk — High: ${high.length}, Medium: ${med.length}, Low: ${low.length}`,
    `Avg attendance: ${avgAtt}% | Avg test score: ${avgScore}% | Avg assignments: ${avgAssign}%`,
    `Multi-subject failures: ${multiFail.length} | Declining trend: ${declining.length} | Improving: ${improving.length}`,
    `Low attendance (<75%): ${lowAtt.length} students`,
    ``,
    `=== SUBJECT BREAKDOWN ===`,
    ...subjectStats,
    ``,
    `=== SKILL AVERAGES ===`,
    skillAvgs.join(" | "),
    ``,
    `=== STUDENT RECORDS ===`,
    ...records,
  ].join("\n");
}

// ─── Advanced rule-based engine (fallback when no API key) ────────────────
function buildAdvancedReply(
  message: string,
  students: any[],
  history: { role: string; text: string }[]
): string {
  if (!students.length) {
    return "No dataset is loaded yet. Please upload student CSV files first using the Upload Dataset section.";
  }

  const q = message.toLowerCase().trim();

  // ── Helpers ────────────────────────────────────────────────────────────
  const avg = (arr: number[]) =>
    arr.length ? Math.round(arr.reduce((a, b) => a + b, 0) / arr.length) : 0;

  const fmt = (s: any) =>
    `${s.register_no} — Att: ${s.avg_attendance}%, Score: ${s.avg_test_score}%, Risk: ${s.risk_level}, Trend: ${s.trendLabel}`;

  // Extract student ID from message (EDU2026001, EDU001, S001, etc.)
  const idMatch = message.match(/[A-Z]{1,3}\d{2,8}/i);
  const mentionedId = idMatch ? idMatch[0].toUpperCase() : null;

  // Extract subject from message
  const subjectMap: Record<string, string> = {
    math: "Math", maths: "Math", mathematics: "Math",
    science: "Science", physics: "Science", chemistry: "Science",
    english: "English",
    "computer science": "Computer Science", cs: "Computer Science",
    computing: "Computer Science",
  };
  let mentionedSubject: string | null = null;
  for (const [key, val] of Object.entries(subjectMap)) {
    if (q.includes(key)) { mentionedSubject = val; break; }
  }

  // ── Individual student queries ─────────────────────────────────────────
  if (mentionedId) {
    const student = students.find(
      (s) => s.register_no.toUpperCase() === mentionedId
    );
    if (!student) {
      return `Student **${mentionedId}** was not found in the current dataset. Please check the register number.`;
    }

    // Why failing / reasons
    if (q.includes("why") || q.includes("reason") || q.includes("failing") || q.includes("at risk")) {
      if (!student.reasons?.length) {
        return `**${mentionedId}** has no critical risk factors. Prediction: **${student.prediction}** with ${Math.round(student.confidence * 100)}% confidence.`;
      }
      return (
        `**Why ${mentionedId} is ${student.risk_level} risk (${student.prediction}):**\n` +
        student.reasons.map((r: any) => `• ${r.message}`).join("\n")
      );
    }

    // How to improve / recommendations
    if (q.includes("improve") || q.includes("help") || q.includes("action") ||
        q.includes("should") || q.includes("recommend") || q.includes("how can")) {
      if (!student.interventions?.length) {
        return `**${mentionedId}** has no specific interventions assigned. Current performance looks acceptable.`;
      }
      return (
        `**Recommended actions for ${mentionedId}:**\n` +
        student.interventions
          .slice(0, 5)
          .map((iv: any) => `• [${iv.priority}] ${iv.action}`)
          .join("\n")
      );
    }

    // Skills
    if (q.includes("skill") || q.includes("writing") || q.includes("presentation") ||
        q.includes("communication")) {
      const sk = student.skills;
      if (!sk) return `No skill data available for **${mentionedId}**.`;
      const weakSkills = Object.entries(sk).filter(([, v]) => (v as number) < 50);
      return (
        `**${mentionedId} Skill Profile:**\n` +
        Object.entries(sk).map(([k, v]) => `• ${k.replace("_", " ")}: **${v}%**${(v as number) < 50 ? " ⚠ Weak" : ""}`).join("\n") +
        (weakSkills.length ? `\n\n**Weak skills:** ${weakSkills.map(([k]) => k.replace("_", " ")).join(", ")}` : "")
      );
    }

    // Subject breakdown
    if (q.includes("subject") || mentionedSubject) {
      if (!student.subjects?.length) return `No per-subject data for **${mentionedId}**.`;
      return (
        `**${mentionedId} Subject Breakdown:**\n` +
        student.subjects
          .map((s: any) => `• ${s.subject}: ${s.prediction} | Att: ${s.attendance}%, Score: ${s.test_score}%`)
          .join("\n")
      );
    }

    // General profile
    return (
      `**${mentionedId} Full Profile:**\n` +
      `• Prediction: **${student.prediction}** (${Math.round(student.confidence * 100)}% confidence)\n` +
      `• Risk: **${student.risk_level}** | Trend: **${student.trendLabel}**\n` +
      `• Attendance: ${student.avg_attendance}% | Test Score: ${student.avg_test_score}% | Assignments: ${student.avg_assignments}%\n` +
      `• Primary subject: ${student.primary_subject}\n` +
      (student.multi_subject_fail ? `• ⚠ Failing in: ${student.failed_subjects?.join(", ")}\n` : "") +
      (student.weak_topics?.length ? `• Weak topics: ${student.weak_topics.join(", ")}\n` : "") +
      (student.reasons?.length ? `• Top issue: ${student.reasons[0].message}` : "• No critical issues detected")
    );
  }

  // ── Best/top performer ─────────────────────────────────────────────────
  if (q.includes("best") || q.includes("top performer") || q.includes("highest score") || q.includes("topper")) {
    let pool = [...students];
    if (mentionedSubject) {
      pool = pool.filter((s) =>
        s.subjects?.some((sr: any) => sr.subject === mentionedSubject)
      );
    }
    const sorted = pool.sort((a, b) => b.avg_test_score - a.avg_test_score).slice(0, 5);
    return (
      `**Top Performers${mentionedSubject ? " in " + mentionedSubject : ""}:**\n` +
      sorted.map((s, i) => `${i + 1}. ${s.register_no} — Score: **${s.avg_test_score}%**, Att: ${s.avg_attendance}%`).join("\n")
    );
  }

  // ── Worst/lowest performer ─────────────────────────────────────────────
  if (q.includes("worst") || q.includes("lowest") || q.includes("bottom") || q.includes("weakest student")) {
    let pool = [...students];
    if (mentionedSubject) {
      pool = pool.filter((s) =>
        s.subjects?.some((sr: any) => sr.subject === mentionedSubject)
      );
    }
    const sorted = pool.sort((a, b) => a.avg_test_score - b.avg_test_score).slice(0, 5);
    return (
      `**Lowest Performers${mentionedSubject ? " in " + mentionedSubject : ""}:**\n` +
      sorted.map((s, i) => `${i + 1}. ${s.register_no} — Score: **${s.avg_test_score}%**, Risk: ${s.risk_level}`).join("\n")
    );
  }

  // ── High risk ──────────────────────────────────────────────────────────
  if (q.includes("high risk") || q.includes("at risk") || (q.includes("risk") && !q.includes("medium") && !q.includes("low"))) {
    const high = students.filter((s) => s.risk_level === "High");
    if (!high.length) return "✅ No students are currently flagged as high risk.";
    return (
      `**High Risk Students (${high.length} total):**\n` +
      high.slice(0, 10).map((s) => `• **${s.register_no}** — ${s.avg_attendance}% att, ${s.avg_test_score}% score, ${s.trendLabel}`).join("\n") +
      (high.length > 10 ? `\n• ...and ${high.length - 10} more` : "")
    );
  }

  // ── Medium risk ────────────────────────────────────────────────────────
  if (q.includes("medium risk")) {
    const med = students.filter((s) => s.risk_level === "Medium");
    if (!med.length) return "No students are currently at medium risk.";
    return `**Medium Risk Students (${med.length}):**\n` + med.slice(0, 10).map((s) => `• ${fmt(s)}`).join("\n");
  }

  // ── Low attendance ─────────────────────────────────────────────────────
  if (q.includes("attendance") || q.includes("absent") || q.includes("bunking")) {
    const threshold = (() => {
      const m = q.match(/(\d+)\s*%/);
      return m ? parseInt(m[1]) : 75;
    })();
    const low = students.filter((s) => s.avg_attendance < threshold);
    if (!low.length) return `All students have attendance ≥ ${threshold}%.`;
    const sorted = low.sort((a, b) => a.avg_attendance - b.avg_attendance);
    return (
      `**Students with Attendance < ${threshold}% (${sorted.length} total):**\n` +
      sorted.slice(0, 10).map((s) => `• **${s.register_no}** — ${s.avg_attendance}% (${s.risk_level} risk)`).join("\n")
    );
  }

  // ── Failing prediction ─────────────────────────────────────────────────
  if (q.includes("fail") || q.includes("failing") || q.includes("predicted to fail")) {
    const failing = students.filter((s) => s.prediction === "FAIL");
    if (!failing.length) return "✅ No students are currently predicted to fail.";
    return (
      `**Students Predicted to Fail (${failing.length}):**\n` +
      failing.slice(0, 10).map((s) => `• **${s.register_no}** — Score: ${s.avg_test_score}%, ${s.risk_level} risk, ${s.trendLabel}`).join("\n")
    );
  }

  // ── Multi-subject failures ─────────────────────────────────────────────
  if (q.includes("multi") || q.includes("multiple subject") || q.includes("more than one subject")) {
    const mf = students.filter((s) => s.multi_subject_fail);
    if (!mf.length) return "No students are currently failing in multiple subjects.";
    return (
      `**Multi-Subject Failures (${mf.length} students):**\n` +
      mf.slice(0, 10).map((s) => `• **${s.register_no}** — Failing: ${s.failed_subjects?.join(", ") ?? "multiple"}`).join("\n")
    );
  }

  // ── Trend queries ──────────────────────────────────────────────────────
  if (q.includes("declin") || (q.includes("trend") && q.includes("down"))) {
    const d = students.filter((s) => s.trendLabel === "Declining");
    if (!d.length) return "No students show a declining trend.";
    return `**Declining Students (${d.length}):**\n` + d.slice(0, 10).map((s) => `• **${s.register_no}** — Score: ${s.avg_test_score}%, ${s.risk_level} risk`).join("\n");
  }
  if (q.includes("improv") || (q.includes("trend") && q.includes("up"))) {
    const imp = students.filter((s) => s.trendLabel === "Improving");
    if (!imp.length) return "No students show an improving trend currently.";
    return `**Improving Students (${imp.length}):**\n` + imp.slice(0, 10).map((s) => `• **${s.register_no}** — Score: ${s.avg_test_score}%, ${s.risk_level} risk`).join("\n");
  }
  if (q.includes("stable")) {
    const st = students.filter((s) => s.trendLabel === "Stable");
    return `**Stable Students (${st.length}):**\n` + st.slice(0, 8).map((s) => `• **${s.register_no}** — Score: ${s.avg_test_score}%`).join("\n");
  }

  // ── Skill queries ──────────────────────────────────────────────────────
  const skillKeywords: Record<string, string> = {
    writing: "writing", presentation: "presentation",
    communication: "communication", "problem solving": "problem_solving",
    "problem_solving": "problem_solving", teamwork: "teamwork",
  };
  for (const [kw, skillKey] of Object.entries(skillKeywords)) {
    if (q.includes(kw)) {
      const threshold = 50;
      const weak = students.filter((s) => (s.skills?.[skillKey] ?? 65) < threshold);
      if (!weak.length) return `No students are weak in **${kw}** (all scores ≥ ${threshold}%).`;
      return (
        `**Students weak in ${kw} (<${threshold}%):**\n` +
        weak.slice(0, 10).map((s) => `• **${s.register_no}** — ${kw}: **${s.skills?.[skillKey] ?? "?"}%**, ${s.risk_level} risk`).join("\n")
      );
    }
  }

  // ── Subject-specific queries ───────────────────────────────────────────
  if (mentionedSubject) {
    const inSub = students.filter((s) =>
      s.subjects?.some((sr: any) => sr.subject === mentionedSubject)
    );
    const failingInSub = inSub.filter((s) =>
      s.subjects?.find((sr: any) => sr.subject === mentionedSubject)?.prediction === "FAIL"
    );
    const scores = inSub.flatMap((s) =>
      s.subjects?.filter((sr: any) => sr.subject === mentionedSubject).map((sr: any) => sr.test_score) ?? []
    );
    const avgScore = avg(scores);

    return (
      `**${mentionedSubject} Performance:**\n` +
      `• Students in subject: **${inSub.length}**\n` +
      `• Failing: **${failingInSub.length}** (${inSub.length ? Math.round(failingInSub.length / inSub.length * 100) : 0}%)\n` +
      `• Average score: **${avgScore}%**\n` +
      (failingInSub.length
        ? `\n**Failing students:**\n` + failingInSub.slice(0, 6).map((s) => `• ${s.register_no}`).join("\n")
        : "• All students passing in this subject ✅")
    );
  }

  // ── Most problematic subject ───────────────────────────────────────────
  if (q.includes("problematic") || q.includes("worst subject") || q.includes("most failed") || q.includes("difficult subject")) {
    const subjects = ["Math", "Science", "English", "Computer Science"];
    const stats = subjects.map((sub) => {
      const inSub = students.filter((s) => s.subjects?.some((sr: any) => sr.subject === sub));
      const failed = inSub.filter((s) => s.subjects?.find((sr: any) => sr.subject === sub)?.prediction === "FAIL");
      return { sub, failRate: inSub.length ? failed.length / inSub.length : 0, failCount: failed.length, total: inSub.length };
    }).sort((a, b) => b.failRate - a.failRate);

    return (
      `**Subject Difficulty Ranking (by failure rate):**\n` +
      stats.map((s, i) => `${i + 1}. **${s.sub}** — ${Math.round(s.failRate * 100)}% fail rate (${s.failCount}/${s.total} students)`).join("\n")
    );
  }

  // ── Weak topics ────────────────────────────────────────────────────────
  if (q.includes("weak topic") || q.includes("topic gap") || q.includes("syllabus")) {
    const topicCounts: Record<string, number> = {};
    students.forEach((s) => {
      (s.weak_topics ?? []).forEach((t: string) => {
        topicCounts[t] = (topicCounts[t] || 0) + 1;
      });
    });
    const sorted = Object.entries(topicCounts).sort(([, a], [, b]) => b - a);
    if (!sorted.length) return "No weak topic data available in the current dataset.";
    return (
      `**Most Common Weak Topics Across Class:**\n` +
      sorted.slice(0, 8).map(([topic, count]) => `• **${topic}** — ${count} student${count > 1 ? "s" : ""} struggling`).join("\n")
    );
  }

  // ── Summary / overview ─────────────────────────────────────────────────
  if (q.includes("summary") || q.includes("overview") || q.includes("report") || q.includes("total") || q.includes("class")) {
    const pass = students.filter((s) => s.prediction === "PASS").length;
    const fail = students.length - pass;
    const high = students.filter((s) => s.risk_level === "High").length;
    const med = students.filter((s) => s.risk_level === "Medium").length;
    const low = students.filter((s) => s.risk_level === "Low").length;
    const attAvg = avg(students.map((s) => s.avg_attendance));
    const scoreAvg = avg(students.map((s) => s.avg_test_score));
    const assignAvg = avg(students.map((s) => s.avg_assignments));
    const mf = students.filter((s) => s.multi_subject_fail).length;
    const dec = students.filter((s) => s.trendLabel === "Declining").length;
    const imp = students.filter((s) => s.trendLabel === "Improving").length;

    return (
      `**Class Performance Summary (${students.length} students):**\n\n` +
      `📊 **Predictions:** ${pass} Pass | ${fail} Fail (${Math.round(pass / students.length * 100)}% pass rate)\n` +
      `⚠️ **Risk:** High: ${high} | Medium: ${med} | Low: ${low}\n` +
      `📈 **Trends:** Improving: ${imp} | Stable: ${students.length - imp - dec} | Declining: ${dec}\n\n` +
      `📋 **Averages:**\n` +
      `• Attendance: **${attAvg}%**${attAvg < 75 ? " ⚠ Below threshold" : " ✅"}\n` +
      `• Test Score: **${scoreAvg}%**\n` +
      `• Assignment completion: **${assignAvg}%**\n\n` +
      `🔴 **Multi-subject failures:** ${mf} students need urgent attention`
    );
  }

  // ── Passing students ───────────────────────────────────────────────────
  if (q.includes("pass") && !q.includes("fail")) {
    const passing = students.filter((s) => s.prediction === "PASS");
    return `**Students Predicted to Pass:** ${passing.length} out of ${students.length} (${Math.round(passing.length / students.length * 100)}%)`;
  }

  // ── Count / how many ──────────────────────────────────────────────────
  if (q.includes("how many") || q.includes("count") || q.includes("number of")) {
    return (
      `**Student Counts:**\n` +
      `• Total: **${students.length}**\n` +
      `• High risk: **${students.filter((s) => s.risk_level === "High").length}**\n` +
      `• Predicted fail: **${students.filter((s) => s.prediction === "FAIL").length}**\n` +
      `• Low attendance: **${students.filter((s) => s.avg_attendance < 75).length}**\n` +
      `• Multi-subject fail: **${students.filter((s) => s.multi_subject_fail).length}**`
    );
  }

  // ── Default: helpful fallback ──────────────────────────────────────────
  return (
    `I can answer questions like:\n` +
    `• "Which students are high risk?"\n` +
    `• "Why is **EDU2026002** failing?"\n` +
    `• "How can **EDU2026005** improve?"\n` +
    `• "Who is the best performer in Math?"\n` +
    `• "Which students are weak in communication?"\n` +
    `• "Which subject is most problematic?"\n` +
    `• "Show students with low attendance"\n` +
    `• "Give a class summary"\n` +
    `• "Show declining students"\n\nTry one of those!`
  );
}

startServer();
