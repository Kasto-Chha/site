import { notFound, redirect } from "next/navigation";

import NoteForm from "./NoteForm";
import HubHeader from "../HubHeader";
import { getMerchantBySlug } from "../../../../lib/sync/merchants";
import { hubFacts } from "../../../../lib/sync/hub";
import "../hub.css";

export const dynamic = "force-dynamic";

// Where a customer writes a private note to a business. Public (no login) and kept out of search engines,
// like the hub it belongs to. A business whose tag was removed has no note page.
export async function generateMetadata({ params }) {
  const merchant = await getMerchantBySlug(params.slug);
  return {
    title: merchant ? `Private note to ${hubFacts(merchant).name} - KastoChha` : "KastoChha",
    robots: { index: false, follow: false }
  };
}

export default async function NotePage({ params }) {
  const wanted = decodeURIComponent(params.slug || "");
  const merchant = await getMerchantBySlug(wanted);
  if (!merchant) notFound();
  if (wanted !== merchant.slug) redirect(`/hub/${merchant.slug}/note`);
  const facts = hubFacts(merchant);

  return (
    <main className="hub">
      <HubHeader name={facts.name} kindName={facts.kindName} area={facts.area} />
      <section className="hub-sheet">
        <a className="hub-back" href={`/hub/${merchant.slug}`}>&lsaquo; Back</a>
        <h2 className="hub-title">Private Note</h2>
        <NoteForm slug={merchant.slug} name={facts.name} />
        <footer className="hub-foot hub-foot-low">
          <strong>Powered by KastoChha Sync</strong>
        </footer>
      </section>
    </main>
  );
}
