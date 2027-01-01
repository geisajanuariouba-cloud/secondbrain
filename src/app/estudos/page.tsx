import EstudosContent from "./estudos-content";
import VestibularesContent from "@/app/vestibulares/vestibulares-content";
import ConsultationSection from "@/app/consultas/consultation-section";
import { SectorSection } from "@/components/layout/sector-section";

export default function EstudosPage() {
  return <div className="mx-auto max-w-7xl space-y-12">
    <EstudosContent />
    <SectorSection id="vestibulares" label="Vestibulares"><VestibularesContent /></SectorSection>
    <SectorSection id="consulta-estudos" label="Consulta de estudos"><ConsultationSection personas={["Mentor de Estudos"]} title="Consulta de estudos" /></SectorSection>
  </div>;
}
