import HubCat from "./HubCat";
import SoundToggle from "./SoundToggle";
import { hubNameFit } from "../../../lib/sync/hub";

// The top of every hub page, the same on all of them: the logo and the sound button, "You're at", the
// business's name and what and where it is, and the cat. The name's size is chosen from its length, here on
// the server, so a long name never pushes the page's content off the screen (see hubNameFit).
export default function HubHeader({ name, kindName, area }) {
  const fit = hubNameFit(name);
  return (
    <>
      <div className="hub-sky" aria-hidden="true">
        <svg className="hub-sp hub-sp1" viewBox="0 0 24 24"><path d="M12 0l3 9 9 3-9 3-3 9-3-9-9-3 9-3z" fill="#ffd54a" /></svg>
        <svg className="hub-sp hub-sp2" viewBox="0 0 24 24"><path d="M12 0l3 9 9 3-9 3-3 9-3-9-9-3 9-3z" fill="#fff" /></svg>
        <svg className="hub-sp hub-sp3" viewBox="0 0 24 24"><path d="M12 0l3 9 9 3-9 3-3 9-3-9-9-3 9-3z" fill="#7fe3ff" /></svg>
      </div>
      <header className="hub-top">
        <a className="hub-logo" href="/" aria-label="KastoChha">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/kastochha-logo-white.svg" alt="KastoChha" width="172" height="24" />
        </a>
        <SoundToggle />
      </header>
      <div className="hub-hero">
        <div className="hub-ht">
          <p className="hub-at">You&rsquo;re at</p>
          <h1 className={`hub-name hub-${fit.size}${fit.wide ? " wide" : ""}`}>{name}</h1>
          <p className="hub-chips">
            <span>{kindName}</span>
            {area ? <span>{area}</span> : null}
          </p>
        </div>
        <HubCat />
      </div>
    </>
  );
}
