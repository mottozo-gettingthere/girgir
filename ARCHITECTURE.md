# How Girgir works

How the app, the phones and the online services fit together. The diagrams
render on GitHub, and in any Markdown viewer that supports Mermaid.

**The short version:** the voice goes straight from phone to phone. The online
services only help phones find each other, deliver the app, and wake a
phone up to ring. Nothing anyone says, writes or shares is stored on a server.

---

## 1. The big picture

```mermaid
flowchart TB
  subgraph Phones["📱 Your phones (where everything lives)"]
    A["Ann's Girgir<br/>app or website"]
    B["Bob's Girgir<br/>app or website"]
  end

  subgraph GitHub["🐙 GitHub (the workshop and the shop)"]
    Code["Code<br/>mottozo-gettingthere/girgir"]
    Build["Actions<br/>builds the Android app"]
    Rel["Releases<br/>Girgir.apk"]
    Pages["Pages<br/>the website (both modes)"]
  end

  subgraph CF["☁️ Cloudflare (the meeting point)"]
    W["Worker 'girgir-turn'<br/>meeting rooms (Durable Object 'Room')"]
    T["Realtime TURN<br/>relay for hard networks"]
  end

  subgraph G["🔔 Google"]
    STUN["STUN<br/>'what is my address?'"]
    FCM["Firebase Cloud Messaging<br/>wake-up to ring"]
  end

  A <==>|"🎙️ voice, chat, photos, games<br/>phone to phone (WebRTC)"| B
  A -. "invite and link-up notes<br/>(sealed, unreadable)" .-> W
  B -. "invite and link-up notes" .-> W
  A -. "only when direct fails" .-> T
  T -.-> B
  A -. "address check" .-> STUN
  W -. "ring" .-> FCM
  FCM -. "wake up and ring" .-> B
  Code --> Build --> Rel
  Code --> Pages
  Rel -. "in-app update" .-> A
  Pages -. "website" .-> B
```

| Piece | What it does | What it never does |
|---|---|---|
| **Your phones** | Everything that matters: the microphone, the voice, chat, photos, the groups' and friends' private links, settings, the log. | Send anything to a server except sealed link-up notes. |
| **GitHub** | Keeps the code, builds the Android app, publishes releases, hosts the website. | See calls or messages. |
| **Cloudflare Worker** | A meeting point: phones leave each other sealed notes (invites, "I'm here", connection details) in a room named after a secret. Also hands out relay passes. | Read the notes (they are locked with a key only the phones have), or carry the voice. |
| **Cloudflare TURN** | Relays the voice when two phones cannot reach each other directly (strict office or mobile networks). Still encrypted end to end. | Decrypt the voice. |
| **Google STUN** | Tells a phone its public address, so two phones can find a direct path. | Carry any voice or data. |
| **Firebase** (project GirGir) | Wakes a friend's phone so it can ring while GirGir is closed (Android, since 1.01). | Carry the call itself, or learn names (only a scrambled tag travels). |

---

## 2. Inside the app on a phone

```mermaid
flowchart TB
  subgraph App["Girgir app (Capacitor shell, app id app.girgir)"]
    subgraph Pages2["The two web pages (same as the website)"]
      W1["No internet mode<br/>index.html + app.js"]
      W2["Internet mode<br/>cell/index.html + cell/app.js"]
    end
    N["native.js<br/>the bridge: Back button, updates,<br/>floating button, settings"]
    V["native-voice.js<br/>new voice engine bridge (test)"]
    subgraph Native["Android code (plugins)"]
      P1["Updater<br/>installs new builds"]
      P2["CallService<br/>keeps a call alive, phone-call pause"]
      P3["Ptt + TalkBubble<br/>floating button, phone button"]
      P4["Lan<br/>local Wi-Fi messages"]
      P5["Net<br/>5G / 4G / Wi-Fi badge"]
      P6["AudioRoute<br/>speaker, earpiece, Bluetooth"]
      P7["Saver<br/>photos and videos to the Gallery"]
      P8["Voice (test)<br/>Google's WebRTC in the app"]
    end
  end
  W1 & W2 <--> N
  W1 & W2 <--> V
  N <--> P1 & P2 & P3 & P4 & P5 & P6 & P7
  V <--> P8
```

- Both pages are **made from one source**, `src/` (`npm run build`): most of it
  is shared, and a few marked lines belong to one page only.
- The **same two pages** run on the website, in the Android app and in the
  iPhone app. The app adds the native plugins for what a web page cannot do.
- **Stored on the phone only** (`localStorage`): your name, groups and friends
  (each with its private key), settings, songs, the last 300 log lines. The
  last ten replays and chat stay in memory and go at the end of a call.

---

## 3. Two ways to connect

```mermaid
flowchart LR
  subgraph Net["🌐 Internet mode"]
    a1["Ann"] -- "sealed notes" --> wk["Cloudflare Worker room"]
    wk -- "sealed notes" --> b1["Bob"]
    a1 <== "voice: direct, or via TURN" ==> b1
  end
  subgraph Off["📡 No internet mode (Android app)"]
    a2["Ann"] -- "UDP broadcast, port 47474<br/>(same Wi-Fi or hotspot)" --> b2["Bob"]
    a2 <== "voice over the local Wi-Fi" ==> b2
  end
```

- **Internet mode:** an invite link carries a secret. Both phones derive the
  same room name and lock key from it, meet in the Worker's room, swap
  connection details, then talk directly. A group is a room up to 8 phones
  (everyone linked to everyone). On the same Wi-Fi the voice still goes
  straight between the phones ("Same Wi-Fi" badge, no data used).
- **No internet mode:** no servers at all. The phones find each other with
  local Wi-Fi messages and talk over the router or a phone's hotspot.

### A call over the internet, step by step

```mermaid
sequenceDiagram
  participant A as Ann's phone
  participant W as Cloudflare Worker (room)
  participant S as STUN / TURN
  participant B as Bob's phone
  A->>A: make a group: secret key (never leaves the phones, except in the invite)
  A-->>B: invite link (WhatsApp, QR, anything)
  A->>W: join room, "here" (sealed)
  B->>W: join room, "here" (sealed)
  W-->>A: Bob's note
  A->>S: what is my address? (and a relay pass)
  A->>W: offer: how to reach me (sealed)
  W-->>B: offer
  B->>W: answer (sealed)
  W-->>A: answer
  A->>B: direct link (or through TURN)
  Note over A,B: voice, chat, photos, pings, games travel only on this link
  A->>W: leave the room while the call is up
```

---

## 4. How a new version reaches the phones

```mermaid
flowchart LR
  Dev["Claude session<br/>(Mac or cloud)"] -->|"push to the working branch"| Br["Branch"]
  Br -->|"owner: 'merge it'"| Main["main"]
  Main --> Act["GitHub Actions:<br/>build and sign Girgir.apk"]
  Act --> Rel["Release 'android-<version>-<build>'"]
  Main --> Pg["GitHub Pages: website updates"]
  Rel -->|"the app checks on open"| Btn["'Update to build N'<br/>on the start screen"]
  Btn --> Inst["Android installs it,<br/>settings kept"]
```

- Every release is signed with the same key (kept in GitHub's secrets), so each
  one installs over the last.
- A merge that changes `turn-worker/` also updates the Worker, through GitHub
  with its own limited token. The run turns red if it could not.

---

## 5. Ringing a friend (Firebase, Android since 1.01)

```mermaid
sequenceDiagram
  participant A as Ann's phone
  participant W as Cloudflare Worker
  participant F as Firebase (Google)
  participant B as Bob's phone (Girgir closed)
  B->>W: once: "my wake-up address" (sealed, per friend link)
  A->>W: ring Bob (sealed)
  W->>F: wake this address (with the private key in the Worker's secrets)
  F->>B: wake up
  B->>B: Android rings: lock screen, Accept / Decline, 30 s
  B->>W: accepted
  A->>B: link up as in section 3, already connecting while it rang
  Note over A,B: no answer in 30 s: "missed call", offer to leave a text
```

- Firebase only delivers the wake-up. The call is the same direct link as now.
- The private Firebase key lives only in the Worker's secrets.

---

## 6. Where things are kept

| Where | What |
|---|---|
| Your phones | Everything personal: groups, friends, keys, settings, chats in a call, replays, the log. |
| GitHub | The code, the app builds, the website. |
| Cloudflare | Sealed notes for a short time (latest per sender, at most 120 per room); TURN passes. The TURN key and the Firebase key, as Worker secrets. |
| Google Drive (owner) | `My Drive/Girgir`: build tools (Java 21), backups, logs, builds. Not used by the app. |
| The owner's Mac | Android Studio, the Android SDK, the build cache, the iPhone project (Xcode). |
