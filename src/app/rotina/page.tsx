export default async function RotinaPage({
  searchParams,
}: {
  searchParams: Promise<{ exemplo?: string | string[] }>;
}) {
  const { exemplo } = await searchParams;

  return (
    <iframe
      title="Agenda da Rotina Pessoal"
      src={exemplo === "1" ? "/rotina/painel?exemplo=1" : "/rotina/painel"}
      allow="microphone 'self'; autoplay 'self'"
      className="block h-full w-full border-0 bg-white"
    />
  );
}
