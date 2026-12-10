// Stand-in boats and photographs for the motion lab only (licensed from Wikimedia Commons, credits in
// public/site-demo/assets/img/credits.json). Real boats come from the rental fleet in phase 17.
const IMG = "/site-demo/assets/img";
export const LAB_BOATS = [
  { id: "sport-cruiser", name: "Sport cruiser 38", guests: 8, length: "11.6 m", price: "From $1,200 a day", src: `${IMG}/photo-f97247801.jpg`, alt: "White sport cruiser at speed in a bay" },
  { id: "flybridge", name: "Flybridge 60", guests: 12, length: "18.3 m", price: "From $2,900 a day", src: `${IMG}/photo-f97267440-960.jpg`, alt: "Flybridge motor yacht cruising along a coast" },
  { id: "sailing-yacht", name: "Sailing yacht 40", guests: 6, length: "12.2 m", price: "From $900 a day", src: `${IMG}/photo-f135266408-960.jpg`, alt: "Sailing yacht at anchor at sunset" },
  { id: "rib", name: "RIB 8.5", guests: 10, length: "8.5 m", price: "From $650 a day", src: `${IMG}/photo-f158469097-960.jpg`, alt: "Rigid inflatable boat crossing open water" },
];
export function labBoat(id: string) {
  return LAB_BOATS.find((b) => b.id === id);
}
