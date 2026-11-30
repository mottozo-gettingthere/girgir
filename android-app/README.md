# Girgir for Android

One app with both modes:

- **5G mode**: talk from anywhere over mobile data, with invites sent by
  WhatsApp, AirDrop, Bluetooth and so on. This is the same page as
  `/cell/` on the website.
- **Wi-Fi mode** (offline mode): talk on one Wi-Fi network or hotspot, with
  no internet. This is the same page as the website's main page.

The app opens in 5G mode when the phone is online and in Wi-Fi mode when it
is not. **Switch to offline mode** and **Far apart?** move between the two
inside the app.

It is a thin native wrapper ([Capacitor](https://capacitorjs.com)) around the
website's own files, plus one thing a web page cannot do: a **call service**.
While a channel is up, Android shows an ongoing *Girgir · In a call*
notification, and the call keeps going when you switch apps, go to the home
screen or turn the screen off. It stops when the call ends.

## Getting the app on a phone (family testing)

Each build is published on GitHub. The newest build is always at:

**https://github.com/mottozo-gettingthere/girgir/releases/latest/download/Girgir.apk**

1. Open that link on the Android phone (Chrome is fine) and download it.
2. Tap the downloaded file. The first time, Android asks whether to allow
   installing apps from Chrome (or your file manager). Allow it, go back,
   and tap **Install**.
3. Open Girgir and allow the microphone. Allow notifications at the first
   call, so you can see the call is running.
4. **Optional, makes invites open the app:** go to Settings → Apps → Girgir →
   **Open by default** → turn on **Open supported links** → add
   `mottozo-gettingthere.github.io`. Without this, invite links open in the
   browser, which also works.

**Updates come by themselves.** Girgir checks for a newer build now and then
(at most every 6 hours, never during a call), downloads it quietly, and shows
a small *A new Girgir is ready* bar. Tap **Update**, then **Update** again in
Android's dialog, then **Open**. The first time, Android first asks you to
allow Girgir to install its updates: switch it on, come back, tap **Update**
again. Your name and settings stay. (Android asks to confirm every update of
an app from outside the Play Store; only the Play Store can update silently.)

You can also update by hand: open the link above again and install over the
old version.

Play Protect may warn that the app is from an unknown developer. That is
normal for apps installed outside the Play Store. Tap **More details →
Install anyway**.

## One-time setup: the signing key (for the owner)

Android only installs an update over an existing app if both were signed
with the same key. The key lives only in this repository's secrets, never
in the code. To make it on a Mac, with nothing to install:

1. Open **Terminal** and run these two lines. The second one asks for a
   password twice; choose a long one and save it in your password manager.

   ```
   openssl req -x509 -newkey rsa:3072 -nodes -keyout girgir.key -out girgir.crt -days 10950 -subj "/CN=Girgir"
   openssl pkcs12 -export -in girgir.crt -inkey girgir.key -name girgir -out girgir-release.p12
   ```

2. Copy the key as text:

   ```
   base64 -i girgir-release.p12 | pbcopy
   ```

3. On GitHub, open the repository's **Settings → Secrets and variables →
   Actions → New repository secret**, and add two secrets:
   - `ANDROID_KEYSTORE_B64`: paste (the text from step 2)
   - `ANDROID_KEYSTORE_PASSWORD`: the password from step 1

4. **Back up `girgir-release.p12` and its password** somewhere safe, such as
   your password manager or an encrypted drive. Then delete `girgir.key` and
   `girgir.crt`. If the key is lost, the family will have to uninstall and
   reinstall to get updates. For the Play Store later, Google's *Play App
   Signing* can take this key as the upload key.

5. In **Actions → Android app → Run workflow**, start a build. A minute or
   two later the release link above has the app.

Until the secrets exist, every build is a check build: it confirms that
everything compiles, but publishes nothing.

## How the build works

`.github/workflows/android.yml` runs on every change to the app or the web
pages:

1. `npm ci`, then `npm run sync`. `scripts/build-www.mjs` copies the website
   (Wi-Fi mode at the root, 5G mode in `cell/`) into `www/`, loads
   `native.js` first on both pages, and `cap sync` copies all of it into the
   Android project.
2. `./gradlew assembleRelease`, signed with the key from the secrets.
3. On `main`, the APK is published as a release named after both apps'
   versions, for example `0.58-5g0.02`.

The version code is the build number, so each build installs over the
previous one.

### What `native.js` changes inside the app

- No service worker. The files are inside the app, and a cache could serve
  an old version after an update.
- Offline mode always counts as installed.
- Links between the two modes stay in the app.
- *Send invite* opens Android's share sheet, and *Paste reply* reads the
  clipboard. Both use Capacitor plugins, because the Android WebView has
  neither.
- Invite links use the public website address, so someone without the app
  can still join from a browser.
- A link the app is opened with, or one handed to it while running, goes
  straight to 5G mode.
- The call service starts when a channel goes up and stops when it ends.

The Java side is in `android/app/src/main/java/app/girgir/`:
- `CallService`: the foreground service of type *microphone*, plus a wake
  lock and a Wi-Fi lock.
- `CallServicePlugin`: lets the page start and stop the service.
- `MainActivity`: keeps the WebView running in the background while a call
  is up.
- `UpdaterPlugin`: downloads a newer release's APK and hands it to Android's
  installer. It accepts only APKs from this repository's releases, only
  Girgir itself, and only a newer version code; Android refuses one signed
  with a different key. `native.js` finds the release (GitHub's
  `releases/latest`; the version code is 100 + the build number at the end
  of the tag) and shows the bar.

### Building on a computer

You need Node 22, JDK 21 and the Android SDK (Android Studio installs it).
Run:

```
cd android-app && npm ci && npm run sync && npx cap open android
```

Then press Run in Android Studio.

## iPhone and iPad (Xcode on a Mac, for testing)

The same project builds an iPhone and iPad app (`ios/`). With a free Apple ID
it installs on your own devices from Xcode; it then works for 7 days, after
which you run it from Xcode again. It does not update itself: pull the
latest code and press Run again.

**Once, on the Mac:**
1. Install **Node.js** (the LTS installer from nodejs.org), if `node -v` in
   Terminal does not already print a version.
2. In Terminal:

   ```
   git clone https://github.com/mottozo-gettingthere/girgir.git
   cd girgir/android-app
   npm ci
   npm run ios
   ```

   The last line packs both modes into the app and opens it in Xcode.
3. In Xcode, click **App** at the top of the left column, then the **App**
   target, then **Signing & Capabilities**. Tick *Automatically manage
   signing* and pick your **Team** (your Apple ID; *Add an Account…* if it
   is not there). If Xcode says the bundle identifier `app.girgir` is not
   available, change it to something of your own, such as
   `app.girgir.yourname`.
4. Plug in the iPhone or iPad and pick it at the top of the window.
5. On the device, the first time: **Settings → Privacy & Security →
   Developer Mode** on (it restarts).
6. Press **Run** (▶). The first time, the device also asks you to trust the
   developer: **Settings → General → VPN & Device Management** → your Apple
   ID → **Trust**.

**Later, to update:** in Terminal, `cd girgir && git pull && cd android-app &&
npm ci && npm run ios`, then **Run** in Xcode.

**What differs from Android:**
- No call service: iOS keeps the call going in the background through the
  app's *audio* background mode instead. Whether a web view's microphone
  keeps running in the background has not been tested yet; if the call
  drops when the screen locks, the next step is CallKit.
- No updater: Xcode (or later TestFlight) installs updates.
- Invite links open in Safari first. On an iPhone or iPad, the invite there
  has an **Open in the Girgir app** button that hands it to the app (through
  the app's `girgir://` link). Without the app, Safari says so and Join works
  right there.
- It asks for the microphone, the camera (QR codes only) and the local
  network (talking to the other phone on the same Wi-Fi or hotspot).

## Not yet

- **iPhone and iPad on TestFlight.** Needs the paid Apple Developer account
  ($99 a year). Then GitHub can build and upload each version, and testers
  get updates automatically through the TestFlight app.
- **Play Store.** Needs a Google Play developer account ($25, one-time).
  Internal testing then gives up to 100 testers a Play link with automatic
  updates.
- **The app ID is `app.girgir`.** Once an app is on the Play Store, its ID
  can never change. Change it before then if you want it to match your
  business domain.
