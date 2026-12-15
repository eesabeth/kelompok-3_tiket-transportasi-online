import { useState } from "react";
import { useAuth } from "../../lib/auth";
import { useKirimForm } from "../../lib/formApi";
import { FieldJenisKelamin } from "../ui/FieldJenisKelamin";
import { Tombol } from "../ui/Tombol";
import { BingkaiAuth, PesanForm } from "./BingkaiAuth";

export function LengkapiProfil() {
  const { lengkapiProfil } = useAuth();
  const [jenisKelamin, setJenisKelamin] = useState("");
  const { errors, pesan, mengirim, kirim, hapusErrorIsian } = useKirimForm("profil", ["jenisKelamin"]);
  return (
    <BingkaiAuth
      judul="Lengkapi profil"
      pengantar="Pilih jenis kelamin Anda sekali untuk menyesuaikan denah kursi bus dan kereta."
      kaki="Akun perempuan dapat melihat kursi yang sudah dipesan penumpang perempuan dengan tanda merah muda."
    >
      <form
        className="flex flex-col gap-6"
        noValidate
        onChange={hapusErrorIsian}
        onSubmit={(e) => {
          e.preventDefault();
          void kirim(() => lengkapiProfil(jenisKelamin));
        }}
      >
        <FieldJenisKelamin nama="profil-jenisKelamin" nilai={jenisKelamin} onUbah={setJenisKelamin} error={errors.jenisKelamin} />
        {pesan && <PesanForm nada="bahaya">{pesan}</PesanForm>}
        <Tombol type="submit" lebarPenuh memuat={mengirim}>Simpan dan lanjutkan</Tombol>
      </form>
    </BingkaiAuth>
  );
}
