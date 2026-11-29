import glob

for ma in glob.glob("artifacts/juice-wrld-vault/android/app/src/main/java/**/MainActivity.java", recursive=True):
    with open(ma, "r", encoding="utf-8") as f:
        s = f.read()
    pkg_line = [line for line in s.splitlines() if line.startswith("package ")][0]
    new_java = f"""{pkg_line}

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.media.MediaMetadata;
import android.media.session.MediaSession;
import android.media.session.PlaybackState;
import android.os.Build;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import com.getcapacitor.BridgeActivity;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;

public class MainActivity extends BridgeActivity {{
  private MediaSession mediaSession;
  private static final String CHANNEL_ID = "wrldify_playback";
  private String cachedUrl = "";
  private Bitmap cachedArt = null;

  @Override
  public void onStart() {{
    super.onStart();
    if (getBridge() != null && getBridge().getWebView() != null) {{
      getBridge().getWebView().setVerticalScrollBarEnabled(false);
      getBridge().getWebView().setHorizontalScrollBarEnabled(false);
      getBridge().getWebView().addJavascriptInterface(new MediaBridge(), "AndroidMedia");
    }}
    initMediaSession();
  }}

  private void initMediaSession() {{
    if (mediaSession != null) return;
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {{
      NotificationChannel ch = new NotificationChannel(CHANNEL_ID, "Wrldify Playback", NotificationManager.IMPORTANCE_LOW);
      NotificationManager nm = getSystemService(NotificationManager.class);
      if (nm != null) nm.createNotificationChannel(ch);
    }}
    mediaSession = new MediaSession(this, "WrldifySession");
    mediaSession.setCallback(new MediaSession.Callback() {{
      @Override
      public void onPlay() {{
        runJs("window.__wrldifyControl && window.__wrldifyControl('play')");
      }}
      @Override
      public void onPause() {{
        runJs("window.__wrldifyControl && window.__wrldifyControl('pause')");
      }}
      @Override
      public void onSkipToNext() {{
        runJs("window.__wrldifyControl && window.__wrldifyControl('next')");
      }}
      @Override
      public void onSkipToPrevious() {{
        runJs("window.__wrldifyControl && window.__wrldifyControl('prev')");
      }}
      @Override
      public void onSeekTo(long posMs) {{
        runJs("window.__wrldifySeek && window.__wrldifySeek(" + posMs + ")");
      }}
    }});
    mediaSession.setActive(true);
  }}

  private void runJs(String code) {{
    runOnUiThread(() -> {{
      if (getBridge() != null && getBridge().getWebView() != null) {{
        getBridge().getWebView().evaluateJavascript(code, null);
      }}
    }});
  }}

  private Bitmap scaleSafe(Bitmap raw) {{
    if (raw == null) return null;
    try {{
      return Bitmap.createScaledBitmap(raw, 192, 192, true);
    }} catch (Exception e) {{
      return null;
    }}
  }}

  private Bitmap loadCover(String artUrl) {{
    if (artUrl != null && !artUrl.isEmpty() && artUrl.equals(cachedUrl) && cachedArt != null) {{
      return cachedArt;
    }}
    Bitmap bmp = null;
    try {{
      if (artUrl != null && artUrl.startsWith("data:image")) {{
        String raw = artUrl.substring(artUrl.indexOf(",") + 1);
        byte[] bytes = Base64.decode(raw, Base64.DEFAULT);
        bmp = BitmapFactory.decodeByteArray(bytes, 0, bytes.length);
      }} else if (artUrl != null && artUrl.contains("localhost/")) {{
        String path = artUrl.substring(artUrl.indexOf("localhost/") + 10);
        if (path.contains("?")) path = path.substring(0, path.indexOf("?"));
        InputStream is = getAssets().open("public/" + path);
        bmp = BitmapFactory.decodeStream(is);
      }} else if (artUrl != null && artUrl.startsWith("/")) {{
        String path = artUrl.substring(1);
        if (path.contains("?")) path = path.substring(0, path.indexOf("?"));
        InputStream is = getAssets().open("public/" + path);
        bmp = BitmapFactory.decodeStream(is);
      }} else if (artUrl != null && artUrl.startsWith("http")) {{
        HttpURLConnection conn = (HttpURLConnection) new URL(artUrl).openConnection();
        conn.setRequestProperty("User-Agent", "Mozilla/5.0");
        conn.setInstanceFollowRedirects(true);
        conn.setConnectTimeout(4000);
        conn.setReadTimeout(4000);
        conn.connect();
        InputStream is = conn.getInputStream();
        bmp = BitmapFactory.decodeStream(is);
      }}
    }} catch (Exception ignored) {{}}

    if (bmp == null) {{
      try {{
        InputStream is = getAssets().open("public/wrldify-logo.jpg");
        bmp = BitmapFactory.decodeStream(is);
      }} catch (Exception ignored) {{}}
    }}

    Bitmap safe = scaleSafe(bmp);
    if (safe != null && artUrl != null && !artUrl.isEmpty()) {{
      cachedUrl = artUrl;
      cachedArt = safe;
    }}
    return safe;
  }}

  public class MediaBridge {{
    @JavascriptInterface
    public void update(String title, String artist, String artUrl, boolean playing, long posMs, long durMs) {{
      new Thread(() -> {{
        Bitmap art = loadCover(artUrl);
        runOnUiThread(() -> {{
          initMediaSession();
          MediaMetadata.Builder mb = new MediaMetadata.Builder()
            .putString(MediaMetadata.METADATA_KEY_TITLE, title)
            .putString(MediaMetadata.METADATA_KEY_ARTIST, artist)
            .putString(MediaMetadata.METADATA_KEY_ALBUM, "Wrldify");
          if (durMs > 0) mb.putLong(MediaMetadata.METADATA_KEY_DURATION, durMs);
          if (art != null) {{
            mb.putBitmap(MediaMetadata.METADATA_KEY_ALBUM_ART, art);
            mb.putBitmap(MediaMetadata.METADATA_KEY_ART, art);
          }}
          mediaSession.setMetadata(mb.build());

          int state = playing ? PlaybackState.STATE_PLAYING : PlaybackState.STATE_PAUSED;
          long actions = PlaybackState.ACTION_PLAY
            | PlaybackState.ACTION_PAUSE
            | PlaybackState.ACTION_PLAY_PAUSE
            | PlaybackState.ACTION_SKIP_TO_NEXT
            | PlaybackState.ACTION_SKIP_TO_PREVIOUS
            | PlaybackState.ACTION_SEEK_TO;
          mediaSession.setPlaybackState(new PlaybackState.Builder()
            .setActions(actions)
            .setState(state, Math.max(0L, posMs), playing ? 1.0f : 0.0f)
            .build());

          Notification.Builder nb = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
            ? new Notification.Builder(MainActivity.this, CHANNEL_ID)
            : new Notification.Builder(MainActivity.this);
          Intent launch = getPackageManager().getLaunchIntentForPackage(getPackageName());
          PendingIntent pi = PendingIntent.getActivity(MainActivity.this, 0, launch, PendingIntent.FLAG_IMMUTABLE);
          nb.setContentTitle(title)
            .setContentText(artist)
            .setSmallIcon(android.R.drawable.ic_media_play)
            .setContentIntent(pi)
            .setOngoing(playing)
            .setStyle(new Notification.MediaStyle().setMediaSession(mediaSession.getSessionToken()));
          if (art != null) nb.setLargeIcon(art);

          NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
          if (nm != null) nm.notify(999, nb.build());
        }});
      }}).start();
    }}
  }}
}}
"""
    with open(ma, "w", encoding="utf-8") as f:
        f.write(new_java)
    print("Updated MainActivity.java with 192x192 safe bitmap scaling:", ma)

for mf in glob.glob("artifacts/juice-wrld-vault/android/app/src/main/AndroidManifest.xml"):
    with open(mf, "r", encoding="utf-8") as f:
        m = f.read()
    if "POST_NOTIFICATIONS" not in m:
        m = m.replace("<application", '    <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />\n    <application', 1)
        with open(mf, "w", encoding="utf-8") as f:
            f.write(m)
