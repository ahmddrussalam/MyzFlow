import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Lightbulb } from "lucide-react";
import { PageHeader } from "@/components/page";
import { StartTourButton } from "@/components/tour";
import { Card } from "@/components/ui/card";
import { guideIntro, guideSections } from "@/lib/guide";

import { T } from "@/i18n/client";
import { getT } from "@/i18n/server";
export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("Panduan Penggunaan") };
}

/** Renders the guide's only markup: **bold**. */
function Rich({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
        part.startsWith("**") ? (
          <strong key={i} className="font-semibold text-foreground">
            {part.slice(2, -2)}
          </strong>
        ) : (
          part
        ),
      )}
    </>
  );
}

export default async function GuidePage() {
  const t = await getT();
  return (
    <>
      <PageHeader title={<T>{"Panduan Penggunaan"}</T>} description={t(guideIntro)} actions={<StartTourButton />} />

      {/* Phones: jump chips. Desktop: sticky table of contents. */}
      <nav aria-label={t("Daftar isi panduan")} className="-mx-3 mb-4 flex gap-2 overflow-x-auto px-3 pb-1 lg:hidden">
        {guideSections.map((s) => (
          <a key={s.id} href={`#${s.id}`} className="shrink-0 rounded-full border border-border bg-card px-3 py-1.5 text-[13px] whitespace-nowrap">
            {t(s.title)}
          </a>
        ))}
      </nav>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[230px_minmax(0,1fr)]">
        <nav aria-label={t("Daftar isi")} className="hidden lg:block">
          <ol className="sticky top-24 space-y-0.5 text-sm">
            {guideSections.map((s, i) => (
              <li key={s.id}>
                <a href={`#${s.id}`} className="flex gap-2 rounded-md px-3 py-1.5 text-muted-foreground hover:bg-muted hover:text-foreground">
                  <span className="w-4 shrink-0 text-right num">{i + 1}</span>
                  {t(s.title)}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <div className="min-w-0 space-y-4">
          {guideSections.map((s, i) => (
            <Card key={s.id} id={s.id} className="scroll-mt-24 p-5 sm:p-6">
              <div className="flex items-start gap-3">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary-soft text-sm font-semibold text-primary-soft-foreground num">
                  {i + 1}
                </span>
                <div className="min-w-0">
                  <h2 className="text-lg font-semibold tracking-tight">{t(s.title)}</h2>
                  <p className="mt-0.5 text-sm text-muted-foreground">{t(s.summary)}</p>
                </div>
              </div>

              {s.steps && (
                <ol className="mt-5 space-y-4">
                  {s.steps.map((step, j) => (
                    <li key={j} className="grid grid-cols-[1.75rem_minmax(0,1fr)] gap-x-2">
                      <span className="mt-0.5 flex size-6 items-center justify-center rounded-full border border-border text-xs font-medium text-muted-foreground num">
                        {j + 1}
                      </span>
                      <div>
                        <p className="text-sm font-medium">{t(step.title)}</p>
                        <p className="mt-0.5 text-sm leading-relaxed text-muted-foreground">
                          <Rich text={t(step.body)} />
                        </p>
                      </div>
                    </li>
                  ))}
                </ol>
              )}

              {s.points && (
                <ul className="mt-4 space-y-2.5">
                  {s.points.map((p, j) => (
                    <li key={j} className="flex gap-3 text-sm leading-relaxed text-muted-foreground">
                      <span className="mt-2 size-1.5 shrink-0 rounded-full bg-primary" aria-hidden />
                      <span>
                        <Rich text={t(p)} />
                      </span>
                    </li>
                  ))}
                </ul>
              )}

              {s.tip && (
                <p className="mt-5 flex gap-2.5 rounded-md bg-primary-soft px-3.5 py-3 text-sm text-primary-soft-foreground">
                  <Lightbulb className="mt-0.5 size-4 shrink-0" aria-hidden />
                  <span>
                    <Rich text={t(s.tip)} />
                  </span>
                </p>
              )}

              {s.links && (
                <div className="mt-5 flex flex-wrap gap-2">
                  {s.links.map((l) => (
                    <Link
                      key={l.href}
                      href={l.href}
                      className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-[13px] font-medium transition-colors hover:bg-muted"
                    >
                      {t(l.label)} <ArrowRight className="size-3.5" aria-hidden />
                    </Link>
                  ))}
                </div>
              )}
            </Card>
          ))}
        </div>
      </div>
    </>
  );
}
