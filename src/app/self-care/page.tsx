import SelfCareContent from "./self-care-content";
import WritingContent from "@/app/escrita/writing-content";
import ConsultationSection from "@/app/consultas/consultation-section";
import { SectorSection } from "@/components/layout/sector-section";

export default function SelfCarePage() {
  return <div className="mx-auto max-w-7xl space-y-12">
    <SelfCareContent />
    <SectorSection id="escrita" label="Escrita"><WritingContent /></SectorSection>
    <SectorSection id="consultas-autocuidado" label="Consultas de autocuidado"><ConsultationSection personas={["Psicólogo", "Dermatologista"]} title="Consultas de autocuidado" /></SectorSection>
  </div>;
}
