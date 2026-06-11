import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { db } from "@/lib/db";
import DiscoverClient from "./DiscoverClient";

export const metadata = { title: "Discover careers — careefin" };

export default async function DiscoverPage({
  searchParams,
}: {
  searchParams?: Promise<{ section?: string }>;
}) {
  const session = await getSession();
  if (!session || !session.hasUnlocked) redirect("/auth/login");

  const params = await searchParams;
  const section = params?.section ?? "";

  if (!["STREAMS", "DEGREES"].includes(section)) {
    redirect("/dashboard");
  }

  const user = await db.user.findUnique({ where: { firebaseUid: session.uid } });
  if (!user) redirect("/dashboard");

  // Verify user has a completed interview for this section
  const completedSession = await db.interviewSession.findFirst({
    where: { userId: user.id, section, status: "COMPLETED" },
    orderBy: { completedAt: "desc" },
  });

  if (!completedSession) redirect("/dashboard");

  const sectionLabel = section === "STREAMS" ? "Stream" : "Degree";

  return <DiscoverClient section={section} sectionLabel={sectionLabel} />;
}
