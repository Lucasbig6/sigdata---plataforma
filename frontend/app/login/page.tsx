import { Suspense } from "react";
import { LoginForm } from "@/components/login/login-form";
import { LoginShowcase } from "@/components/login/login-showcase";
import { Logo } from "@/components/sigdata/logo";
import { ThemeToggle } from "@/components/sigdata/theme-toggle";

export default function LoginPage() {
  return (
    <div className="flex min-h-dvh bg-card">
      <div className="grid w-full grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(420px,5fr)_7fr] lg:gap-4 lg:p-4">
        <div className="relative flex flex-col overflow-hidden px-6 py-6 sm:px-10 lg:px-8 xl:px-14">
          {/* grade de pontos sutil, esmaecendo a partir do canto */}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(var(--border)_1px,transparent_1px)] bg-size-[20px_20px] mask-[radial-gradient(ellipse_80%_60%_at_0%_0%,black,transparent)]"
          />

          <div className="relative flex items-center justify-between">
            <Logo className="h-15 w-auto" />
            <ThemeToggle />
          </div>

          <div className="relative flex flex-1 items-center justify-center py-12">
            <Suspense>
              <LoginForm />
            </Suspense>
          </div>

          <p className="relative text-center text-xs text-muted-foreground">
            © {new Date().getFullYear()} SIGDATA · Plataforma de análise de dados
          </p>
        </div>

        <LoginShowcase />
      </div>
    </div>
  );
}
