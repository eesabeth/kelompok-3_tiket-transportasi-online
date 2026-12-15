import L from "leaflet";
import "leaflet/dist/leaflet.css";

/** Atribusi wajib tile OSM (SPEC §7.1); juga menutup data jalur hasil routing OSM (§4.9). */
/** Teks atribusi untuk data OSM di luar peta (mis. "Tempat lain" dari Photon, KEPUTUSAN #14). */
export { ATRIBUSI_OSM_TEKS } from "../../lib/peta";
export const ATRIBUSI_OSM = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

/**
 * Peta Leaflet dengan tile OpenStreetMap (tanpa API key). Roda tetikus tidak memperbesar peta (halaman tetap bisa
 * digulir); di layar sentuh peta digeser dengan dua jari supaya satu jari tetap menggulir halaman.
 */
export function buatPetaDasar(el: HTMLElement, onTileGagal: () => void): L.Map {
  const peta = L.map(el, { scrollWheelZoom: false, dragging: !L.Browser.mobile, zoomSnap: 0.5 });
  peta.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>');
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: ATRIBUSI_OSM }).on("tileerror", onTileGagal).addTo(peta);
  return peta;
}

/** Warna garis dari token desain (CSS variable di .peta-wadah, lihat index.css). */
export function warnaPeta(el: HTMLElement) {
  const gaya = getComputedStyle(el);
  const ambil = (nama: string, cadangan: string) => gaya.getPropertyValue(nama).trim() || cadangan;
  return {
    rute: ambil("--garis-rute", "#111111"),
    penumpang: ambil("--garis-penumpang", "#1a4be0"),
    latar: ambil("--garis-latar", "#ffffff"),
  };
}
