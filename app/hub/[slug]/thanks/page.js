import { notFound, redirect } from "next/navigation";

import HubHeader from "../HubHeader";
import { getMerchantBySlug } from "../../../../lib/sync/merchants";
import { hubFacts } from "../../../../lib/sync/hub";
import "../hub.css";

export const dynamic = "force-dynamic";

// Where a customer who came from the QR hub lands once their experience is posted. Public (no login) and kept out
// of search engines, like the hub it belongs to. It reads and stores nothing about the person: it only says thank
// you and points to the menu and the discussion. A business whose tag was removed has no such page.
export async function generateMetadata({ params }) {
  const merchant = await getMerchantBySlug(params.slug);
  return {
    title: merchant ? `Thank you - ${hubFacts(merchant).name} - KastoChha` : "KastoChha",
    robots: { index: false, follow: false }
  };
}

export default async function ThanksPage({ params }) {
  const wanted = decodeURIComponent(params.slug || "");
  const merchant = await getMerchantBySlug(wanted);
  if (!merchant) notFound();
  if (wanted !== merchant.slug) redirect(`/hub/${merchant.slug}/thanks`);
  const facts = hubFacts(merchant);

  return (
    <main className="hub">
      <HubHeader name={facts.name} kindName={facts.kindName} area={facts.area} />
      <section className="hub-sheet">
        <a className="hub-back" href={`/hub/${merchant.slug}`}>&lsaquo; Back to the menu</a>
        <div className="hub-done" id="experience-thanks" role="status">
          <div className="hub-check" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="38" height="38" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
              <path d="M5 12.5l4.5 4.5L19 7.5" />
            </svg>
          </div>
          <h2>Thank You!</h2>
          <p>Your Experience Has Been Shared On KastoChha.</p>
          <a className="hub-done-link" href={`/discussions/${merchant.topic_slug}`}>See The Discussion</a>
        </div>
        <footer className="hub-foot hub-foot-low">
          <strong>Powered by KastoChha Sync</strong>
        </footer>
      </section>
    </main>
  );
}
