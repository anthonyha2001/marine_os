import "server-only";
import { Document, Image, Page, Text, View } from "@react-pdf/renderer";
import type { CompanyProfile } from "@/lib/data/sales";
import type { RentalBookingRow, RentalSettingsData } from "@/lib/data/rentals";
import type { CompanySlug } from "@/lib/permissions";
import { PAYMENT_KIND, PAYMENT_METHOD, SLOTS, balance } from "@/lib/rentals";
import { BRAND, INK, Letterhead, MUTED, PageChrome, RULE, SectionHeading, TitleBlock, companyDisplayName, lines, longDate, money, s } from "./shared";

const day = (iso: string) => longDate.format(new Date(`${iso}T00:00:00Z`));
const fuel = (n: number | null) => (n === null ? "Not noted" : n === 8 ? "Full" : n === 0 ? "Empty" : `${n}/8`);

const DEFAULT_TERMS = [
  "The renter uses the boat only within the area and hours agreed, with a licensed skipper when the law requires one.",
  "The boat is returned on the last day at the agreed time, with the fuel level noted at pick-up. Missing fuel and late return are charged.",
  "Damage, loss of equipment and cleaning beyond normal use are charged to the renter and may be taken from the deposit.",
  "No more guests than the boat's limit. Life jackets are worn by children at all times on board.",
  "The company may cancel or end the rental when weather or sea conditions are unsafe; days not used are refunded.",
];

/** The rental agreement: booking, price, extras, the pick-up check, terms and the customer's signature. */
export function RentalAgreementPdf({ slug, r, company, settings, signature }: { slug: CompanySlug; r: RentalBookingRow; company: CompanyProfile; settings: RentalSettingsData; signature: string | null }) {
  const brand = BRAND[slug];
  const name = companyDisplayName(company);
  const bal = balance(r);
  const terms = settings.terms ? lines(settings.terms) : DEFAULT_TERMS;
  const when =
    r.slot !== "DAY" ? `${day(r.start)}, ${SLOTS[r.slot].toLowerCase()} (${r.slot === "AM" ? settings.morning : settings.afternoon})` : r.start === r.end ? day(r.start) : `${day(r.start)} to ${day(r.end)}`;
  const priceLines = r.priceLines ?? [{ label: `${r.days} day${r.days === 1 ? "" : "s"} × ${money.format(r.dayPrice)}`, amount: r.total }];
  return (
    <Document title={`${r.number} · Rental agreement`} author={name} creator="Marine OS" producer="Marine OS">
      <Page size="A4" style={s.page} wrap>
        <PageChrome brand={brand} company={company} docLabel="Rental agreement" number={r.number} marking={null} />
        <Letterhead brand={brand} company={company} />
        <TitleBlock
          brand={brand}
          title="RENTAL AGREEMENT"
          subtitle={`BOAT RENTAL · ${r.boat.name.toUpperCase()}`}
          meta={[
            ["Booking No.", r.number],
            ["Rental", r.slot !== "DAY" ? SLOTS[r.slot] : `${r.days} day${r.days === 1 ? "" : "s"}`],
            ["From", day(r.start)],
            ["To", day(r.end)],
          ]}
        />
        <View style={s.parties}>
          <View style={[s.party, { backgroundColor: brand.tint }]}>
            <Text style={[s.partyLabel, { color: brand.accent }]}>RENTER</Text>
            <Text style={s.partyName}>{r.customerName}</Text>
            {r.phone && <Text style={s.partyLine}>{r.phone}</Text>}
            {r.email && <Text style={s.partyLine}>{r.email}</Text>}
          </View>
          <View style={[s.party, { backgroundColor: "#f5f6f8" }]}>
            <Text style={[s.partyLabel, { color: MUTED }]}>BOAT</Text>
            <Text style={s.partyName}>{r.boat.name}</Text>
            <Text style={s.partyLine}>{when}</Text>
          </View>
        </View>

        <SectionHeading brand={brand}>Price</SectionHeading>
        <View style={[s.th, { backgroundColor: brand.navy }]}>
          <Text style={s.cDesc}>Description</Text>
          <Text style={s.cAmt}>Amount (USD)</Text>
        </View>
        {priceLines.map((l) => (
          <View key={l.label} style={s.tr} wrap={false}>
            <Text style={s.cDesc}>{l.label}</Text>
            <Text style={s.cAmt}>{money.format(l.amount)}</Text>
          </View>
        ))}
        {r.extras.map((e) => (
          <View key={e.id} style={s.tr} wrap={false}>
            <Text style={s.cDesc}>
              {e.name}
              {e.per === "DAY" ? ` (${e.quantity} × ${money.format(e.price)} a day)` : e.quantity > 1 ? ` × ${e.quantity}` : ""}
            </Text>
            <Text style={s.cAmt}>{money.format(e.amount)}</Text>
          </View>
        ))}
        {r.charges.map((c) => (
          <View key={c.id} style={s.tr} wrap={false}>
            <Text style={s.cDesc}>{c.label}</Text>
            <Text style={s.cAmt}>{money.format(c.amount)}</Text>
          </View>
        ))}
        <View style={s.totalsWrap}>
          <View style={s.totals}>
            <View style={[s.grandRow, { backgroundColor: brand.navy }]}>
              <Text>TOTAL</Text>
              <Text>{money.format(bal.due)}</Text>
            </View>
            <View style={s.totalRow}>
              <Text>Paid</Text>
              <Text>{money.format(bal.paid)}</Text>
            </View>
            <View style={s.totalRow}>
              <Text>Left to pay</Text>
              <Text>{money.format(bal.left)}</Text>
            </View>
            {r.deposit > 0 && (
              <View style={s.totalRow}>
                <Text>Security deposit {bal.depositHeld > 0 ? "held" : "asked"}</Text>
                <Text>{money.format(bal.depositHeld > 0 ? bal.depositHeld : r.deposit)}</Text>
              </View>
            )}
          </View>
        </View>
        {r.payments.length > 0 && (
          <Text style={{ fontSize: 7.6, color: MUTED, marginTop: 6 }}>
            {r.payments.map((p) => `${day(p.date)} ${PAYMENT_KIND[p.kind as keyof typeof PAYMENT_KIND] ?? p.kind} ${money.format(p.amount)} (${PAYMENT_METHOD[p.method as keyof typeof PAYMENT_METHOD] ?? p.method})`).join(" · ")}
          </Text>
        )}

        <SectionHeading brand={brand}>Pick-up check</SectionHeading>
        <View style={[s.tr, { paddingVertical: 5 }]}>
          <Text style={{ width: 130, color: MUTED }}>Fuel</Text>
          <Text style={{ flex: 1 }}>{fuel(r.outFuel)}</Text>
          <Text style={{ width: 110, color: MUTED }}>Engine hours</Text>
          <Text style={{ width: 70, textAlign: "right" }}>{r.outHours ?? "Not noted"}</Text>
        </View>
        {(r.outChecks ?? settings.checklist.map((item) => ({ item, ok: false }))).map((c) => (
          <View key={c.item} style={[s.tr, { paddingVertical: 4 }]} wrap={false}>
            <Text style={{ width: 16, fontFamily: "Helvetica-Bold", color: c.ok ? INK : MUTED }}>{r.outChecks ? (c.ok ? "OK" : "-") : "[ ]"}</Text>
            <Text style={{ flex: 1, paddingLeft: 8 }}>{c.item}</Text>
          </View>
        ))}
        {r.outNote && <Text style={{ fontSize: 8.6, marginTop: 6 }}>{r.outNote}</Text>}

        <SectionHeading brand={brand}>Terms</SectionHeading>
        {terms.map((t, i) => (
          <View key={t} style={s.term} wrap={false}>
            <Text style={s.termNo}>{i + 1}.</Text>
            <Text style={{ flex: 1 }}>{t}</Text>
          </View>
        ))}

        <View style={s.signatures} wrap={false}>
          <View style={s.signBox}>
            <Text style={[s.signLabel, { color: brand.navy, marginBottom: signature ? 4 : 34 }]}>Renter: read and accepted</Text>
            {/* eslint-disable-next-line jsx-a11y/alt-text -- react-pdf image */}
            {signature && <Image src={signature} style={{ height: 46, width: 160, objectFit: "contain", marginBottom: 2 }} />}
            <Text style={s.signLine}>{r.outSignedBy ? `${r.outSignedBy}${r.outAt ? `, ${longDate.format(r.outAt)}` : ""}` : "Name, signature and date"}</Text>
          </View>
          <View style={s.signBox}>
            <Text style={[s.signLabel, { color: brand.navy }]}>For {name}</Text>
            <Text style={s.signLine}>Name, signature and date</Text>
          </View>
        </View>
        <View style={{ borderTopWidth: 0.6, borderTopColor: RULE, marginTop: 4 }} />
      </Page>
    </Document>
  );
}
