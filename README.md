# Girgir

> **Pairing failures, 30 October - 9 November 2026:** the cause was one
> handset's Chrome being unable to reach the local network, not the app.
> [FINDINGS.md](FINDINGS.md) has what happened, what was measured, and what is
> still open. Sections further down that describe versions 23-35 describe code
> no longer in the app, and some of their conclusions turned out wrong.

## Back on version 12's code, shipped as 36 and up

The app is version 12 again. Everything from 13 to 35 is gone from it: pairing
by link, the short codes, the Morse keyer, the extra diagnostics, the headset
talk key. 12 is the last version named as working. Nothing in the record tests
it on its own: the only explicit report of a clean connection came later, at
version 20, from a different handset (see below). Features go back on one at a
time, each one tested on the real phones before the next.

The number had to go up. The updater only ever offers a build newer than the
one installed, so a phone running 35 would never be offered a 12, and a revert
shipped as 12 would have reached nobody. From 46 the app shows versions as
**0.46**, at the foot of the main page and in the guide; underneath, the
updater still compares whole numbers (46 > 45), so older phones are offered it
as usual. The code is still based on version 12. Twenty-two things have been added since the revert:

- **Test this phone** on the main page, which opens `diag.html` (37).
- **Wi-Fi routes only** (38). The primary phone, the one that almost never
  linked, has mobile data on alongside Wi-Fi. Its diagnostics show three
  addresses: its Wi-Fi one, a carrier address and a global IPv6 one. The phone that linked every time showed only its Wi-Fi address.
  Version 12 put every address into the code, so the browser could pick a
  route through mobile data or IPv6, have it answer, and then lose it. Every
  description that crosses between the phones - both codes, and the ones
  exchanged when a dropped link heals itself - now keeps only UDP routes on a
  private IPv4 address. Two private addresses can only reach each other on a
  shared local network, so nothing left can lead elsewhere, and no phone
  setting has to change. If a phone has no private address at all, its
  description passes through untouched rather than being emptied.

  Tested: the filter against the primary phone's real three addresses, hotspot
  ranges, and edge cases; and ten browser pairings with those addresses
  injected, all linked. Not yet tested: the primary phone itself, which is the
  only test that shows whether this was the cause.
- **Morse practice and a full chart** (39). *Practise Morse on your own* on
  the main page needs no second phone. *Send it* shows a character to key
  (tap for a dot, hold for a dash, pause to finish); *Hear it* plays one and
  offers four to choose from. *+ numbers* and *+ punctuation* widen the pool.
  *Full chart* lists all 54 characters - 26 letters, 10 numbers and 18
  punctuation marks - and plays any one you tap. Nothing is kept: the streak
  starts at zero each time.
- **Live keying, words and a shared phrase** (40). A live keyer with the chart
  folded in: after each dot or dash, the guide shows only the characters still
  possible and, for each, what is left to key (or *pause* when it is already
  complete), with a line saying where a dot, a dash or a pause leads next. A
  pause commits the character to the word; the done button moves the word into
  the phrase. *Guide* turns the help off once it is no longer needed, and ⌫
  takes back the last character. It is in practice as a third mode, *Live*,
  and in a call behind **Morse**, where *Send word* puts each finished word on
  both phones: yours in amber, theirs in teal, the colours of the YOU and THEM
  meters. Tap any word to hear it. *Clear* takes two taps and clears both
  phones. The phrase is held in memory only and is gone when the call ends or
  the page closes. A phone on an older build simply ignores the words.

  Also in 40, three fixes to *Send it*: the empty strip says "tap the key"
  instead of showing a mark that read as a dash; a wrong answer reads "you
  keyed · · (I). M is – –" with the dashes kept apart; and the key no longer
  jumps down when the hints appear.

  Tested: two browser tabs paired on the Mac, words sent both ways, backspace,
  a pattern that is not a character, clearing from either side, and End
  wiping the phrase. Not yet tested on the phones.
- **Asking for local network access** (41). The primary phone runs Android 17,
  which keeps apps off the local network without a *Nearby devices*
  permission, and Chrome is adding a per-site *Local network* permission.
  A page cannot grant either; it can ask. Create and Join now make one
  request marked for the local network (to the phone's own address, where
  nothing listens), which is what brings up Chrome's question, without
  holding pairing up. If a connection then fails and the browser reports the
  permission off, the app says so and where to allow it, instead of a bare
  LOST. The permission being off is not reported earlier: the browser on the
  Mac reports it off and still pairs.

  `diag.html` gains *Test local network access*: the permission as the
  browser reports it, the phone's Wi-Fi address, and a knock on the router
  (`.1` of that address) - the first test there that leaves the handset. The
  self-pairing verdict no longer says "This phone can pair": the primary
  passes it while unable to reach any other device.

  Tested: pairing still links in two tabs with the request in place, and the
  new test runs. Not tested: whether Android Chrome or Samsung Internet show
  the question at all, and whether allowing it lets the primary pair.

  Settled on 16 November, on the phones: the primary's Chrome could not reach
  a page served from the Mac on the same Wi-Fi (ERR_TOO_MANY_RETRIES, nothing
  arrived), while Samsung Internet on the same phone could. Allowing Chrome's
  Android *Nearby devices* permission and restarting Chrome fixed it, and the
  primary then paired. Chrome's own site permission read "granted" throughout,
  so it says nothing about this block.
- **Camera focus** (42). The primary links now, but reads codes badly, and
  the picture looks unfocused. The scanner now asks for continuous autofocus
  where the browser offers focus control, and a tap on the picture refocuses.
  Where the browser offers no control, nothing changes.

  `diag.html` gains *Test camera focus*: which camera the browser opened, the
  cameras it lists, the picture size, the focus modes on offer, and a live
  picture that says when it reads a code. *Next camera* steps through the
  others, to find a lens that focuses close.

  Tested: syntax, and the test in the browser on the Mac. Not tested on the
  primary, so whether its browser offers focus control at all is unknown.
- **Switch camera** (43). *Test camera focus* on the primary settled the
  blur: asked for the back camera, Chrome there opens the wide-angle lens,
  which cannot focus on a screen held close; *Next camera* to the main lens
  gave a sharp picture and a read. Both camera views now offer a switch
  (*Switch camera* on the scanner, *Blurry? Switch camera* under the small
  picture on the code screen), stepping through the back cameras. The one
  picked is used for every scan until the app is closed, held in memory
  only. Updates now also fetch every file straight from the network, so a
  stale copy in the browser cache cannot mix two versions.

  Tested on the Mac with two fake back cameras, one blank and one showing a
  code: the switch appears on both views, moves to the other camera, reads
  the code, and the next scan opens the picked camera directly. Not tested
  on the primary. Picking the main lens without a tap waits on the camera
  names the primary's Chrome reports.
- **Asking before leaving a channel** (44). A closed page cannot get its link
  back without a fresh code swap: the one-time keys die with it, and keeping
  them would mean storing them, which this app does not do. So leaving is
  made a choice instead. While a channel is up (linked, or on standby after a
  drop), the back gesture asks "Leave the channel?" instead of leaving, and
  closing or reloading gets the browser's own "Leave site?" check. End
  still ends at once. iOS ignores the close check, so there only the back
  swipe is caught.

  Tested in two tabs on the Mac: back with "stay" keeps the link, back with
  "leave" ends it, the other tab drops and stays guarded, and End leaves no
  question behind. The close check could not be tried there. Not tested on
  the phones.
- **Picking the camera that autofocuses** (45). On the primary, *Test camera
  focus* shows the camera Chrome opens offering manual focus only, and the
  next one in the list offering autofocus - the sharp one. So when the
  browser's pick offers focus modes but not autofocus, the scanner tries the
  other cameras labelled as back ones, in list order, and keeps the first
  that autofocuses for the session. Browsers that report no focus modes, and
  phones whose cameras are not labelled front and back, are left alone, so a
  front camera is never chosen. *Switch camera* still overrides it.

  Tested on the Mac with fake cameras: wide (manual) then front then main
  (autofocus) picks main and skips front, and the next scan opens main
  directly; unlabelled cameras and a first pick that already autofocuses
  are left alone; cancelling mid-search leaves no camera on and no error.
  Not tested on the primary.
- **A simpler main page and guide** (0.46). Under Create and Join, three
  symbol buttons: *How to*, *Morse* and *Test phone*. Troubleshooting sits
  in a *Trouble connecting?* drop-down: the Nearby devices and Local Network
  permissions, the same network, a blurry camera, pasting the code. The
  version shows greyed at the foot of the page. The guide is now four
  one-line steps - same Wi-Fi, create, scan both ways, talk - each with a
  small looping drawing made here from plain shapes (offline, no licence,
  still under reduced motion). Installing, talk modes and the readouts moved
  into drop-downs.

  Tested at phone and desktop widths in the browser on the Mac: the buttons
  open their pages, the drop-downs open, the drawings animate, and the
  version reads 0.46. Not tested on the phones.
- **Keyer character sets, and < >** (0.47). The keyer's *Guide*, *+ numbers*
  and *+ punctuation* only changed the hints, so with Guide off the other two
  seemed to do nothing. The row is now **abc · 123 · .,? · All**: each set
  adds its characters to the guide, none on hides it, *All* turns all three
  on or back to letters. Keying still decodes every character whatever is
  selected. Practice *Live* uses the same row. `<` (`– · – · ·`) and `>`
  (`· · – · –`) are added so `<3` can be sent; they are not standard Morse,
  just a mirrored pair on patterns nothing else uses.

  Tested in the browser on the Mac: `<3` keyed by simulated taps, the sets
  and All, the guide hiding with none on. Not tested on the phones.
- **Keeping the iPhone's voice going out** (0.48). On the one link with an
  iPhone, the Android heard nothing from it. What you say goes through Web
  Audio (mic level, voices) before the call, and iOS can stop that graph:
  Safari suspends or *interrupts* the context, and the app only restarted a
  suspended one. Now any stopped context is restarted, a press on the talk
  button restarts it too, and while live a watchdog checks the graph is
  running and not giving exact zeros. If it stays dead for 2.5 s while the
  microphone itself is fine, the call is switched to the raw microphone
  (mic level and voices stop applying, and a toast says so).

  Tested in two linked tabs on the Mac: with the sender's context forced to
  stay suspended, it switched within 2.5 s and the other tab received the
  same audio energy as before; Hold still mutes it; a healthy context did
  not switch in 6.5 s. Not tested on an iPhone, so whether this was the
  iPhone's fault is not confirmed.
- **Letting go of the microphone** (0.49). The app opened the microphone at
  pairing and held it until the page closed, even after End, so other apps
  (voice notes, calls) could not use it. Muting only silenced what was sent.
  Now the link stays up but the microphone is held only while needed:
  - opened for pairing and whenever you go live (a press, Latch, Open);
  - let go 15 s after you stop talking, and 15 s after a pairing code goes
    up (the code already carries the address, so standby can wait without
    it);
  - let go at once when you switch to another app (unless live in Open
    mode), when the phone gives the microphone to another app, and on End.
  The outgoing Web Audio track stays in place and only its source comes and
  goes, so nothing is renegotiated. INPUT reads FREE while it is released.

  Tested in two linked tabs on the Mac with a fake microphone that counts
  opens: released 15 s after linking with the link still up; a press reopens
  it and the other tab hears it; switching away frees it at once; Open mode
  holds it; End frees it; pairing still links when the creator's microphone
  was freed before the other side joined. Not tested on phones. Risk to
  watch: Safari may need the microphone open to relink, so it is reopened
  for every relink, and an iPhone may move call audio from earpiece to
  speaker while the microphone is released.
- **Morse spaces, sentences, and a long-range voice** (0.50).
  - *Auto space.* About 2½ s of quiet after a character sends the word by
    itself, as Morse's longer gap between words does. The send button fills
    while the pause runs out; keying again cancels it. The **Auto ␣** toggle
    next to abc/123/.,?/All turns it off, and then words go only on the
    button.
  - *New sentence.* BT (`– · · · –`) keyed on its own, with no word in
    progress, ends the sentence: both phones show a dashed **¶ BT** mark in
    the sender's colour and start a new line. Tap the mark to hear BT. The
    guide shows `¶` for it and the hint line says so. Inside a word the same
    pattern is still `=`. Older versions ignore the break message.
  - *Long range* in settings: caps the voice so it gets through a weak or slow
    link, for Wi-Fi HaLow tests. Either phone turns it on or off for both; it
    resets at End.

  Tested in Chrome on the Mac: the practice keyer and two linked tabs (word
  sent by the pause, BT mark on both sides, a second BT refused, `A=B` kept as
  one word, toggle off waits for the button). Long range measured with a test
  tone: about 32 kbps of voice normally and about 16-19 kbps with the 12 kbps
  cap; packets stay at 50 a second, because Chrome ignores a longer packet
  time set from the page. Fewer, larger packets would help most on HaLow but
  need a change to the pairing exchange, so that waits for a field test.
  Not tested on phones.
- **Plain explanations in the app** (0.51). The settings switches (Half
  duplex, Roger beep, Keep screen on, Long range) are now rows with a switch,
  each saying in one line what it does and, in grey, why it is there. The
  Morse keyer has a folded **How keying works** list: tap and hold, short
  pause, long pause, BT, and what abc/123/.,? choose. The hint under the
  slate suggests BT only once a word has been sent. Checked at phone width in
  Chrome; not on phones.
- **Groups** (0.52). **+ Person** on a linked phone pairs another phone with
  the usual two scans; the new phone just uses Join channel, so any version
  can join. The phone that adds people becomes the hub. For each link it
  mixes its own microphone with every other link's voice, leaving out that
  link's own, so nobody hears themselves; Morse, BT, pings and long range are
  passed on with the sender's name. Members see who is talking ("BEA
  TALKING") and how many are in the group ("Hub +1"). The hub shows a chip
  per phone, lit while it talks, with × to take that phone off. If the first
  phone leaves, the hub carries on with the others; when everyone has gone it
  goes on standby as a two-phone link does. A member that taps End is
  dropped at once; one that goes silent is dropped after 12 s. Up to five
  extra phones per hub; a member can be a hub for more. The two-phone link
  is unchanged until someone taps + Person, and goes back to its plain form
  when the extras leave.

  Tested in Chrome on the Mac with three linked tabs, each with its own test
  tone, checked by frequency on the receiving side: each member hears the
  other two, nobody hears their own voice (−99 dB, noise level), a member's
  voice still passes through while the hub is talking and its own speaker
  is muted, Morse/BT/long range/pings reach all three, removing a phone,
  the first phone leaving, everyone leaving, and audio after the group
  shrinks back to two. Not tested on phones. Risks: the hub decodes and
  re-encodes every voice, so an older phone as hub may run warm; on an
  iPhone hub, Safari's Web Audio is the weak point (see 0.48), so an Android
  phone is the safer hub. A phone that is a hub cannot be added to another
  group, and the hub must stay in the channel.
- **People as circles** (0.53). With three or more phones, the YOU/THEM bars
  give way to a circle per person: their initial on a colour of their own,
  their name below, and a ring in that colour that grows with their voice
  while their microphone is open. Colours go by place in the hub's list, so a
  person has the same colour on every phone and no two match (eight colours).
  Members only receive one mixed stream, so the hub measures each voice and
  sends the list of people plus about ten level readings a second (a few
  dozen bytes each); your own ring is measured on your phone. The hub's
  circles carry the × for taking a phone off. Back to two phones, the bars
  return. Tested in three tabs on the Mac at phone width; not on phones.
- **Circles for two phones too** (0.54). The YOU/THEM bars are gone: a
  two-phone link shows two larger circles, you first. The phone that created
  the channel always takes the first colour, so both screens agree, and a
  group started from it keeps those colours. The status line names the
  talker when they have set a name ("BEA TALKING"). Tested in two and three
  tabs; not on phones.
- **Arabic and emoji names** (0.55). Names are counted and cut by visible
  character, so an emoji (flags, skin tones, family sequences) or an Arabic
  letter with its marks is never split; the limit is 12 such characters. A
  circle's initial is the first one: a letter in any script or a whole emoji.
  Direction-override characters are removed from names so one cannot display
  as something else. Names sit in their own direction, so an Arabic name
  reads right to left in the circle label and the status line. Arabic text
  everywhere in the app uses Harmattan (SIL Open Font Licence, in
  `vendor/OFL-Harmattan.txt`), only its Arabic glyphs, scaled to match the
  Latin text and stored with the app so it works offline (about 270 KB for
  two weights). Tested in three tabs with سارة, 🇸🇦 Bea and 👨‍👩‍👧 Cal; not on
  phones.
- **Morse arrives live** (0.56). A word from the other phone no longer
  appears whole. Each letter plays its tone and appears as a blur that
  sharpens with every dot and dash. It turns clear only when its last tone
  ends, with the code it was made of shown underneath for a moment. Then the
  next letter starts. A cursor blinks at the end of a word still arriving, so
  the listener can try to read each letter by ear before it lands. Letters go
  at the usual speed (a dot is 90 ms) with one extra beat between letters
  and between words, so each clear letter can be read before the next one
  starts. A BT sentence break arrives the same way, after the word before it.

  The same playback works on demand. Tap any word in the phrase to hear it
  again, letter by letter. Tap ▶ at the start of a line to hear the whole
  sentence. Tap a letter in the word you are still keying to hear just that
  one. Words arriving from the other phone always come first, cutting a
  replay short, and pressing the key stops a replay. *Clear* stops whatever
  is playing. If the keyer is closed when a word arrives, its toast waits
  until the word is complete. Tested in two tabs: timing per letter, a word
  arriving during a replay, BT after a word, and Clear mid-word. Not tested
  on phones.

- **Girgir 5G beside it** (0.57). A second, separate app at `/cell/` for
  talking over mobile data (see [Girgir 5G](#girgir-5g-the-mobile-data-version)
  below). Girgir itself changes only so the two can share one site: its
  updater, *Clear cache* and service worker now touch only Girgir's own
  caches, worker and stored keys (before, they wiped everything on the site,
  which would have taken Girgir 5G with them), and its worker no longer
  answers for `/cell/`. The main page gains a line, *Far apart? Girgir 5G
  talks over mobile data*, and *Trouble connecting?* points there too. Opened
  from Girgir 5G as its offline mode (`?from=5g`), it says to pair again
  here; sent to be installed (`?install=5g`), it says how to install it and to
  go back to Girgir 5G. Tested in headless Chrome: two tabs still pair by
  pasted codes, and Clear cache leaves Girgir 5G's cache, worker and settings
  in place.
  Not tested on phones.

- **Staying linked in the background** (0.58, and Girgir 5G 0.02). Links
  dropped about 15 seconds after one phone switched app or went to the home
  screen. Two causes, both fixed:
  - The app freed the microphone on leaving (0.49), and Android may pause a
    background page that is neither capturing nor playing. A paused page
    sends nothing, so the other phone took its silence for leaving. New
    setting **Stay linked in the background**, on by default: the
    microphone is held for the whole channel (nothing is sent unless you
    talk), so Android treats it like a call. Other apps cannot record until
    End; turning it off brings back 0.49's behaviour.
  - Silence alone ended the link after 12 s. Now, while the connection
    itself still reads *connected* (the browser answers the network's own
    liveness checks even when the page is paused), a quiet phone gets up to
    two minutes. A phone whose connection has really gone is still dropped
    after 12 s, and End is still noticed at once. The hub applies the same
    rule to group members.

  A phone going into another app now says so, and the other shows
  *THEY'RE IN ANOTHER APP* (or the name) until it is back. Older versions
  ignore the message.

  Tested in Chrome with two linked tabs, one made silent the way a paused
  page is (no timers, nothing sent, connection up) for 45 s: 0.57 dropped
  after 15 s, 0.58 stayed linked and carried on; End still ends the link
  in about 8 s. Not tested on phones. An iPhone still pauses web pages in
  the background whatever the page does; only a native app gets past that.

- **Games, wind cleaner, battery saver, hold hints, Pulse with its keys** (Wi-Fi 0.99, 5G 0.46):
  - Pulse has a Games tab. 🛎️ Quiz buzzer: everyone gets a big BUZZ, the
    first one wins. ❓ Trivia: 40 built-in questions with four answers;
    the first right answer scores. Whoever starts is the host (their phone
    decides who was first) and keeps the score.
  - Sound › Wind and noise cleaner: takes out wind rumble and hiss.
  - Settings › Battery saver (on): after 10 minutes in a call, or on a low
    battery, the moving pictures stop; sound stays. Pulse says SAVER.
  - Buttons that do more when held (the voice button, the instrument
    button) carry a small hold mark, and a ring fills while you press them.
  - The call bar is now part of Pulse: one panel down to the bottom of the
    screen, with raised keys and the middle button seated in it. The panel
    glows amber while you talk and teal while someone else does.
  - Circles stay one fixed row: you, then whoever talked last, as many as
    fit, and "+N" for the rest. Tap it to see everyone. Someone hidden who
    starts talking takes the quietest place.
  - Every phone shows the same call screen, scaled: on smaller phones the
    top part shrinks so Pulse keeps about a third of the screen.
  - Clips keeps the last 10 messages (yours and theirs), each with ▶ and 💾
    Save. Replays start on the first word at once (the silence before it
    is cut off).
  - The start screens show three saved groups (the one in use first) and
    "+N more".
  - Your circle has a status line ("driving, back at 6"). Double-tap
    anyone's circle to see their card: mood, status, talking or away,
    their voice and sound, and their last message.
  - Your circle has a Status (clears after 3 hours) and a Bio (stays).
  - Friends (Internet): 🤝 Add friend on someone's card, or + Invite on
    the start screen. Friends show as circles under your groups; tap one
    to talk, just the two of you.
  - Friends show on the No internet screen too.
  - Back during a call asks: keep linked in the background? Yes asks for
    the floating button (if it is not on yet). Doing nothing at either
    step ends the call and closes Girgir.
  - Inviting someone during a 1-on-1 starts a new group with both of you
    (a short card asks; the private link stays).
  - Group rows are simpler: Wi-Fi only moved into the group's card.

- **More room for Pulse, compact chat, received photos kept** (Wi-Fi 0.98,
  5G 0.45):
  - The MIC LIVE bar above the circles is gone (Hands-free gave Pulse less
    room); the microphone chip, the talk button and your circle show it.
  - The microphone chip shows again when someone has a replay waiting (it
    was hidden by the old replay buttons' rule).
  - Chat is one line per message where it fits, with a small time at the
    end; photos, videos and locations are slim rows with the time too.
  - Photos from Safari on an iPhone now arrive: they were sent in pieces
    too big for Safari, which dropped them without a word. Pieces are
    smaller now, a piece that cannot be sent says "Did not arrive", and an
    iPhone's HEIC photo goes as JPEG.
  - ⤢ at the end of Pulse's tabs makes Pulse big (the talk buttons step
    aside and the round middle button of the bar talks); ⤡, or a swipe up
    on the middle button, makes it normal again.
  - A received photo or video is no longer "Did not arrive" when only
    saving it on the phone failed: Girgir keeps a copy, tries saving once
    more, and otherwise shows "Not saved" with Open and Retry.

- **Replay on the circles, quiet repairs, the microphone free when you
  leave** (Wi-Fi 0.97, 5G 0.44):
  - Each person's last message is on their circle: tap the ↻ on it to hear
    it again (a red dot while it is new). Your own is on your circle. The
    replay buttons under the link line are gone.
  - Replay does not record on a low battery (20% or less, not charging),
    while Girgir is off screen, or in a group of more than six.
  - Sound problems are fixed straight away without asking: a microphone the
    phone paused or stopped is replaced, and a stopped sound engine is
    rebuilt. The chip turns red only if the microphone cannot be had at all.
    Fixed an old bug where a rebuild after such a stop left the microphone
    silent until Girgir was restarted.
  - The floating button now only brings you back to Girgir (it glows when
    someone talks). Leaving Girgir always frees the microphone, so WhatsApp
    voice notes and phone calls work.

- **One microphone, clear states, no hidden timers** (Wi-Fi 0.96, 5G 0.43):
  - A chip on the call screen always says what the microphone is doing:
    **Ready** (Girgir holds it, talking is instant), **Live**, **Free**
    (other apps can use it), **Other app**, **Phone call**, **Mic off**, or
    a red **Fix** when the phone paused or stopped it. Tap it to fix, or to
    open Sound.
  - It changes only when something happens: in a call with Girgir on
    screen it is Ready; leave Girgir and it is Free (unless the floating
    button is on); the call ends and it is Free. The old "let go 15 s after
    talking" timer and the 3-second reopen are gone.
  - Pressing talk always gets a working microphone first, even if the
    phone paused it (the iPhone case).
  - REC and the microphone test use the same microphone as the call; Girgir
    never opens a second one.

- **WhatsApp voice notes during a call, a microphone that comes back,
  held notes** (Wi-Fi 0.95, 5G 0.42):
  - Android: while another app records (a WhatsApp voice note, a call),
    Girgir lets go of the microphone and takes it back when that app is
    done. Talking in Girgir meanwhile takes it back at once.
  - A microphone that stops (seen on an iPhone in a call) opens again by
    itself, with the call kept; no more ending and restarting.
  - Instruments: hold a note and it behaves like the real one. Piano,
    guitar and trumpet keep sounding until you let go (on every phone);
    drums and marimba roll, claps repeat, the cowbell rattles. Each press
    shows on the pad: the key goes down, the string shakes, the bar
    bounces, the drum skin gives, the cowbell shakes.

- **Steady call screen, Share, group card, real slow-mo, recorder with
  pause, songs on** (Wi-Fi 0.94, 5G 0.41):
  - The call screen has fixed sizes on every phone: the circles are one
    row (46 px), the same on the voice and Morse screens, and Pulse gets
    the room that frees. Typing a chat message moves the talk buttons and
    the bar out of the way so the box and the messages stay above the
    keyboard. Turn the phone sideways for two columns.
  - **Share** in the call bar replaces + Person: *Invite* is its first
    button, then photo, video, location, voice note.
  - Tap the group's name at the top for its card: QR code, Send invite,
    Copy link, the name, a note everyone in the group sees, picture,
    colour, Leave.
  - The instrument button is bigger and shows the instrument (tap: the
    list; hold and slide: pick).
  - Voice strength: press the ring and slide sideways on a wide slider;
    the voice changes when you let go (no crackle).
  - Slow-mo is really slowed: half speed while you hold to talk, and the
    rest plays after you let go. In Hands-free it stays at normal speed.
  - Recording has Pause; while recording, Pulse is a recorder (blinking
    REC light, time, moving wave, Pause and Stop).
  - Vibration is a five-step slider: Off, Light, Gentle, Strong, Max.
  - Songs together is back on, with three more songs: Old MacDonald,
    London Bridge, Hot Cross Buns.
  - Android: Back on the start screen (no call, no group running) closes
    Girgir, so the microphone is free; the floating talk button goes away
    when Girgir is closed or its page reopens.
  - Both start screens have the same layout: the mode buttons, title, two
    lines and the two big buttons stay in the same places when you switch.

- **The call screen uses the whole height** (Wi-Fi 0.93, 5G 0.40): on
  phones that draw under the navigation bar (the S23 Ultra) the room for
  the bottom bar was counted twice, leaving ~60 px empty under Pulse and
  the Morse key. Pulse and the Morse message box now reach the bar.

- **Songs together, Ping as an instrument pad, new replays marked** (Wi-Fi
  0.92, 5G 0.39):
  - Songs together is shown as **coming soon** for now (it returns with
    an AI to add songs inside the app). What it does: 🔔 Play
    together splits the tune between the phones by pitch, like handbells:
    each phone sees the notes coming (its own in amber) and Ping lights up
    when one of its notes is due; a tap plays it on every phone. 🎤 Sing
    along plays the tune quietly on every phone with the words lit up,
    karaoke style. Built in: seven old songs free for anyone to use.
  - Add a song: type its name, ✨ Ask Claude (or copy the prompt into any
    AI chat), paste the answer back. Kept on the phone.
  - Ping fills the right side and looks like what it plays: piano keys,
    guitar strings, marimba bars, brass, three drum pads; a zone per note.
    ⏺ and ♫ sit beside the talk button.
  - Replay: NEW until you play it, and how long ago it came ("25 s ago"),
    so two messages of the same length can be told apart. It sits where
    the link line is, clear of the circles.
  - Share no longer has Text (Chat does that).
  - REC sits above the dial, like a recorder's key; its light blinks red
    while recording. People show as circles only (the list view is off).
  - When an update is blocked or does not install, a card explains
    Samsung's Auto Blocker (or Play Protect) and how to get past it.

- **Snug call screen, voice strength, slow-mo, group pictures** (Wi-Fi 0.91,
  5G 0.38):
  - Fixed: the header (badge, group pill, Relink, ?) set the page's width,
    so on a phone the right side was cut off and the screen slid around.
    The page now always matches the screen, and the call screen fills it
    exactly: Pulse takes the height that is left, and nothing scrolls.
  - Voice button: a tap is the next voice; hold (or slide off it) for a
    strip of every voice, slide onto one and let go. A ring round it sets
    how strong the voice is (mild to strong, never extreme); kept per voice.
  - New voice: 🐢 slow-mo (pitched down with a drawn-out trail).
  - Ping is a little bigger; ⏺ (record) and ♫ (instrument) are proper
    buttons under it. ♫: tap for the list, hold and slide to pick.
  - Voices and instruments are picked separately (the Sounds card is now
    instruments only).
  - Fewer small notes: no "Ping delivered", "PTT…", "Connected", "Voice:…",
    "Microphone on" and the like; the screen already shows them.
  - Groups: ⋯ or a group's picture opens its card: rename it (everyone in
    it gets the new name), pick a picture and colour (this phone), leave.

- **Same Wi-Fi** (5G 0.37): the header says so when every link goes straight
  between phones on the local network, so no internet data is used.

- **Groups with or without internet** (Wi-Fi 0.90, 5G 0.36): each group has
  a switch, 🌐 Internet or 📡 Wi-Fi only (no internet, no data), and the No
  internet screen lists all your groups to link up over the Wi-Fi or a
  hotspot. No codes to swap either way (Android app).

- **Sound you can rely on, saved groups** (Wi-Fi 0.89, 5G 0.35):
  - Fixed: picking a voice made the next talk fall back to the plain
    microphone (voices off, circles still). The sound now repairs itself in
    a call when the phone stalls it or a headset comes or goes, and Sound
    has 🔧 Fix sound and a health line.
  - Circles show when someone's microphone or speaker is off.
  - The ? sits at the top right on every screen.
  - Groups: keep several (Family, Work, Us…) and link up with one tap from
    the start screen.

- **Voices and instruments on circles** (Wi-Fi 0.88, 5G 0.34): everyone's
  circle shows the voice and Ping instrument they picked, glowing while
  they talk or play; recordings can be saved on the phone (Music › Girgir).
  Also the iPhone/iPad fixes: No internet stays put, the iPad's landscape
  start screen and a simpler Join screen.

- **Pulse 2** (Wi-Fi 0.87, 5G 0.33): the panel is called Pulse, with its
  view written on its edge. Chat with everyone; send photos and videos
  (saved straight to their phone; asks first on mobile data); record voice
  notes with ⏺ above Ping; a mood, talk mode, battery and network on your
  circle; a ping nudges the sender's circle; save Ping music as named songs.

- **The stage** (Wi-Fi 0.86, 5G 0.32): one panel under the talk button that
  follows the call: a 3D picture of the voice of whoever talks, the Morse
  messages, replays drawn as sound waves, and the notes of Ping instruments
  (play them back). **Share** sends your location to everyone (opens in
  their maps app); photos, files and more come next.

- **Help that fits the call** (Wi-Fi 0.85, 5G 0.31): the ? on the call
  screen opens a neat card with a picture and a line for each button, like
  the Morse key's ?, with *Show me around* and *More help*.

- **Ping plays music** (Wi-Fi 0.84, 5G 0.30): Ping has a bell, and a ring
  fills round it while you hold. ♫ turns Ping into an instrument (piano,
  guitar, marimba, trumpet, drums, clap, cowbell) that plays live on every
  phone; tap higher on the button for a higher note. ↺ on the voice button
  goes back to the normal voice and ping.

- **Tidier controls** (Wi-Fi 0.83, 5G 0.29): a 3D dial knob with a bold
  pointer and no words under it, the ? placed the same way on both screens,
  a round middle button.

- **Morse fits the screen, groups in colour** (Wi-Fi 0.82, 5G 0.28): the
  Morse screen shows the people, messages, guide and key without
  scrolling; numbers are green and symbols yellow in the chart and the guide.

- **Fixes from the first real call** (Wi-Fi 0.81, 5G 0.27):
  - Voices and the talking glow come back by themselves if the phone
    pauses Girgir's sound (they used to stop for the rest of the call).
  - Talking glows plainly on everyone's circle.
  - Tap the voice button to pick a voice from all eight; Batman is clearer.
  - **↻ Mine** plays back your own last message, voice and all.
  - You hear everyone while you talk (half duplex is off by default), with
    the floating button too.

- **iPhone fixes** (Wi-Fi 0.80, 5G 0.26): the Sound microphone test no
  longer cuts the call's microphone on an iPhone, and its playback works
  there.

- **Check for updates** (Wi-Fi 0.79, 5G 0.25): a small ⟳ beside the version
  checks right away; "✓ Latest" shows briefly if nothing is newer.

- **Batman and Scary voices, Sound tests, choosing the speaker** (Wi-Fi 0.78,
  5G 0.24):
  - Two new voices: 🦇 Batman (deep and gravelly) and 👻 Scary (deeper,
    with a cave echo).
  - Sound has a sleek slider for the microphone and the speaker, each with
    an on/off button and **Test** (the microphone test plays you back; the
    speaker test plays a chime).
  - In the Android app, *Plays through* picks the loudspeaker, the earpiece
    (like a phone call), a Bluetooth headset or headphones, or Auto.

- **PTT and hands-free, Sound, replay** (Wi-Fi 0.77, 5G 0.23):
  - Two talk modes on the dial: PTT (talk while you hold) and Hands-free
    (always on, tap to mute).
  - The readout strip is gone; the link and microphone are one small line.
  - **Sound** in the call bar: microphone and speaker on/off, levels, and
    earpiece or loudspeaker.
  - The Morse message box is always on the call screen.
  - **↻ Replay**: play again the last message someone sent, until the next
    one arrives (can be turned off in Settings).

- **Quieter** (Wi-Fi 0.76, 5G 0.22):
  - Dots under the voice button show how many voices there are and which
    one is on.
  - An update is a small "Update to …" button beside the version at the
    bottom of the start screen, never a card over the screen.
  - The floating talk button shows only while someone else is linked.

- **The middle button** (Wi-Fi 0.75, 5G 0.21):
  - The call bar has a big round button in the middle. On the voice screen
    it is a Morse key (tap for a dot, hold for a dash); what you key shows
    just above it with ⌫ and ➤.
  - Swipe it up for the Morse screen, where it becomes your talk button, so
    you can talk while keying. Swipe up again to come back. The lever
    beside it shows this, and tapping the lever switches too.
  - The badge beside GIRGIR on the Internet screen shows the network in
    use: Wi-Fi, 5G, 4G+, 4G or 3G (in the Android app; a browser can only
    tell Wi-Fi from mobile data).

- **A snug call screen** (Wi-Fi 0.74, 5G 0.20):
  - One black header; the app no longer shows a "Girgir" title bar above it.
  - Hold, Latch and Open are a dial beside the talk button: tap to turn it.
  - The **?** for How to sits on the Ping button's corner during a call.
  - Everyone in the call is in one box: the circles shrink as people join,
    so up to 20 fit; more scroll inside it. The ☰ button switches to a
    list with who is talking.
  - Morse in a call shows just the people, the messages and the key:
    ⌫ on the key's left, ➤ (send) on its right, 🗑 on the message box, and
    a small **?** on the key for how keying works.

- **Households at home with no internet** (Wi-Fi 0.73, 5G 0.19), Android
  app: phones of a household on the same Wi-Fi or a phone's hotspot find
  each other and link up with no internet at all, and the voice goes
  straight over the Wi-Fi. With the internet there too, both ways are used.
  With a household, the app opens on it whether or not there is internet;
  the No internet screen has its card too.

- **Floating button sends your voice, Relink brings people back, invites
  open the app** (Wi-Fi 0.70, 5G 0.16):
  - With the floating talk button on, Girgir keeps the microphone ready
    during a link, so holding the bubble from another app sends your voice.
  - In a call, **Relink** is at the top right. It shows a QR code and a
    link that bring someone back (anyone in a household), and *Reconnect
    now*. The bar below is Morse · + Person · End · Settings.
  - An invite opened in Chrome on Android goes straight to the Girgir app
    when it is installed.

- **Morse keyer: guess by ear, a tidy message box** (Wi-Fi 0.69, 5G 0.15):
  - The **abc** button goes round: easiest first, then A–Z, then off.
  - The message box grows to about five lines, then scrolls, with the dots
    and dashes kept inside it; when it is full it offers **Clear**.
  - Tap a word to hide it and hear it, guess, then tap again to see it.

- **Households: people who stay linked** (Girgir 5G 0.13), step 1, over
  the internet. *Make a household* on the start screen, give it a name and
  send one invite to each person (anyone in it can invite). From then on,
  opening Girgir links everyone in the household who is online, each phone
  directly to each other, so everyone hears everyone; whoever opens Girgir
  later joins in, and a phone that drops out comes back by itself. The call
  screen shows everyone, dimmed when they are not linked; anyone can remove
  someone. Still to come: the same at home with no internet, starting with
  the phone, and talking to one person only.

- **Call bar and a one-screen Morse chart** (Wi-Fi 0.66, 5G 0.12):
  - The call screen keeps **Relink, Morse, + Person, Settings and End** in a
    bar along the bottom, always in reach.
  - The Morse chart shows every character on one screen. **Sort** A–Z, Z–A
    or easiest first (to learn), and **show** letters, numbers and symbols
    in any mix, with a faint line between groups.

- **Floating talk button: asked once, drag to ✕, glows when they talk**
  (Wi-Fi 0.65, 5G 0.11): the first time you leave Girgir during a link it
  offers the button, with a picture of it. Drag the button onto the ✕ at
  the bottom to remove it (it comes back the next time you leave Girgir).
  It glows teal while the other person talks.

- **The floating talk button pops up when you leave Girgir** (Wi-Fi 0.64,
  then app build 39): turned on, it appears as soon as you go Home or to
  another app and goes away when you come back to Girgir. Dimmed with no
  link (tap it to open Girgir), lit during a link (hold to talk). Opening
  Girgir in No internet mode no longer forgets it, or the ping sound and
  vibration choices.

- **Girgir in the status bar, ping sounds, stronger vibration** (Wi-Fi
  0.63, 5G 0.10):
  - In the Android app, Girgir's icon shows at the top left of the status
    bar for as long as a link is up, with a quiet "Linked" notification.
    On Android 14 and later it can be swiped away.
  - Settings → **Ping sound**: 🔔 Bell and 🎐 Chime (gentle), 📟 Beep,
    📯 Buzzer and 🚨 Siren (strong). Tap one to hear it.
  - Settings → **Vibration**: Off, Gentle, Strong or Max. The buzz follows
    the ping's notes, so you feel each one as you hear it. In the Android
    app it is a real strength setting and works with the screen off.

- **Talk without opening Girgir** (Wi-Fi 0.62, 5G 0.09), Android app,
  in Settings:
  - **🫧 Floating talk button**: a round Girgir button over other apps and
    the home screen during a call. Hold it to talk, drag it anywhere, tap it
    twice to open Girgir. Android asks once to allow *Display over other
    apps*.
  - **🔘 Phone button**: tap *Set* and press an extra button on the phone
    (an XCover or rugged-phone key) or a Bluetooth button; then hold it to
    talk while Girgir is open. Power and volume buttons are never used.
    (Build 30 also offered it in the background through Accessibility, but
    Google Play Protect blocks installing an app that asks for that, so
    the next build took it out.)

- **The microphone stays free for the rest of the phone** (Wi-Fi 0.61,
  5G 0.08), in the Android app:
  - The microphone opens only while you talk and is let go right after, so
    phone calls, voice notes and the camera work while Girgir is linked.
    The app's call service keeps the link up, so the website's *Stay linked
    in the background* switch (which holds the microphone) is not needed
    there and is hidden. Open mode still keeps it live, as it is meant to.
  - A phone call pauses Girgir: nothing is sent or played and the others see
    you as away; when it ends, Girgir carries on.

- **No internet / Internet, a back arrow, and pictures** (Wi-Fi 0.60,
  5G 0.07).
  - Two big buttons at the top of both start screens: **📡 No internet**
    (Wi-Fi or hotspot, phones nearby) and **🌐 Internet** (4G, 5G or Wi-Fi,
    anywhere). The one in use is lit.
  - The app opens in No internet mode on Wi-Fi or with no internet, and in
    Internet mode on mobile data. On the same Wi-Fi, Internet mode talks
    directly over the Wi-Fi anyway; only the invite uses the internet.
  - A **‹** arrow at the top left on every screen but the start and the
    call, and Android's back button works: one step back, or to the
    background from the start screen (a call keeps going). The Back
    buttons at the bottom of How to and Morse are gone.
  - **How to** and **Trouble connecting?** are pictures and short lines
    instead of paragraphs.

- **The same easier look for Wi-Fi mode** (0.59). Bigger text and buttons,
  the start, code and scan screens centred, updates and reminders as a card
  at the bottom, a highlighted card for *Connected* and for anything that
  fails (in plain words; it stays until you tap OK), and *Camera not
  working?* as a clear box rather than small print.

- **Centred, with notices at the bottom** (Girgir 5G 0.06). The start,
  invite, join and reply screens sit in the middle of the screen with their
  text centred. Updates and reminders (a new version, Return to channel,
  install offline mode) slide up as a card at the bottom instead of pushing
  the screen down. Pop-up cards that need you (something went wrong) stay
  until you tap OK; the others stay long enough to read in full.

- **Bigger, clearer, quicker** (Girgir 5G 0.05). From the first install on
  a real Android phone:
  - **Bigger text and buttons** on the start, invite and join screens.
  - **A highlighted card for the steps that matter**: *Invite sent*, *Link
    copied*, *Connected*, and a plain message when something fails
    (never a programming error such as "Cannot set properties of null").
  - **Invites in about a third of a second.** The invite screen opens at
    once (*Making your link…*), and the link is ready as soon as the
    meeting point answers, instead of after the phone has worked out all
    its addresses (up to 8 seconds). A pulsing card says it is waiting for
    them.
  - **Joining is two numbered steps** on screen: copy the link, tap *Paste
    invite*. In the app, Join picks up an invite already copied, and a link
    pasted into the box joins straight away.
  - The app's broken 5G screen (the Wi-Fi screen's layout under the 5G
    script) was Android doing what iOS does; fixed by the app naming its
    pages in full (app change, in the same release).
  Tested in Chrome with two app-like pages and a local meeting point: link
  ready in 0.3 s, linked; the fallback codes and Cancel while the link is
  being made. Not tested on phones yet.

- **One-link invites, and calls that come back by themselves** (Girgir 5G
  0.03). Two things made the 5G version hard work: every invite needed a
  reply sent back, and a call that dropped because a phone changed network
  (Wi-Fi to mobile data, a tunnel, a dead spot) was gone for good, since the
  phones renegotiate over the call itself. Both now go through a *meeting
  point* in the Worker (`turn-worker/`):
  - **One link.** The invite is a short link with a random secret
    (`#P1…~Bea`). The other phone opens it and taps *Join*; its answer goes
    to the meeting point, and the inviting phone picks it up there. No reply,
    no *Paste reply*, and no two-minute limit.
  - **Relinking by itself.** The pairing stays until someone taps *End*.
    When the call drops, the phones meet there again and relink on the same
    call: the inviting phone re-offers every 10 seconds while the call is
    down, the other one asks it to, and a phone back online after a gap
    relinks at once. The pill says *RELINKING*; only after 30 seconds does
    the drop bar offer offline mode or a new invite, and relinking carries
    on underneath. A call still down after 5 minutes ends, on both phones,
    and says so. *End* on one phone ends it on the other at once.
  - **Easy on the battery.** The meeting point socket is open only while
    it has a job: an invite waiting (closed after 15 minutes unopened) or
    a call down. Once a call has been up for 15 seconds it closes, and it
    reopens when the call drops or the other phone goes quiet for 9
    seconds; notes left meanwhile wait in the room. While open it pings
    every 45 seconds. Relink tries are spaced out (10, 10, 20, 30, then
    every 60 seconds), the inviting phone sets the pace and the other asks
    once per outage, and a phone with no network at all does not try.
  - **No internet, same Wi-Fi.** Losing the internet no longer warns while
    the call is still up: two phones on the same Wi-Fi or hotspot talk
    directly and carry on.
  - **Private.** The room number and the key that seals every note are
    derived from the secret in the link, so the Worker never sees the
    secret, cannot read a note (AES-GCM), keeps only the latest note from
    each side and forgets the room a day after the last one. A link
    forwarded to a third phone cannot take over a pairing. The voice never
    goes there.

  The Worker is live at `https://girgir-turn.mottozo.workers.dev`, with the
  relay's TURN key, and set in `RELAY_ENDPOINT`. Without the Worker, or
  without internet, invites fall back to the two-way codes as before. The Worker now deploys from GitHub Actions
  (`.github/workflows/worker.yml`) once its Cloudflare secrets are added, and
  it also allows the Android app's pages (`https://localhost`).

  Tested in headless Chrome with two browser profiles and the Worker in
  Cloudflare's local runtime: invite link, Join, linked in about 0.3 s with
  nothing sent back; renegotiation through the meeting point with the call's
  own channel dead; the meeting point socket reconnecting by itself; End
  reaching the other phone; and the two-way codes without the Worker. With
  all UDP blocked for 50 s (voice path gone, meeting point still up), both
  phones showed *RELINKING* with no drop bar and relinked on their own the
  moment it came back, after 5 relink tries; with the 5 minutes run out,
  both ended with a message. With both sockets asleep during a call, End
  reached the other phone over the call in about 60 ms. The live Worker was checked separately (relay credentials, the
  meeting point's rooms, foreign origins refused). Not tested on phones.

`diag.html` is deliberately *not* reverted. It is a separate page, not part of
the app, and it is the only instrument that can tell a broken scanner from a
broken network - which is still unsettled. `/v12/` also stays, as an untouched
copy that registers no service worker at all, for ruling out caching.

What is on record about which phones worked: at version 20, on the home Wi-Fi,
"android 2" connected to a laptop and another phone without problem, while
"android 1" would not read codes. Android 1 later failed on a hotspot too. The
`/v12/` failure did not record which handsets were used, so it cannot separate a
fault in the code from a fault in that one phone. Test with Android 2 first.

Version 12's updater predates the fix in 13 that made it replace the files, and
its update message was reported as refusing to go away. Both are back.

## Girgir as an app (Android, iPhone and iPad)

`android-app/` packs this site's Wi-Fi mode and Girgir 5G into one app.

- **Android:** a call service keeps a channel up in the background and with
  the screen off, which a web page cannot do. GitHub builds it on every
  change and, once the signing key is in the repository secrets, publishes
  it at
  `https://github.com/mottozo-gettingthere/girgir/releases/latest/download/Girgir.apk`
  for installing outside the Play Store. The installed app updates itself
  from those releases (one confirm tap in Android's dialog).
- **iPhone and iPad:** the same project, built and installed from Xcode on a
  Mac (`npm run ios`); a free Apple ID gives 7-day installs. TestFlight
  (paid account) is the later route for family testers.

Setup, installing and how it works are in
[android-app/README.md](android-app/README.md). The pages carry two small
hooks for the apps that do nothing on the website: they announce when a
channel goes up or down, and invite links can use the public address.

## Girgir 5G, the mobile data version

A separate app at **`/cell/`**
(`https://mottozo-gettingthere.github.io/girgir/cell/`), installed on its own
and shown with a 5G badge on its icon. Girgir stays exactly what it was: Wi-Fi
or a hotspot, no internet. Girgir 5G is for when the phones are apart.

**One link.** With the Worker's meeting point set up, the invite is a short
link and the other phone only taps *Join*: nothing is sent back, and the
pairing then relinks by itself whenever the call drops (see *One-link
invites* above). Without it, pairing works as below.

**Pairing by message.** One phone taps *Invite someone*, then *Send invite*,
and picks WhatsApp, AirDrop, Bluetooth or anything else in the share sheet.
The invite is a link to Girgir 5G with the code (and the sender's name, if
set) after the `#`. That part never leaves the phone in a web request, so no
server sees it, GitHub included; only the app it is sent through does. The
other phone opens the link and sees "Bea invites you to talk" with one *Join*
button, then sends its reply back the same way. Opening the reply link on the
first phone hands it to the waiting Girgir 5G by itself (same browser), or
shows it for copying, and *Paste reply* reads it from the clipboard. A pasted
chat message works whole; the code is picked out of it. Copying the link, and
QR codes for phones that are together, are folded under *Other ways to send
it*.

**Routes and the relay.** Every route a phone has goes into its code: Wi-Fi,
carrier and IPv6 addresses, plus its outside address as seen by a free public
STUN server (Google's and Cloudflare's). Some mobile networks will not let two
phones reach each other directly; for those the voice goes through a
Cloudflare TURN relay, still encrypted end to end. The app gets short-lived
relay credentials from a small Cloudflare Worker (`turn-worker/`, with its
own setup guide) set in `RELAY_ENDPOINT` at the top of `cell/app.js`. Empty
means direct links only; an unreachable relay is skipped without fuss. There
is nothing to set on the phones. *NET* on the live screen says how the voice
is going: *direct*, *same Wi-Fi* or *relay*. An invite should be answered
within about two minutes, as a mobile network forgets an idle outside address
after that; the code screen counts its age.

**Offline mode is Girgir.** Girgir 5G treats Girgir, the Wi-Fi app, as its
offline mode, and one card on its main screen (and under *Join* on an
invite) says where that stands:
- **not installed:** *Offline mode — keeps you talking when mobile data
  drops* with **Install**, which opens Girgir with a matching install prompt
  (Chrome's install button, the menu route, or Share → Add to Home Screen on
  iPhone);
- **installed:** a quiet *Offline mode ready ✓* line, and nothing on an invite;
- **no internet:** *No internet* with **Open**.

Installed is what Girgir records in the storage the two apps share, or what
Chrome lists as a related installed app. An iPhone home-screen app cannot see
either, so there the card has a × to close it once Girgir is on the home
screen. Separately, whenever Girgir 5G runs online it loads Girgir's service
worker, so Girgir is already saved on the phone before data drops, even if
never installed. When the 5G link is lost (failed, quiet for 10 seconds, the
other phone gone, or this phone offline), Girgir 5G says so and offers
**Switch to offline mode**, which ends the 5G channel and opens Girgir, or
**Send new invite**. Girgir links back with *Far apart?* on its main page.
The two share your name; everything else is kept apart (`girgir5g-` keys and
caches, its own service worker).

**What else differs from Girgir.** Data saver (Girgir's *Long range*, about
half the voice data) is on by default; either phone turns it off for both.
A drop no longer jumps to standby. Groups, Morse, pings, voices and circles
are all as in Girgir 0.56, which Girgir 5G was copied from. Shared files
(fonts, the QR library) are read from Girgir's `vendor/`.

Tested in headless Chrome with two separate browser profiles as the two
phones, on one machine: invite link → "Bea invites you to talk" → Join →
reply → linked, with the reply handed over by its link or pasted as a whole
chat message; pasting your own invite is refused; the offline-mode card in its
three states, and Girgir's install prompt it leads to; relay credentials
fetched from a stand-in endpoint and pairing still working when the relay
itself cannot be reached; data saver following the other phone; End on one
side bringing up *Switch to offline mode* on the other, which opens Girgir.
The Worker was tested against a mocked Cloudflare API (origins, port 53,
missing secrets, refusals). **Not tested on phones, over a real mobile
network, or against Cloudflare's live API.**

---

A two-phone intercom that runs with no internet, no server and no account.
Audio goes directly phone to phone over Wi-Fi using WebRTC. Pairing is a
two-step QR exchange, so nothing needs to broker the introduction.

Built for one Android phone and one iPhone, each with its own earphones.

It keeps no records: no call history, no recordings, no logs, and no settings
carried between launches. Anything an older version left on the phone is wiped
at startup.

Two values survive a launch: a boolean noting the app has been installed, so
the install hint stops appearing, and the name you chose for yourself. Nothing
else persists — no call history, no peer names, no settings — and **Clear
cache** removes both.

## What you need

- Both phones on the same Wi-Fi network. A phone hotspot counts, and it does
  not need an internet connection.
- The app loaded over HTTPS **once**, so it can install and cache itself.
  After that it runs fully offline.

## Setup, once

### 1. Put the files on HTTPS

Any static HTTPS host works. GitHub Pages is free and fine:

```bash
git init && git add . && git commit -m "Girgir"
gh repo create girgir --public --source=. --push
gh api -X POST repos/:owner/girgir/pages -f build_type=legacy -f 'source[branch]=main' -f 'source[path]=/'
```

The site appears at `https://mottozo-gettingthere.github.io/girgir/` within a minute
or two. Any later change needs a `git push` and a reload on both phones.

To try it on your Mac first: `python3 -m http.server 8777` and open
`http://localhost:8777`. Localhost counts as secure, so the microphone works.
A LAN address like `http://192.168.x.x:8777` does **not** — the browser blocks
the microphone on plain HTTP, which is the whole reason for the HTTPS step.

### 2. Install on both phones

- **Android, Chrome** — open the URL, menu, **Install app**. You want "Install",
  not "Add to Home screen"; the first makes a real installed app.
- **iPhone, Safari** — open the URL, Share, **Add to Home Screen**. It must be
  Safari. Installing matters here: Safari evicts cached data for ordinary sites
  after 7 days of non-use, and home-screen web apps are exempt.

Open it once from the home screen icon while still online, and allow the
microphone and camera when asked. Now it works with no network.

### 3. Check each phone

Open `diag.html` on both phones — `https://mottozo-gettingthere.github.io/girgir/diag.html`.
It reports exactly what that phone supports: microphone, WebRTC, QR decoding,
whether software volume works, where audio comes out by default, vibration and
battery. The three buttons at the bottom test the microphone, the buzz and the
ping tone for real. Nothing is sent anywhere.

Run it once per phone and you will know what to expect before you rely on it.

### 4. Set up the hotspot

The **Android phone hosts**, because an iPhone's Personal Hotspot requires an
active cellular plan while Android's does not.

On the Android phone:
- Hotspot band: **2.4 GHz** (better range and wall penetration).
- Turn **off** "switch off hotspot automatically when no devices are connected",
  or it dies after ten minutes.

On the iPhone:
- Settings, Cellular, turn **off Wi-Fi Assist**, or iOS quietly moves traffic
  to cellular when it notices the network has no internet.

## Using it

The app carries its own illustrated 4-step guide — tap **?** in the top right,
or **First time? Read the 4-step setup** on the opening screen. Everything
below is also in there, so neither of you needs this file on a phone.

One phone taps **Create channel** and shows a code. The other taps
**Join channel** and scans it, then shows a code back for the first phone to
scan. Two scans, and you are linked.

### Talk modes

Each phone picks its own mode with the dial beside the talk button (tap to
turn it); they do not have to match.

| Mode | Behaviour | Best with |
|---|---|---|
| **PTT** | Live only while pressed | Loudspeaker |
| **Hands-free** | Microphone always live; the button mutes | Earphones |

### Earphones

Worth more to this app than any accessory. On a loudspeaker the microphone and
the speaker share the same air, which is why OPEN mode needs half duplex to
duck the other person while you talk. Put the sound in your ears and that
problem is gone: nothing to duck, no feedback, and a genuinely open line both
of you can talk over at once.

The talk mode is never sent to the other phone, so **one pair between the two
of you works**. Whoever is wearing them runs OPEN and is hands free; the other
stays on HOLD with the phone's speaker, and neither side cares what the other
chose.

**The button on the cable is the talk key.** A headset button arrives as a
media key, and the app claims those: one click toggles transmit, and on
headsets that send them, two clicks ping and three change the voice. Which
click does what varies by model, and some gestures are reserved by the phone
itself, so treat the second and third as a bonus rather than a promise.

The **Earphones** switch in settings turns off echo cancelling and automatic
gain. Both exist to keep a loudspeaker out of a microphone and have no work to
do once the sound is in your ears, where they only cost clarity. Noise
suppression stays on, since it is doing something else. Not every browser will
change this on a live microphone, so the app reads the setting back afterwards
and tells you if it was refused.

It also lets **LATCH keep transmitting with the screen off**, which is the
point of using the cable at all, and it keeps the media session claiming to
play so Android does not freeze the page in your pocket. **HOLD still cuts out
whenever the app leaves the screen** — a finger that cannot be seen is not a
finger that is still pressing.

### Voices

The face beside the talk button disguises how you sound **to the other
person** — the effect is applied on the way out, so you hear yourself
unchanged and they get the joke.

- **Tap** turns it on and off.
- **Double-tap** moves to the next voice.

Five of them: robot, helium, radio, tuner, wobble.

Web Audio has no pitch shifter, so there is one written out of two delay lines
whose delay is swept and crossfaded — sweeping a delay changes playback rate,
and so pitch. **Helium** rides it half again up, **tuner** doubles you a few
semitones above yourself and squashes the result, which is the part of
autotune these nodes can actually reach; real autotune needs pitch tracking
and a scale to snap to. The other three colour the sound instead, with ring
modulation, filtering and distortion. All of it is cheap, stable, and daft.

### Morse

Turn on **Morse keyer** in settings and the talk button stops being a
microphone and becomes a key. A short press is a dot, a long one a dash,
letting go for a moment lands the letter, and a longer pause is a space. The
far end's panel opens by itself, because a message arriving on a screen that
is not showing it is no use to anyone.

Both phones see the same slate, and the far end gets its tone rebuilt at the
right length from the symbols rather than carried over the microphone — so it
stays clean and works with the mic muted.

**The letter helper** is the useful part if you are learning. It starts with
all 39 characters and removes the ones you can no longer reach with each dot
or dash, showing the exact match in colour when you land on one. Tap a single
dot and 19 remain; every character it drops begins with a dash. That is the
branching Morse chart doing its job — and it is why those charts exist, since
reading an alphabetical list while someone is sending is hopeless. Turn the
helper off to send blind.

**The listener has their own Hide button.** It masks the message to one dot
per letter, keeping the word breaks, so you can try to read it in your head
and reveal it only to check. It is a local choice and is never sent, so you
can hide while the sender sees everything.

**Chart** opens the full table, built from the same data the decoder uses, so
it cannot drift out of step with what the app actually accepts. It holds the
26 letters, the ten digits and `.` `,` `?`. The branching charts you find
online carry the letters only.

### Practising on your own

**Practise Morse on your own** sits on the first screen and needs nothing
paired — no channel, no second phone, no network. Two drills, because
learning Morse needs both directions and they are genuinely different skills:

- **Send it** shows you a letter and you key it. Get it wrong and it tells
  you what you actually sent, which letter that turned out to be, and what
  the target should have been — far more useful than "wrong".
- **Hear it** plays a letter at a steady speed and gives you four to choose
  from, with a Replay button. Sending teaches your thumb; only listening
  teaches you to recognise the rhythm of a letter, which is the harder half.

**+ digits** widens the pool from the 26 letters to include 0–9. There is a
streak and a best, and the streak resets when you miss, so it is worth
something. **Skip** reveals the answer and moves on without pretending you
knew it.

The letter helper applies here too, so you can learn with the net and then
switch it off.

Timing is deliberately slow: a dot is anything under 260 ms, a letter lands
after 820 ms of nothing and a word after 1.9 s. Real Morse keeps the same
ratios — dash is three dots, letter gap three, word gap seven — just much
faster than a thumb can be accurate.

### Ping

Three strengths, so the loudest one cannot go off by accident:

| | How | What they get |
|---|---|---|
| **Ping** | Tap | One tone, a short buzz |
| **Urgent** | Hold half a second | Rising triple, longer buzz |
| **Alarm** | Hold five seconds, **or** ten quick jabs | Five rising pairs over about 1.3s, a long buzz pattern, and a flashing screen |

The ping button fills with red while an alarm is arming, so a long press is
never a surprise. The alarm also skips the rate limit the other two obey.

The tone is generated on the receiving phone rather than sent through the voice
stream, so it stays clean and works whichever mode either of you is in, even
with a muted microphone.

### Ringtones (1.06)

When a friend calls you on GirGir, your phone rings with one of GirGir's own
tunes, chosen in Settings → **Ringtone** (Android app; tap one to hear it):

| | Sound | Felt as |
|---|---|---|
| ✨ **GirGir** (the signature, default) | A neon pluck spelling **G G** in Morse (dah dah dit, dah dah dit), rising E A B then falling C♯ B A, with an echo on the beat | GG in Morse |
| 🌙 **Glow** (gentle) | Soft glass bells drifting up and settling | Soft taps |
| 📡 **Beacon** (alert) | Fast laser blips spelling **C Q**, the radio call for "calling anyone", and a rising sweep | CQ in Morse |
| 📱 **Phone** | The phone's own ringtone | Long buzzes |

On screen the page plays the tune itself (Web Audio, nothing to download);
during another call it plays once, softly. With GirGir closed or the phone
locked, Android rings with the same tune from the app's files
(`res/raw/ring_*.ogg`), made from the page's own code by
`android-app/scripts/render-ringtones.mjs`, so both sound the same. Listen to
all three: https://claude.ai/artifact/Y3kCKhjngjjGo1F15jTimV

### More than two phones

On a linked phone, tap **+ Person**. It shows a code; on the new phone tap
**Join channel** and scan it, then let the first phone scan the reply. Repeat
for each person, up to five per phone. The phone that adds people is the hub:
everyone's voice, Morse and pings go through it, so it should stay in the
channel and ideally be an Android with good battery. Everyone shows as a
circle with their initial, ringed in their colour while
they talk; on the hub, × on a circle takes that phone off. Each phone still
picks its own talk mode.

### Settings

The gear in the header opens a panel over the channel — the talk button stays
one tap away, and nothing is lost by opening it mid-call. Tap the backdrop,
the cross or Escape to close it. Everything in it starts in a sensible state,
so you can ignore it entirely — apart from **Earphones**, which is off until
you say otherwise, because the app cannot tell what you are wearing.

- **NAME** — what the other phone calls you. It replaces `THEM` on their
  screen and `YOU` becomes `<your name> (me)` on yours. Leave it empty and the
  plain labels are used. It is sent over the data channel when you link and
  whenever you change it, capped at 12 characters, and it is the only thing
  either phone learns about the other.
- **MIC** — how loudly you are sent, 0 to 200%. Past 100 lifts a quiet
  headset; too far and you distort. The YOU meter shows the level after this
  is applied, so watch it while you talk.
- **VOL** — incoming volume. Hidden on iOS, which ignores software volume.
- **OUT** — output device, where the browser allows choosing one.
- **Half duplex** — on by default. Mutes the other person while you transmit,
  so you never hear yourself back. It applies to LATCH and HOLD only; in OPEN
  both microphones are live continuously, so there is nothing to duck.
- **Roger beep** — on by default. A short two-tone chirp on *their* phone when
  you stop transmitting, so they know you are done.

## What the readouts mean

| Readout | Meaning |
|---|---|
| **Bars, top right** | Link quality from round-trip time, packet loss and jitter. Four bars is clean. |
| **LINK** | Round-trip time and the share of audio packets being lost. |
| **BATT / THEIRS** | Battery on each phone, sent over the control channel. Amber under 30%, red under 15%. |
| **INPUT** | Which microphone is actually open — `EARBUD`, `WIRED` or `BUILT-IN` — so a headset that failed to connect is obvious instead of silent. Hover or long-press for the full device name. |
| **NET** | The subnet both phones share, plus each one's last octet. No browser can read a Wi-Fi name, so this is how you confirm you are on the same network. It turns amber if the two are on different subnets, which means audio will not flow. |
| **Meters** | Live audio level — yours amber, theirs teal. |
| **VOL** | Incoming volume. Hidden on iOS, which ignores software volume; use the phone's buttons there. |

Link quality comes from WebRTC statistics rather than Wi-Fi signal strength —
no browser can read the Wi-Fi radio. It is the more useful number anyway, since
it measures the thing you actually care about: whether your voices are arriving.

Battery comes from the Battery Status API, which **Android supports and iOS does
not**. So the Android phone shows its own level and sends it across, and the
iPhone shows a dash for itself while still displaying the Android phone's.

## Screen off, phone in a pocket

Whether the channel survives the screen going off is decided by the browser,
not by this app, and the two platforms differ completely.

**Android — yes, in OPEN mode.** Live microphone capture plus an ongoing media
session keeps Chrome from freezing the page, so the channel keeps running with
the screen off. The app declares itself a media session, which is what earns
that treatment and puts a notification in the shade. Turn **Keep screen on**
off in settings first, or the screen never sleeps at all.

If it dies after a minute or two, the culprit is the manufacturer's battery
optimisation rather than Chrome. Settings → Apps → Chrome → Battery →
Unrestricted. Samsung, Xiaomi and OnePlus are the usual offenders.

**iPhone — no, and there is no way around it in a browser.** Safari suspends a
backgrounded page and stops microphone capture with it. Adding to the home
screen does not change this; neither does the media session, which iOS accepts
and then ignores. Background audio on iOS needs an `AVAudioSession` entitlement
that no web app can obtain. On the iPhone the screen has to stay awake, so
leave **Keep screen on** enabled there and let the display dim.

If you need an iPhone in a pocket, the app has to stop being a web app — see
the Capacitor note below, which costs about a day and gets you the same code
in a native shell that *can* hold background audio.

**LATCH and HOLD close the microphone when the app goes to the background.**
That is deliberate: neither mode gives you any way to see that you are still
transmitting once the screen is off, and a hot microphone in a pocket is worse
than a dropped call. OPEN is the pocket mode, and its button still mutes you.

## Pairing by link, which needs no camera at all

A code can travel as a URL instead of as a picture. **Send this as a link** on
the code screen opens the phone's own share sheet, and the code rides in the
fragment — the part after the `#`, which browsers never send to a server, so
GitHub Pages sees nothing but the path.

AirDrop reaches between Apple and some Android handsets now, Quick Share goes
the other way, and both run over Bluetooth and peer-to-peer Wi-Fi with no
internet involved. Where that works, the whole pairing is taps:

1. One phone taps **Create channel**, then **Send this as a link**, and
   AirDrops it over.
2. The other taps the notification. The app opens, answers by itself, and
   shows its reply.
3. It taps **Send this as a link** back. The first phone taps that
   notification and the channel is up.

Nothing is scanned and neither camera is used. If the reply link lands in a
new tab rather than the one holding the offer, the app passes it across to the
right tab over a `BroadcastChannel` and that tab takes it from there.

This suits an uneven pair, which is the usual case: whoever is happier driving
can create the channel and send both links, leaving the other person two taps
on two notifications.

Three things to know before relying on it:

- **Whether the share sheet can reach the other phone depends on the
  handsets.** Apple-to-Apple AirDrop has always worked; Android-to-Apple
  arrived with Quick Share's AirDrop support and is not on every model. The
  share sheet itself is the test — if the other phone is offered, it works.
- **On an iPhone the link opens in Safari, not in the app installed on the
  home screen**, and iOS keeps their storage apart. So Safari needs to have
  loaded the page once with internet before it can open a link offline.
  Afterwards it has its own cached copy and works on the hotspot.
- **A link is as perishable as a code.** It carries one live connection's ICE
  credentials and fingerprint, so an old one is useless. Send a fresh one.

QR is still there and still works, for when none of the above does.

## Pairing by camera, and why it is not one scan

Two codes have to cross, so two scans happen. What the app removes is the step
in between: the phone that created the channel **keeps its camera running
behind its own code**, so once the reply appears it links itself. Nobody
presses anything between the scans.

Hosting is also symmetric, which removes the other decision. A phone showing a
code is watching for one at the same time, so **both of you can tap Create
channel** and simply point the phones at each other. Each sees the other's
offer, and the rule for who gives way needs no exchange: the lower-sorting
code answers, the other stays host. The codes carry random ICE credentials, so
they cannot tie. **Join channel** is still there for when one of you would
rather scan deliberately.

It would be neater for the first phone to open its camera the moment the other
one scans, and that is not possible: until the reply arrives there is no
channel to carry the news. Leaving the camera open and waiting is the closest
thing to it.

The phone holding the reply, though, **can** tell whether anyone has taken it,
and this turned out to matter. A phone that has not yet scanned your reply
still answers your connectivity checks - it validates them against the
credentials it published in its own code, no remote description required - so
ICE climbs all the way to `connected` and then stops dead, because nothing on
that side knows an encryption handshake is due. The call state sits on
`connecting` for as long as the page is open. That is the **Linking up that
never finishes**, and it is not a network fault: the two phones are reaching
each other perfectly.

One counter separates the two cases, `requestsReceived` - checks the other
phone started itself, which it only does once it holds your reply. Measured on
two peers in one browser: reply scanned, 6 inbound checks; reply ignored, 0
inbound while the *replies* to our own checks still reached 6. So
`responsesReceived` proves nothing, which is the trap, and only
`requestsReceived` answers the question.

After a minute of that signature the app says **Not scanned yet** and names
what is actually wrong. It does not touch the code on screen, because the code
is still perfectly good - an earlier draft called it expired after ten seconds
and cut straight across a handover that connected moments later. Only a
connection that has genuinely failed takes the code down with it, and that is
the one case that offers a fresh one.

The decode loop runs on a timer rather than `requestAnimationFrame`, because
rAF stops whenever the page is not being painted, which would freeze scanning
without any sign of it.

## What is actually in a code, and why it got six times smaller

A session description is about 1.7 kB of text, and almost none of it varies.
The codec line, the bundle group, the SCTP port, the transport profile - every
phone running this app writes them identically. What actually differs comes to
roughly ninety bytes: an ICE user and password, a DTLS fingerprint, one or two
addresses and ports, a payload number, which side goes first.

So that is all a code carries. The two phones rebuild the rest from a template
they both already hold. A pairing code went from **824 characters to 123**, and
the QR from **97 modules to 53**.

That is worth more than it sounds, because a QR is read in modules, not
pixels. In a 760-pixel camera frame with the code filling it:

| | old | new |
|---|---|---|
| modules | 97 | 53 |
| pixels per module | 5.5 | 10.0 |
| still reads through a blur of | 2 px | 4 px |
| still reads when the code fills only | 36% of the frame | 10% of the frame |
| still reads with a glare patch over | 6% of it | 15% of it |

The last row is the error correction, which the spare room paid for: short
codes are drawn at level Q, which can lose a quarter of itself, where the old
ones were at level L and could lose a fifteenth. A long code still uses L,
because at that length the strong level would push it to 129 modules and make
everything worse.

One measurement went the other way and is worth writing down. Against
*per-pixel* noise - every pixel jittered independently - the small code is
clearly worse: 1 read in 8 where the old one managed 6. It is not the error
correction, since a 41-module version at level L fails identically; it is the
module size. The bundled decoder thresholds each 8x8 block of pixels against
its own local average, and once a module is wider than that block the average
is simply the module's own colour, so the threshold sits on top of the signal
and noise tips it either way. Real camera noise is not per-pixel - it is
smeared by the lens and the demosaic - and against grainy noise the small code
wins or ties. But the mechanism is real, and a sharp, very noisy frame is the
one case where the old codes read better.

Anything unexpected in the description - a second codec offered, a relayed
candidate, a fingerprint that is not sha-256 - and the short form gives up and
the whole description is sent compressed, as before. Both forms are understood
on the way in, so the fallback costs nothing but size. A code from a newer
version reaching an older phone is the one thing that does not work, and it
says so: *that code came from a newer Girgir than this one.*

## When a phone will not scan

One handset read nothing for days. The camera was up, the preview was sharp,
the code was right in frame, and nothing ever happened — no error, no timeout,
no sign anything was wrong.

Android's `BarcodeDetector` is backed by a Play Services module fetched on
demand. When that module is not on the phone the object still exists, still
lists `qr_code` among its formats, still constructs, and then returns an empty
array for every frame it is ever given. There is no error to catch and nothing
that tells "no code in this frame" apart from "this decoder is dead".

Two attempts to guess anyway both did damage, and the second broke a phone that
had been working. The first retired the native decoder after twenty barren
frames and handed the camera to the bundled one — but that flag is held for the
life of the page, and twenty frames is **two seconds**, which is less than it
takes to line up a shot and let the camera focus. So a phone that read codes
perfectly would, the first time anyone was slow with it, permanently lose its
good decoder for the slower one, on a 97-module code where that difference
decides it. The second attempt made the swap happen even when the backup had
not loaded, leaving no decoder at all. A guard written to rescue the scan was
the thing breaking it.

The judgement was never answerable from the data, so it is no longer made.
**Both decoders run**: the phone's own on every frame, the bundled one
alongside it on a lighter cycle. A broken native decoder costs nothing, because
the backup is already looking. A working one is never taken away. Measured: a
healthy decoder reads a code on the first frame; a permanently dead one is
covered by the backup in under a second; and a decoder that finds nothing for
six seconds and then works is still being called, where the old code had
stopped at frame twenty.

The backup is cached on every phone, so this needs no network. A scan that
finds nothing for 25 seconds says so and points at the link, which needs no
camera at all.

**diag.html** settles it on any phone in two seconds. *Test QR scanner* draws a
clean code at the density a real pairing code reaches, hands it to the phone's
own reader and then to the backup, and tells you which of them can actually
read it. A phone that fails the first line and passes the second has exactly
this fault, and the app will now handle it by itself.

## When the app says no route

The failure message used to assert a cause it had not measured, and a report
came back proving it: *no routes were tried at all*, under a headline reading
*same network, but nothing arrives*. Both phones had named a real address on
one subnet. Those two statements cannot both be true - with no route there is
nothing to send, so nothing was dropped on the way.

So the readout states what happened and stops there. When no route was tried
it prints what each side actually put up:

```
No route was ever tried.

  this phone offered: 192.168.68.111:51111
  their code carried: 192.168.68.103:49722

Both sides had addresses and the browser still put none of them
together. Nothing was sent, so nothing was dropped on the way.

Girgir 28 · your code short, theirs short
```

It also prints what the **ICE agent itself is holding**, which is not the same
thing as what the descriptions say, and this turned out to matter. A code can
name three addresses while the browser has taken up none of them, and that is a
completely different fault from pairs that form and go unanswered - yet both
appear from the outside as *no route*. Until the counts were printed there was
no way to tell them apart:

```
  the browser is holding: 2 of your addresses, 0 of theirs
  states: stable · gathering complete · ice failed · link failed
```

Nought of theirs means the browser refused the addresses the code carried,
which is nothing to do with the network. Two of theirs and still no pairs is
something else again.

The report is also taken from **the connection that failed**, held in a local
before anything is awaited. A failure schedules a recovery two seconds later
that replaces the live connection, and a report measuring whichever one
happened to be there by then is worse than no report at all.

### A dropped link is not a pairing that never happened

The readout that finally said something useful said this:

```
  the browser is holding: 2 of your addresses, 0 of theirs
  states: stable · gathering complete · ice disconnected · link failed
```

`disconnected` is the word that matters. ICE only reaches it from `connected`,
so that link **was up**. And an ICE restart - which is what this app attempts
when a link drops - throws the old routes away and waits for new ones, which
only arrive if the other phone is still listening. An empty pair table is
exactly what a repair looks like when nobody answers it.

So for days the app reported *no route was ever tried* at a pair that had
linked perfectly well and then lost each other, and that report sent the
investigation at the network, the codes and the camera in turn, none of which
were involved. The app already knew: `linkedOnce` is set the moment a
connection completes, and the failure explanation never consulted it. It does
now, and says the link dropped and the repair found nobody.

The count is also taken **when the other side's code goes in**, not only at
failure, because a description refused on arrival and one whose addresses were
taken up and later discarded are different faults with the same face.

And a no-route failure no longer demotes the short form. That was put in on the
theory that a rebuilt description was the likely culprit; the field reports
disproved it - the same failure arrives with whole codes in both directions -
and demoting the codes only made the next report harder to read. The check in
`packDesc` proves the rebuilding on its own, locally, every time.

### Two states that are not the same state

Both ends of one failed attempt reported `ice disconnected`, and ICE only
reaches that from `connected`. So the two phones **had** found each other and
were exchanging checks. What never happened was the encryption handshake on
top, which is a separate thing with its own state, and which nothing in this
app had ever looked at.

That distinction is the whole of the confusion. `connectionState` only reaches
`connected` once the handshake finishes, and the failure explanation keyed off
that alone - so a pair that reached each other perfectly and then failed to
agree on encryption was told *no route was ever tried*, which is the opposite
of what happened. ICE coming up is now tracked in its own right, and the
encryption state is printed:

```
  encryption: never started
```

The counts also disagreed across the two phones in a way that turned out to be
my own measuring: the offerer reported two of their addresses taken up on
arrival, the answerer nought. The answerer was counting straight after the
other side's code went in - before it had a local description, and so before
the transport that holds remote candidates exists. It reported nought every
time and was read as a refusal. It now counts after the answer is set, where
there is something to count.

### Who opens the handshake

Both ends of one attempt reported `encryption: new`. Not failed - **never
started**, on either phone, while ICE had connected on both.

Which is a narrow thing to be wrong. The offer says `actpass`, the answer picks
`active` or `passive`, and the active side is the one that must speak first.
Two passives and nobody ever opens it: the routes connect, the handshake never
begins, and from outside that is indistinguishable from a network dropping
everything. It is decided entirely by those two words, so the readout now prints
them, along with which side created the channel and the role the browser
settled on:

```
  who opens it: this phone answered, active against their actpass · acting as client
```

That is what a healthy pairing looks like. Anything else - two actives, two
passives, an answer facing an answer - names the fault outright.

### The count that kept lying

The other side's address count was taken at one instant, and came back nought
on the answering phone while ICE went on to connect, which cannot both be true.
Twice wrong: before this side has a local description there is no transport to
hold remote candidates at all, and even after there is, they are added a beat
later. A single reading could not help being early.

It is now the high-water mark over the first few seconds, sampled eight times:
whatever the browser ever held, it held. Both earlier readings were my
measurement, and both were read as the browser refusing the addresses.

The client-isolation explanation is kept for the case it was written for:
routes tried, checks sent, nothing answered. The last line names the build and
which form each code took, because a mismatch there explains more failures than
anything about the network.

That case also stops trusting the short form for the rest of the session, so
the next code carries the whole description. Nobody has to decide anything, and
if the rebuilt description was at fault the second attempt will simply work.

Two faults in the rebuilding turned up while looking into it, neither of which
desktop Chrome will show you:

- The rebuilt description always led with the audio section, whatever order it
  arrived in. Chrome leads with the audio even when the data channel was made
  first, so this never showed - but a browser that leads with the data channel
  would be handed an answer labelling the wrong section. The order now travels
  in the code.
- Candidates went into the first media section only. That is correct once the
  two ends agree on BUNDLE, and desktop Chrome pairs and connects on it. But a
  phone that pairs *nothing at all* is the one report that would follow from
  leaving them out, so they are now repeated in both sections, as the browser
  itself repeats them. The bytes were already in hand, so the code did not grow.

## The code proves itself before anyone sees it

Rebuilding a description from ninety bytes is an optimisation this app performs
on the browser's own work, and no phone should take it on trust. A description
rebuilt wrongly produces a code that scans perfectly and then pairs with
nothing, which is the most expensive failure there is - it looks exactly like a
network fault, and it sent one debugging session after guest networks and VPNs
for days.

So every phone proves it on itself before the code reaches the screen. Three
checks, cheapest first:

- packing the rebuilt description again must give back the same bytes;
- the addresses the code carries, and the fingerprint, must match the original
  text exactly;
- the browser must accept the result - a throwaway peer is handed the rebuilt
  description as a remote offer, which is the same parser that will read it on
  the other phone.

Nothing there touches the network, asks for a permission, or outlives the call.
The throwaway peer is the only part with any cost worth measuring, and it is
1.6 ms, 3.6 ms on the first call of the page, against the roughly 300 ms the
phone spends gathering its addresses in the first place. Any check that fails
and the whole description is sent instead, for the rest of the session, with
the reason printed in the readout.

Tested by sabotage: a single flipped byte in a port, an address, or the
fingerprint, and a dropped candidate, are each caught. The byte comparison
alone catches none of them - re-packing a wrongly rebuilt description gives
back the same wrong bytes, consistently - which is why the addresses and
fingerprint are compared against the original text and not against a
round trip.

**What a code carries is now defined once**, in `carriedCands`, and both the
packer and the check ask it. Letting them each have an opinion failed healthy
codes twice:

- The first reading compared addresses across the whole description, where the
  browser gives each media section its own port for the same address while the
  rebuild repeats one set across both.
- The second compared every candidate in the first section - and Chrome offers
  a TCP candidate on port 9, the discard port, which the packer is right to
  drop (it needs a listening peer, and both ends here offer `tcptype active`,
  which can never connect) and the check counted as an address lost.

The second one shipped, and the readout caught it in the field in one
screenshot: *short form dropped: 192.168.68.103:57768 192.168.68.103:9 became
192.168.68.103:57768*. Every real device offers that port 9 candidate, so the
check was quietly refusing every short code there was, and the codes went back
to 824 characters with nothing visibly wrong. A diagnostic readout earns its
keep in one line like that.

## Version 12, kept alongside for comparison

`/v12/` is the build from before any of the pairing diagnostics went in, served
from the same site. It registers no service worker, so it cannot install itself
or take over the main app, and its version reads 12 so it never nags for an
update.

It is there because the readouts kept answering the wrong question. They
established what was *not* at fault - the network, the codes, the camera, the
rebuilding, the roles - without ever establishing what was, and a build known
to have worked settles in one test what six rounds of instruments could not:
whether this is a regression in the app or something that changed around it.

Pairing on v12 needs the camera or its own paste box; it predates pairing by
link, so a `#code` on the end of the URL does nothing there.

**v12 failed when tried on real phones**, with no record of which handsets or
what the failure looked like. That does not clear the app. It does rule out the
changes after 12 as the only cause, if the same phones were used.

## Testing a phone on its own

*Test pairing on this phone* in **diag.html** pairs a phone with itself: two
peers in the one page, no servers, the same settings the app uses. It reports
the addresses it gathered, how many routes were tried, how many answered, and
whether it linked.

A phone that cannot pair with itself cannot pair with anything, and until that
is ruled out every other theory is guesswork - which is how one handset's
scanner fault spent days looking like a network problem. If the test says the
phone links to itself, the fault is between the two phones. If it says no route
was tried even locally, it is on that handset.

## An extra interface is not a fault

**diag.html** used to report a public or VPN address in red, as *something else
is on this phone*, and tell you to turn it off. Both halves were wrong.

A handset came back with three interfaces - the home network, a public address
from mobile data, and a global IPv6 - and passed every test on the page: its QR
reader works, and it paired with itself in 0.2 seconds, five routes tried and
two answered. Extra interfaces add candidates nobody is obliged to use. Two of
five answering is exactly what you would expect when the local route works and
the cellular and IPv6 ones lead nowhere, and that is a working phone, not a
broken one.

The second half was worse: it told someone to change a phone setting to satisfy
a diagnostic, when the page can answer the question by measurement instead.
*Test pairing on this phone* tries the routes and says whether the local one
works. So the extra interface is now stated and not judged, and nothing on this
page asks anyone to turn anything off.

## When one phone fails on every network

**Check the scanner first.** A phone that cannot read a pairing code cannot
pair on any network, and that looks exactly like a network fault from the
outside — including on a hotspot. The section above covers it, and *diag.html →
Test QR scanner* settles it in two seconds. Only once a phone is known to read
codes is it worth suspecting the network at all.

If it does read codes and still will not pair anywhere — home Wi-Fi, hotspot,
anything — then no network is to blame, because a hotspot has no router in it
to misbehave. Whatever is swallowing the packets is travelling with the phone.

That is almost always an extra network interface. A VPN is the obvious one, and
the one that catches people is **Samsung's "Secure Wi-Fi"**, which is a VPN
wearing a name that does not sound like one and switches itself on per network.
Mobile data left on alongside Wi-Fi does a milder version of the same thing.
Any of them gives the phone an address that is not on the local network, and
packets sent from it never arrive. Nothing the page can do routes around a VPN
that has claimed the default route — that is the one case where the app cannot
help itself, and the routes it now prints will say so plainly rather than
leaving it to be guessed.

**diag.html → Test local address** now names every interface rather than
printing bare numbers. A healthy phone shows one *Usable address* on
192.168.x.x or 10.x.x.x. Anything reported as an **Extra interface** — a public
address, a carrier-NAT address, a VPN range — should not be there while you are
pairing over Wi-Fi. Turn those off and run it again; they should disappear.

A failed pairing in the app now shows the routes themselves, under the
message:

```
• 192.168.68.100:54321  →  192.168.68.108:49152
    failed · sent 23 · answered 0 · their checks 0
```

Three numbers per route, and they divide the problem cleanly. **answered 0 on
every route** means both phones are talking and neither is hearing — a VPN,
Secure Wi-Fi, or client isolation. **answered, but their checks 0** means the
route works and the other phone simply has not taken your code up yet. Nothing
is stored: it is read from the live connection as the screen is drawn and goes
when the page does.

## If the link drops

There are two different situations here and they cost very different amounts
of effort.

### The network moved, both apps still open

This is nearly every drop: you walked out of range, the hotspot hiccuped, the
phone changed network. **Nothing is required of either of you.** Two seconds
after the link falls over, the app renegotiates over its own control channel —
an ICE restart — and the audio comes back. The pill shows `RELINKING` and then
`LINKED` again. No codes, no scanning, no tapping.

**Relink** forces the same thing by hand if the audio is bad but the link has
not formally dropped. Either side can press it; if you are not the side that
opened the channel, your phone asks the other one to do the re-offer.

### One of you actually quit the app

Now there is nothing to renegotiate over. **A pairing code cannot be saved and
reused** — it carries ICE credentials and a DTLS fingerprint belonging to one
live connection object, plus port numbers that stop existing when the page
closes. Replaying an old code points at an endpoint that is gone, with keys
that no longer match, and nothing can be cached to avoid that, because the
information does not survive the app closing. Something fresh has to cross the
gap.

So the app makes that crossing as small as it can be, rather than asking you
to work out a procedure. Four seconds after the other phone goes away, this
one **goes on standby by itself**: a fresh code on screen, camera watching
behind it, pill reading `STANDBY`. The returning phone opens the app and taps
**Return to channel**, which does the same thing. Then you point them at
each other and they link up — no roles, no steps, nothing to press in between.

Neither phone has to be the one that went away, and it does not matter which
of you reopens first; whoever is ready waits for the other. **Stand by now**
on the dropped-channel bar skips the four-second wait, and **Relink** does the
same thing when the link is already gone.

What this cannot do is link two phones that are merely on the same Wi-Fi
without ever facing each other. A browser cannot broadcast on a LAN, cannot
answer an mDNS query and cannot listen on a port, so with no server there is
nothing for one app to discover another with. The cameras are the whole
transport, and this is the shortest ritual they allow.

## Versions and updating

The guide shows the installed version beside the cache size, and whether a
newer one is published. When there is, a bar appears on the first screen with
an **Update** button; it clears the caches, drops the service worker and
reloads, which is the only way to be certain the new files land rather than
being served from the old set.

The check reads `version.json`, which the service worker is written to fetch
from the network every time and never from the cache — cache it and the app
could only ever confirm its own version to itself.

Making the update actually land took more than clearing the caches, and the
reason is worth knowing if the bar ever comes back after an update:

- `unregister()` does not stop the worker already controlling the page, so it
  answers the reload — and on a miss it writes what it got straight back into
  the cache it was just cleared of.
- Under that, GitHub Pages serves every file with `max-age=600`, and
  `location.reload()` does **not** bypass the browser's own HTTP cache for
  scripts or stylesheets.

Between them the reload served the build being replaced, the check read
`version.json` fresh, saw a newer number, and put the same bar back up. It
looked like a loop and was really a ten-minute cache.

So the update now installs a fresh worker *before* reloading, and the worker's
install step fetches every file with `cache: 'reload'`, which goes past both
caches. If an older build is ever stuck in that loop, **Clear cache** in the
guide breaks it, and so does waiting ten minutes.

Releasing means bumping the same number in three places, which must agree:

| File | What to change |
|---|---|
| `app.js` | `const APP_VERSION = N` |
| `version.json` | `{ "version": N }` |
| `sw.js` | `const CACHE = 'girgir-vN'` |

GitHub Pages caches for ten minutes, so allow for that before expecting a
phone to notice.

## Storage footprint

Deliberately small, and you can see and clear it in the app under **?**.

| | Cached |
|---|---|
| Any phone | ~270 KB |

Both now cache the same thing, the 128 KB backup QR decoder included. It used
to be skipped on Android, which decodes QR codes natively through
`BarcodeDetector`, on the reasoning that those phones would never need it.
That reasoning cost a week. See **When a phone will not scan** below.

Beyond the cached app, **nothing is stored at all**. On every launch the app
clears `localStorage`, `sessionStorage` and any IndexedDB databases, so stale
data from an older version cannot linger. No cookies, no analytics, no history,
and once cached it makes no network requests whatsoever.

The cost is that your mode, toggles and volume reset to defaults each launch.
If you would rather it remembered them, set `REMEMBER_SETTINGS = true` at the
top of `app.js` — that is the only line involved.

## Earpiece or loudspeaker

| | Earpiece (held to the ear) | Loudspeaker |
|---|---|---|
| **iPhone** | Yes — the default | Yes — switchable |
| **Android** | No | Yes — the default |

**On the iPhone you can choose.** Safari exposes `navigator.audioSession`, and
its `type` decides where sound lands: `play-and-record` sends it to the
receiver, `playback` to the loudspeaker. Settings shows **Earpiece / Speaker**
where that API exists.

Be warned that it is reported to be unreliable on some iOS builds — the switch
can take a moment, or not take at all. Try it on your own phone rather than
trusting it.

**On Android there is no equivalent.** Chrome implements no audio session API,
and `setSinkId` only ever offers whole devices like headphones, never the two
outputs inside the phone. The loudspeaker is the only option there.

Earphones sidestep the question entirely, which is why a pair each is the setup
worth using. Where a phone exposes an output picker the app shows one under
**OUT**; where it does not, OUT names what the system is doing. A small
Bluetooth speaker also works on either phone, and is the one way to get
loudspeaker audio out of the iPhone.

## Known limits

- **No vibration on the iPhone.** iOS Safari has no Vibration API, so pings
  there are tone and flash only. Android buzzes.
- **Keep the app in the foreground.** iOS suspends backgrounded pages, which
  drops the microphone and the connection. The app holds a screen wake lock
  while it can. If the link drops, tap End and pair again; it takes a few
  seconds.
- **Range is the hotspot's, not Bluetooth's** — roughly 15 to 30 m indoors for
  a phone access point, less through several walls.
- Each pairing needs a fresh QR exchange. WebRTC regenerates its credentials
  every connection, and a browser cannot listen on a port, so there is no way
  around this in a web app.

## If you want to remove those limits

Wrapping this same code in [Capacitor](https://capacitorjs.com) gives a native
shell around the identical HTML and JS, and fixes every item above: the iOS
audio session can be forced to the loudspeaker, the Haptics plugin vibrates on
iPhone, background audio keeps the channel alive with the screen off, and real
sockets plus Bonjour let the phones discover each other automatically with no
QR at all.

## Files

| File | Purpose |
|---|---|
| `index.html` | Markup for all four screens |
| `app.js` | Signalling, WebRTC, talk modes, tones |
| `styles.css` | Instrument-panel styling, dark only |
| `sw.js` | Service worker; caches everything for offline use |
| `manifest.webmanifest` | Makes it installable |
| `diag.html` | Standalone capability check — open it on each phone |
| `vendor/qrcode.js` | QR encoder, always cached |
| `vendor/jsQR.min.js` | Backup QR decoder, cached on every phone |
| `vendor/plex-mono-*.woff2` | Typeface, local — nothing loads from a CDN |

Everything is vendored deliberately: a CDN reference would be one more thing
that fails when there is no internet, which is exactly when you want this to work.

## Changing it

Bump `CACHE` in `sw.js` whenever you change a file, or the phones keep serving
the cached version. It is currently `girgir-v1`.

If you add a file that must work offline, add it to `ASSETS` in `sw.js` too —
and check it returns 200, because one bad path makes `addAll` reject and the
whole precache silently fails.
