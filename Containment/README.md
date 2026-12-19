# VRG Containment (Karantén VM)

Eldobható, elszigetelt gép egy kattintásra, gyanús dolgokhoz: ügyféltől kapott fájl, ismeretlen link,
kipróbálandó program. Bezáráskor minden, ami benne történt, eltűnik. Két változat, ugyanazokkal a profilokkal:

| | **SANDBOX** (ezen a gépen) | **STICK** (pendrive-ról) |
|---|---|---|
| Mi fut | Windows Sandbox: friss, tiszta Windows | hordozható QEMU + Debian Live (Firefox, LibreOffice, PDF) |
| Kell hozzá | Windows 10 21H2+ / 11 **Pro, Enterprise, Education**, a funkció bekapcsolva | bármely 64 bites Windows 10/11, **Home is**; nincs telepítés |
| Gyorsaság | gyors | gyors, ha a *Windows Hypervisor Platform* be van kapcsolva, nélküle lassú |
| Bemenet (inbox) | csak olvasható mappa: `C:\Containment\inbox` | csak olvasható USB meghajtó a vendégben (max. ~480 MB) |
| Kimenet (outbox) | írható mappa: `C:\Containment\outbox` | nincs: a VM-ből semmi nem jön ki |
| Helyigény | 0 | kb. 4 GB (`runtime\`) |

A kit egy mappa. A repóban is fut, de átmásolható pendrive-ra (menü **P**), és ott ugyanúgy működik mindkét mód.

## Gyors indulás

1. **CONTAIN.cmd**: a menü. Az **S** megmutatja, mi működik ezen a gépen, és ha valami nem, miért nem.
2. SANDBOX módhoz egyszer: **E** (rendszergazda, utána újraindítás).
3. STICK módhoz egyszer: **F** letölti és ellenőrzi a QEMU-t és a Debian Live-ot (kb. 4 GB),
   a **H** bekapcsolja a Hypervisor Platformot (rendszergazda, újraindítás), ettől lesz gyors.
4. **Gyanús fájl**: húzd a fájlt a **SANDBOX.cmd** (vagy a **STICK.cmd**) ikonjára. A kit lemásolja az
   `exchange\inbox\<időbélyeg>\` mappába, és csak ezt a másolatot látja a gép, csak olvasásra. Az eredetit soha.

Parancssorból: `SANDBOX.cmd browse`, `STICK.cmd quarantine D:\letoltes\szamla.zip`, `SANDBOX.cmd ajanlat.pdf -Open`
(az `-Open` a fájlt rögtön meg is nyitja a Sandboxban; nélküle az Intéző mutatja).

## Profilok (`profiles.json`)

| Profil | Hálózat | Vágólap | Bemenet | Mire |
|---|---|---|---|---|
| `quarantine` (Karantén, alap) | nincs | nincs | van, csak olvasható | gyanús fájl megnyitása |
| `browse` (Böngészés) | van (NAT) | nincs | nincs | gyanús link, letöltés megnézése |
| `offline` (Offline munka) | nincs | van | van, csak olvasható | ismeretlen program kipróbálása |
| `agent` (Ügynök, Claude) | van (NAT) | nincs | van, csak olvasható (+ írható outbox) | kockázatos Claude-kérés a Vezérlőmezőből (P7 E9): a munkavonal HEAD-je bent, a javítás `work.patch`-ként jön ki, bent `/login` kell |

Új profil: új bejegyzés a `profiles.json`-ban (legfeljebb 4; az `agent`-tel a keret betelt). Az `agent` profilt a Vezérlőmező tölti fel és indítja (`Vezerlomezo/lib/contain.js`, `docs/control/VEZERLOMEZO.md` VM-25). A mezőket a `test\check.js` ellenőrzi.

## Indítás a Windows-szal

A menü **A** pontja a Windows Indítópult mappájába tesz egy kis `VRG Containment.cmd`-t: bejelentkezéskor megnyílik
a választott profil Sandboxa. Ugyanez a gomb kapcsolja ki. Pendrive-on lévő kitnél csak akkor indul, ha a pendrive
bent van, ugyanazon a meghajtóbetűn.

## Mi lép át a határon, és mi nem

- **Be**: csak az, amit átadsz (inbox), csak olvasásra.
- **Marad**: minden átadott fájl másolata az `exchange\inbox\<időbélyeg>\` mappában, amíg ki nem törlöd. A menü
  **M** pontja megmutatja ezeket és az utolsó futás jelentését; a kit maga nem töröl semmit.
- **Ki**: SANDBOX módban az `exchange\outbox`. Ami ott van, a gyanús gépből jött: **ne futtasd** a gazdagépen.
  STICK módban nincs kimenet.
- **Hálózat**: a `browse` profil NAT-on át internetet kap. A vendég ilyenkor a helyi hálózatot (routert, NAS-t) is
  eléri, mindkét módban. Ügyfélhálózaton ezért a `quarantine` az alap.
- **Vágólap**: csak az `offline` profilban, és csak SANDBOX módban. STICK módban soha.
- A virtuális gép erős határ, de nem tökéletes: tartsd frissen a Windowst és a kitet (menü **F** újra).

## Mi marad a gépen (mérés előtte és utána)

`contain.ps1 -Mode footprint` megmutatja, mit hagy a kit ezen a gépen: a szabad helyet (a kit meghajtója és C:), az
`exchange\inbox`, `exchange\outbox` és `runtime\sessions` tartalmát tételenként, korral, és a még futó Karantén
gépeket. Csak olvas, semmit nem töröl. `-Json` ugyanezt `vrg-containment-footprint` v1 formában adja (a
`tools/sweep.js` ezt olvassa). **Fontos:** minden átadott fájl másolata az `exchange\inbox\<időbélyeg>\` mappában
marad, amíg kézzel ki nem törlöd; a kit ezt jelzi, de nem törli (döntés, 2026-12-19).

**Figyelt futás.** Ha fájlt adsz át (ráhúzod a SANDBOX.cmd-re vagy a STICK.cmd-re), a kit előtte megméri a fentieket,
elindítja a gépet, **megvárja, amíg bezárod**, újra mér, és kiírja, mi maradt (`clean`: semmi; `left`: tételesen).
Az ablak addig nyitva marad. A jelentés a `runtime\reports\run-<időbélyeg>-<mód>-<profil>.json` fájlba kerül
(`vrg-containment-run` v1). `-Watch` fájl nélkül is figyel, `-NoWatch` kikapcsolja; a menüből indított gép nem
figyelt, a jelentése `unknown`.

## Visszaolvasás ("ne bízz a csendben")

A kit indítás után kiírja, mi fut valójában, nem csak azt, mit kért:

- **STICK**: a QEMU saját vezérlőcsatornáján (QMP, csak `127.0.0.1`, véletlen port) lekérdezi a memóriát, a CPU-k számát
  és a hálózatot, és egy sorban összeveti a kérttel. Ha a QMP nem felel, figyelmeztet, de a gép fut tovább.
- **SANDBOX**: a lemezre írt `.wsb`-t visszaolvassa és összeveti a profillal. Outboxos profilnál a vendég belépéskor a
  saját nézetét (memória, CPU, IPv4 címek) beírja az `outbox\_vrg-self-report-<időbélyeg>.json`-ba; figyelt futás végén
  a kit ezt adatként, méretkorláttal olvassa ("a vendég szerint"), mert a gyanús gépből jön. Ez a fájl a kit saját
  ellenőrzése, a takarítás-ellenőrzés nem számolja maradéknak.
- Ha a memória eltér a profiltól (a kit legfeljebb a gép RAM-jának felét adja, legalább 2 GB-ot), azt is kiírja, okkal.

## Mit bizonyít egy futás, és mit nem

- **Egy csendes futás nem bizonyítja, hogy a fájl ártalmatlan.** Van kártevő, amely előbb megnézi, virtuális gépben
  fut-e, és ha igen, ártatlannak tetteti magát. A MITRE ATT&CK ezt *Virtualization/Sandbox Evasion*-nek hívja
  ([T1497](https://attack.mitre.org/techniques/T1497/)): rendszerjelek (T1497.001), felhasználói aktivitás (T1497.002),
  időzítés, kivárás (T1497.003).
- A két gépünk könnyen felismerhető: a Windows Sandbox mindig `WDAGUtilityAccount` néven lép be, a QEMU-n QEMU- és
  virtio-eszközök látszanak. Egy egyperces futást a kivárós kártevő egyszerűen kivár.
- A virtuális gépből kitörni ritka, de lehetséges: például a VENOM
  ([CVE-2015-3456](https://www.cve.org/CVERecord?id=CVE-2015-3456)) a QEMU floppyvezérlőjén át a gazdagépen futtatott
  kódot. A védekezés az unalmas rész: frissítés (menü **F**, Windows Update), a zárt profilok, és az outbox tartalmát
  soha nem futtatjuk.
- Az elszigetelés egy réteg, nem garancia. A Karantén arra jó, hogy egy fájlt kockázat nélkül **megnyiss**, nem arra,
  hogy bizonyítsd: biztonságos.

## Ellenőrzés és források

- A letöltések forrása a `sources.json`: a QEMU for Windows (Stefan Weil buildje, `qemu.weilnetz.de`), és a
  Debian Live XFCE (`cdimage.debian.org`). Alapból a legújabbat veszi, a `pin` mezővel rögzíthető egy URL.
- A QEMU telepítőt a mellette közzétett **SHA-512**-vel és az **Authenticode aláírással** ellenőrzi. Ha egyik sincs,
  nem használja (csak `-AllowUnsigned`-del, kézi ellenőrzés után). A Debian ISO-t a hivatalos `SHA256SUMS` alapján.
- A kicsomagoláshoz 7-Zip kell (a kit `tools\` mappájába tett `7z.exe` + `7z.dll`, telepített 7-Zip vagy PATH); ha nincs, a QEMU saját telepítője fut
  a kit mappájába.
- A `runtime\manifest.json` és a `runtime\qemu.sha256` rögzíti, mit töltött le. A **V** (integritás-ellenőrzés)
  újraszámolja: idegen gépen használt pendrive után érdemes.
- Saját lemezkép (pl. a saját, jogtiszta Windowsod): `STICK.cmd -Disk D:\vm\win.vhdx`. Mindig pillanatképpel fut,
  a kép nem változik.

## Fájlok

| | |
|---|---|
| `OLVASS-ELOSZOR.txt` | rövid indulás pendrive-ra, jegyzettömbbel olvasható |
| `CONTAIN.cmd` | a menü |
| `SANDBOX.cmd`, `STICK.cmd` | a két mód közvetlenül; ráhúzható fájl vagy mappa |
| `profiles.json`, `sources.json` | profilok és letöltési források (`{ format, version }`) |
| `core\contain.ps1` | parancssor és menü; `core\contain-lib.ps1` a működés |
| `exchange\inbox`, `exchange\outbox` | a csere mappák (gitben nincsenek) |
| `runtime\` | QEMU, a vendég ISO, a hash-ek, a munkamenetek `.wsb` / parancssor fájljai (gitben nincs) |
| `tools\` | opcionális: ide tehető a 7-Zip `7z.exe` + `7z.dll` a letöltéshez |
| `test\check.js` | `node Containment/test/check.js` (bárhol fut) |
| `test\selftest.ps1` | `powershell -NoProfile -ExecutionPolicy Bypass -File Containment\test\selftest.ps1` (Windows, offline, ideiglenes mappában) |

---

## English

A disposable, isolated machine on demand, for untrusted things: a client's file, a link, an unknown program. Closing it
throws away everything that happened inside. Two modes share the same profiles:

- **SANDBOX** uses Windows Sandbox on the host. Needs Windows 10 21H2+ / 11 Pro, Enterprise or Education with the feature
  on (menu **E**). It's fast, and you get a fresh Windows every time. The inbox is mapped read-only, the outbox writable.
- **STICK** uses a portable QEMU with a Debian Live ISO (Firefox, LibreOffice, a PDF viewer). It runs from the folder
  or a USB stick with nothing installed, Home edition included. It's fast with Windows Hypervisor Platform
  (menu **H**) and slow without it. The inbox appears as a read-only USB drive (about 480 MB at most), and there is no
  outbox: nothing comes out.

Drop a file on `SANDBOX.cmd` or `STICK.cmd`: it is copied to `exchange\inbox\<stamp>\` and only that copy is shown to
the machine, read-only. Menu **F** downloads the stick runtime and verifies it: the QEMU installer against its published
SHA-512 and its Authenticode signature, the ISO against Debian's `SHA256SUMS`. **V** re-hashes it later. **P** copies
the kit to a stick and verifies the copy. **A** opens a chosen sandbox at every sign-in.

A quiet run is not proof that a file is safe: VM-aware malware acts normally in a sandbox (MITRE ATT&CK T1497:
system checks, user-activity checks, time-based checks), and both our machines are easy to recognise. Escape from a VM
is rare but real (VENOM, CVE-2015-3456). Containment lets you open a file without risk to the host; it does not tell you
the file is harmless.

Caveats: with the `browse` profile the guest can reach the local network as well as the internet. Files in the outbox
came from the untrusted machine. A VM is a strong boundary but not a perfect one, so keep Windows and the runtime
updated.

The kit is self-contained: it reads and writes only inside its own folder (plus the Windows Startup folder for the
optional autostart, and `%TEMP%` for the selftest). Nothing in it refers to any other folder, drive or account.
