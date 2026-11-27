import { TrainWorkspace } from "@/components/TrainWorkspace";

export default async function TrainPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <TrainWorkspace sessionId={id} />;
}
