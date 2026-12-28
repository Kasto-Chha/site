import { notFound, redirect } from "next/navigation";

import FriendForm from "./FriendForm";
import HubHeader from "../HubHeader";
import { getMerchantBySlug } from "../../../../lib/sync/merchants";
import { hubFacts } from "../../../../lib/sync/hub";
import { friendLink } from "../../../../lib/sync/friendShare";
import "../hub.css";

export const dynamic = "force-dynamic";

// Where a customer shares a business with a friend on WhatsApp, with a short note of their own if they like.
// Public (no login) and kept out of search engines, like the hub it belongs to. Nothing is posted on KastoChha
// and nothing is stored: the page only prepares a message and WhatsApp sends it. A business whose tag was
// removed has no such page.
export async function generateMetadata({ params }) {
  const merchant = await getMerchantBySlug(params.slug);
  return {
    title: merchant ? `Tell a friend about ${hubFacts(merchant).name} - KastoChha` : "KastoChha",
    robots: { index: false, follow: false }
  };
}

export default async function FriendPage({ params }) {
  const wanted = decodeURIComponent(params.slug || "");
  const merchant = await getMerchantBySlug(wanted);
  if (!merchant) notFound();
  if (wanted !== merchant.slug) redirect(`/hub/${merchant.slug}/friend`);
  const facts = hubFacts(merchant);
  const link = friendLink(merchant, process.env.NEXT_PUBLIC_SITE_URL);

  return (
    <main className="hub">
      <HubHeader name={facts.name} kindName={facts.kindName} area={facts.area} />
      <section className="hub-sheet">
        <a className="hub-back" href={`/hub/${merchant.slug}`}>&lsaquo; Back</a>
        <h2 className="hub-title">Tell A Friend</h2>
        <FriendForm name={facts.name} area={facts.area} link={link} slug={merchant.slug} />
        <footer className="hub-foot hub-foot-low">
          <strong>Powered by KastoChha Sync</strong>
        </footer>
      </section>
    </main>
  );
}
