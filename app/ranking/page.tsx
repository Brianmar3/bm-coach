import { ModuleShell } from "@/componentes/module-shell";
import { PointsRanking } from "@/componentes/points-ranking";

export default function RankingPage() {
  return <ModuleShell compactHeader title="Ranking por puntos" subtitle="">
    <PointsRanking />
  </ModuleShell>;
}
