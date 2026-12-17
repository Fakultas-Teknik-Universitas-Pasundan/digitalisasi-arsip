import { Metadata } from "next";
import {
  PageDescription,
  PageHeader,
  PageTitle,
} from "@/shared/components/page-header";
import { TrashContent } from "@/features/archives/components/trash-content";

export const metadata: Metadata = {
  title: "Tempat Sampah - Manager | Digital Arsip",
  description:
    "Daftar dokumen yang sudah dihapus. Pulihkan ke daftar arsip atau hapus permanen.",
};

export default function TrashPage() {
  return (
    <>
      <PageHeader>
        <PageTitle>Tempat Sampah</PageTitle>
        <PageDescription>
          Pulihkan dokumen terhapus atau hapus permanen dari sistem.
        </PageDescription>
      </PageHeader>

      <TrashContent />
    </>
  );
}
