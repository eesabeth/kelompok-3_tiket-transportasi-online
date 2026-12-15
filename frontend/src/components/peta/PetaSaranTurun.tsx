import L from "leaflet";
import { useEffect, useRef, useState } from "react";
import { decodePolyline, type Posisi } from "../../lib/peta";
import { formatJarakSaran } from "../../lib/tempat";
import type { TitikSaran } from "../../lib/tipe";
import { buatPetaDasar, warnaPeta } from "./dasarPeta";

type Props = {
  tempat: { nama: string; lat: number | null; lng: number | null } | null;
  titik: TitikSaran[];
  /** titikId yang disorot (kartu di-hover/difokus, atau terakhir dipilih) */
  sorot?: number | null;
};

type Lapisan = { garis: L.Polyline | null; penanda: L.Marker; jalan: boolean };
type Warna = ReturnType<typeof warnaPeta>;

const ikonTempat = L.divIcon({ className: "penanda-landmark", html: "<span></span>", iconSize: [22, 22], iconAnchor: [11, 11] });
const ikonTitik = (n: number) => L.divIcon({ className: "penanda-saran", html: `<span>${n}</span>`, iconSize: [26, 26], iconAnchor: [13, 13] });

/** Gaya garis: rute jalan tegas, garis lurus putus-putus; yang disorot tebal berwarna aksen, yang lain pucat (SPEC §7.1). */
function gayaGaris(jalan: boolean, keadaan: "biasa" | "sorot" | "redup", w: Warna): L.PathOptions {
  const warna = keadaan === "sorot" ? w.penumpang : w.rute;
  if (jalan) {
    if (keadaan === "sorot") return { color: warna, weight: 6, opacity: 1 };
    return { color: warna, weight: keadaan === "redup" ? 3 : 4, opacity: keadaan === "redup" ? 0.22 : 0.7 };
  }
  const dashArray = "4 6";
  if (keadaan === "sorot") return { color: warna, weight: 3.5, opacity: 1, dashArray };
  return { color: warna, weight: 2, opacity: keadaan === "redup" ? 0.2 : 0.55, dashArray };
}

/**
 * Peta saran turun (SPEC §7.1, KEPUTUSAN #12): penanda tempat, penanda titik bernomor (sama dengan kartu), rute jalan
 * titik → tempat kalau `geometriJalan` ada, selain itu garis lurus putus-putus. Tanpa koordinat sama sekali → tidak dirender.
 */
export function PetaSaranTurun({ tempat, titik, sorot = null }: Props) {
  const wadah = useRef<HTMLDivElement>(null);
  const lapisan = useRef(new Map<number, Lapisan>());
  const warna = useRef<Warna | null>(null);
  const [tileGagal, setTileGagal] = useState(false);
  const pusat = tempat && tempat.lat !== null && tempat.lng !== null ? ([tempat.lat, tempat.lng] as Posisi) : null;
  const titikPeta = titik.flatMap((t, i) => {
    if (t.lat === null || t.lng === null) return [];
    const jalan = t.geometriJalan ? decodePolyline(t.geometriJalan) : [];
    return [{ t, nomor: i + 1, posisi: [t.lat, t.lng] as Posisi, jalan: jalan.length >= 2 ? jalan : null }];
  });
  const adaPeta = pusat !== null || titikPeta.length > 0;
  const adaJalan = pusat !== null && titikPeta.some((x) => x.jalan);
  // Legenda mengikuti moda rute yang tergambar (KEPUTUSAN #14).
  const modaTergambar = new Set(titikPeta.filter((x) => x.jalan).map((x) => x.t.modaRute ?? "BERKENDARA"));
  const labelRute =
    modaTergambar.size > 1 ? "Rute jalan kaki atau berkendara (perkiraan)" : modaTergambar.has("JALAN_KAKI") ? "Rute jalan kaki (perkiraan)" : "Rute jalan berkendara (perkiraan)";
  const adaLurus = pusat !== null && titikPeta.some((x) => !x.jalan);
  const kunci = JSON.stringify([pusat, titikPeta.map((x) => [x.t.titikId, x.posisi, x.t.geometriJalan])]);

  useEffect(() => {
    if (!adaPeta || !wadah.current) return;
    const peta = buatPetaDasar(wadah.current, () => setTileGagal(true));
    const w = warnaPeta(wadah.current);
    warna.current = w;
    const daftar = lapisan.current;
    daftar.clear();
    const batas: Posisi[] = pusat ? [pusat] : [];
    for (const x of titikPeta) {
      let garis: L.Polyline | null = null;
      if (pusat) {
        const jalur = x.jalan ?? [x.posisi, pusat];
        garis = L.polyline(jalur, { ...gayaGaris(x.jalan !== null, "biasa", w), interactive: false }).addTo(peta);
        batas.push(...jalur);
      }
      const jarak = formatJarakSaran(x.t);
      const penanda = L.marker(x.posisi, { icon: ikonTitik(x.nomor), keyboard: false, title: x.t.nama })
        .bindTooltip(jarak ? `${x.t.nama} · ${jarak.utama} ${jarak.tambahan.replace(/^· /, "")}` : x.t.nama, {
          direction: "top",
          offset: [0, -14],
          className: "label-peta",
        })
        .addTo(peta);
      daftar.set(x.t.titikId, { garis, penanda, jalan: x.jalan !== null });
      batas.push(x.posisi);
    }
    if (pusat) {
      L.marker(pusat, { icon: ikonTempat, keyboard: false, title: tempat!.nama, zIndexOffset: 500 })
        .bindTooltip(tempat!.nama, { direction: "top", offset: [0, -12], className: "label-peta label-peta-utama" })
        .addTo(peta);
    }
    if (batas.length === 1) peta.setView(batas[0]!, 14);
    else peta.fitBounds(L.latLngBounds(batas), { padding: [36, 36], maxZoom: 15 });
    return () => {
      daftar.clear();
      peta.remove();
    };
    // `kunci` mewakili tempat dan titik; peta dibuat ulang hanya kalau isinya berubah.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kunci, adaPeta]);

  // Sorotan diterapkan tanpa membuat ulang peta.
  useEffect(() => {
    const w = warna.current;
    if (!w) return;
    for (const [id, l] of lapisan.current) {
      const keadaan = sorot === null ? "biasa" : sorot === id ? "sorot" : "redup";
      if (l.garis) {
        l.garis.setStyle(gayaGaris(l.jalan, keadaan, w));
        if (keadaan === "sorot") l.garis.bringToFront();
      }
      const el = l.penanda.getElement();
      el?.classList.toggle("penanda-saran-sorot", keadaan === "sorot");
      el?.classList.toggle("penanda-saran-redup", keadaan === "redup");
      l.penanda.setZIndexOffset(keadaan === "sorot" ? 1000 : 0);
    }
  }, [sorot, kunci]);

  if (!adaPeta) return null;
  return (
    <figure className="flex flex-col gap-3">
      <div
        ref={wadah}
        role="region"
        aria-label={tempat ? `Peta ${tempat.nama} dan titik turun terdekat` : "Peta titik turun"}
        className="peta-wadah isolate h-[260px] w-full overflow-hidden rounded-lg border border-line bg-surface lg:h-[420px]"
      />
      <figcaption className="flex flex-col gap-1.5 text-kecil text-muted">
        <ul className="flex flex-wrap gap-x-6 gap-y-1.5">
          {pusat && (
            <li className="flex items-center gap-2">
              <span aria-hidden="true" className="size-3.5 rotate-45 rounded-[3px] border-2 border-ground bg-ink ring-1 ring-ink" />
              {tempat!.nama}
            </li>
          )}
          {titikPeta.length > 0 && (
            <li className="flex items-center gap-2">
              <span aria-hidden="true" className="size-3.5 rounded-full bg-accent" />
              Titik turun (nomor sama dengan kartu)
            </li>
          )}
          {adaJalan && (
            <li className="flex items-center gap-2">
              <span aria-hidden="true" className="h-0 w-6 border-t-[3px] border-ink/70" />
              {labelRute}
            </li>
          )}
          {adaLurus && (
            <li className="flex items-center gap-2">
              <span aria-hidden="true" className="h-0 w-6 border-t-2 border-dashed border-ink/55" />
              Garis lurus, bukan rute jalan
            </li>
          )}
        </ul>
        {tileGagal && (
          <p role="status" className="text-ink">
            Peta dasar gagal dimuat. Daftar titik tetap bisa dipakai.
          </p>
        )}
      </figcaption>
    </figure>
  );
}
