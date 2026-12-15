import { Field, atributField } from "./Field";
import { Pilihan } from "./Pilihan";

type Props = { nama: string; nilai: string; onUbah: (nilai: string) => void; error?: string; bantuan?: string };

export function FieldJenisKelamin({ nama, nilai, onUbah, error, bantuan }: Props) {
  return (
    <Field label="Jenis kelamin" nama={nama} error={error} bantuan={bantuan}>
      <Pilihan
        {...atributField(nama, error, bantuan)}
        required
        value={nilai}
        onChange={(e) => onUbah(e.target.value)}
        opsi={[
          { nilai: "", label: "Pilih jenis kelamin" },
          { nilai: "PEREMPUAN", label: "Perempuan" },
          { nilai: "LAKI_LAKI", label: "Laki-laki" },
        ]}
      />
    </Field>
  );
}
