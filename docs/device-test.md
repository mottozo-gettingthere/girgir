# The iPad and Android test

Owner, 28 December 2026: test everything; **the sound of calls comes first**.
Devices: the owner's iPad (plugged into the Mac by USB-C) and their main
Android phone. A Mac session installs the iPad app and reads its log; the
owner holds the devices. Stop and fix at the first ❌ in part 1.

**The iPad has two possible GirGirs.** The app put on it by Xcode over USB
(use this one), and GirGir added to its Home Screen from Safari (a web app).
They keep separate friends. The Xcode app cannot ring while it is closed (that
needs CallKit and a paid Apple account), so part 3 uses the Safari one.

Before: both on the version `npm run live` shows; Android updated from its
start screen; iPad rebuilt (`cd android-app && npm run sync:ios`, then Run in
Xcode); microphone allowed on both; volume up; the devices in two rooms, or
they whistle.

## 1. 🎙️ The call's sound (first)

| | Do | Good means |
|---|---|---|
| 1 | 📶 Same Wi-Fi: link up, hold Talk on each side, one at a time | The first word is there, clear, no echo |
| 2 | 🗣️ Both talk at once, hands-free, one minute | Both heard, no whistle, no cutting |
| 3 | ⏱️ Ten minutes, talk now and then | Still clear at the end; the microphone still works |
| 4 | 📱 Android on mobile data, iPad on Wi-Fi | Links, clear, short delay |
| 5 | 🚶 Android leaves Wi-Fi during the call | Sound comes back by itself in a few seconds |
| 6 | 🔒 Lock the Android, then the iPad | Write down who is still heard |
| 7 | 🔊 Android: loudspeaker, earpiece, Bluetooth | The sound goes where it says |
| 8 | ☎️ A phone call arrives on the Android | GirGir waits, then comes back |
| 9 | ✈️ No internet page: same Wi-Fi, internet off | Links with the codes and is clear |
| 10 | 📕 End from each side | Ends on both, microphone light off |

## 2. 💬 Texts and photos

| | Do | Good means |
|---|---|---|
| 11 | Text during a call, both ways | Arrives at once, ✓✓ |
| 12 | Text while the other is closed, then open it | Arrives, ✓✓ on the sender |
| 13 | A photo and a voice note, both ways | Open and play |

## 3. 🔔 Ringing

| | Do | Good means |
|---|---|---|
| 14 | iPad calls the Android: open, closed, locked | Rings; Accept links and both are heard |
| 15 | Decline; then no answer for 30 seconds | The caller is told; "Missed call" |
| 16 | Android calls the iPad's app while it is open | Rings; Accept works |
| 17 | Android calls GirGir on the iPad's Home Screen (Safari), closed | A notification; tapping it answers. Never seen on a real device yet |

## 4. 🎵 The rest

18 Morse · 19 Music loop heard on both · 20 a game · 21 voice effects ·
22 Settings, turned sideways.

When something fails: Sound → 📋 Copy log on **both**, the number above, and a
screen recording.

## Results

None yet. Add a line each time: date, version, number, ✅ or ❌, what was heard.
