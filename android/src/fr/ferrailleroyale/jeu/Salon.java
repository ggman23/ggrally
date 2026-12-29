package fr.ferrailleroyale.jeu;

import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.InterfaceAddress;
import java.net.NetworkInterface;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.zip.GZIPOutputStream;

/**
 * Une partie ouverte sur ce téléphone, le temps d'y jouer : la page du jeu pour les navigateurs voisins, et un relais entre les appareils.
 * Rien ne passe par internet. Seules les adresses d'un réseau privé sont écoutées, et il faut le code à quatre chiffres.
 * Un message porte « destinataire|texte » à l'aller (0 : tous les autres) et « expéditeur|texte » au retour ; l'expéditeur 0 est le relais lui-même.
 * Java pur, sans Android : se teste sur un ordinateur.
 */
final class Salon {
  interface Page { InputStream ouvrir() throws IOException; }
  interface Bout { void recevoir(int de, String texte); }

  static final int PORT = 8765, ANNONCE = 47650, PLACES = 18;
  private static final String APPLI = "https://appassets.androidplatform.net";
  private final Page page; private final String code, qui;
  private final ServerSocket porte; private final Map<Integer, Bout> bouts = new ConcurrentHashMap<>(); private final AtomicInteger nums = new AtomicInteger(), rates = new AtomicInteger(), files = new AtomicInteger();
  private volatile boolean ouvert = true; private byte[] zip;

  /** `qui` : ce que l'on dit de la partie à ceux qui demandent, en JSON. */
  Salon(Page page, String code, String qui, String annonce, int port) throws IOException {
    this.page = page; this.code = code; this.qui = qui; ServerSocket s = null;
    for (int k = 0; k < 12 && s == null; k++) try { s = new ServerSocket(); s.setReuseAddress(true); s.bind(new InetSocketAddress(port + k), 24); } catch (IOException e) { try { s.close(); } catch (IOException f) { /* déjà fermé */ } s = null; }
    if (s == null) throw new IOException("aucun port libre"); porte = s;
    fil("salon", this::accueillir); if (annonce != null) fil("annonce", () -> annoncer(annonce));
  }
  int port() { return porte.getLocalPort(); }
  private static void fil(String nom, Runnable r) { Thread t = new Thread(r, nom); t.setDaemon(true); t.start(); }

  // --- ceux qui jouent
  int brancher(Bout b) {
    int id = nums.incrementAndGet(); List<Integer> la = new ArrayList<>(bouts.keySet()); Collections.sort(la); bouts.put(id, b);
    b.recevoir(0, "{\"k\":\"toi\",\"id\":" + id + ",\"la\":" + la + "}"); dire(0, 0, "{\"k\":\"entre\",\"id\":" + id + "}", id); return id;
  }
  void debrancher(int id) { if (bouts.remove(id) != null) dire(0, 0, "{\"k\":\"sort\",\"id\":" + id + "}", id); }
  void dire(int de, int a, String texte) { dire(de, a, texte, de); }
  private void dire(int de, int a, String texte, int sauf) {
    if (a != 0) { Bout b = bouts.get(a); if (b != null && a != de) b.recevoir(de, texte); return; }
    for (Map.Entry<Integer, Bout> e : bouts.entrySet()) if (e.getKey() != sauf) e.getValue().recevoir(de, texte);
  }
  /** « 3|texte », tel que le jeu l'écrit. */
  void passer(int de, String m) { int i = m.indexOf('|'); if (i < 1 || i > 6) return; try { dire(de, Integer.parseInt(m.substring(0, i)), m.substring(i + 1)); } catch (NumberFormatException e) { /* message illisible : ignoré */ } }
  void fermer() { ouvert = false; dire(0, 0, "{\"k\":\"ferme\"}", -1); try { porte.close(); } catch (IOException e) { /* déjà fermée */ } fil("fin", () -> { dormir(400); for (Bout b : bouts.values()) if (b instanceof Voisin) ((Voisin) b).couper(); bouts.clear(); }); }
  private static void dormir(long ms) { try { Thread.sleep(ms); } catch (InterruptedException e) { Thread.currentThread().interrupt(); } }

  // --- ceux qui frappent à la porte
  private void accueillir() {
    while (ouvert) try {
      Socket s = porte.accept(); InetAddress a = s.getInetAddress(); if (!(a.isSiteLocalAddress() || a.isLoopbackAddress() || a.isLinkLocalAddress()) || files.get() > 48) { s.close(); continue; }
      files.incrementAndGet(); fil("voisin", () -> { try { recevoir(s); } catch (IOException | RuntimeException e) { /* parti */ } finally { files.decrementAndGet(); try { s.close(); } catch (IOException e) { /* déjà fermé */ } } });
    } catch (IOException e) { if (ouvert) dormir(200); }
  }
  private static String ligne(InputStream e, int[] reste) throws IOException { StringBuilder b = new StringBuilder(); for (int c; (c = e.read()) >= 0; ) { if (--reste[0] < 0) throw new IOException("demande trop longue"); if (c == '\n') return b.toString(); if (c != '\r') b.append((char) c); } throw new IOException("coupé"); }
  private void recevoir(Socket s) throws IOException {
    s.setTcpNoDelay(true); s.setSoTimeout(9000); InputStream e = new BufferedInputStream(s.getInputStream()); OutputStream o = s.getOutputStream(); int[] reste = { 16384 };
    String[] d = ligne(e, reste).split(" "); Map<String, String> h = new HashMap<>(); for (String l; !(l = ligne(e, reste)).isEmpty(); ) { int i = l.indexOf(':'); if (i > 0) h.put(l.substring(0, i).trim().toLowerCase(Locale.ROOT), l.substring(i + 1).trim()); }
    if (d.length < 2 || !"GET".equals(d[0])) { repondre(o, "405 Method Not Allowed", "text/plain", new byte[0], ""); return; }
    String u = d[1], q = ""; int i = u.indexOf('?'); if (i >= 0) { q = u.substring(i + 1); u = u.substring(0, i); }
    if ("/ws".equals(u)) { entrer(s, e, o, h, q); return; }
    if ("/qui".equals(u)) { repondre(o, "200 OK", "application/json; charset=utf-8", qui.getBytes(StandardCharsets.UTF_8), "Cache-Control: no-store\r\n"); return; }
    if ("/".equals(u) || "/index.html".equals(u)) {
      if (h.getOrDefault("accept-encoding", "").contains("gzip")) repondre(o, "200 OK", "text/html; charset=utf-8", serree(), "Content-Encoding: gzip\r\nCache-Control: no-store\r\n"); else repondre(o, "200 OK", "text/html; charset=utf-8", lirePage(), "Cache-Control: no-store\r\n"); return;
    }
    repondre(o, "404 Not Found", "text/plain", new byte[0], "");
  }
  private static void repondre(OutputStream o, String etat, String type, byte[] corps, String plus) throws IOException { o.write(("HTTP/1.1 " + etat + "\r\nContent-Type: " + type + "\r\nContent-Length: " + corps.length + "\r\n" + plus + "X-Content-Type-Options: nosniff\r\nConnection: close\r\n\r\n").getBytes(StandardCharsets.US_ASCII)); o.write(corps); o.flush(); }
  private byte[] lirePage() throws IOException { try (InputStream i = page.ouvrir()) { ByteArrayOutputStream b = new ByteArrayOutputStream(1 << 22); byte[] t = new byte[32768]; for (int n; (n = i.read(t)) > 0; ) b.write(t, 0, n); return b.toByteArray(); } }
  private synchronized byte[] serree() throws IOException { if (zip == null) { ByteArrayOutputStream b = new ByteArrayOutputStream(1 << 21); try (GZIPOutputStream z = new GZIPOutputStream(b)) { z.write(lirePage()); } zip = b.toByteArray(); } return zip; }

  private void entrer(Socket s, InputStream e, OutputStream o, Map<String, String> h, String q) throws IOException {
    String org = h.get("origin"), cle = h.get("sec-websocket-key"), c = ""; for (String p : q.split("&")) if (p.startsWith("c=")) c = p.substring(2);
    // une page venue d'ailleurs n'a rien à faire ici, même si elle connaît l'adresse
    if (cle == null || org != null && !org.equals(APPLI) && !org.equals("http://" + h.get("host"))) { repondre(o, "403 Forbidden", "text/plain", new byte[0], ""); return; }
    boolean bon = c.equals(code) && rates.get() < 60; if (!bon) { rates.incrementAndGet(); dormir(600); } boolean plein = bouts.size() >= PLACES;
    o.write(("HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: " + Trame.accord(cle) + "\r\n\r\n").getBytes(StandardCharsets.US_ASCII)); o.flush();
    // un navigateur ne dit pas pourquoi une connexion est refusée : on l'accepte, on explique, on raccroche
    if (!bon || plein) { Trame.ecrire(o, 1, ("0|{\"k\":\"non\",\"why\":\"" + (bon ? "plein" : "code") + "\"}").getBytes(StandardCharsets.UTF_8), false); Trame.ecrire(o, 8, new byte[0], false); return; }
    s.setSoTimeout(30000); Voisin v = new Voisin(s, o); int id = brancher(v); try { for (String m; ouvert && (m = Trame.lire(e, v::pong)) != null; ) passer(id, m); } finally { debrancher(id); v.couper(); }
  }

  /** Un appareil relié : ses messages partent par une file, personne n'attend le plus lent. Ce qui attend part d'un seul envoi : à seize, le Wi-Fi compte les paquets. */
  private static final class Voisin implements Bout {
    private final Socket s; private final LinkedBlockingQueue<byte[]> file = new LinkedBlockingQueue<>(1200); private static final byte[] FIN = new byte[0]; private volatile boolean la = true; private final OutputStream o;
    Voisin(Socket s, OutputStream o) { this.s = s; this.o = o; fil("envoi", () -> { try { for (byte[] d; (d = file.take()) != FIN; ) { ByteArrayOutputStream b = new ByteArrayOutputStream(2048); while (d != null && d != FIN) { Trame.ecrire(b, 1, d, false); d = b.size() < 16384 ? file.poll() : null; } synchronized (o) { b.writeTo(o); o.flush(); } if (d == FIN) break; } } catch (IOException | InterruptedException e) { couper(); } }); }
    @Override public void recevoir(int de, String texte) { if (la && !file.offer((de + "|" + texte).getBytes(StandardCharsets.UTF_8))) couper(); }
    void pong(byte[] d) throws IOException { synchronized (o) { Trame.ecrire(o, 10, d, false); } }
    void couper() { if (!la) return; la = false; file.clear(); file.offer(FIN); try { s.close(); } catch (IOException e) { /* déjà fermé */ } }
  }

  // --- se faire connaître des téléphones voisins
  private void annoncer(String texte) {
    byte[] d = ("FR1|" + port() + "|" + texte).getBytes(StandardCharsets.UTF_8); try (DatagramSocket s = new DatagramSocket()) { s.setBroadcast(true); while (ouvert) { for (InetAddress a : diffusions()) try { s.send(new DatagramPacket(d, d.length, a, ANNONCE)); } catch (IOException e) { /* réseau absent pour l'instant */ } dormir(1100); } } catch (IOException e) { /* on se passera d'annonce : l'adresse suffit */ }
  }
  private static List<InetAddress> diffusions() throws IOException { List<InetAddress> L = new ArrayList<>(); L.add(InetAddress.getByAddress(new byte[] { -1, -1, -1, -1 })); for (NetworkInterface n : reseaux()) for (InterfaceAddress a : n.getInterfaceAddresses()) if (a.getBroadcast() != null) L.add(a.getBroadcast()); return L; }
  private static List<NetworkInterface> reseaux() {
    List<NetworkInterface> L = new ArrayList<>(); try { for (NetworkInterface n : Collections.list(NetworkInterface.getNetworkInterfaces())) try { if (n.isUp() && !n.isLoopback() && !n.getName().matches("(v4-)?(rmnet|ccmni|pdp|tun|ppp|dummy|clat|ipsec).*")) L.add(n); } catch (IOException e) { /* carte retirée entre-temps */ } } catch (IOException | NullPointerException e) { /* aucun réseau */ }
    // le Wi-Fi d'abord, puis le partage de connexion, puis le câble
    L.sort((a, b) -> rang(a.getName()) - rang(b.getName())); return L;
  }
  private static int rang(String n) { return n.startsWith("wlan") ? 0 : n.startsWith("swlan") || n.startsWith("ap") || n.startsWith("softap") ? 1 : n.startsWith("eth") || n.startsWith("en") ? 2 : 3; }
  /** Les adresses où l'on peut joindre ce téléphone, la plus probable en premier. */
  static List<String> adresses() { List<String> L = new ArrayList<>(); for (NetworkInterface n : reseaux()) for (InetAddress a : Collections.list(n.getInetAddresses())) if (a instanceof Inet4Address && a.isSiteLocalAddress()) L.add(a.getHostAddress()); return L; }

  /** Écoute les parties ouvertes à côté. « adresse|port|texte » pour chacune, chaque fois qu'on l'entend. */
  static final class Oreille {
    interface Entendu { void partie(String ligne); }
    private final DatagramSocket s; private volatile boolean la = true;
    Oreille(Entendu f) throws IOException {
      s = new DatagramSocket(null); s.setReuseAddress(true); s.bind(new InetSocketAddress(ANNONCE)); fil("oreille", () -> { byte[] t = new byte[600]; while (la) try { DatagramPacket p = new DatagramPacket(t, t.length); s.receive(p); String m = new String(p.getData(), 0, p.getLength(), StandardCharsets.UTF_8); if (m.startsWith("FR1|") && p.getAddress().isSiteLocalAddress()) f.partie(p.getAddress().getHostAddress() + "|" + m.substring(4)); } catch (IOException e) { if (la) dormir(300); } });
    }
    void fermer() { la = false; s.close(); }
  }

  /** Rejoindre la partie d'un autre téléphone. */
  static final class Visite {
    private final Socket s = new Socket(); private final LinkedBlockingQueue<byte[]> file = new LinkedBlockingQueue<>(400); private volatile boolean la = true; private static final byte[] FIN = new byte[0];
    /** `b` reçoit tout, et « {"k":"coupe"} » quand la liaison tombe. */
    Visite(String hote, int port, String code, Bout b) {
      fil("visite", () -> {
        try {
          InetAddress a = InetAddress.getByName(hote); if (!(a.isSiteLocalAddress() || a.isLoopbackAddress() || a.isLinkLocalAddress())) throw new IOException("adresse extérieure"); s.connect(new InetSocketAddress(a, port), 4500); s.setTcpNoDelay(true); s.setSoTimeout(30000); InputStream e = new BufferedInputStream(s.getInputStream()); OutputStream o = s.getOutputStream(); int[] reste = { 16384 };
          o.write(("GET /ws?c=" + code.replaceAll("[^0-9]", "") + " HTTP/1.1\r\nHost: " + hote + ":" + port + "\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: " + Trame.cle() + "\r\n\r\n").getBytes(StandardCharsets.US_ASCII)); o.flush();
          if (!ligne(e, reste).contains(" 101")) throw new IOException("refusé"); while (!ligne(e, reste).isEmpty()) { /* en-têtes */ }
          fil("envoi", () -> { try { for (byte[] d; (d = file.take()) != FIN; ) synchronized (o) { Trame.ecrire(o, 1, d, true); } } catch (IOException | InterruptedException x) { fermer(); } });
          for (String m; (m = Trame.lire(e, d -> { synchronized (o) { Trame.ecrire(o, 10, d, true); } })) != null; ) { int i = m.indexOf('|'); if (i > 0) b.recevoir(Integer.parseInt(m.substring(0, i)), m.substring(i + 1)); }
        } catch (IOException | RuntimeException x) { /* expliqué ci-dessous */ } finally { boolean moi = !la; fermer(); if (!moi) b.recevoir(0, "{\"k\":\"coupe\"}"); }
      });
    }
    void passer(String m) { if (la && !file.offer(m.getBytes(StandardCharsets.UTF_8))) fermer(); }
    void fermer() { la = false; file.clear(); file.offer(FIN); try { s.close(); } catch (IOException e) { /* déjà fermé */ } }
  }

  /** Un texte quelconque, écrit pour être relu par JavaScript sans rien pouvoir y glisser. */
  static String citer(String t) {
    StringBuilder b = new StringBuilder(t.length() + 24).append('"'); for (int i = 0; i < t.length(); i++) { char c = t.charAt(i); if (c == '"' || c == '\\') b.append('\\').append(c); else if (c < 32 || c == '<' || c == 0x7f || c == 0x2028 || c == 0x2029 || c >= 0xd800 && c < 0xe000) b.append(String.format(Locale.ROOT, "\\u%04x", (int) c)); else b.append(c); } return b.append('"').toString();
  }
}
