import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { db } from "@/lib/db";
import { generateQuestion, QuotaExceededError, TOTAL_QUESTIONS, type InterviewLanguage } from "@/lib/gemini";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";

const VALID_LANGUAGES: InterviewLanguage[] = ["english", "hindi", "hinglish"];

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ sessionId: string }> }
) {
  const session = await getSession();
  if (!session || !session.hasUnlocked) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const ip = getClientIp(req);
  const rl = checkRateLimit(`interview-start:${ip}`, { windowMs: 60 * 60 * 1000, max: 30 });
  if (rl.limited) {
    return NextResponse.json(
      { error: "Too many requests. Please wait before starting a new interview." },
      { status: 429 }
    );
  }

  const { sessionId } = await params;

  const interviewSession = await db.interviewSession.findUnique({
    where: { id: sessionId },
    include: {
      stageProfile: true,
      questions: { orderBy: { questionNo: "asc" } },
    },
  });

  if (!interviewSession) {
    return NextResponse.json({ error: "Session not found" }, { status: 404 });
  }

  const user = await db.user.findUnique({ where: { firebaseUid: session.uid } });
  if (!user || interviewSession.userId !== user.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  if (interviewSession.questions.length > 0) {
    const currentQuestion = interviewSession.questions.find((q) => q.answerText === null);
    return NextResponse.json({
      question: currentQuestion ?? interviewSession.questions[interviewSession.questions.length - 1],
      language: interviewSession.language,
      alreadyStarted: true,
      totalQuestions: TOTAL_QUESTIONS,
    });
  }

  const body = await req.json().catch(() => ({}));
  const language: InterviewLanguage = VALID_LANGUAGES.includes(body.language)
    ? body.language
    : "english";

  await db.interviewSession.update({
    where: { id: sessionId },
    data: { language },
  });

  const { stageProfile } = interviewSession;

  let generated;
  try {
    generated = await generateQuestion({
      section: interviewSession.section,
      stage: stageProfile.stage,
      stream: stageProfile.stream,
      subjects: stageProfile.subjects,
      graduationDegree: stageProfile.graduationDegree,
      history: [],
      questionNo: 1,
      language,
    });
  } catch (err) {
    if (err instanceof QuotaExceededError) {
      return NextResponse.json(
        { error: "quota_exceeded", message: "AI is temporarily unavailable. Please try again shortly." },
        { status: 503 }
      );
    }
    throw err;
  }

  const question = await db.interviewQuestion.create({
    data: {
      sessionId,
      questionNo: 1,
      questionText: generated.question,
      options: generated.options,
    },
  });

  return NextResponse.json({ question, language, totalQuestions: TOTAL_QUESTIONS });
}
