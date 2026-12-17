"use client";

import { Download } from "lucide-react";
import { Button } from "@repo/ui/button";
import { auditLogService } from "../services/audit-log.service";

interface ExportLogButtonProps {
  /** Kode aksi yang sedang aktif pada filter; ikut dikirim ke endpoint export. */
  action?: string;
}

export function ExportLogButton({ action }: ExportLogButtonProps) {
  return (
    <Button
      variant="outline"
      onClick={() =>
        window.open(
          auditLogService.exportUrl({ action }),
          "_blank",
          "noopener,noreferrer",
        )
      }
    >
      <Download className="w-4 h-4 mr-1.5" />
      Export Log
    </Button>
  );
}
