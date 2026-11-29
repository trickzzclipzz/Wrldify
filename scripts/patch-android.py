import glob

for ma in glob.glob("artifacts/juice-wrld-vault/android/app/src/main/java/**/MainActivity.java", recursive=True):
    with open(ma, "r", encoding="utf-8") as f:
        s = f.read()
    if "setVerticalScrollBarEnabled" not in s:
        replacement = """public class MainActivity extends BridgeActivity {
  @Override
  public void onStart() {
    super.onStart();
    if (getBridge() != null && getBridge().getWebView() != null) {
      getBridge().getWebView().setVerticalScrollBarEnabled(false);
      getBridge().getWebView().setHorizontalScrollBarEnabled(false);
    }
  }
}"""
        s = s.replace("public class MainActivity extends BridgeActivity {}", replacement)
        with open(ma, "w", encoding="utf-8") as f:
            f.write(s)
        print("Patched MainActivity.java:", ma)

for mf in glob.glob("artifacts/juice-wrld-vault/android/app/src/main/AndroidManifest.xml"):
    with open(mf, "r", encoding="utf-8") as f:
        m = f.read()
    perms = """    <uses-permission android:name="android.permission.FOREGROUND_SERVICE" />
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK" />
    <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />
    <uses-permission android:name="android.permission.WAKE_LOCK" />"""
    if "FOREGROUND_SERVICE_MEDIA_PLAYBACK" not in m:
        m = m.replace("<application", perms + "\n    <application", 1)
        with open(mf, "w", encoding="utf-8") as f:
            f.write(m)
        print("Patched AndroidManifest.xml with media playback permissions:", mf)
