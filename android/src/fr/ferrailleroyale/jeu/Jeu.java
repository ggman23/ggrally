package fr.ferrailleroyale.jeu;

import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ActivityInfo;
import android.graphics.Rect;
import android.media.AudioManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.VibratorManager;
import android.os.Vibrator;
import android.os.VibrationEffect;
import android.os.VibrationAttributes;
import android.speech.tts.TextToSpeech;
import android.view.Display;
import android.view.DisplayCutout;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.Locale;

/** Affiche le jeu, embarqué dans l'application, en plein écran et sans réseau. */
public class Jeu extends Activity {
  // domaine réservé par Google aux fichiers internes des applications : rien ne sort du téléphone
  private static final String HOTE = "appassets.androidplatform.net";
  private static int pannes;
  private WebView web;
  private boolean pret;
  private String marges = "";
  private static final int EXPORT = 1, IMPORT = 2;
  private static String aExporter; // texte en attente pendant que le système demande où l'enregistrer
  private volatile String importe;

  @Override protected void onCreate(Bundle etat) {
    super.onCreate(etat);
    setVolumeControlStream(AudioManager.STREAM_MUSIC);
    getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    WindowManager.LayoutParams p = getWindow().getAttributes();
    if (Build.VERSION.SDK_INT >= 30) p.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS;
    else if (Build.VERSION.SDK_INT >= 28) p.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
    p.preferredDisplayModeId = modeFluide();
    getWindow().setAttributes(p);

    web = new WebView(this);
    web.setBackgroundColor(0xff17181a);
    web.setOverScrollMode(View.OVER_SCROLL_NEVER);
    web.setVerticalScrollBarEnabled(false);
    web.setHorizontalScrollBarEnabled(false);
    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setMediaPlaybackRequiresUserGesture(false);
    s.setTextZoom(100); // la taille de police du système ne doit pas casser les menus
    s.setAllowFileAccess(false);
    s.setAllowContentAccess(false);
    s.setSupportZoom(false);
    web.addJavascriptInterface(new Pont(), "FRNative");
    web.setWebChromeClient(new WebChromeClient());
    web.setWebViewClient(new WebViewClient() {
      @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) { return servir(r.getUrl()); }
      @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return !HOTE.equals(r.getUrl().getHost()); }
      @Override public void onPageFinished(WebView v, String url) { pret = true; envoyerMarges(); }
      @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { if (++pannes < 3) recreate(); else finish(); return true; }
    });
    web.setOnApplyWindowInsetsListener((v, i) -> { lireMarges(i); return i; });
    // sous les pouces, les bords de l'écran servent à piloter et non au geste « Retour »
    if (Build.VERSION.SDK_INT >= 29) web.addOnLayoutChangeListener((v, g, h, d, b, a1, a2, a3, a4) ->
        v.setSystemGestureExclusionRects(Collections.singletonList(new Rect(0, (b - h) * 35 / 100, d - g, b - h))));
    setContentView(web);
    pleinEcran();
    web.loadUrl("https://" + HOTE + "/index.html");
  }

  private WebResourceResponse servir(Uri u) {
    try {
      if (HOTE.equals(u.getHost()) && "/index.html".equals(u.getPath())) return new WebResourceResponse("text/html", "utf-8", getAssets().open("index.html"));
    } catch (IOException e) { /* réponse vide ci-dessous */ }
    return new WebResourceResponse("text/plain", "utf-8", 404, "Absent", null, new ByteArrayInputStream(new byte[0]));
  }

  /** Mode d'affichage le plus rapide à définition égale (120 Hz sur un S25 Ultra). */
  private int modeFluide() {
    Display e = getWindowManager().getDefaultDisplay();
    Display.Mode m = e.getMode();
    for (Display.Mode q : e.getSupportedModes())
      if (q.getPhysicalWidth() == m.getPhysicalWidth() && q.getPhysicalHeight() == m.getPhysicalHeight() && q.getRefreshRate() > m.getRefreshRate()) m = q;
    return m.getModeId();
  }

  /** Transmet à la page la place prise par la caméra, en pixels CSS. */
  private void lireMarges(WindowInsets i) {
    if (Build.VERSION.SDK_INT < 28) return;
    DisplayCutout c = i.getDisplayCutout();
    float d = getResources().getDisplayMetrics().density;
    marges = c == null ? "0,0,0,0" : String.format(Locale.ROOT, "%.1f,%.1f,%.1f,%.1f", c.getSafeInsetLeft() / d, c.getSafeInsetTop() / d, c.getSafeInsetRight() / d, c.getSafeInsetBottom() / d);
    envoyerMarges();
  }
  private void envoyerMarges() { if (pret && !marges.isEmpty()) web.evaluateJavascript("window.frMarges&&frMarges(" + marges + ")", null); }

  @SuppressWarnings("deprecation")
  private void pleinEcran() {
    if (Build.VERSION.SDK_INT >= 30) {
      getWindow().setDecorFitsSystemWindows(false);
      WindowInsetsController c = web.getWindowInsetsController();
      if (c == null) return;
      c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
      c.hide(WindowInsets.Type.systemBars());
    } else web.setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
        | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
  }

  @Override public void onWindowFocusChanged(boolean actif) { super.onWindowFocusChanged(actif); if (actif) pleinEcran(); }
  @Override protected void onPause() { web.evaluateJavascript("window.frPause&&frPause()", null); web.onPause(); super.onPause(); }
  @Override protected void onResume() { super.onResume(); web.onResume(); pleinEcran(); }
  @Override protected void onDestroy() { if (voix != null) voix.shutdown(); web.destroy(); super.onDestroy(); }

  /** Retour : pause en course, écran précédent dans les menus, sortie depuis le titre. */
  @SuppressWarnings("deprecation")
  @Override public void onBackPressed() {
    if (!pret) { finish(); return; }
    web.evaluateJavascript("!!(window.frBack&&frBack())", r -> { if (!"true".equals(r)) finish(); });
  }

  private static String toutLire(InputStream i) throws IOException {
    ByteArrayOutputStream o = new ByteArrayOutputStream();
    byte[] t = new byte[16384];
    for (int n; (n = i.read(t)) > 0; ) { o.write(t, 0, n); if (o.size() > 40_000_000) throw new IOException("fichier trop gros"); }
    return new String(o.toByteArray(), StandardCharsets.UTF_8);
  }

  /** Ouvre le sélecteur de fichiers du système : aucune permission de stockage n'est nécessaire. */
  @SuppressWarnings("deprecation")
  private void choisir(String action, String nom, int code) {
    Intent i = new Intent(action).addCategory(Intent.CATEGORY_OPENABLE).setType(code == EXPORT ? "application/json" : "*/*");
    if (nom != null) i.putExtra(Intent.EXTRA_TITLE, nom);
    try { startActivityForResult(i, code); } catch (RuntimeException e) { rendre(code, false); }
  }
  private void rendre(int code, boolean ok) {
    if (code == EXPORT) aExporter = null;
    web.evaluateJavascript(code == EXPORT ? "window.frExport&&frExport(" + ok + ")" : "window.frImport&&frImport(" + ok + ")", null);
  }
  @SuppressWarnings("deprecation")
  @Override protected void onActivityResult(int code, int resultat, Intent d) {
    super.onActivityResult(code, resultat, d);
    if (code != EXPORT && code != IMPORT) return;
    Uri u = resultat == RESULT_OK && d != null ? d.getData() : null;
    if (u == null) { rendre(code, false); return; }
    final String texte = aExporter;
    new Thread(() -> {
      boolean ok = false;
      try {
        if (code == EXPORT && texte != null) { try (OutputStream o = getContentResolver().openOutputStream(u, "wt")) { o.write(texte.getBytes(StandardCharsets.UTF_8)); ok = true; } }
        else if (code == IMPORT) { try (InputStream i = getContentResolver().openInputStream(u)) { importe = toutLire(i); ok = true; } }
      } catch (IOException | RuntimeException e) { ok = false; }
      final boolean fait = ok;
      runOnUiThread(() -> { if (!isDestroyed()) rendre(code, fait); });
    }).start();
  }

  /** Voix du copilote : celle du téléphone, préparée à la première phrase. */
  private TextToSpeech voix; private volatile boolean voixPrete;
  private void preparerVoix(String premiere, float volume) {
    voix = new TextToSpeech(getApplicationContext(), (etat) -> {
      if (etat != TextToSpeech.SUCCESS || voix == null) return;
      int r = voix.setLanguage(Locale.FRANCE); if (r == TextToSpeech.LANG_MISSING_DATA || r == TextToSpeech.LANG_NOT_SUPPORTED) return;
      voix.setSpeechRate(1.3f); voixPrete = true; dire(premiere, volume);
    });
  }
  private void dire(String texte, float volume) {
    Bundle b = new Bundle(); b.putFloat(TextToSpeech.Engine.KEY_PARAM_VOLUME, Math.max(0f, Math.min(1f, volume))); voix.speak(texte, TextToSpeech.QUEUE_FLUSH, b, "note");
  }

  /** Fonctions du téléphone offertes au jeu. */
  private class Pont {
    // fantômes : de petits fichiers privés, un par record
    private File fantome(String nom) { File d = new File(getFilesDir(), "fantomes"); d.mkdirs(); return new File(d, nom.replaceAll("[^A-Za-z0-9_-]", "_")); }
    @JavascriptInterface public String lireFichier(String nom) {
      File f = fantome(nom); if (!f.exists()) return null;
      try (InputStream i = new FileInputStream(f)) { return toutLire(i); } catch (IOException e) { return null; }
    }
    @JavascriptInterface public void ecrireFichier(String nom, String texte) {
      try (OutputStream o = new FileOutputStream(fantome(nom))) { o.write(texte.getBytes(StandardCharsets.UTF_8)); } catch (IOException e) { /* le record reste, sans son fantôme */ }
    }
    @JavascriptInterface public void effacerFichier(String nom) { fantome(nom).delete(); }
    @JavascriptInterface public void exporter(String nom, String texte) { aExporter = texte; runOnUiThread(() -> choisir(Intent.ACTION_CREATE_DOCUMENT, nom, EXPORT)); }
    /** Debout pour deux joueurs, le téléphone posé à plat ; couché pour tout le reste. */
    @JavascriptInterface public void orienter(String sens) { runOnUiThread(() -> setRequestedOrientation("portrait".equals(sens) ? ActivityInfo.SCREEN_ORIENTATION_SENSOR_PORTRAIT : ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE)); }
    /** Un motif : « durée en ms:force de 0 à 255 », séparés par des virgules ; force 0, silence. */
    @JavascriptInterface public void vibrer(String motif) {
      try {
        String[] L = motif.split(","); int n = Math.min(L.length, 120); long[] t = new long[n]; int[] f = new int[n];
        for (int i = 0; i < n; i++) { String[] q = L[i].split(":"); t[i] = Math.max(0, Math.min(2000, Long.parseLong(q[0]))); f[i] = Math.max(0, Math.min(255, Integer.parseInt(q[1]))); }
        Vibrator v = Build.VERSION.SDK_INT >= 31 ? ((VibratorManager) getSystemService(VIBRATOR_MANAGER_SERVICE)).getDefaultVibrator() : (Vibrator) getSystemService(VIBRATOR_SERVICE);
        if (v == null || !v.hasVibrator()) return; VibrationEffect e = VibrationEffect.createWaveform(t, f, -1);
        if (Build.VERSION.SDK_INT >= 33) v.vibrate(e, VibrationAttributes.createForUsage(VibrationAttributes.USAGE_MEDIA)); else v.vibrate(e);
      } catch (RuntimeException e) { /* le jeu continue sans vibrer */ }
    }
    @JavascriptInterface public void importer() { runOnUiThread(() -> choisir(Intent.ACTION_OPEN_DOCUMENT, null, IMPORT)); }
    @JavascriptInterface public String importe() { String t = importe; importe = null; return t; }
    private SharedPreferences prefs() { return getSharedPreferences("carriere", Context.MODE_PRIVATE); }
    @JavascriptInterface public String lire(String cle) { return prefs().getString(cle, null); }
    @JavascriptInterface public void ecrire(String cle, String valeur) { prefs().edit().putString(cle, valeur).apply(); }
    @JavascriptInterface public void copier(String texte) {
      runOnUiThread(() -> ((ClipboardManager) getSystemService(CLIPBOARD_SERVICE)).setPrimaryClip(ClipData.newPlainText("Ferraille Royale", texte)));
    }
    @JavascriptInterface public void parler(String texte, float volume) { runOnUiThread(() -> { if (voix == null) preparerVoix(texte, volume); else if (voixPrete) dire(texte, volume); }); }
    @JavascriptInterface public void taire() { runOnUiThread(() -> { if (voixPrete) voix.stop(); }); }
    @JavascriptInterface public void quitter() { runOnUiThread(Jeu.this::finish); }
  }
}
