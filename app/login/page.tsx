"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useRef, useState } from "react";
import { Eye, EyeOff, LockKeyhole, Target } from "lucide-react";
import { supabase } from "../lib/supabase/client";
import { studentHomePath } from "@/lib/student-nav";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const passwordRevealTimerRef = useRef<number | null>(null);

  useEffect(() => () => {
    if (passwordRevealTimerRef.current !== null) {
      window.clearTimeout(passwordRevealTimerRef.current);
    }
  }, []);

  function logClientSecurityEvent(payload: Record<string, unknown>, accessToken?: string) {
    fetch("/api/system/security-event", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}) },
      body: JSON.stringify({ route: "/login", ...payload }),
    }).catch(() => undefined);
  }

  function togglePasswordVisibility() {
    if (passwordRevealTimerRef.current !== null) {
      window.clearTimeout(passwordRevealTimerRef.current);
      passwordRevealTimerRef.current = null;
    }

    if (showPassword) {
      setShowPassword(false);
      return;
    }

    setShowPassword(true);
    passwordRevealTimerRef.current = window.setTimeout(() => {
      setShowPassword(false);
      passwordRevealTimerRef.current = null;
    }, 10_000);
  }

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const loginQuery = new URLSearchParams(window.location.search);
    const participantEventSlug = loginQuery.get("participante") === "1" ? loginQuery.get("event") : null;
    setLoading(true);
    setErrorMessage("");

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error || !data.user) {
      logClientSecurityEvent({
        eventType: "login_failed",
        actorEmail: email.trim().toLowerCase(),
        riskLevel: "medium",
        blocked: true,
        reason: "Credenciais inválidas",
      });
      setLoading(false);
      setErrorMessage("E-mail ou senha inválidos. Confira os dados e tente novamente.");
      return;
    }

    // Busca o perfil para decidir se envia ao painel admin ou ao painel do aluno.
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role, is_active, full_name, must_change_password")
      .eq("id", data.user.id)
      .single();

    if (profileError || !profile) {
      logClientSecurityEvent({
        eventType: "invalid_session",
        actorId: data.user.id,
        actorEmail: data.user.email,
        riskLevel: "high",
        blocked: true,
        reason: "Usuário autenticado sem perfil cadastrado",
      });
      await supabase.auth.signOut();
      setLoading(false);
      setErrorMessage("Usuário autenticado, mas sem perfil cadastrado. Verifique o cadastro no painel administrativo.");
      return;
    }

    if (profile.role === "student") {
      const { data: blockedStudent } = await supabase
        .from("students")
        .select("status")
        .eq("id", data.user.id)
        .maybeSingle();

      if (blockedStudent?.status === "blocked") {
        logClientSecurityEvent({
          eventType: "login_denied_blocked",
          actorType: "student",
          actorId: data.user.id,
          actorEmail: data.user.email,
          riskLevel: "medium",
          blocked: true,
          reason: "blocked",
        });
        await supabase.auth.signOut();
        setLoading(false);
        setErrorMessage("Seu cadastro está bloqueado em nosso sistema. Por isso, seu acesso não é possível.");
        return;
      }
    }

    if (profile.role === "student" && profile.must_change_password) {
      logClientSecurityEvent({
        eventType: "login_first_access_required",
        actorType: "student",
        actorId: data.user.id,
        actorName: profile.full_name,
        actorEmail: data.user.email,
        riskLevel: "low",
        metadata: { destination: "/alterar-senha" },
      });

      router.replace("/alterar-senha");
      return;
    }

    if (!profile.is_active) {
      // Para alunos, verificar o status específico para dar mensagem precisa
      if (profile.role === "student") {
        const { data: student } = await supabase
          .from("students")
          .select("status")
          .eq("id", data.user.id)
          .maybeSingle();

        logClientSecurityEvent({
          eventType: "login_denied_inactive",
          actorType: "student",
          actorId: data.user.id,
          actorEmail: data.user.email,
          riskLevel: "medium",
          blocked: true,
          reason: student?.status || "inactive_profile",
        });

        await supabase.auth.signOut();
        setLoading(false);

        if (student?.status === "pending") {
          setErrorMessage("Seu cadastro ainda está em análise. Aguarde a aprovação do administrador.");
        } else if (student?.status === "blocked") {
          setErrorMessage("Seu cadastro está bloqueado em nosso sistema. Por isso, seu acesso não é possível.");
        } else {
          setErrorMessage("Este usuário está inativo. Entre em contato com o suporte.");
        }
        return;
      }

      logClientSecurityEvent({
        eventType: "login_denied_inactive",
        actorType: profile.role,
        actorId: data.user.id,
        actorEmail: data.user.email,
        riskLevel: "medium",
        blocked: true,
        reason: "inactive_profile",
      });
      await supabase.auth.signOut();
      setLoading(false);
      setErrorMessage("Este usuário está inativo. Entre em contato com o suporte.");
      return;
    }

    let destination = profile.role === "admin" ? "/dashboard" : profile.role === "professor" ? "/professor/eventos" : "/aluno";
    // Professor existente com uma intenção de ingresso de Evento válida
    // (link do Evento → login) também tenta /api/events/join — o contexto
    // do Evento prevalece sobre o destino profissional padrão. Sem
    // intenção pendente, ou se a conta ainda não é elegível para ganhar a
    // condição de aluno, o endpoint recusa (401/400/403) e o destino
    // profissional padrão acima é mantido — nunca uma segunda identidade,
    // nunca troca de papel.
    if ((profile.role === "student" || profile.role === "professor") && data.session?.access_token) {
      // "Já sou participante" (página pública do Evento) apenas confere o
      // vínculo existente — nunca cria inscrição.
      const joinResponse = participantEventSlug
        ? await fetch(`/api/events/${encodeURIComponent(participantEventSlug)}?participante=1`, { method: "PUT", headers: { Authorization: `Bearer ${data.session.access_token}` } })
        : await fetch("/api/events/join", { method: "POST", headers: { Authorization: `Bearer ${data.session.access_token}` } });
      const joinResult = await joinResponse.json().catch(() => null) as { ok?: boolean; code?: string; event_id?: string; event_slug?: string } | null;
      const closedEventSlug = participantEventSlug || (joinResult?.code === "EVENT_REGISTRATION_CLOSED" ? joinResult.event_slug : null);
      if (joinResponse.ok && joinResult?.ok && joinResult.event_id) {
        destination = `/meus-eventos/${joinResult.event_id}`;
      } else if (closedEventSlug) {
        // A página do Evento informa que a inscrição não foi realizada.
        destination = `/evento/${encodeURIComponent(closedEventSlug)}?participante=1`;
      } else if (profile.role === "student") {
        // Sem intenção de ingresso pendente: usa a mesma fonte única de
        // navegação do aluno (lib/student-nav.ts) usada por Header/Sidebar/
        // AppShell, para que aluno exclusivamente de Evento também caia em
        // /meus-eventos ao entrar pela tela de login.
        const navAccessResponse = await fetch("/api/student/nav-access", {
          headers: { Authorization: `Bearer ${data.session.access_token}` },
        });
        const navAccessResult = await navAccessResponse.json().catch(() => null) as {
          ok?: boolean;
          has_jornadas?: boolean;
          has_event_origin?: boolean;
          has_events?: boolean;
          event_destination?: { type?: string; event_id?: string };
        } | null;
        if (navAccessResponse.ok && navAccessResult?.ok) {
          destination = studentHomePath({
            hasJornadas: Boolean(navAccessResult.has_jornadas),
            hasEventOrigin: Boolean(navAccessResult.has_event_origin),
            hasEvents: Boolean(navAccessResult.has_events),
            eventDestination: navAccessResult.event_destination?.type === "single" && navAccessResult.event_destination.event_id
              ? { type: "single", eventId: navAccessResult.event_destination.event_id }
              : navAccessResult.event_destination?.type === "multiple"
                ? { type: "multiple" }
                : { type: "none" },
          });
        }
      }
    }

    logClientSecurityEvent({
      eventType: "login_success",
      riskLevel: "low",
      metadata: { destination },
    }, data.session?.access_token);

    router.replace(destination);
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#080b12] px-4 py-10 text-white">
      <div className="grid w-full max-w-6xl overflow-hidden rounded-[2rem] border border-white/10 bg-white/[0.04] shadow-2xl lg:grid-cols-2">
        <section className="relative bg-gradient-to-br from-orange-500 via-amber-500 to-yellow-300 p-8 text-slate-950 sm:p-10 lg:min-h-[620px]">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(255,255,255,0.5),transparent_35%)]" />
          <div className="relative z-10 flex h-full flex-col justify-between gap-10 lg:gap-12">
            <div>
              <Image
                src="/images/Logo 04 -transp.png"
                alt="EstudoTOP"
                width={1053}
                height={430}
                priority
                className="h-16 w-auto object-contain sm:h-20"
              />
              <h1 className="mt-8 max-w-md text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">
                Simulados com cara de aprovação.
              </h1>
            </div>
            <div className="rounded-3xl border border-white/10 bg-slate-950/85 p-6 text-white shadow-xl backdrop-blur-sm sm:p-7">
              <span className="inline-flex rounded-xl bg-white/10 p-2.5 text-amber-300">
                <Target size={20} />
              </span>
              <p className="mt-4 text-xl font-semibold leading-snug sm:text-2xl">
                Correção + Resultado + Diagnóstico = Aprovação
              </p>
              <p className="mt-3 text-sm leading-6 text-slate-300">
                O aluno resolve o simulado, recebe as correções, tem um diagnóstico personalizado e obtém sucesso na prova.
              </p>
            </div>
          </div>
        </section>

        <section className="p-6 sm:p-10">
          <div className="mx-auto max-w-md py-8">
            <div className="mb-8 inline-flex rounded-2xl bg-white/10 p-3 text-orange-300">
              <LockKeyhole />
            </div>
            <p className="text-xs font-semibold uppercase tracking-[0.28em] text-orange-400">Acesso</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight">Entrar no sistema</h2>
            <p className="mt-2 text-sm leading-6 text-slate-400">
              Use o e-mail e a senha cadastrados para acessar seus simulados ou o painel administrativo.
            </p>

            <form className="mt-8 space-y-4" onSubmit={handleLogin}>
              <input
                className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-4 text-sm outline-none placeholder:text-slate-500 focus:border-orange-400"
                placeholder="E-mail"
                aria-label="E-mail"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
              <div className="relative">
                <input
                  className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-4 pr-14 text-sm outline-none placeholder:text-slate-500 focus:border-orange-400"
                  placeholder="Senha"
                  aria-label="Senha"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                />
                <button
                  type="button"
                  onClick={togglePasswordVisibility}
                  aria-label={showPassword ? "Ocultar senha" : "Mostrar senha por 10 segundos"}
                  aria-pressed={showPassword}
                  className="absolute inset-y-0 right-2 my-auto inline-flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 transition hover:bg-white/10 hover:text-orange-300 focus:outline-none focus:ring-2 focus:ring-orange-400/60"
                >
                  {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
                </button>
              </div>

              {errorMessage && (
                <div className="rounded-2xl border border-red-400/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
                  {errorMessage}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="flex w-full items-center justify-center rounded-2xl bg-gradient-to-r from-orange-500 to-amber-400 px-5 py-4 text-sm font-semibold text-slate-950 shadow-lg shadow-orange-500/20 transition hover:scale-[1.01] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? "Entrando..." : "Entrar"}
              </button>

              <div className="flex flex-col items-center gap-2 text-center">
                <Link href="/esqueci-senha" className="text-sm font-semibold text-orange-300 hover:text-orange-200">
                  Esqueci minha senha
                </Link>
                <span className="text-xs text-slate-500">
                  Não tem conta?{" "}
                  <Link href="/cadastro" className="font-semibold text-orange-300 hover:text-orange-200">
                    Cadastre-se
                  </Link>
                </span>
              </div>
            </form>
          </div>
        </section>
      </div>
    </main>
  );
}
