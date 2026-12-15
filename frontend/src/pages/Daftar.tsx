import { useState, type FormEvent } from "react";
import { Link, Navigate, useSearchParams } from "react-router";
import { BingkaiAuth, PesanForm } from "../components/auth/BingkaiAuth";
import { Field, atributField } from "../components/ui/Field";
import { FieldJenisKelamin } from "../components/ui/FieldJenisKelamin";
import { Input } from "../components/ui/Input";
import { Memuat } from "../components/ui/Memuat";
import { Tombol } from "../components/ui/Tombol";
import { useAuth } from "../lib/auth";
import { useKirimForm } from "../lib/formApi";
import { tujuanSetelahMasuk } from "../lib/kembali";
import { useJudulHalaman } from "../lib/label";

/** Daftar akun penumpang. Tidak ada field peran: akun admin hanya dari seed (SPEC §5). */
export default function Daftar() {
  useJudulHalaman("Daftar");
  const { pengguna, memuat, daftar } = useAuth();
  const [params] = useSearchParams();
  const kembali = params.get("kembali");
  const [nama, setNama] = useState("");
  const [jenisKelamin, setJenisKelamin] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const { errors, pesan, mengirim, kirim, hapusErrorIsian } = useKirimForm("daftar", ["nama", "jenisKelamin", "email", "password"]);

  if (memuat) {
    return (
      <div className="wrap py-12">
        <Memuat baris={1} label="Memeriksa sesi" />
      </div>
    );
  }
  if (pengguna) return <Navigate to={tujuanSetelahMasuk(kembali, pengguna.role)} replace />;

  const tanganiKirim = (e: FormEvent) => {
    e.preventDefault();
    void kirim(() => daftar({ nama, jenisKelamin, email, password }));
  };
  const query = kembali ? `?kembali=${encodeURIComponent(kembali)}` : "";

  return (
    <BingkaiAuth
      judul="Daftar"
      pengantar="Buat akun penumpang untuk memesan tiket kereta dan bus."
      kaki={
        <>
          Sudah punya akun?{" "}
          <Link to={`/masuk${query}`} className="tautan font-medium text-accent">
            Masuk
          </Link>
        </>
      }
    >
      <form noValidate onSubmit={tanganiKirim} onChange={hapusErrorIsian} className="flex flex-col gap-6">
        <Field label="Nama lengkap" nama="daftar-nama" error={errors.nama}>
          <Input {...atributField("daftar-nama", errors.nama)} autoComplete="name" value={nama} onChange={(e) => setNama(e.target.value)} />
        </Field>
        <FieldJenisKelamin
          nama="daftar-jenisKelamin"
          nilai={jenisKelamin}
          onUbah={setJenisKelamin}
          error={errors.jenisKelamin}
          bantuan="Pilihan ini disimpan sekali untuk menyesuaikan denah kursi."
        />
        <Field label="Email" nama="daftar-email" error={errors.email}>
          <Input
            {...atributField("daftar-email", errors.email)}
            type="email"
            autoComplete="email"
            inputMode="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </Field>
        <Field label="Password" nama="daftar-password" error={errors.password} bantuan="Minimal 8 karakter.">
          <Input
            {...atributField("daftar-password", errors.password, "Minimal 8 karakter.")}
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </Field>
        {pesan && <PesanForm nada="bahaya">{pesan}</PesanForm>}
        <Tombol type="submit" lebarPenuh memuat={mengirim}>
          {mengirim ? "Memproses…" : "Buat akun"}
        </Tombol>
      </form>
    </BingkaiAuth>
  );
}
