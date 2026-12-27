package fr.ferrailleroyale.jeu;

import android.app.Activity;
import android.app.Presentation;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ActivityInfo;
import android.graphics.Bitmap;
import android.graphics.Rect;
import android.hardware.display.DisplayManager;
import android.media.AudioManager;
import android.net.Uri;
import android.net.wifi.WifiManager;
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
import java.util.List;
import java.util.Locale;

/** Affiche le jeu, embarqué dans l'application, en plein écran. Le réseau ne sert qu'aux parties entre voisins, sans internet (voir Salon). */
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
    prise = new Prise(web);
    regler(web, new Pont(prise), new WebViewClient() {
      @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) { return servir(r.getUrl()); }
      @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return !HOTE.equals(r.getUrl().getHost()); }
      @Override public void onPageStarted(WebView v, String url, Bitmap i) { if (pret) { fermerTele(); prise.quitter(); } }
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

  @SuppressWarnings("deprecation")
  private static void regler(WebView w, Object pont, WebViewClient client) {
    w.setBackgroundColor(0xff17181a);
    w.setOverScrollMode(View.OVER_SCROLL_NEVER);
    w.setVerticalScrollBarEnabled(false);
    w.setHorizontalScrollBarEnabled(false);
    WebSettings s = w.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setMediaPlaybackRequiresUserGesture(false);
    s.setTextZoom(100); // la taille de police du système ne doit pas casser les menus
    s.setAllowFileAccess(false);
    s.setAllowContentAccess(false);
    s.setSupportZoom(false);
    w.addJavascriptInterface(pont, "FRNative");
    w.setWebChromeClient(new WebChromeClient());
    w.setWebViewClient(client);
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
  @Override protected void onPause() { web.evaluateJavascript("window.frPause&&frPause()", null); web.onPause(); if (tele != null) tele.page.onPause(); super.onPause(); }
  @Override protected void onResume() { super.onResume(); web.onResume(); if (tele != null) tele.page.onResume(); pleinEcran(); }
  @Override protected void onDestroy() { fermerTele(); ecouter(false); prise.quitter(); if (voix != null) voix.shutdown(); web.destroy(); super.onDestroy(); }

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

  // --- parties entre voisins -------------------------------------------------------------------------------
  private Prise prise; private volatile Salon salon; private volatile Salon.Oreille oreille; private WifiManager.MulticastLock diffusion; private WifiManager.WifiLock vif; private volatile Tele tele; private volatile String codeSalon = "";

  /** Ce qui relie une page du jeu à une partie : celle de ce téléphone, ou celle d'un autre. Les messages arrivent par paquets sur le fil de l'écran. */
  private final class Prise implements Salon.Bout {
    private final WebView w; private final StringBuilder lot = new StringBuilder(); private volatile Salon chez; private volatile int id; private volatile Salon.Visite visite; private volatile boolean fini;
    Prise(WebView w) { this.w = w; }
    @Override public void recevoir(int de, String texte) { boolean seul; synchronized (lot) { seul = lot.length() == 0; if (!seul) lot.append(','); lot.append(Salon.citer(de + "|" + texte)); } if (seul && !fini) w.post(this::livrer); }
    private void livrer() { String m; synchronized (lot) { m = lot.toString(); lot.setLength(0); } if (!m.isEmpty() && !fini) w.evaluateJavascript("window.frSalon&&frSalon(" + m + ")", null); }
    void chez(Salon s) { quitter(); chez = s; id = s.brancher(this); }
    void visiter(String hote, int port, String code) { quitter(); Salon.Visite[] v = new Salon.Visite[1]; v[0] = visite = new Salon.Visite(hote, port, code, (de, t) -> { if (visite == v[0] || v[0] == null) recevoir(de, t); }); }
    void dire(String m) { Salon s = chez; Salon.Visite v = visite; if (s != null) s.passer(id, m); else if (v != null) v.passer(m); }
    void quitter() { Salon.Visite v = visite; visite = null; if (v != null) v.fermer(); Salon s = chez; chez = null; if (s != null) { s.debrancher(id); if (this == prise && s == salon) { salon = null; s.fermer(); } } synchronized (lot) { lot.setLength(0); } eveil(false); }
  }
  /** Pendant une partie, le Wi-Fi reste éveillé : en veille, il livre les messages par paquets et les voitures sautent. */
  @SuppressWarnings("deprecation")
  private synchronized void eveil(boolean oui) {
    try {
      if (oui) { if (vif == null) { vif = wifi().createWifiLock(Build.VERSION.SDK_INT >= 29 ? WifiManager.WIFI_MODE_FULL_LOW_LATENCY : WifiManager.WIFI_MODE_FULL_HIGH_PERF, "ferraille"); vif.setReferenceCounted(false); } vif.acquire(); }
      else if (vif != null && salon == null) vif.release();
    } catch (RuntimeException e) { /* la partie se joue quand même */ }
  }
  private WifiManager wifi() { return (WifiManager) getApplicationContext().getSystemService(WIFI_SERVICE); }
  /** Entend les parties ouvertes à côté, le temps de l'écran « Rejoindre ». */
  private synchronized void ecouter(boolean oui) {
    if (!oui) { if (oreille != null) oreille.fermer(); oreille = null; if (diffusion != null && diffusion.isHeld()) diffusion.release(); return; }
    if (oreille != null) return;
    try { if (diffusion == null) { diffusion = wifi().createMulticastLock("ferraille"); diffusion.setReferenceCounted(false); } diffusion.acquire(); oreille = new Salon.Oreille(l -> prise.recevoir(0, "{\"k\":\"partie\",\"l\":" + Salon.citer(l) + "}")); } catch (IOException | RuntimeException e) { /* l'adresse à la main reste possible */ }
  }

  /** Le jeu entier sur un écran relié au téléphone, par câble ou par Smart View ; le téléphone, lui, montre une manette. */
  private final class Tele extends Presentation {
    WebView page; private Prise p; private final int port;
    Tele(Display d, int port) { super(Jeu.this, d); this.port = port; }
    @Override protected void onCreate(Bundle etat) {
      super.onCreate(etat); getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); page = new WebView(getContext()); p = new Prise(page);
      regler(page, new PontTele(p), new WebViewClient() {
        @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) { return servir(r.getUrl()); }
        @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return !HOTE.equals(r.getUrl().getHost()); }
        @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { fermerTele(); return true; }
      });
      setContentView(page); page.loadUrl("https://" + HOTE + "/index.html?ecran=1&p=" + port + "&c=" + codeSalon);
    }
    @Override protected void onStop() { super.onStop(); if (p.fini) return; p.fini = true; p.quitter(); page.destroy(); if (tele == this) tele = null; }
  }
  private Display[] ecrans() { return ((DisplayManager) getSystemService(DISPLAY_SERVICE)).getDisplays(DisplayManager.DISPLAY_CATEGORY_PRESENTATION); }
  private void ouvrirTele() { fermerTele(); Salon s = salon; Display[] d = ecrans(); if (s == null || d.length == 0) return; try { Tele t = new Tele(d[0], s.port()); t.show(); tele = t; } catch (RuntimeException e) { tele = null; } }
  private void fermerTele() { Tele t = tele; tele = null; if (t != null) try { t.dismiss(); } catch (RuntimeException e) { /* l'écran est déjà parti */ } }

  /** La page affichée sur la télé : les mêmes fonctions, sauf celles qui concernent le téléphone qu'on tient. */
  private final class PontTele extends Pont {
    PontTele(Prise p) { super(p); }
    @Override @JavascriptInterface public void orienter(String sens) { }
    @Override @JavascriptInterface public void vibrer(String motif) { }
    @Override @JavascriptInterface public void exporter(String nom, String texte) { }
    @Override @JavascriptInterface public void importer() { }
    @Override @JavascriptInterface public void quitter() { }
  }

  /** Fonctions du téléphone offertes au jeu. */
  private class Pont {
    private final Prise prise;
    Pont(Prise p) { prise = p; }
    /** Ouvre une partie : le port et les adresses où la rejoindre. */
    @JavascriptInterface public String salonOuvrir(String qui, String annonce, String code) {
      try {
        prise.quitter(); Salon s = new Salon(() -> getAssets().open("index.html"), code, qui, annonce, Salon.PORT); salon = s; codeSalon = code.replaceAll("[^0-9]", ""); prise.chez(s); salon = s; eveil(true);
        StringBuilder b = new StringBuilder(); for (String a : Salon.adresses()) b.append(b.length() > 0 ? "," : "").append(Salon.citer(a)); return "{\"ok\":true,\"port\":" + s.port() + ",\"adr\":[" + b + "]}";
      } catch (IOException | RuntimeException e) { return "{\"ok\":false}"; }
    }
    /** « local » : la télé rejoint la partie du téléphone qui l'affiche. */
    @JavascriptInterface public void salonRejoindre(String hote, int port, String code) { if ("local".equals(hote)) { Salon s = salon; if (s != null) prise.chez(s); else prise.recevoir(0, "{\"k\":\"coupe\"}"); return; } prise.visiter(hote, port, code); eveil(true); }
    @JavascriptInterface public void salonDire(String m) { prise.dire(m); }
    @JavascriptInterface public void salonFermer() { prise.quitter(); }
    @JavascriptInterface public void salonChercher(boolean oui) { ecouter(oui); }
    @JavascriptInterface public String adresse() { List<String> L = Salon.adresses(); return L.isEmpty() ? "" : L.get(0); }
    @JavascriptInterface public int ecrans() { return Jeu.this.ecrans().length; }
    @JavascriptInterface public void tele(boolean oui) { runOnUiThread(() -> { if (oui) ouvrirTele(); else fermerTele(); }); }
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
