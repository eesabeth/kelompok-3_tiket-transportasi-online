import { Suspense, lazy, type ComponentProps } from "react";

/**
 * Peta dimuat terpisah (lazy): Leaflet dan CSS-nya tidak ikut chunk utama, jadi halaman tanpa peta tidak memuatnya.
 * Selama chunk peta dimuat, tampil wadah berukuran sama dengan peta supaya tata letak tidak bergeser.
 */
const PetaRuteAsli = lazy(() => import("./PetaRute").then((m) => ({ default: m.PetaRute })));
const PetaSaranTurunAsli = lazy(() => import("./PetaSaranTurun").then((m) => ({ default: m.PetaSaranTurun })));

function WadahMemuat() {
  return (
    <div role="status" aria-label="Memuat peta" className="h-[260px] w-full animate-pulse rounded-lg border border-line bg-surface motion-reduce:animate-none lg:h-[420px]" />
  );
}

export function PetaRute(props: ComponentProps<typeof PetaRuteAsli>) {
  return (
    <Suspense fallback={<WadahMemuat />}>
      <PetaRuteAsli {...props} />
    </Suspense>
  );
}

export function PetaSaranTurun(props: ComponentProps<typeof PetaSaranTurunAsli>) {
  return (
    <Suspense fallback={<WadahMemuat />}>
      <PetaSaranTurunAsli {...props} />
    </Suspense>
  );
}
