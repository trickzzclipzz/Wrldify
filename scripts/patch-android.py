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
