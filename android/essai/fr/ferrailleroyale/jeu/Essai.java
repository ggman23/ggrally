package fr.ferrailleroyale.jeu;

import java.io.BufferedReader;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;

/**
 * Pour les tests, sur un ordinateur : le relais du téléphone, piloté au clavier.
 *   java Essai salon <port> <code> <page.html> <qui en JSON>    chaque ligne lue est un message de l'hôte ; chaque ligne écrite, un message reçu
 *   java Essai visite <hôte> <port> <code>                      pareil, vu d'un téléphone invité
 */
final class Essai {
  private Essai() { }
  private static final java.io.PrintStream S = utf8();
  private static java.io.PrintStream utf8() { try { return new java.io.PrintStream(new java.io.FileOutputStream(java.io.FileDescriptor.out), true, "UTF-8"); } catch (java.io.UnsupportedEncodingException e) { return System.out; } }
  private static synchronized void ligne(int de, String t) { S.println(de + "|" + t); S.flush(); }
  public static void main(String[] a) throws IOException {
    BufferedReader e = new BufferedReader(new InputStreamReader(System.in, StandardCharsets.UTF_8));
    if ("salon".equals(a[0])) {
      Salon s = new Salon(() -> new FileInputStream(a[3]), a[2], a[4], null, Integer.parseInt(a[1])); System.out.println("port " + s.port()); int id = s.brancher(Essai::ligne);
      for (String l; (l = e.readLine()) != null; ) s.passer(id, l); s.fermer(); try { Thread.sleep(600); } catch (InterruptedException x) { /* fini */ }
    } else { Salon.Visite v = new Salon.Visite(a[1], Integer.parseInt(a[2]), a[3], Essai::ligne); for (String l; (l = e.readLine()) != null; ) v.passer(l); v.fermer(); }
  }
}
