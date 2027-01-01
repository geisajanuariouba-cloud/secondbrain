import SaudeContent from "./saude-content";
import AlimentacaoContent from "@/app/alimentacao/alimentacao-content";
import AguaContent from "@/app/agua/agua-content";
import AcademiaContent from "@/app/academia/academia-content";
import ConsultationSection from "@/app/consultas/consultation-section";
import { SectorSection } from "@/components/layout/sector-section";

export default function SaudePage() {
  return <div className="mx-auto max-w-7xl space-y-12">
    <SaudeContent />
    <SectorSection id="alimentacao" label="Alimentação"><AlimentacaoContent /></SectorSection>
    <SectorSection id="agua" label="Água"><AguaContent /></SectorSection>
    <SectorSection id="academia" label="Academia"><AcademiaContent /></SectorSection>
    <SectorSection id="consultas-saude" label="Consultas de saúde e treino"><ConsultationSection personas={["Nutricionista", "Personal"]} title="Consultas de saúde e treino" /></SectorSection>
  </div>;
}
