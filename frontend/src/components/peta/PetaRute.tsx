import L from "leaflet";
import { useEffect, useMemo, useRef, useState } from "react";
import { garisRute, type TitikPeta } from "../../lib/peta";
import { buatPetaDasar, warnaPeta } from "./dasarPeta";

type Props = { titik: TitikPeta[]; asalUrutan: number; tujuanUrutan: number; judul: string };

/**
 * Peta rute (SPEC §7.1): satu garis per segmen; geometri hasil decode, atau garis lurus putus-putus kalau segmen
 * tidak punya geometri / titiknya tanpa koordinat. Segmen penumpang disorot. Kurang dari 2 koordinat → tidak dirender.
 */
export function PetaRute({ titik, asalUrutan, tujuanUrutan, judul }: Props) {
  const garis = useMemo(() => garisRute(titik, asalUrutan, tujuanUrutan), [titik, asalUrutan, tujuanUrutan]);
  const wadah = useRef<HTMLDivElement>(null);
  const peta = useRef<L.Map | null>(null);
  const lapisan = useRef<L.LayerGroup | null>(null);
  const [tileGagal, setTileGagal] = useState(false);
  const adaGaris = garis !== null;

  // Peta dibuat saat dipasang, dihapus saat dilepas.
  useEffect(() => {
    if (!adaGaris || !wadah.current) return;
    const m = buatPetaDasar(wadah.current, () => setTileGagal(true));
    peta.current = m;
    lapisan.current = L.layerGroup().addTo(m);
    return () => {
      m.remove();
      peta.current = null;
      lapisan.current = null;
    };
  }, [adaGaris]);

  // Garis dan penanda digambar ulang setiap segmen penumpang berubah, tanpa membuat peta baru.
  useEffect(() => {
    const m = peta.current;
    const grup = lapisan.current;
    if (!m || !grup || !garis || !wadah.current) return;
    grup.clearLayers();
    const w = warnaPeta(wadah.current);
    const urutGaris = [...garis.potongan].sort((a, b) => Number(a.penumpang) - Number(b.penumpang));
    for (const p of urutGaris) {
      L.polyline(p.titik, {
        color: p.penumpang ? w.penumpang : w.rute,
        weight: p.penumpang ? 5 : 3,
        opacity: p.penumpang ? 1 : 0.35,
        dashArray: p.lurus ? "6 6" : undefined,
        interactive: false,
        className: p.penumpang ? "garis-penumpang" : "garis-rute",
      }).addTo(grup);
    }
    const urutPeran = { lain: 0, penumpang: 1, asal: 2, tujuan: 3 } as const;
    for (const t of [...garis.penanda].sort((a, b) => urutPeran[a.peran] - urutPeran[b.peran])) {
      const ujung = t.peran === "asal" || t.peran === "tujuan";
      const gaya: L.CircleMarkerOptions =
        t.peran === "asal"
          ? { radius: 7, color: w.penumpang, weight: 3, fillColor: w.latar, fillOpacity: 1 }
          : t.peran === "tujuan"
            ? { radius: 8, color: w.latar, weight: 2, fillColor: w.penumpang, fillOpacity: 1 }
            : t.peran === "penumpang"
              ? { radius: 4, color: w.penumpang, weight: 2, fillColor: w.latar, fillOpacity: 1 }
              : { radius: 4, color: w.rute, opacity: 0.5, weight: 2, fillColor: w.latar, fillOpacity: 1 };
      L.circleMarker(t.posisi, { ...gaya, className: `penanda-${t.peran}` })
        .bindTooltip(ujung ? `${t.peran === "asal" ? "Naik" : "Turun"}: ${t.nama}` : t.nama, {
          direction: "top",
          offset: [0, -8],
          className: ujung ? "label-peta label-peta-utama" : "label-peta",
        })
        .addTo(grup);
    }
    m.fitBounds(L.latLngBounds(garis.potongan.flatMap((p) => p.titik)), { padding: [28, 28] });
  }, [garis]);

  if (!garis) return null;
  const adaLain = garis.potongan.some((p) => !p.penumpang);
  const namaAsal = garis.penanda.find((p) => p.peran === "asal")?.nama;
  const namaTujuan = garis.penanda.find((p) => p.peran === "tujuan")?.nama;

  return (
    <figure className="flex flex-col gap-3">
      <div
        ref={wadah}
        role="region"
        aria-label={`Peta ${judul}`}
        className="peta-wadah isolate h-[260px] w-full overflow-hidden rounded-lg border border-line bg-surface lg:h-[420px]"
      />
      <figcaption className="flex flex-col gap-2 text-kecil text-muted">
        <ul className="flex flex-col gap-1.5">
          <li className="flex items-center gap-2">
            <span aria-hidden="true" className="h-[5px] w-6 shrink-0 rounded-full bg-accent" />
            Segmen perjalanan Anda
          </li>
          {namaAsal && (
            <li className="flex items-center gap-2">
              <span aria-hidden="true" className="flex w-6 shrink-0 justify-center">
                <span className="size-3.5 rounded-full border-[3px] border-accent bg-ground" />
              </span>
              Naik: {namaAsal}
            </li>
          )}
          {namaTujuan && (
            <li className="flex items-center gap-2">
              <span aria-hidden="true" className="flex w-6 shrink-0 justify-center">
                <span className="size-3.5 rounded-full border-2 border-ground bg-accent ring-2 ring-accent" />
              </span>
              Turun: {namaTujuan}
            </li>
          )}
          {adaLain && (
            <li className="flex items-center gap-2">
              <span aria-hidden="true" className="h-[3px] w-6 shrink-0 rounded-full bg-ink/35" />
              Bagian rute lainnya
            </li>
          )}
          {garis.adaGarisLurus && (
            <li className="flex items-center gap-2">
              <span aria-hidden="true" className="h-0 w-6 shrink-0 border-t-[3px] border-dashed border-ink/50" />
              Garis putus-putus: garis lurus antar titik, bukan jalur sebenarnya
            </li>
          )}
        </ul>
        {garis.tanpaKoordinat > 0 && <p>{garis.tanpaKoordinat} titik belum punya koordinat dan tidak digambar di peta.</p>}
        {tileGagal && (
          <p role="status" className="text-ink">
            Peta dasar gagal dimuat. Semua titik tetap tercantum di daftar rute.
          </p>
        )}
        <p>Jalur digambar dari data OpenStreetMap (routing satu kali), bukan jalur resmi operator.</p>
      </figcaption>
    </figure>
  );
}
