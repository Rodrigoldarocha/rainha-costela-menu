/* eslint-disable prettier/prettier -- inline handler text is kept verbatim for the redesign record */
import { createFileRoute, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState, useDeferredValue, memo } from "react";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { menuQuery, type MenuItem } from "@/data/menu";
import { Button } from "@/components/ui/button";
import { ArrowUp, Search } from "lucide-react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Cardápio da Rainha da Costela | O simples que encanta" },
      {
        name: "description",
        content:
          "Cardápio digital da Rainha da Costela: pratos, parmegianas, caldinhos, petiscos e bebidas. Rua Barros Barreto, 376, Santo Amaro, PE.",
      },
      { property: "og:title", content: "Cardápio | Rainha da Costela" },
      {
        property: "og:description",
        content: "O simples que encanta. Confira nosso cardápio completo.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(menuQuery),
  pendingComponent: () => (
    <div className="mx-auto max-w-3xl px-5 py-16 sm:px-8" aria-busy="true" aria-live="polite">
      <div className="mb-10 h-8 w-48 animate-pulse rounded bg-muted mx-auto" />
      <div className="space-y-6">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="space-y-3">
            <div className="h-5 w-32 animate-pulse rounded bg-muted" />
            <div className="h-4 w-full animate-pulse rounded bg-muted/70" />
            <div className="h-4 w-5/6 animate-pulse rounded bg-muted/70" />
          </div>
        ))}
      </div>
    </div>
  ),
  pendingMs: 150,
  component: Index,
  errorComponent: RouteErrorComponent,
  notFoundComponent: () => (
    <p className="p-10 text-center text-muted-foreground">Cardápio indisponível.</p>
  ),
});

const STREET = "Rua Barros Barreto, 376";
const CITY = "Santo Amaro, PE";
const cleanMeta = (value?: string | null) => value?.replace(/\s*•\s*/g, ", ") ?? null;
const cleanNote = (value?: string | null) => value?.replace(/^\*\s*/, "") ?? null;

const Item = memo(function Item({ item }: { item: MenuItem }) {
  const nameMatch = item.name.match(/^(.*?)(\s*\([^)]*\))\s*$/);
  const primaryName = nameMatch?.[1]?.trim() ?? item.name;
  const nameDetail = nameMatch?.[2]?.trim() ?? null;
  const isSignature =
    item.tag === "Especial" ||
    /costela no bafo/i.test(item.name) ||
    /combo petisco da rainha/i.test(item.name);
  return (
    <li className={`menu-item ${isSignature ? "menu-item--signature" : ""}`}>
      <div className="item-row">
        <h4 className="item-name">{primaryName}</h4>
        <p className="item-price">
          <span className="item-currency">R$</span>
          {item.price}
        </p>
      </div>
      {nameDetail && <p className="item-detail">{cleanMeta(nameDetail)}</p>}
      {item.description && <p className="item-description">{cleanMeta(item.description)}</p>}
      {isSignature && <p className="item-signature">Especialidade da Rainha</p>}
      {item.tag && !(isSignature && item.tag === "Especial") && (
        <p className="item-tag">{item.tag}</p>
      )}
    </li>
  );
});

function RouteErrorComponent({ reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          Não foi possível carregar o cardápio
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">Tente novamente ou volte ao início.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
          >
            Tentar novamente
          </Button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
          >
            Voltar ao cardápio
          </a>
        </div>
      </div>
    </div>
  );
}

function Index() {
  const { data: menu } = useSuspenseQuery(menuQuery);
  const qc = useQueryClient();
  const [active, setActive] = useState(menu[0]?.id ?? "");
  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);
  const [showTop, setShowTop] = useState(false);

  useEffect(() => {
    const ch = supabase
      .channel(`menu-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "products" }, () =>
        qc.invalidateQueries({ queryKey: ["menu"] }),
      )
      .on("postgres_changes", { event: "*", schema: "public", table: "categories" }, () =>
        qc.invalidateQueries({ queryKey: ["menu"] }),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [qc]);
  const navRef = useRef<HTMLDivElement>(null);

  const lockRef = useRef<number>(0);
  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      if (Date.now() < lockRef.current) return;
      const offset = (navRef.current?.parentElement?.offsetHeight ?? 60) + 40;
      let current = menu[0]?.id ?? "";
      for (const c of menu) {
        const el = document.getElementById(c.id);
        if (el && el.getBoundingClientRect().top <= offset) current = c.id;
      }
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4)
        current = menu[menu.length - 1]?.id ?? current;
      setActive(current);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(raf);
    };
  }, [menu]);

  useEffect(() => {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    navRef.current?.querySelector<HTMLElement>(`[data-id="${active}"]`)?.scrollIntoView({
      inline: "center",
      block: "nearest",
      behavior: reducedMotion ? "auto" : "smooth",
    });
  }, [active]);

  useEffect(() => {
    const onScroll = () => setShowTop(window.scrollY > 400);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const behavior = reducedMotion ? "auto" : "smooth";
    if (id === "main-content") {
      el.scrollIntoView({ behavior, block: "start" });
      el.focus({ preventScroll: true });
    } else {
      const nav = document.querySelector('nav[aria-label="Categorias"]') as HTMLElement | null;
      const navHeight = nav?.getBoundingClientRect().height ?? 0;
      el.style.scrollMarginTop = `${navHeight + 12}px`;
      el.scrollIntoView({ behavior, block: "start" });
      lockRef.current = Date.now() + 1200;
      window.setTimeout(() => window.dispatchEvent(new Event("scroll")), 1250);
      setActive(id);
      if (window.location.hash !== `#${id}`) {
        window.history.replaceState(null, "", `#${id}`);
      }
    }
  };

  const normalizedSearch = deferredSearch.trim().toLowerCase();
  const filteredMenu = useMemo(
    () =>
      normalizedSearch
        ? menu
            .map((c) => ({
              ...c,
              groups: c.groups
                .map((g) => ({
                  ...g,
                  items: g.items.filter((it) =>
                    [it.name, it.description ?? "", it.tag ?? "", c.label, c.title].some((value) =>
                      value.toLowerCase().includes(normalizedSearch),
                    ),
                  ),
                }))
                .filter((g) => g.items.length > 0),
            }))
            .filter((c) => c.groups.length > 0)
        : menu,
    [menu, normalizedSearch],
  );

  return (
    <div className="site-shell">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Restaurant",
            name: "Rainha da Costela",
            slogan: "O simples que encanta",
            address: {
              "@type": "PostalAddress",
              streetAddress: "Rua Barros Barreto, 376",
              addressLocality: "Santo Amaro",
              addressRegion: "PE",
              addressCountry: "BR",
            },
            servesCuisine: "Brazilian",
            menu: "https://rainha-costela-menu.lovable.app/",
          }),
        }}
      />
      <button
        type="button"
        onClick={() => scrollToSection("main-content")}
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-sm focus:bg-background focus:px-3 focus:py-2 focus:text-sm focus:text-foreground focus:ring-2 focus:ring-gold"
      >
        Pular para o cardápio
      </button>

      <header className="site-hero">
        <div className="container hero-inner">
          <img
            src="/emblema-coroa-rc.png"
            width={1254}
            height={1254}
            alt="Emblema Rainha da Costela: coroa e monograma RC"
            decoding="async"
            fetchPriority="high"
            className="hero-mark"
          />
          <h1 className="hero-title">Rainha da Costela</h1>
          <p className="hero-lead">Preparo artesanal e fogo lento.</p>
          <a
            href="#main-content"
            onClick={(e) => {
              e.preventDefault();
              scrollToSection("main-content");
            }}
            className="hero-action"
          >
            Ver cardápio
          </a>
        </div>
      </header>

      <section className="menu-intro">
        <div className="container intro-inner">
          <h2 className="intro-title">Cardápio</h2>
          <div className="search-wrap">
            <Search className="search-icon" size={20} aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar prato, caldinho ou bebida..."
              className="search-input"
              aria-label="Buscar no cardápio"
            />
          </div>
        </div>
      </section>

      <nav aria-label="Categorias" className="category-bar">
        <div ref={navRef} className="container category-track">
          {filteredMenu.map((c) => (
            <button
              key={c.id}
              type="button"
              data-id={c.id}
              onClick={() => scrollToSection(c.id)}
              aria-current={active === c.id ? "true" : undefined}
              className="category-button"
            >
              {c.label}
            </button>
          ))}
        </div>
      </nav>

      <main id="main-content" tabIndex={-1} className="menu-main">
        {filteredMenu.length === 0 ? (
          <p className="menu-empty">Cardápio indisponível no momento.</p>
        ) : (
          filteredMenu.map((c) => {
            const itemCount = c.groups.reduce((n, g) => n + g.items.length, 0);
            return (
              <section
                key={c.id}
                id={c.id}
                className={`menu-section ${itemCount <= 2 ? "menu-section--thin" : ""}`}
              >
                <div className="container">
                  <div className="section-head">
                    <h2 className="section-title">{c.title}</h2>
                    {c.note && <p className="section-note">{cleanNote(c.note)}</p>}
                  </div>
                  {c.groups.map((g, i) => (
                    <div key={i} className="menu-group">
                      {g.title && <h3 className="group-title">{g.title}</h3>}
                      <ul className="item-list">
                        {g.items.map((it) => (
                          <Item key={it.id} item={it} />
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </section>
            );
          })
        )}
      </main>

      {showTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })}
          className="back-to-top"
          aria-label="Voltar ao topo"
        >
          <ArrowUp aria-hidden="true" />
        </button>
      )}

      <footer className="site-footer">
        <div className="container footer-inner">
          <div className="footer-mast">
            <img
              src="/emblema-coroa-rc.png"
              width={1254}
              height={1254}
              alt=""
              loading="lazy"
              className="footer-mark"
            />
            <p className="footer-name">Rainha da Costela</p>
          </div>
          <div className="footer-facts">
            <address className="footer-address">
              <span>{STREET}</span>
              <span>{CITY}</span>
            </address>
            <p className="footer-slogan">O simples que encanta</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
