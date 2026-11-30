import { ClubJoinClient } from "./ClubJoinClient";

export default async function ClubJoinPage({
  params,
}: {
  params: Promise<{ empresaId: string }>;
}) {
  const { empresaId } = await params;
  return <ClubJoinClient empresaId={empresaId} />;
}
