import {HealthExampleBoundary} from "@/lib/health-example";
import HealthMeasurements from "./health-measurements";
import HealthDashboard from "./health-dashboard";
import HealthNavigation from "./health-navigation";
import ProgressPhotos from "./progress-photos";
import AlimentacaoContent from "@/app/alimentacao/alimentacao-content";
import AguaContent from "@/app/agua/agua-content";
import AcademiaContent from "@/app/academia/academia-content";
import { SectorSection } from "@/components/layout/sector-section";

export default function SaudePage() {
  return <HealthExampleBoundary className="sb-sector-stack health-sector health-r6-shell space-y-10" navigation={<HealthNavigation />}>
    <section id="visao-saude" aria-label="Visão geral de saúde"><HealthDashboard /></section>
    <SectorSection id="academia" label="Academia"><AcademiaContent /></SectorSection>
    <SectorSection id="evolucao" label="Acompanhamento semanal"><ProgressPhotos measurements={<HealthMeasurements />} /></SectorSection>
    <SectorSection id="alimentacao" label="Alimentação"><AlimentacaoContent /></SectorSection>
    <SectorSection id="agua" label="Água"><AguaContent /></SectorSection>
  </HealthExampleBoundary>
}
