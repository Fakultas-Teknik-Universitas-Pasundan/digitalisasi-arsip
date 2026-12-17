"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { systemSettingsQueries } from "@/features/system-settings/queries/system-settings.queries";
import {
  PageDescription,
  PageHeader,
  PageTitle,
} from "@/shared/components/page-header";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@repo/ui/accordion";
import { Button } from "@repo/ui/button";
import { Card, CardContent, CardHeader } from "@repo/ui/card";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@repo/ui/input-group";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@repo/ui/tabs";
import {
  Book,
  ExternalLink,
  FileSearchCorner,
  FileText,
  HelpCircle,
  MessageCircle,
  Search,
  Shield,
} from "lucide-react";

const buildFaqItems = (maxUploadSize: string, allowedTypes: string) => [
  {
    id: "item-1",
    question: "Bagaimana cara mengakses sistem pengarsipan digital?",
    answer:
      "Anda dapat mengakses sistem pengarsipan digital dengan masuk ke portal resmi dan menggunakan kredensial yang telah diberikan.",
    category: "Umum",
  },
  {
    id: "item-2",
    question: "Apa saja fitur utama dari sistem pengarsipan digital?",
    answer:
      "Sistem menyediakan unggah dokumen, verifikasi dokumen, pencarian arsip, unduh dokumen, dan laporan statistik.",
    category: "Umum",
  },
  {
    id: "item-3",
    question: "Bagaimana cara mencari dokumen di sistem?",
    answer:
      "Gunakan fitur pencarian di halaman utama, masukkan kata kunci dokumen yang Anda cari, dan sistem akan menampilkan hasil yang relevan.",
    category: "Umum",
  },
  {
    id: "item-4",
    question: "Berapa ukuran maksimal file yang dapat diunggah?",
    answer: `Ukuran maksimal file yang dapat diunggah adalah ${maxUploadSize} per dokumen.`,
    category: "Umum",
  },
  {
    id: "item-5",
    question: "Apa format file yang didukung oleh sistem?",
    answer: `Sistem mendukung format ${allowedTypes}.`,
    category: "Umum",
  },

  {
    id: "item-6",
    question: "Bagaimana cara mengelompokkan dokumen?",
    answer:
      "Saat mengunggah dokumen, pilih jenis dokumen dan program studi dari daftar yang tersedia. Manager dapat mengelola daftar program studi di menu Pengaturan Sistem.",
    category: "Arsip",
  },
  {
    id: "item-7",
    question: "Apakah dokumen dapat di-backup?",
    answer:
      "Ya. Manager dapat membuat backup dari menu Pengaturan Sistem, tab Sistem & Backup. Backup dibuat saat tombol ditekan, bukan otomatis. Setelah itu Manager dapat memverifikasi hasil backup.",
    category: "Arsip",
  },
  {
    id: "item-8",
    question: "Bagaimana cara menghapus dokumen lama?",
    answer:
      "Pilih dokumen, lalu gunakan opsi hapus. Dokumen yang dihapus masuk ke menu Tempat Sampah. Manager dapat memulihkan dokumen dari sana atau menghapusnya permanen.",
    category: "Arsip",
  },
  {
    id: "item-9",
    question: "Bagaimana cara mengekspor data arsip?",
    answer:
      "Buka menu Laporan, pilih kartu laporan yang Anda butuhkan, lalu klik Cetak Laporan. Anda dapat mengunduh laporan dalam format PDF, Excel, atau CSV.",
    category: "Arsip",
  },
  {
    id: "item-10",
    question: "Siapa saja yang dapat mengakses dokumen?",
    answer:
      "Akses diatur berdasarkan peran. Manager mengelola arsip, laporan, pengguna, dan backup. Manager juga dapat mengunggah dan memverifikasi dokumen. Tim Quality Control memverifikasi dokumen. Tim Uploader mengunggah dokumen. Staff Biro Akademik mencari dan mengunduh arsip. Setiap pengguna hanya melihat menu sesuai perannya.",
    category: "Arsip",
  },
  {
    id: "item-26",
    question: "Bagaimana cara mengubah metadata dokumen?",
    answer:
      "Buka Pengelolaan Arsip, lalu pilih Ubah Metadata pada dokumen. Manager dapat mengubah dokumen dengan status apa pun. Tim Uploader dapat mengubah metadata dokumen miliknya yang berstatus ditolak lewat halaman Daftar Dokumen. Field yang dapat diubah: program studi; untuk dokumen nilai juga tahun ajaran, mata kuliah, dan kelas; untuk transkrip, ijazah, dan berita acara sidang juga NPM dan tahun lulus. File dan jenis dokumen tidak dapat diubah. Setelah disimpan, status dokumen kembali ke Menunggu Verifikasi.",
    category: "Arsip",
  },
  {
    id: "item-11",
    question: "Bagaimana cara mengganti password akun saya?",
    answer:
      "Klik menu akun di kanan atas, pilih Ubah Password, lalu isi password lama dan password baru. Password baru minimal 8 karakter dan harus sama dengan kolom konfirmasi.",
    category: "Pengguna",
  },
  {
    id: "item-12",
    question: "Apa yang harus dilakukan jika lupa password?",
    answer:
      "Sistem belum menyediakan pemulihan password lewat email. Hubungi Manager Arsip. Manager dapat mengatur password baru untuk akun Anda di menu Pengelolaan Pengguna.",
    category: "Pengguna",
  },
  {
    id: "item-13",
    question: "Bisakah saya mengubah informasi profil saya?",
    answer:
      "Halaman Profil hanya menampilkan nama, email, NIP, peran, dan tanggal daftar. Anda tidak dapat mengubah data itu sendiri. Hubungi Manager Arsip untuk perubahan nama, email, atau NIP.",
    category: "Pengguna",
  },
  {
    id: "item-14",
    question: "Bagaimana cara melihat riwayat aktivitas pengguna?",
    answer:
      "Manager dapat melihat riwayat aktivitas pengguna di menu Aktivitas Log.",
    category: "Pengguna",
  },
  {
    id: "item-15",
    question: "Apakah saya bisa mengelola multiple user accounts?",
    answer:
      "Manager dapat membuat, mengubah, dan menghapus akun pengguna di menu Pengelolaan Pengguna. Setiap akun memakai satu email dan satu peran.",
    category: "Pengguna",
  },
  {
    id: "item-16",
    question: "Bagaimana cara membuat laporan arsip?",
    answer:
      "Buka menu Laporan, pilih kartu laporan yang diinginkan (statistik, pengguna, dokumen, atau audit), klik Cetak Laporan, lalu atur periode dan format file.",
    category: "Laporan",
  },
  {
    id: "item-17",
    question: "Format apa saja yang tersedia untuk mengekspor laporan?",
    answer: "Laporan dapat diunduh dalam format PDF, Excel (.xlsx), dan CSV.",
    category: "Laporan",
  },
  {
    id: "item-18",
    question: "Bisakah laporan dikirim otomatis?",
    answer:
      "Belum. Sistem tidak mengirim laporan lewat email atau sesuai jadwal. Anda membuat dan mengunduh laporan sendiri dari menu Laporan.",
    category: "Laporan",
  },
  {
    id: "item-19",
    question: "Bagaimana cara melihat statistik penggunaan sistem?",
    answer:
      "Buka menu Laporan. Di sana ada statistik dokumen (total, terverifikasi, menunggu, ditolak) dan tabel kinerja tim Quality Control.",
    category: "Laporan",
  },
  {
    id: "item-20",
    question: "Apakah laporan dapat disesuaikan?",
    answer:
      "Ya. Anda dapat memilih periode tanggal, tipe laporan (bulanan, tahunan, kustom), gaya (ringkasan, detail, eksekutif), dan format file. Pilihan kolom belum tersedia.",
    category: "Laporan",
  },
  {
    id: "item-21",
    question: "Bagaimana sistem melindungi data arsip saya?",
    answer:
      "Sistem memakai login dengan email dan password, lalu kontrol akses berbasis peran. Setiap pengguna hanya dapat membuka menu dan dokumen sesuai perannya.",
    category: "Keamanan",
  },
  {
    id: "item-22",
    question: "Apakah ada audit trail untuk semua aktivitas?",
    answer:
      "Ya, semua aktivitas dicatat dalam audit log untuk transparansi dan keamanan.",
    category: "Keamanan",
  },
  {
    id: "item-23",
    question: "Apakah sistem mendukung autentikasi dua faktor?",
    answer:
      "Belum. Sistem hanya memakai email dan password untuk masuk. Jaga kerahasiaan password Anda dan ganti secara berkala lewat menu Ubah Password.",
    category: "Keamanan",
  },
  {
    id: "item-24",
    question: "Apakah data saya dienkripsi saat penyimpanan?",
    answer:
      "Dokumen disimpan di penyimpanan cloud. Dokumen hanya dapat diunduh setelah Anda masuk dan memiliki peran yang sesuai.",
    category: "Keamanan",
  },
  {
    id: "item-25",
    question: "Apa kebijakan privasi sistem pengarsipan digital?",
    answer:
      "Data pengguna dijaga kerahasiaan dan tidak dibagikan kepada pihak ketiga tanpa persetujuan.",
    category: "Keamanan",
  },
];

export default function HelpPage() {
  const { data: settings } = useQuery(systemSettingsQueries.settings());

  const maxUploadSize = settings?.max_upload_size_mb
    ? `${settings.max_upload_size_mb} MB`
    : "sesuai batas yang ditetapkan pengelola";
  const allowedTypes = settings?.allowed_file_types
    ? settings.allowed_file_types
        .split(",")
        .map((item) => item.trim().toUpperCase())
        .filter(Boolean)
        .join(", ")
    : "PDF";

  const faqItems = buildFaqItems(maxUploadSize, allowedTypes);

  const [query, setQuery] = useState("");
  const keyword = query.trim().toLowerCase();
  const filteredItems = keyword
    ? faqItems.filter(
        (item) =>
          item.question.toLowerCase().includes(keyword) ||
          item.answer.toLowerCase().includes(keyword) ||
          item.category.toLowerCase().includes(keyword),
      )
    : faqItems;

  return (
    <>
      <PageHeader>
        <PageTitle>Pusat Bantuan</PageTitle>
        <PageDescription>
          Temukan panduan, FAQ, dan dukungan untuk menggunakan sistem
          pengarsipan digital.
        </PageDescription>
      </PageHeader>

      <InputGroup>
        <InputGroupAddon>
          <Search />
        </InputGroupAddon>
        <InputGroupInput
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Cari pertanyaan atau topik bantuan..."
        />
      </InputGroup>

      <div className="flex gap-4">
        <Tabs defaultValue="Semua" className="w-full" orientation="vertical">
          <div className="flex flex-col gap-4 max-w-80">
            <Card className="gap-0">
              <CardHeader>
                <p className="font-medium">Kategori</p>
              </CardHeader>
              <CardContent>
                <TabsList className="w-full">
                  <TabsTrigger value="Semua">
                    <HelpCircle className="size-4" />
                    Semua
                  </TabsTrigger>
                  <TabsTrigger value="Umum">
                    <Book className="size-4" />
                    Umum
                  </TabsTrigger>
                  <TabsTrigger value="Arsip">
                    <FileText className="size-4" />
                    Arsip
                  </TabsTrigger>
                  <TabsTrigger value="Pengguna">
                    <MessageCircle className="size-4" />
                    Pengguna
                  </TabsTrigger>
                  <TabsTrigger value="Laporan">
                    <FileSearchCorner className="size-4" />
                    Laporan
                  </TabsTrigger>
                  <TabsTrigger value="Keamanan">
                    <Shield className="size-4" />
                    Keamanan
                  </TabsTrigger>
                </TabsList>
              </CardContent>
            </Card>

            <Card className="gap-0">
              <CardHeader>
                <p className="font-medium">Panduan Cepat</p>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2">
                  <li>
                    <Button
                      variant="ghost"
                      className="w-full justify-start text-start h-full"
                    >
                      <div className="p-2 bg-blue-100 rounded-md">
                        <Book className="size-4 text-blue-600" />
                      </div>
                      <div className="grid text-wrap">
                        <p className="font-medium text-sm">
                          Panduan Lengkap Sistem
                        </p>
                        <p className="text-xs text-muted-foreground line-clamp-1">
                          Pelajari semua fitur dan cara menggunakan sistem
                          pengarsipan digital.
                        </p>
                      </div>
                      <ExternalLink className="size-4 text-muted-foreground ml-auto" />
                    </Button>
                  </li>
                  <li>
                    <Button
                      variant="ghost"
                      className="w-full justify-start text-start h-full"
                    >
                      <div className="p-2 bg-green-100 rounded-md">
                        <FileText className="size-4 text-green-600" />
                      </div>
                      <div className="grid text-wrap">
                        <p className="font-medium text-sm">
                          Cara Mengarsipkan Dokumen
                        </p>
                        <p className="text-xs text-muted-foreground line-clamp-1">
                          Langkah-langkah untuk mengarsipkan dokumen dengan
                          benar.
                        </p>
                      </div>
                      <ExternalLink className="size-4 text-muted-foreground ml-auto" />
                    </Button>
                  </li>
                  <li>
                    <Button
                      variant="ghost"
                      className="w-full justify-start text-start h-full"
                    >
                      <div className="p-2 bg-yellow-100 rounded-md">
                        <Shield className="size-4 text-yellow-600" />
                      </div>
                      <div className="grid text-wrap">
                        <p className="font-medium text-sm">
                          Cara Mengelola Akses Pengguna
                        </p>
                        <p className="text-xs text-muted-foreground line-clamp-1">
                          Panduan tentang cara mengelola dan mengatur akses
                          pengguna dalam sistem.
                        </p>
                      </div>
                      <ExternalLink className="size-4 text-muted-foreground ml-auto" />
                    </Button>
                  </li>
                </ul>
              </CardContent>
            </Card>
          </div>

          <Card className="w-full max-h-140">
            <CardHeader>
              <p className="font-medium">
                Pertanyaan yang sering Diajukan (FAQ)
              </p>
              <p className="text-xs text-muted-foreground">
                {filteredItems.length} pertanyaan tersedia
              </p>
            </CardHeader>
            <CardContent className="w-full min-h-0 overflow-auto">
              <Accordion className="w-full" defaultValue={["item-1"]}>
                {[
                  "Semua",
                  "Umum",
                  "Arsip",
                  "Pengguna",
                  "Laporan",
                  "Keamanan",
                ].map((category) => (
                  <TabsContent value={category} key={category} className="mt-0">
                    {filteredItems
                      .filter(
                        (item) =>
                          category === "Semua" || item.category === category,
                      )
                      .map((item) => (
                        <AccordionItem
                          value={`${category}-${item.id}`}
                          key={item.id}
                        >
                          <AccordionTrigger>{item.question}</AccordionTrigger>
                          <AccordionContent>
                            <p>{item.answer}</p>
                          </AccordionContent>
                        </AccordionItem>
                      ))}
                    {filteredItems.filter(
                      (item) =>
                        category === "Semua" || item.category === category,
                    ).length === 0 && (
                      <p className="text-xs text-muted-foreground py-4">
                        Tidak ada pertanyaan yang cocok dengan pencarian.
                      </p>
                    )}
                  </TabsContent>
                ))}
              </Accordion>
            </CardContent>
          </Card>
        </Tabs>
      </div>
    </>
  );
}
