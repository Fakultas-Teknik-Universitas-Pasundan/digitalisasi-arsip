import { http } from "@/shared/lib/http";

export interface ProdiItem {
  id: number;
  code: string;
  name: string;
  degree: string;
  is_active: boolean;
}

export interface DocumentTypeItem {
  id: number;
  code: string;
  name: string;
  requires_verification: boolean;
}

export interface CreateProdiInput {
  code: string;
  name: string;
  degree: string;
}

interface MasterDataResponse<T> {
  message: string;
  status: string;
  data: T[];
}

interface CreateProdiResponse {
  status: string;
  message: string;
  data: ProdiItem;
}

export const masterDataService = {
  async getProdis(): Promise<ProdiItem[]> {
    const { data } = await http.get<MasterDataResponse<ProdiItem>>("/api/prodis");

    return data.data ?? [];
  },

  /** Tambah program studi baru (Manager only). */
  async createProdi(payload: CreateProdiInput): Promise<ProdiItem> {
    const { data } = await http.post<CreateProdiResponse>(
      "/api/prodis",
      payload,
    );

    return data.data;
  },

  async getDocumentTypes(): Promise<DocumentTypeItem[]> {
    const { data } = await http.get<MasterDataResponse<DocumentTypeItem>>(
      "/api/document-types",
    );

    return data.data ?? [];
  },
};
