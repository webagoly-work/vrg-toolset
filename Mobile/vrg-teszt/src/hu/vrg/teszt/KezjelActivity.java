package hu.vrg.teszt;

/**
 * The Kézjel teszter (camera hand gestures, WP M76) as its own launcher icon: the same app, served the same way, but
 * opening straight on kezjel/teszter.html in a task of its own, so the icon always lands on the tester.
 */
public class KezjelActivity extends MainActivity {
  @Override protected String startPage() { return "kezjel/teszter.html"; }
  @Override protected String pinId() { return "kezjel"; }
  @Override protected String pinLabel() { return "Kézjel"; }
  @Override protected int pinIcon() { return R.mipmap.ic_kezjel; }
}
