import { useState, type FormEvent } from "react";
import { Link, Navigate, useSearchParams } from "react-router";
import { BingkaiAuth, PesanForm } from "../components/auth/BingkaiAuth";
import { Field, atributField } from "../components/ui/Field";
import { Input } from "../components/ui/Input";
import { Memuat } from "../components/ui/Memuat";
import { Tombol } from "../components/ui/Tombol";
import { useAuth } from "../lib/auth";
import { useKirimForm } from "../lib/formApi";
import { tujuanSetelahMasuk } from "../lib/kembali";
import { useJudulHalaman } from "../lib/label";

export default function Masuk() {
  useJudulHalaman("Masuk");
  const { pengguna, memuat, masuk } = useAuth();
  const [params] = useSearchParams();
  const kembali = params.get("kembali");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const { errors, pesan, mengirim, kirim, hapusErrorIsian } = useKirimForm("masuk", ["email", "password"]);

  if (memuat) {
    return (
      <div className="wrap py-12">
        <Memuat baris={1} label="Memeriksa sesi" />
      </div>
    );
  }
  // Sudah masuk (termasuk tepat setelah berhasil masuk) → ke tujuan.
  if (pengguna) return <Navigate to={tujuanSetelahMasuk(kembali, pengguna.role)} replace />;

  const tanganiKirim = (e: FormEvent) => {
    e.preventDefault();
    void kirim(() => masuk(email, password));
  };
  const query = kembali ? `?kembali=${encodeURIComponent(kembali)}` : "";

  return (
    <BingkaiAuth
      judul="Masuk"
      pengantar="Masuk untuk memesan tiket dan melihat pemesanan Anda."
      kaki={
        <>
          Belum punya akun?{" "}
          <Link to={`/daftar${query}`} className="tautan font-medium text-accent">
            Daftar sebagai penumpang
          </Link>
        </>
      }
    >
      {params.get("alasan") === "sesi" && <PesanForm nada="info">Sesi Anda sudah berakhir. Silakan masuk lagi untuk melanjutkan.</PesanForm>}
      <form noValidate onSubmit={tanganiKirim} onChange={hapusErrorIsian} className="flex flex-col gap-6">
        <Field label="Email" nama="masuk-email" error={errors.email}>
          <Input
            {...atributField("masuk-email", errors.email)}
            type="email"
            autoComplete="email"
            inputMode="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </Field>
        <Field label="Password" nama="masuk-password" error={errors.password}>
          <Input
            {...atributField("masuk-password", errors.password)}
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </Field>
        {pesan && <PesanForm nada="bahaya">{pesan}</PesanForm>}
        <Tombol type="submit" lebarPenuh memuat={mengirim}>
          {mengirim ? "Memproses…" : "Masuk"}
        </Tombol>
      </form>
    </BingkaiAuth>
  );
}
