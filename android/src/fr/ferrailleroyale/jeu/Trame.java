package fr.ferrailleroyale.jeu;

import java.io.ByteArrayOutputStream;
import java.io.EOFException;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.Base64;

/** Les trames WebSocket, dans les deux sens. Java pur : se teste sans téléphone. */
final class Trame {
  static final int TAILLE = 1 << 17; // aucun message du jeu n'approche cette taille
  private static final SecureRandom HASARD = new SecureRandom();
  private Trame() { }

  static String accord(String cle) throws IOException {
    try { return Base64.getEncoder().encodeToString(MessageDigest.getInstance("SHA-1").digest((cle + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11").getBytes(StandardCharsets.US_ASCII))); }
    catch (java.security.NoSuchAlgorithmException e) { throw new IOException(e); }
  }
  static String cle() { byte[] b = new byte[16]; HASARD.nextBytes(b); return Base64.getEncoder().encodeToString(b); }

  static void ecrire(OutputStream s, int code, byte[] d, boolean masque) throws IOException {
    int n = d.length, h = 0; byte[] t = new byte[14 + n];
    t[h++] = (byte) (0x80 | code);
    int m = masque ? 0x80 : 0;
    if (n < 126) t[h++] = (byte) (m | n);
    else if (n < 65536) { t[h++] = (byte) (m | 126); t[h++] = (byte) (n >> 8); t[h++] = (byte) n; }
    else { t[h++] = (byte) (m | 127); for (int i = 7; i >= 0; i--) t[h++] = (byte) ((long) n >> (8 * i)); }
    if (masque) { byte[] k = new byte[4]; HASARD.nextBytes(k); System.arraycopy(k, 0, t, h, 4); h += 4; for (int i = 0; i < n; i++) t[h + i] = (byte) (d[i] ^ k[i & 3]); }
    else System.arraycopy(d, 0, t, h, n);
    s.write(t, 0, h + n); s.flush();
  }

  private static int octet(InputStream e) throws IOException { int v = e.read(); if (v < 0) throw new EOFException(); return v; }

  /** Ce qu'il faut répondre pendant la lecture : un « ping » attend son « pong ». */
  interface Pong { void repondre(byte[] d) throws IOException; }

  /** Le prochain message de texte, ou null quand l'autre côté raccroche. */
  static String lire(InputStream e, Pong p) throws IOException {
    ByteArrayOutputStream tout = new ByteArrayOutputStream();
    while (true) {
      int a = octet(e), b = octet(e), code = a & 15; boolean fin = (a & 0x80) != 0, masque = (b & 0x80) != 0; long n = b & 127;
      if (n == 126) n = (octet(e) << 8) | octet(e); else if (n == 127) { n = 0; for (int i = 0; i < 8; i++) n = (n << 8) | octet(e); }
      if (n < 0 || n > TAILLE || tout.size() + n > TAILLE) throw new IOException("message trop long");
      byte[] k = new byte[4]; if (masque) for (int i = 0; i < 4; i++) k[i] = (byte) octet(e);
      byte[] d = new byte[(int) n]; for (int l = 0; l < d.length; ) { int r = e.read(d, l, d.length - l); if (r < 0) throw new EOFException(); l += r; }
      if (masque) for (int i = 0; i < d.length; i++) d[i] ^= k[i & 3];
      if (code == 8) return null; if (code == 9) { p.repondre(d); continue; } if (code == 10) continue;
      tout.write(d, 0, d.length); if (fin) return new String(tout.toByteArray(), StandardCharsets.UTF_8);
    }
  }
}
