import {HealthExampleBoundary} from "@/lib/health-example";
import { CorpoTab } from "./saude-content";
import HealthDashboard from "./health-dashboard";
import HealthNavigation from "./health-navigation";
import ProgressPhotos from "./progress-photos";
import HealthAgenda from "./health-agenda";
import AlimentacaoContent from "@/app/alimentacao/alimentacao-content";
import AguaContent from "@/app/agua/agua-content";
import AcademiaContent from "@/app/academia/academia-content";
import ConsultationSection from "@/app/consultas/consultation-section";
import { SectorSection } from "@/components/layout/sector-section";

export default function SaudePage() {
  return <HealthExampleBoundary className="sb-sector-stack health-sector health-r6-shell space-y-10" navigation={<HealthNavigation />}>
    <section id="visao-saude" aria-label="Visão geral de saúde"><HealthDashboard /></section>
    <SectorSection id="academia" label="Academia"><AcademiaContent /></SectorSection>
    <SectorSection id="evolucao" label="Acompanhamento semanal"><ProgressPhotos /></SectorSection>
    <SectorSection id="alimentacao" label="Alimentação"><AlimentacaoContent /></SectorSection>
    <SectorSection id="agua" label="Água"><AguaContent /></SectorSection>
    <SectorSection id="agenda-saude" label="Agenda de saúde"><HealthAgenda /></SectorSection>
    <SectorSection id="consultas-saude" label="Consultas de saúde e treino"><ConsultationSection personas={["Nutricionista", "Personal"]} title="Consultas de saúde e treino" variant="health" /></SectorSection>
    <details id="health-legacy" className="rounded-2xl bg-surface-2 p-4"><summary className="cursor-pointer font-semibold text-text-secondary">Medidas e registros anteriores</summary><div className="mt-5"><CorpoTab /></div></details>
  </HealthExampleBoundary>
}
