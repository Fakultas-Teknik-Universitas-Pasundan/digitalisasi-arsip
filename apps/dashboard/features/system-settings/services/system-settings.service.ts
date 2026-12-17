import { http } from "@/shared/lib/http";

/** Peta key-value pengaturan dari `GET /api/system-settings`. */
export type SystemSettingsMap = Record<string, string>;

export interface SystemSettingItem {
  key: string;
  value: string;
  group_name: string;
  description: string | null;
  updated_at: string | null;
}

interface SystemSettingsResponse {
  message: string;
  status?: string;
  data: SystemSettingsMap;
  details?: SystemSettingItem[];
}

interface UpdateSystemSettingsResponse {
  message: string;
  status?: string;
  data: SystemSettingItem[];
}

export const systemSettingsService = {
  /** Ambil seluruh pengaturan sistem dari backend. */
  async getSettings(group?: string): Promise<SystemSettingsMap> {
    const { data } = await http.get<SystemSettingsResponse>(
      "/api/system-settings",
      { params: group ? { group } : undefined },
    );

    return data.data ?? {};
  },

  /**
   * Perbarui pengaturan sistem (Manager only).
   * Body mengikuti kontrak API: `{ settings: [{ key, value }] }`.
   */
  async updateSettings(
    settings: SystemSettingsMap,
  ): Promise<SystemSettingItem[]> {
    const { data } = await http.put<UpdateSystemSettingsResponse>(
      "/api/system-settings",
      {
        settings: Object.entries(settings).map(([key, value]) => ({
          key,
          value,
        })),
      },
    );

    return data.data ?? [];
  },
};
