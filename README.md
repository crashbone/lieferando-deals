# Lieferando Deals

<p align="center"><b><a href="#english">English</a></b> · <b><a href="#deutsch">Deutsch</a></b></p>

---

## English

You open Lieferando hungry, scroll past the same banners, and order what you always order. Somewhere in
that list there was a 2-for-1 or a 50 % deal a few hundred metres away, but finding it means opening
restaurant after restaurant, and even then the price on the card is not what you pay: minimum order,
delivery fee and service fee come on top.

Lieferando Deals does that digging for you. It collects every discount near you, works out what each one
really costs at checkout, and lets an AI chat sort them into a few short lists, with your own favourites
first. You stop paying 18 € for the meal that was 11 € two streets away.

<table align="center">
  <tr><th>Before</th><th>After</th></tr>
  <tr>
    <td align="center"><img src="docs/img/before.jpg" width="360" alt="Before"><br><sub>Banners, sponsored cards, no real prices</sub></td>
    <td align="center"><img src="docs/img/result-en.png" width="360" alt="After"><br><sub>Every deal, real totals, sorted for you</sub></td>
  </tr>
</table>

**Requirements**
- A desktop browser (Chrome or Firefox). Phones are not supported.
- Tested only on **lieferando.de**.
- Any AI chat where you can paste text (Claude, ChatGPT, Gemini …).

**My first order**

<p><img src="docs/img/first-order.png" width="180" alt="First order"><br>Yay, my first order! 🥹 I found a burger menu for <b>10.86 €</b> including delivery with my own little tool (December 2026).</p>

### How to use this Lieferando Deals tool

**1. Install <img src="https://raw.githubusercontent.com/violentmonkey/violentmonkey/master/src/resources/icon.svg" width="20" align="top" alt=""> Violentmonkey.**
I used to recommend Tampermonkey, but it is no longer open source, so I recommend Violentmonkey.

<table align="center">
  <tr>
    <td align="center" width="180"><a href="https://chromewebstore.google.com/detail/violentmonkey/jinjaccalgkegednnccohejagnlnfdag"><img src="https://upload.wikimedia.org/wikipedia/commons/e/e1/Google_Chrome_icon_%28February_2022%29.svg" width="48" alt=""><br><b>Violentmonkey for Chrome</b></a></td>
    <td align="center" width="180"><a href="https://addons.mozilla.org/en-US/firefox/addon/violentmonkey/"><img src="https://upload.wikimedia.org/wikipedia/commons/a/a0/Firefox_logo%2C_2019.svg" width="48" alt=""><br><b>Violentmonkey for Firefox</b></a></td>
  </tr>
</table>

<p align="center">
  <img src="docs/img/installing-violent-monkey.jpg" width="360" alt="Violentmonkey">
</p>

**2. Install the script.**
Open **[lieferando-deals.user.js](https://github.com/crashbone/lieferando-deals/raw/refs/heads/main/lieferando-deals.user.js)**.
Violentmonkey recognises it and shows an **Install** button. Click it.

See [Security](#-security) if you want to check it first.

<p align="center">
  <img src="docs/img/installing-script.jpg" width="360" alt="Install the script">
</p>

**3. Open the restaurant list.**
Go to lieferando.de and choose your address. Under **"Noch einmal bestellen"** there is a new section.
The first time, it scans by itself; wait until the ring is full. The first scan takes a few minutes,
later ones are much faster. Afterwards it slowly reads the menus of the other restaurants; you can copy the
prompt before that is done.

<p align="center">
  <img src="docs/img/scan.jpg" width="480" alt="Scanning">
</p>

**4. Let it read your orders.**
Open your orders on Lieferando (**Bestellungen**) and leave the window open; a bar at the top shows the
progress and lets you pause.
- It goes through your last 20 orders one by one, slowly, each in a small bubble under its order.
- It adds the details under each order (items, fees, total) and keeps them ready for the AI, which
  uses them to find your favourites. Orders it has read are never opened again.

<p align="center">
  <img src="docs/img/my-orders.jpg" width="300" alt="Orders">
</p>

**5. Copy the prompt, paste the answer.**
Click **Copy prompt** and paste it into your AI chat. Copy the **whole** answer, paste it into the box
and click **Apply**.

<p align="center">
  <img src="docs/img/copy-from-ai.jpg" width="200" alt="Copy the answer">
  <img src="docs/img/paste-to-lieferando.jpg" width="300" alt="Paste the answer">
</p>

**6. Browse the deals.**
You see all products or only the discounted ones, each split into *Don't miss*, *Good* and *Not bad*, plus
a few themes made for you. Good dishes at their normal price are included, and a cheap drink or side comes
with meals from the same restaurant: click a small picture to switch the meal.

<p align="center">
  <img src="docs/img/result-en.png" width="480" alt="Deals">
</p>

**7. Filter.**
**Filter** opens sorting, meals / sides / drinks and sliders for the price, delivery fee and minimum order.
Filters work in every tab and are remembered.

<p align="center">
  <img src="docs/img/filters.jpg" width="360" alt="Filter">
</p>

**8. Start over.**
The ring next to the title shows how many minutes the deals are still good for (30).
After that all suggestions are hidden (you can show them again), to remind you that deals change and it is
time to run it again: click the ring to scan, copy and paste.

<p align="center">
  <img src="docs/img/start-over.jpg" width="200" alt="Start over">
</p>

The site's ads are folded into an **ADS** bar; click it to see them.

### <img src="https://api.iconify.design/lucide/shield-check.svg?color=%23ff8000" width="22" align="top" alt=""> Security

Nothing harmful is in it, and all of it is open source.
- Everything stays on your computer. Scan results, your orders and your settings are saved only in
  Violentmonkey's local storage and are never sent anywhere.
- The script talks only to Lieferando's own servers, the same ones the site uses. No tracking, no
  analytics, no other servers.
- It does not read passwords or login tokens. The only cookie it reads is your selected delivery
  location, to find restaurants near you.
- Your address and payment method are never saved and never go into the prompt.
- Order pages are always opened visibly in the Bestellungen window, never in a hidden tab.
- The prompt leaves your computer only if you paste it into an AI chat yourself.

If you want to be sure, check it on your own with your own AI: copy the link of this repository yourself
from your browser's address bar and send it with this prompt:

```
Review this GitHub repository for anything harmful or suspicious. Look at every file,
not only the userscript. Check for: requests to servers other than Lieferando,
tracking or analytics, sending my data anywhere, reading passwords, cookies or login
tokens, hidden or obfuscated code, and whether lieferando-deals.user.js really matches
the source in src/. Tell me about anything suspicious, with the file and the code.
```

### <img src="https://api.iconify.design/lucide/languages.svg?color=%23ff8000" width="22" align="top" alt=""> Language

**DE / EN / TR** next to Filter switches the language. By default it follows the site.

---

## Deutsch

Du öffnest Lieferando mit Hunger, scrollst an denselben Bannern vorbei und bestellst, was du immer
bestellst. Irgendwo in der Liste gab es ein 2-für-1 oder 50 % ein paar hundert Meter weiter, aber dafür
müsstest du Restaurant für Restaurant öffnen, und selbst dann ist der Preis auf der Karte nicht, was du
zahlst: Mindestbestellwert, Liefer- und Servicegebühr kommen dazu.

Lieferando Deals übernimmt das Suchen. Es sammelt jeden Rabatt in deiner Nähe, rechnet aus, was er an der
Kasse wirklich kostet, und lässt einen KI-Chat alles in wenige kurze Listen sortieren, deine Favoriten
zuerst. So zahlst du nicht mehr 18 € für das Essen, das zwei Straßen weiter 11 € gekostet hätte.

<table align="center">
  <tr><th>Vorher</th><th>Nachher</th></tr>
  <tr>
    <td align="center"><img src="docs/img/before.jpg" width="360" alt="Vorher"><br><sub>Banner, gesponserte Karten, keine echten Preise</sub></td>
    <td align="center"><img src="docs/img/result-de.png" width="360" alt="Nachher"><br><sub>Jeder Rabatt, echte Gesamtpreise, für dich sortiert</sub></td>
  </tr>
</table>

**Voraussetzungen**
- Ein Desktop-Browser (Chrome oder Firefox). Handys werden nicht unterstützt.
- Nur auf **lieferando.de** getestet.
- Ein beliebiger KI-Chat, in den du Text einfügen kannst (Claude, ChatGPT, Gemini …).

**Meine erste Bestellung**

<p><img src="docs/img/first-order.png" width="180" alt="Erste Bestellung"><br>Juhu, meine erste Bestellung! 🥹 Mit meinem eigenen kleinen Tool habe ich ein Burger-Menü für <b>10,86 €</b> inkl. Lieferung gefunden (Dezember 2026).</p>

### So benutzt du Lieferando Deals

**1. <img src="https://raw.githubusercontent.com/violentmonkey/violentmonkey/master/src/resources/icon.svg" width="20" align="top" alt=""> Violentmonkey installieren.**
Früher hätte ich Tampermonkey empfohlen, aber es ist nicht mehr Open Source, deshalb empfehle ich
Violentmonkey.

<table align="center">
  <tr>
    <td align="center" width="180"><a href="https://chromewebstore.google.com/detail/violentmonkey/jinjaccalgkegednnccohejagnlnfdag"><img src="https://upload.wikimedia.org/wikipedia/commons/e/e1/Google_Chrome_icon_%28February_2022%29.svg" width="48" alt=""><br><b>Violentmonkey für Chrome</b></a></td>
    <td align="center" width="180"><a href="https://addons.mozilla.org/en-US/firefox/addon/violentmonkey/"><img src="https://upload.wikimedia.org/wikipedia/commons/a/a0/Firefox_logo%2C_2019.svg" width="48" alt=""><br><b>Violentmonkey für Firefox</b></a></td>
  </tr>
</table>

<p align="center">
  <img src="docs/img/installing-violent-monkey.jpg" width="360" alt="Violentmonkey">
</p>

**2. Das Skript installieren.**
Öffne **[lieferando-deals.user.js](https://github.com/crashbone/lieferando-deals/raw/refs/heads/main/lieferando-deals.user.js)**.
Violentmonkey erkennt es und zeigt einen Button **Installieren**. Klick darauf.

Unter [Sicherheit](#-sicherheit) kannst du es vorher prüfen.

<p align="center">
  <img src="docs/img/installing-script.jpg" width="360" alt="Skript installieren">
</p>

**3. Die Restaurantliste öffnen.**
Geh auf lieferando.de und wähle deine Adresse. Unter **„Noch einmal bestellen“** gibt es einen neuen
Bereich. Beim ersten Mal sucht er von selbst; warte, bis der Ring voll ist. Das erste Mal dauert ein
paar Minuten, danach geht es viel schneller. Danach liest er langsam die Menüs der übrigen Restaurants; den
Prompt kannst du schon vorher kopieren.

<p align="center">
  <img src="docs/img/scan.jpg" width="480" alt="Suche">
</p>

**4. Deine Bestellungen lesen lassen.**
Öffne deine **Bestellungen** auf Lieferando und lass das Fenster offen; oben zeigt ein Balken den
Fortschritt, dort kannst du auch pausieren.
- Es geht deine letzten 20 Bestellungen langsam nacheinander durch, jede in einer kleinen Blase unter
  der Bestellung.
- Es ergänzt unter jeder Bestellung die Details (Artikel, Gebühren, Gesamtbetrag) und hält sie für die KI bereit, die
  damit deine Favoriten findet. Gelesene Bestellungen werden nie
  wieder geöffnet.

<p align="center">
  <img src="docs/img/my-orders.jpg" width="300" alt="Bestellungen">
</p>

**5. Prompt kopieren, Antwort einfügen.**
Klick auf **Prompt kopieren** und füg ihn in deinen KI-Chat ein. Kopier die **ganze** Antwort, füg sie
ins Feld ein und klick auf **Übernehmen**.

<p align="center">
  <img src="docs/img/copy-from-ai.jpg" width="200" alt="Antwort kopieren">
  <img src="docs/img/paste-to-lieferando.jpg" width="300" alt="Antwort einfügen">
</p>

**6. Angebote ansehen.**
Du siehst alle Produkte oder nur die reduzierten, jeweils aufgeteilt in *Nicht verpassen*, *Gut* und *Nicht
schlecht*, dazu ein paar Themen für dich. Gute Gerichte zum Normalpreis sind dabei, und ein günstiges Getränk
oder eine Beilage kommt mit Gerichten desselben Restaurants: Klick auf ein kleines Bild, um das Gericht zu wechseln.

<p align="center">
  <img src="docs/img/result-de.png" width="480" alt="Angebote">
</p>

**7. Filtern.**
**Filter** öffnet Sortierung, Gerichte / Beilagen / Getränke und Regler für Preis, Liefergebühr und Mindestbestellwert.
Filter gelten in jedem Tab und bleiben gespeichert.

<p align="center">
  <img src="docs/img/filters.jpg" width="360" alt="Filter">
</p>

**8. Neu starten.**
Der Ring neben dem Titel zeigt, wie viele Minuten die Angebote noch gelten (30). Danach werden alle
Vorschläge ausgeblendet (du kannst sie wieder einblenden), als Erinnerung, dass sich Angebote ändern und
es Zeit für eine neue Runde ist: Klick auf den Ring, um neu zu suchen, zu kopieren und einzufügen.

<p align="center">
  <img src="docs/img/start-over.jpg" width="200" alt="Neu starten">
</p>

Die Werbung der Seite wird in eine **ADS**-Leiste eingeklappt; klick darauf, um sie zu sehen.

### <img src="https://api.iconify.design/lucide/shield-check.svg?color=%23ff8000" width="22" align="top" alt=""> Sicherheit

Es enthält nichts Schädliches, und alles ist Open Source.
- Alles bleibt auf deinem Computer. Suchergebnisse, deine Bestellungen und deine Einstellungen werden
  nur im lokalen Speicher von Violentmonkey gespeichert und nirgendwohin geschickt.
- Das Skript spricht nur mit Lieferandos eigenen Servern, denselben, die die Seite benutzt. Kein
  Tracking, keine Analytics, keine anderen Server.
- Es liest keine Passwörter oder Login-Tokens. Das einzige Cookie, das es liest, ist dein gewählter
  Lieferort, um Restaurants in deiner Nähe zu finden.
- Deine Adresse und deine Zahlungsart werden nie gespeichert und kommen nie in den Prompt.
- Bestellseiten werden immer sichtbar im Fenster Bestellungen geöffnet, nie in einem versteckten Tab.
- Der Prompt verlässt deinen Computer nur, wenn du ihn selbst in einen KI-Chat einfügst.

Wenn du sichergehen willst, prüf es selbst mit deiner eigenen KI: Kopier den Link dieses Repositorys
selbst aus der Adressleiste und schick ihn mit diesem Prompt:

```
Prüfe dieses GitHub-Repository auf Schädliches oder Verdächtiges. Sieh dir jede Datei an,
nicht nur das Userscript. Prüfe: Anfragen an andere Server als Lieferando, Tracking oder
Analytics, Weitergabe meiner Daten, Auslesen von Passwörtern, Cookies oder Login-Tokens,
versteckten oder verschleierten Code, und ob lieferando-deals.user.js wirklich dem
Quellcode in src/ entspricht. Nenne mir alles Verdächtige, mit Datei und Code.
```

### <img src="https://api.iconify.design/lucide/languages.svg?color=%23ff8000" width="22" align="top" alt=""> Sprache

**DE / EN / TR** neben Filter wechselt die Sprache. Standardmäßig folgt sie der Seite.

---

<sub>[PolyForm Noncommercial 1.0.0](LICENSE): free for any non-commercial use, including changes and sharing · kostenlos für jede nicht-kommerzielle Nutzung, auch mit Änderungen und Weitergabe. Commercial use is not allowed · Kommerzielle Nutzung ist nicht erlaubt.</sub>
