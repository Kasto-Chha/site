import { notFound, redirect } from "next/navigation";

import HubHeader from "./HubHeader";
import HubSwipeList from "./HubSwipeList";
import { getMerchantBySlug } from "../../../lib/sync/merchants";
import { hubActions, hubFacts } from "../../../lib/sync/hub";
import { isValidCode, normalizeCode } from "../../../lib/sync/qr";
import "./hub.css";

export const dynamic = "force-dynamic";

// A business's hub: a few equal choices for a customer who has scanned its QR code, each a round button to
// swipe. It needs no login to open, and it is kept out of search engines: it is for the people at the table.
export async function generateMetadata({ params }) {
  const merchant = await getMerchantBySlug(params.slug);
  return {
    title: merchant ? `${hubFacts(merchant).title} - KastoChha` : "KastoChha",
    robots: { index: false, follow: false }
  };
}

export default async function HubPage({ params, searchParams }) {
  const wanted = decodeURIComponent(params.slug || "");
  const merchant = await getMerchantBySlug(wanted);
  // A business whose tag was removed has no hub: it is the business header's neighbour, and goes with it.
  if (!merchant) notFound();
  // One address for a hub, whatever the case a visitor typed.
  if (wanted !== merchant.slug) redirect(`/hub/${merchant.slug}${searchParams?.c ? `?c=${encodeURIComponent(searchParams.c)}` : ""}`);

  const facts = hubFacts(merchant);
  const actions = hubActions(merchant);
  // The QR code that was scanned, so a swipe can be counted against the right table.
  const code = isValidCode(searchParams?.c) ? normalizeCode(searchParams.c) : "";

  return (
    <main className="hub">
      <HubHeader name={facts.name} kindName={facts.kindName} area={facts.area} />
      <section className="hub-sheet">
        <HubSwipeList actions={actions} slug={merchant.slug} code={code} />
        <footer className="hub-foot">
          <strong>Powered by KastoChha Sync</strong>
        </footer>
      </section>
    </main>
  );
}
