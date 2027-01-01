# OceanX Admin apps

Both apps open the live super admin (`/admin/dashboard`) in a window of their own. They contain no keys and no data, use the normal sign-in with password and code, and show every change to the website at once. They only have to be rebuilt when the address, name or icon changes.

- `android/`: a Trusted Web Activity, drawn by the phone's own browser. `public/.well-known/assetlinks.json` holds the fingerprint of the signing key; without it a browser bar appears. Build with Android SDK 36 and Gradle 8.14: `OCEANX_KEYSTORE=… OCEANX_KEYSTORE_PASSWORD=… gradle assembleRelease`. The key is never committed. With another key, add its fingerprint to `assetlinks.json`; people then uninstall the old app first.
- `windows/`: a small Go program around the Edge engine in Windows (WebView2). Build: `go-winres make --arch amd64`, `GOOS=windows GOARCH=amd64 go build -trimpath -ldflags "-s -w -H windowsgui" -o "OceanX Admin.exe" .`, then `makensis -DOUT=setup.exe "-DEXE=OceanX Admin.exe" installer.nsi`. The setup is not signed with a paid certificate, so Windows warns on the first start.
- `icon/icon.html`: source of the icon. Finished files are in `public/app`, offered at `/get-app`, where Chrome can also install the admin without a file (`public/app/admin.webmanifest`).
- Start every new Android build once on an emulator or phone: a missing activity only shows up as a crash at launch.

If the website moves to another address, change it in `android/app/src/main/res/values/values.xml` and `windows/main.go`.
