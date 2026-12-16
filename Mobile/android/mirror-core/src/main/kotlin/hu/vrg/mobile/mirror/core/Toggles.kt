package hu.vrg.mobile.mirror.core

// Tükör (WP M78): every function of the view is a toggle, and every toggle is one line here. The ⚙ sheet draws
// itself from ALL, the settings store reads and writes it, the control bar shows a control only when its toggle is
// on and applies to the camera in use. A new function = one ToggleDef here + its control in feature-mirror.

/** The two cameras, which are also the view's two modes. */
enum class Cam(val hu: String) {
    /** Tükör: the front camera, mirrored. */
    FRONT("Tükör"),
    /** Vizsgálat: the rear camera, for ceilings, boxes, behind things. */
    REAR("Vizsgálat"),
}

/** One switchable function. [id] is a settings key: never rename it. */
data class ToggleDef(
    val id: String,
    val hu: String,
    /** One sentence for the ⚙ sheet. */
    val hint: String,
    val default: Boolean,
    /** The cameras it means something for. */
    val cams: Set<Cam> = BOTH,
) {
    fun appliesTo(cam: Cam): Boolean = cam in cams

    companion object {
        val BOTH: Set<Cam> = setOf(Cam.FRONT, Cam.REAR)
    }
}

object MirrorToggles {
    val FLIP = ToggleDef("flip", "Tükrözés", "Az elülső kamera képe tükörképként, mint egy tükörben. Kikapcsolva úgy látod magad, ahogy mások.", true, setOf(Cam.FRONT))
    val GRID = ToggleDef("grid", "Rács", "3 × 3 rács és középkereszt a képen: dobozt vízszintezni, sorkapocsra célozni.", false)
    val ZOOM = ToggleDef("zoom", "Nagyítás", "Csippentés és az 1× / 2× / 4× gombok; kimerevített képen magát a képet nagyítja.", true)
    val TORCH = ToggleDef("torch", "Zseblámpa", "A vaku lámpája a kamerán keresztül; a nézet bezárásakor kikapcsol.", true, setOf(Cam.REAR))
    val FREEZE = ToggleDef("freeze", "Kimerevítés", "Koppintás a képre: megáll a kép, a telefon leengedhető, a kép nyugodtan elolvasható. Újabb koppintás: élő kép.", true)
    val FILL = ToggleDef("fill", "Kitöltő fény", "Fehér keret a kép körül, ami megvilágítja az arcot sötétben (a fényerő fokozással együtt a legjobb).", false, setOf(Cam.FRONT))
    val ROTATE = ToggleDef("rotate", "Kimerevített kép forgatása", "A kimerevített kép negyedfordulatonként követi a telefont, így fejjel lefelé vagy fej fölül leengedve is egyenesen látszik. (Az élő kép magától is egyenes.)", true)
    val TURN = ToggleDef("turn", "Kép forgatása / tükrözése", "A ⟳ (negyed fordulat) és ⇋ (tükrözés) gombok; az állás megmarad a következő megnyitásig.", true)
    val BOOST = ToggleDef("boost", "Fényerő fokozás", "A képernyő teljes fényerőn, amíg a nézet nyitva van.", false)
    val AWAKE = ToggleDef("awake", "Ébren tartás", "A képernyő nem sötétül el, amíg a nézet nyitva van.", true)
    val LOCK = ToggleDef("lock", "Érintészár", "A 🔒 gomb: zárva semmilyen érintés nem hat. Feloldás: a lakat nyomva tartása, két ujj nyomva tartása, vagy kétszer a hangerő gomb.", true)
    // the lock's volume-key unlock does not depend on this toggle: it is the fallback when the screen cannot be reached
    val VOLUME = ToggleDef("volume", "Hangerő gomb", "A hangerő gomb kimerevít / elenged. (Zárva a kétszeri megnyomás mindig felold, ettől függetlenül.)", true)

    /** In the ⚙ sheet's order. */
    val ALL: List<ToggleDef> = listOf(FLIP, FILL, TORCH, ZOOM, FREEZE, ROTATE, TURN, GRID, BOOST, AWAKE, LOCK, VOLUME)

    fun byId(id: String?): ToggleDef? = ALL.firstOrNull { it.id == id }

    /** The toggles the ⚙ sheet shows for a camera (the others mean nothing there). */
    fun forCam(cam: Cam): List<ToggleDef> = ALL.filter { it.appliesTo(cam) }
}
