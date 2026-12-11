import { Anchor, Wrench } from "lucide-react";
import { Arrow } from "./chrome";
import "./intent.css";

// The first choice on a company's home page, when it rents boats too (D-099): work on your own boat, or a boat to
// rent. It takes the place of the hero's buttons; each choice opens the customer app on that side, at sign in or
// create an account (D-101).

export function IntentChoice({ work, rent }: { work: string; rent: string }) {
  const options = [
    { href: work, icon: Wrench, title: "Work on my boat", text: "Repairs, service and parts" },
    { href: rent, icon: Anchor, title: "Rent a boat", text: "A day or a few hours at sea" },
  ];
  return (
    <nav className="cx-intent" aria-label="What brings you here" data-hero-fade="">
      <p className="cx-intent__ask">What brings you here?</p>
      <div className="cx-intent__list">
        {options.map((o) => (
          <a key={o.title} href={o.href} className="cx-intent__opt" data-magnetic="0.15">
            <span className="cx-intent__ico">
              <o.icon aria-hidden />
            </span>
            <span className="cx-intent__txt">
              <b>{o.title}</b>
              <small>{o.text}</small>
            </span>
            <span className="cx-intent__go" aria-hidden="true">
              <Arrow />
            </span>
          </a>
        ))}
      </div>
    </nav>
  );
}
