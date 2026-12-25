// text.mjs: the words only the phone has. The others are the desktop's (ui/text.mjs).
export const T = {
  switcher: 'Funkciók',
  calm: 'A telefon mozgáscsökkentést kér, ezért minden áll.',
  dataAt: { android: 'Minden adat ezen a telefonon van, az alkalmazás saját mappájában.', memory: 'Böngészős próba: itt semmi nem marad meg, ha az oldalt bezárod.' },
  left: l => (l.why === 'connector' ? `${l.name}: egyelőre csak a gépen, mert ottani kapcsolat kell hozzá.` : l.why === 'no-phone' ? `${l.name}: nincs telefonos változata.` : `${l.name || l.id}: nem tölthető be.`),
};
