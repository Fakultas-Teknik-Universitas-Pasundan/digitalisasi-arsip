"use client";

import { useState, type FormEvent } from "react";
import { isAxiosError } from "axios";
import { KeyRound, Loader2, Shield } from "lucide-react";
import { toast } from "sonner";
import {
  PageHeader,
  PageTitle,
  PageDescription,
} from "@/shared/components/page-header";
import { Button } from "@repo/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@repo/ui/card";
import { Field, FieldLabel } from "@repo/ui/field";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@repo/ui/input-group";
import { useChangePassword } from "@/features/auth/hooks/use-change-password";

const EMPTY_FORM = { current: "", next: "", confirm: "" };

export default function ChangePasswordPage() {
  const [form, setForm] = useState(EMPTY_FORM);
  const { mutate, isPending } = useChangePassword();

  const update = (field: keyof typeof EMPTY_FORM, value: string) =>
    setForm((prev) => ({ ...prev, [field]: value }));

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();

    if (form.next.length < 8) {
      toast.error("Password baru minimal 8 karakter.");
      return;
    }

    if (form.next !== form.confirm) {
      toast.error("Konfirmasi password baru tidak cocok.");
      return;
    }

    mutate(
      {
        current_password: form.current,
        password: form.next,
        password_confirmation: form.confirm,
      },
      {
        onSuccess: () => {
          toast.success("Password berhasil diubah.");
          setForm(EMPTY_FORM);
        },
        onError: (err) => {
          const errors = isAxiosError(err)
            ? (err.response?.data?.errors as
                | Record<string, string[]>
                | undefined)
            : undefined;
          const message = errors ? Object.values(errors)[0]?.[0] : undefined;

          toast.error("Gagal mengubah password", {
            description: message ?? "Coba lagi beberapa saat.",
          });
        },
      },
    );
  };

  return (
    <>
      <PageHeader>
        <PageTitle>Ubah Password</PageTitle>
        <PageDescription>
          Perbarui password Anda secara berkala untuk menjaga keamanan akun
          Anda.
        </PageDescription>
      </PageHeader>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-4">
        <Card>
          <form onSubmit={handleSubmit}>
            <CardContent className="space-y-4">
              <Field>
                <FieldLabel htmlFor="current-password">Password Lama</FieldLabel>
                <InputGroup>
                  <InputGroupAddon>
                    <KeyRound className="size-4" />
                  </InputGroupAddon>
                  <InputGroupInput
                    id="current-password"
                    type="password"
                    autoComplete="current-password"
                    value={form.current}
                    onChange={(event) => update("current", event.target.value)}
                    placeholder="Masukkan password lama"
                    required
                  />
                </InputGroup>
              </Field>

              <Field>
                <FieldLabel htmlFor="new-password">Password Baru</FieldLabel>
                <InputGroup>
                  <InputGroupAddon>
                    <KeyRound className="size-4" />
                  </InputGroupAddon>
                  <InputGroupInput
                    id="new-password"
                    type="password"
                    autoComplete="new-password"
                    value={form.next}
                    onChange={(event) => update("next", event.target.value)}
                    placeholder="Masukkan password baru"
                    required
                  />
                </InputGroup>
              </Field>

              <Field>
                <FieldLabel htmlFor="confirm-password">
                  Konfirmasi Password Baru
                </FieldLabel>
                <InputGroup>
                  <InputGroupAddon>
                    <KeyRound className="size-4" />
                  </InputGroupAddon>
                  <InputGroupInput
                    id="confirm-password"
                    type="password"
                    autoComplete="new-password"
                    value={form.confirm}
                    onChange={(event) => update("confirm", event.target.value)}
                    placeholder="Konfirmasi password baru"
                    required
                  />
                </InputGroup>
              </Field>
            </CardContent>

            <CardFooter className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setForm(EMPTY_FORM)}
                disabled={isPending}
              >
                Reset
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending && <Loader2 className="size-4 animate-spin" />}
                Ubah Password
              </Button>
            </CardFooter>
          </form>
        </Card>

        <Card className="self-start">
          <CardHeader>
            <div className="flex gap-2 items-center">
              <Shield className="size-4" />
              <CardTitle>Syarat Password</CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            <ul className="list-disc list-inside space-y-1 text-sm">
              <li>Minimal 8 karakter</li>
              <li>Berbeda dari password lama</li>
              <li>Konfirmasi harus sama</li>
            </ul>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
