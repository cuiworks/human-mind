import { QuizWorkspace } from "@/components/QuizWorkspace";

export default async function QuizPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <QuizWorkspace sessionId={id} />;
}
