import Link from "next/link";

export default function RotinaPage() {
  return (
    <div className="mx-auto max-w-[90rem]">
      <div className="mb-3 flex justify-end">
        <Link href="/rotina/anterior" className="rounded-lg px-2 py-1.5 text-xs font-medium text-text-secondary hover:bg-surface-hover hover:text-text">
          Abrir rotina anterior
        </Link>
      </div>
      <iframe
        title="Agenda da Rotina Pessoal"
        src="/rotina/painel"
        allow="microphone 'self'"
        className="h-[81dvh] min-h-[32rem] w-full rounded-2xl border border-border bg-white lg:h-[83dvh]"
      />
    </div>
  );
}
