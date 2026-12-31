// Everything that can be chosen, by section. Names are [English, Spanish].
//
// kind of each group:
//   pics    buttons with a picture of the part      chips   buttons with text
//   color   color picker with samples               range   slider
//   switch  yes or no                               text    short text
// when(b, c): only shown if it returns true
// also: other words for the search

const RIM_COLORS = {
  silver: [0xb9bdc1, 0.25, 0.9], white: [0xf4f4f2, 0.35, 0.05], black: [0x0d0e10, 0.3, 0.3], bronze: [0x8a5a2b, 0.35, 0.75],
  gold: [0xc99a35, 0.28, 0.9], gun: [0x4c5054, 0.32, 0.85], chrome: [0xf2f4f6, 0.05, 1], red: [0xc4161c, 0.35, 0.15],
  blue: [0x1c4fd6, 0.32, 0.4], neon: [0x9be22d, 0.4, 0.05], body: [0xffffff, 0.35, 0.2],
};

const STOCK = {
  color: "#c4161c", color2: "#ffffff", finish: "gloss", livery: "none", number: "86",
  hoodSkin: "body", roofSkin: "body", trunkSkin: "body", trunkPart: "full", kitSkin: "body", wingSkin: "body",
  roofWingSkin: "body", mirrorSkin: "body", handleSkin: "body",
  front: "stock", grille: "stock", grilleTrim: "stock", lip: "none", canards: false, tow: "none", oilcooler: false, skirts: "none", rear: "stock", diffuser: "none", fenders: "stock",
  hood: "stock", pins: false, roof: "stock", roofAdd: "none", louvers: false, quarter: "none", visors: false, mirrors: "stock", mirrorTint: "clear", mirrorVisor: false, doorStyle: "stock",
  tint: 0, banner: "", bannerColor: "#111111", wakaba: false, stickers: "none", plate: "13-954",
  wing: "none", roofWing: "none",
  rim: "stock", rimColor: "silver", rimSize: 0, dish: 0, offset: 0, tire: "sport", brakes: "stock", spinner: "none", lugs: "stock", lugColor: "#c4161c", caliper: "#3a3c3f", drop: 0, camber: 0, rake: 0,
  tip: "round", exits: "stock", flame: "none",
  filter: "box", turbo: "none", pipes: "steel", strut: false, engineColor: "#2b2d30", nitrous: false,
  headType: "stock", headColor: "#fff1d6", headTint: "clear", eyelids: "none", drl: "none", drlColor: "#ffffff", fogs: false, fogColor: "#ffd34d", tailStyle: "stock", tails: "stock",
  neon: "off", neonColor: "#8a2bff", cabin: "none",
  seats: "stock", fabric: "plain", hydro: false, extinguisher: "none", seatColor: "#3a3c40", beltColor: "#c4161c", steering: "stock", shifter: "stock", cage: "none", cageColor: "#c4161c", pods: false, charm: "none", audio: false,
};

const COLORS = {
  body: ["#c4161c", "#ff5a1f", "#f2b705", "#e8e337", "#2f9e44", "#0b5d3b", "#17a2a2", "#1d6fe0", "#0f2f8a", "#5a2ca0", "#d6336c", "#f1f1ee", "#a7abb0", "#4a4d52", "#0c0d0f", "#5b3a22"],
  extra: ["#ffffff", "#0c0d0f", "#c4161c", "#f2b705", "#1d6fe0", "#d6336c", "#2f9e44", "#ff5a1f", "#8a8f96", "#c99a35"],
  nuts: ["#c4161c", "#1d6fe0", "#c99a35", "#7a2bd6", "#17a2a2", "#d6336c", "#2f9e44", "#ff5a1f", "#0c0d0f", "#e8ebee"],
  light: ["#ffffff", "#fff1d6", "#ffd34d", "#9fd0ff", "#25c8ff", "#8a2bff", "#ff2f7e", "#ff3b30", "#39ff14", "#ff7a00"],
};

const FINISH_NAMES = [["gloss", "Gloss", "Brillante"], ["metallic", "Metallic", "Metálico"], ["pearl", "Pearl", "Perlado"], ["candy", "Candy", "Candy"], ["chameleon", "Chameleon", "Camaleón"], ["satin", "Satin", "Satinado"], ["matte", "Matte", "Mate"], ["chrome", "Chrome", "Cromado"]];
const SKINS = [["body", "Car color", "Color del auto"], ["carbon", "Carbon", "Carbono"], ["black", "Black", "Negro"], ["chrome", "Chrome", "Cromado"]];

const SECTIONS = [
  {
    id: "styles", name: ["Styles", "Estilos"], look: [38, 11, 7.6],
    icon: '<path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.5 6.6 19.500l1.200-6L3.300 9.300l6.100-.7z"/>',
    groups: [
      { kind: "presets", also: "save guardar preset favorites favoritos", name: ["My presets", "Mis estilos"] },
      { kind: "styles", name: ["Full builds", "Estilos completos"] },
    ],
  },
  {
    id: "paint", name: ["Paint", "Pintura"], look: [38, 11, 7.2],
    icon: '<path d="M4 4h13v5H4zM17 6h3v6h-8v3"/><path d="M10.500 15h3v6h-3z"/>',
    groups: [
      { key: "color", also: "pintura paint", kind: "color", name: ["Color", "Color"], from: "body" },
      { key: "finish", also: "paint", kind: "chips", name: ["Finish", "Acabado"], options: FINISH_NAMES },
      { key: "livery", also: "vinyl vinil stripes rayas", kind: "chips", name: ["Stripes and livery", "Franjas y diseños"], options: [["none", "None", "Ninguno"], ["racing", "Racing stripes", "Franjas racing"], ["offset", "Offset stripe", "Franja lateral"], ["rocker", "Lower stripe", "Franja baja"], ["hockey", "Hockey stick", "Palo de hockey"], ["bee", "Bumblebee tail", "Franja trasera"], ["twotone", "Two tone", "Dos tonos"], ["panda", "Panda", "Panda"], ["rally", "Rally", "Rally"], ["drift", "Drift team", "Equipo drift"], ["itasha", "Itasha (sakura)", "Itasha (sakura)"], ["touge", "Tofu delivery", "Reparto de tofu"], ["flames", "Flames", "Flamas"], ["checker", "Checkered", "Cuadros"]] },
      { key: "color2", kind: "color", name: ["Stripe color", "Color de las franjas"], from: "extra", when: (b) => b.livery !== "none" },
      { key: "number", kind: "text", name: ["Race number", "Número"], max: 3, when: (b) => b.livery === "rally" },
      { key: "hoodSkin", also: "capo bonnet", kind: "skin", name: ["Hood material", "Material del cofre"] },
      { key: "roofSkin", kind: "skin", name: ["Roof material", "Material del techo"], when: (b, c) => !c.open },
      { key: "trunkSkin", also: "maletero boot", kind: "skin", name: ["Trunk material", "Material de la cajuela"], look: [152, 30, 4.6, 0.75] },
      { key: "trunkPart", also: "maletero boot three quarters tres cuartos mitad", kind: "chips", name: ["How much of the trunk", "Cuánto de la cajuela"], look: [152, 30, 4.6, 0.75], when: (b) => b.trunkSkin !== "body", options: [["full", "Whole trunk", "Cajuela completa"], ["three", "3/4 trunk", "3/4 de cajuela"], ["half", "Half trunk", "Media cajuela"]] },
      { key: "kitSkin", kind: "skin", name: ["Body kit material", "Material del kit"] },
      { key: "mirrorSkin", kind: "skin", name: ["Mirror material", "Material de los espejos"], look: [52, 12, 3.4, 0.75], when: (b) => b.mirrors !== "none" },
      { key: "handleSkin", kind: "skin", name: ["Door handle material", "Material de las manijas"], look: [84, 10, 4.2, 0.65] },
    ],
  },
  {
    id: "body", name: ["Body kit", "Carrocería"], look: [42, 9, 6.6],
    icon: '<path d="M2 15l2-4 5-1 3-4h5l3 4 2 1v4h-3M7 15h9M2 15h1"/><circle cx="5.500" cy="16" r="2"/><circle cx="17.500" cy="16" r="2"/>',
    groups: [
      { key: "front", also: "parachoques fascia paragolpes", kind: "chips", name: ["Front bumper", "Defensa delantera"], look: [14, 6, 4.6], options: [["stock", "Stock", "Original"], ["sport", "Sport", "Sport"], ["aero", "Aero", "Aero"], ["drift", "Drift", "Drift"], ["race", "Race", "Carreras"]] },
      { key: "grille", kind: "chips", name: ["Grille", "Parrilla"], look: [10, 6, 3.8], options: [["stock", "Stock", "Original"], ["mesh", "Mesh", "Malla"], ["comb", "Honeycomb", "Panal"], ["slats", "Horizontal bars", "Barras horizontales"], ["bars", "Vertical bars", "Barras verticales"], ["bright", "Chrome mesh", "Malla cromada"], ["plain", "Smooth black", "Lisa negra"]] },
      { key: "grilleTrim", kind: "chips", name: ["Grille frame", "Marco de la parrilla"], look: [10, 6, 3.8], when: (b, c) => c.grille?.length > 0, options: [["stock", "Stock", "Original"], ["chrome", "Chrome", "Cromado"], ["red", "Red", "Rojo"], ["black", "Black", "Negro"]] },
      { key: "lip", also: "spoiler faldon", kind: "chips", name: ["Front lip", "Labio delantero"], look: [20, 5, 4.6], options: [["none", "None", "Ninguno"], ["lip", "Lip", "Labio"], ["splitter", "Splitter", "Splitter"], ["chin", "Chin spoiler", "Faldón delantero"], ["deppa", "Deppa (bosozoku)", "Deppa (bosozoku)"]] },
      { key: "canards", kind: "switch", name: ["Canards", "Canards"], look: [35, 7, 4.2] },
      { key: "skirts", also: "estribos", kind: "chips", name: ["Side skirts", "Faldones laterales"], look: [78, 6, 5.6], options: [["none", "None", "Ninguno"], ["street", "Street", "Street"], ["blade", "Blade", "Cuchilla"], ["aero", "Aero", "Aero"]] },
      { key: "rear", also: "parachoques fascia paragolpes", kind: "chips", name: ["Rear bumper", "Defensa trasera"], look: [196, 8, 4.8], options: [["stock", "Stock", "Original"], ["sport", "Sport", "Sport"], ["aero", "Aero", "Aero"], ["race", "Race", "Carreras"]] },
      { key: "diffuser", kind: "chips", name: ["Diffuser", "Difusor"], look: [200, 4, 4.6], options: [["none", "None", "Ninguno"], ["lip", "Rear lip", "Labio trasero"], ["fins", "Diffuser", "Difusor"], ["race", "Race diffuser", "Difusor racing"]] },
      { key: "fenders", also: "guardabarros wide body", kind: "chips", name: ["Fenders", "Salpicaderas"], look: [52, 9, 5.6], options: [["stock", "Stock", "Original"], ["wide", "Widebody", "Widebody"], ["bolt", "Bolt-on flares", "Overfenders"]] },
      { key: "hood", also: "capo bonnet toma scoop", kind: "chips", name: ["Hood and air intakes", "Cofre y entradas de aire"], look: [22, 30, 4.8], options: [["stock", "Stock", "Original"], ["flat", "Smooth", "Liso"], ["vents", "Vents", "Rejillas"], ["naca", "NACA ducts", "Ductos NACA"], ["louvers", "Louvers", "Persianas"], ["ram", "Ram air", "Toma central integrada"], ["slats", "Slatted scoop", "Toma con persianas"], ["sidevents", "Side vents", "Tomas laterales"], ["scoop", "Scoop", "Toma de aire"], ["twin", "Twin scoops", "Doble toma"], ["cowl", "Cowl", "Cowl"], ["shaker", "Shaker", "Shaker"], ["blower", "Blower", "Blower"]] },
      { key: "pins", kind: "switch", name: ["Hood pins", "Seguros del cofre"], look: [22, 30, 3.8] },
      { key: "roof", also: "sunroof", kind: "chips", name: ["Sunroof", "Quemacocos"], look: [40, 38, 5], when: (b, c) => !c.open, options: [["stock", "None", "Ninguno"], ["sunroof", "Sunroof", "Quemacocos"], ["pano", "Panoramic", "Panorámico"], ["ttop", "T-top", "T-top"]] },
      { key: "roof", also: "sunroof", kind: "chips", name: ["Roof", "Techo"], look: [70, 14, 6], when: (b, c) => c.open, options: [["stock", "Open", "Abierto"], ["soft", "Soft top", "Capota"], ["hard", "Hard top", "Techo duro"]] },
      { key: "roofAdd", kind: "chips", name: ["On the roof", "Sobre el techo"], look: [150, 22, 5.4], when: (b, c) => !c.open, options: [["none", "Nothing", "Nada"], ["fins", "Vortex generators", "Generadores de vórtice"], ["antenna", "Shark fin", "Aleta de tiburón"], ["scoop", "Roof scoop", "Toma de aire"], ["rack", "Rack and boards", "Canastilla y tablas"]] },
      { key: "louvers", kind: "switch", name: ["Rear window louvers", "Persianas traseras"], look: [160, 26, 5], when: (b, c) => !c.open },
      { key: "quarter", also: "window", kind: "chips", name: ["Window behind the door", "Ventana tras la puerta"], look: [108, 12, 3.8, 0.85], when: (b, c) => !!quarterOf(c), options: [["none", "Nothing", "Nada"], ["louvers", "Louvers", "Persianas"], ["scoop", "Scoop", "Toma de aire"]] },
      { key: "visors", kind: "switch", name: ["Window visors", "Botaguas"], look: [75, 9, 4.6], when: (b, c) => !c.open },
      { key: "mirrors", also: "retrovisores", kind: "pics", pic: "mirror", name: ["Mirrors", "Espejos"], look: [128, 14, 3.6, 0.75], options: [["stock", "Stock", "Original"], ["modern", "Modern", "Modernos"], ["square", "Square", "Rectangulares"], ["oval", "Oval", "Ovalados"], ["twin", "Twin arm", "De doble brazo"], ["racing", "Racing", "De carreras"], ["truck", "Chrome truck", "Cromados de brazo"], ["sport", "GT", "GT"], ["fender", "On the fenders", "En las salpicaderas"], ["none", "None", "Ninguno"]] },
      { key: "mirrorTint", kind: "chips", name: ["Mirror glass", "Luna de los espejos"], look: [150, 12, 3.4, 0.75], when: (b) => b.mirrors !== "none", options: [["clear", "Clear", "Clara"], ["blue", "Blue", "Azul"]] },
      { key: "mirrorVisor", kind: "switch", name: ["Mirror rain visors", "Viseras de espejo"], look: [140, 16, 3.4, 0.75], when: (b) => b.mirrors !== "none" },
      { key: "doorStyle", also: "lambo", kind: "chips", name: ["Doors open", "Puertas"], look: [60, 14, 7.2], when: (b, c) => !c.open, options: [["stock", "To the side", "Normales"], ["scissor", "Up (scissor)", "De tijera"], ["butterfly", "Butterfly", "De mariposa"], ["gull", "Gullwing", "Alas de gaviota"], ["suicide", "Suicide", "Suicidas"]], show: "doors" },
      { key: "doorStyle", also: "lambo", kind: "chips", name: ["Doors open", "Puertas"], look: [60, 14, 7.2], when: (b, c) => c.open, options: [["stock", "To the side", "Normales"], ["scissor", "Up (scissor)", "De tijera"], ["butterfly", "Butterfly", "De mariposa"], ["suicide", "Suicide", "Suicidas"]], show: "doors" },
      { key: "oilcooler", also: "intercooler", kind: "switch", name: ["Oil cooler", "Radiador de aceite"], look: [10, 5, 3.6] },
      { key: "tow", also: "hook", kind: "chips", name: ["Tow strap", "Gancho de arrastre"], options: [["none", "None", "Ninguno"], ["strap", "Strap", "Correa"], ["tsuri", "Tsurikawa ring", "Aro tsurikawa"], ["both", "Both", "Los dos"]] },
    ],
  },
  {
    id: "wings", name: ["Wings", "Alerones"], look: [152, 16, 5.4],
    icon: '<path d="M2 7c6-2.500 14-2.500 20 0l-1 3C15 8 9 8 3 10zM7 9.500V18M17 9.500V18M4 18h16"/>',
    groups: [
      { key: "wing", also: "spoiler aleron", kind: "pics", name: ["Trunk wing", "Alerón de cajuela"], pic: "wing", options: [["none", "None", "Ninguno"], ["lip", "Lip", "Tipo labio"], ["duck", "Ducktail", "Cola de pato"], ["whale", "Whale tail", "Cola de ballena"], ["pedestal", "Pedestal", "Pedestal"], ["hoop", "Tall hoop", "Arco alto"], ["gt", "GT wing", "Ala tipo GT"], ["swan", "Swan neck", "Cuello de cisne"], ["biplane", "Biplane", "Doble plano"], ["active", "Active", "Activo o retráctil"], ["drag", "Drag", "Drag"], ["gowing", "Go-wing", "Go-wing"]] },
      { key: "wingSkin", kind: "skin", name: ["Trunk wing material", "Material del alerón de cajuela"], when: (b) => b.wing !== "none" },
      { key: "roofWing", also: "spoiler aleron", kind: "chips", name: ["Roof wing", "Alerón de techo (capirote)"], look: [150, 24, 4.8, 0.9], when: (b, c) => !c.open, options: [["none", "None", "Ninguno"], ["window", "Short", "Corto"], ["visor", "Long, over the glass", "Largo, sobre el medallón"], ["raised", "Double", "Doble, elevado"], ["flying", "Flying, tail up", "Volado, cola levantada"]] },
      { key: "roofWingSkin", kind: "skin", name: ["Roof wing material", "Material del alerón de techo"], when: (b, c) => !c.open && b.roofWing !== "none" },
    ],
  },
  {
    id: "wheels", name: ["Wheels", "Rines"], look: [68, 5, 4.6],
    icon: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5.800"/><path d="M12 12V6.200M12 12l5.500-1.800M12 12l3.400 4.700M12 12l-3.400 4.700M12 12l-5.500-1.800"/>',
    groups: [
      { key: "rim", also: "wheels llantas ruedas", kind: "pics", name: ["Rims", "Rines"], pic: "rim", options: [["stock", "Stock", "Original"], ["six", "Six spoke", "Seis rayos"], ["twin", "Twin six", "Seis dobles"], ["ten", "Ten spoke", "Diez rayos"], ["meister", "Deep dish", "Plato hondo"], ["mesh", "Mesh", "Malla"], ["eight", "Eight spoke", "Ocho rayos"], ["star", "Star", "Estrella"], ["split", "Split five", "Cinco dobles"], ["multi", "Multi spoke", "Multirrayos"], ["fan", "Turbofan", "Turbofan"], ["fuchs", "Five petals", "Cinco pétalos"], ["torque", "Muscle five", "Muscle"], ["steel", "Steelie", "De acero"]] },
      { key: "rimColor", kind: "chips", name: ["Rim color", "Color del rin"], swatch: true, options: [["silver", "Silver", "Plata"], ["white", "White", "Blanco"], ["black", "Black", "Negro"], ["gun", "Gunmetal", "Grafito"], ["bronze", "Bronze", "Bronce"], ["gold", "Gold", "Dorado"], ["chrome", "Chrome", "Cromo"], ["red", "Red", "Rojo"], ["blue", "Blue", "Azul"], ["neon", "Lime", "Lima"], ["body", "Car color", "Color del auto"]] },
      { key: "spinner", also: "giratorios wheels", kind: "chips", name: ["Spinners", "Spinners"], look: "wheel", whirl: true, options: [["none", "None", "Ninguno"], ["blades", "Three blades", "Tres aspas"], ["star", "Star", "Estrella"], ["daggers", "Daggers", "Dagas"]] },
      { key: "lugs", kind: "chips", name: ["Lug nuts", "Tuercas"], look: "nuts", options: [["stock", "Stock", "Originales"], ["long", "Long, open", "Largas, abiertas"], ["spike", "Spikes", "Picos"]] },
      { key: "lugColor", kind: "color", name: ["Lug nut color", "Color de las tuercas"], from: "nuts", look: "nuts", when: (b) => b.lugs !== "stock" },
      { key: "rimSize", kind: "range", name: ["Size", "Tamaño"], min: 0, max: 4, step: 1, say: (v, c) => (c.rimInches ?? 16) + v + '"' },
      { key: "dish", kind: "range", name: ["Dish", "Profundidad"], min: 0, max: 4, step: 1 },
      { key: "offset", kind: "range", name: ["Width and offset", "Ancho y offset"], min: 0, max: 4, step: 1 },
      { key: "tire", also: "neumaticos wheels", kind: "chips", name: ["Tires", "Llantas"], options: [["sport", "Sport", "Deportivas"], ["semi", "Semi slick", "Semi slick"], ["stretch", "Stretched", "Estiradas"], ["letters", "White letters", "Letras blancas"], ["whitewall", "Whitewall", "Cara blanca"], ["redline", "Red line", "Línea roja"], ["drag", "Drag slicks", "Drag"], ["cross", "Off-road", "Todoterreno"]] },
      { key: "brakes", kind: "chips", name: ["Brakes", "Frenos"], look: "wheel", options: [["stock", "Stock", "Originales"], ["slotted", "Big, slotted", "Grandes, ranurados"], ["drilled", "Big, drilled", "Grandes, perforados"], ["ceramic", "Carbon ceramic", "Carbono-cerámica"]] },
      { key: "caliper", also: "frenos", kind: "color", name: ["Brake calipers", "Calipers"], from: "body" },
      { key: "drop", also: "suspension coilovers stance slammed", kind: "range", name: ["Lowering", "Bajar suspensión"], look: [80, 5, 6.4], min: -4, max: 9, step: 1, say: (v) => (v > 0 ? "−" : v < 0 ? "+" : "") + Math.abs(v) + " cm" },
      { key: "rake", kind: "range", name: ["Rake", "Inclinación"], look: [86, 4, 6.8], min: -3, max: 4, step: 1 },
      { key: "camber", also: "stance", kind: "range", name: ["Camber", "Camber"], look: [8, 5, 5], min: 0, max: 12, step: 1, say: (v) => (v ? "−" + v : 0) + "°" },
    ],
  },
  {
    id: "exhaust", name: ["Exhaust", "Escapes"], look: [198, 5, 3.9],
    icon: '<path d="M2 12h7M9 8h9v8H9z"/><ellipse cx="18" cy="12" rx="2.500" ry="4"/><path d="M5 9v6"/>',
    groups: [
      { key: "tip", also: "mofle muffler tubo", kind: "pics", name: ["Tip", "Salida"], pic: "tip", options: [["round", "Single round", "Sencilla redonda"], ["oval", "Oval", "Ovalada"], ["double", "Double round", "Doble redonda"], ["square", "Rectangular", "Rectangular"], ["slant", "Angled cut", "Corte inclinado"], ["blackout", "Black", "Negra"], ["titanium", "Burnt titanium", "Quemada (titanio)"], ["carbon", "Carbon fiber", "Fibra de carbono"], ["slash", "Slash cut", "Corte slash"], ["split", "Y (dual)", "En Y (doble salida)"], ["twinsquare", "Double square", "Doble cuadrada"], ["spiral", "Spiral", "Espiral"], ["cannon", "Cannon", "Cañón"]] },
      { key: "exits", also: "mofle muffler", kind: "chips", name: ["Where it exits", "Por dónde sale"], options: [["stock", "Stock", "Original"], ["right", "Right", "Derecha"], ["left", "Left", "Izquierda"], ["dual", "Both sides", "Ambos lados"], ["quad", "Quad", "Cuádruple"], ["center", "Center", "Centro"], ["side", "Side pipes", "Laterales"], ["bamboo", "Takeyari (bosozoku)", "Takeyari (bosozoku)"]] },
      { key: "flame", also: "fuego fire backfire", kind: "chips", name: ["Flames", "Llamas"], fire: true, look: [156, 9, 4.9, 0.36], options: [["none", "None", "Ninguna"], ["orange", "Orange", "Naranjas"], ["blue", "Blue", "Azules"], ["purple", "Purple", "Moradas"], ["green", "Green", "Verdes"]] },
    ],
  },
  {
    id: "engine", name: ["Engine", "Motor"], look: "engine",
    icon: '<path d="M7 8h8l2 3h2V9h2v8h-2v-2h-2l-2 3H9l-3-3H4v2H2v-7h2v2h2zM9 8V5M7 5h6"/>', show: "engine",
    groups: [
      { key: "filter", also: "intake admision", kind: "chips", name: ["Air filter", "Filtro de aire"], options: [["box", "Stock box", "Caja original"], ["cone", "Cone", "Cónico"], ["carbon", "Cold air, carbon", "Cold air, carbono"], ["mushroom", "Mushroom", "Tipo hongo"], ["twincone", "Two cones", "Doble cónico"], ["stacks", "Velocity stacks", "Trompetas"]] },
      { key: "turbo", also: "supercharger biturbo", kind: "chips", name: ["Turbo", "Turbo"], options: [["none", "None", "Ninguno"], ["single", "Turbo", "Turbo"], ["twin", "Twin turbo", "Biturbo"], ["big", "Big single", "Turbo grande"], ["super", "Supercharger", "Supercargador"]] },
      { key: "pipes", kind: "chips", name: ["Intercooler pipes", "Tubos del intercooler"], when: (b) => !["none", "super"].includes(b.turbo), options: [["steel", "Polished", "Pulidos"], ["titanium", "Titanium", "Titanio"]] },
      { key: "engineColor", kind: "color", name: ["Engine cover", "Tapa de punterías"], from: "body" },
      { key: "strut", kind: "switch", name: ["Strut bar", "Barra de torres"], when: (b, c) => c.engineAt !== "rear" },
      { key: "nitrous", also: "nos nitro", kind: "switch", name: ["Nitrous bottles", "Botellas de nitro"], show: "trunk", look: [165, 24, 4.8] },
    ],
  },
  {
    id: "lights", name: ["Lights", "Iluminación"], look: [16, 7, 5], show: "lights",
    icon: '<path d="M10 5c-5 0-8 3-8 7s3 7 8 7c3 0 3-14 0-14zM15 7l6-1.500M15 12h7M15 17l6 1.500"/>',
    groups: [
      { key: "headType", also: "headlamps luces xenon", kind: "chips", name: ["Headlights", "Faros"], options: [["stock", "Halogen", "Halógeno"], ["projector", "Projector", "Proyector"], ["angel", "Angel eyes", "Ojos de ángel"], ["led", "LED", "LED"]] },
      { key: "headColor", kind: "color", name: ["Light color", "Color de la luz"], from: "light" },
      { key: "headTint", kind: "chips", name: ["Headlight glass", "Mica del faro"], options: [["clear", "Clear", "Clara"], ["yellow", "Yellow", "Amarilla"], ["smoked", "Smoked", "Ahumada"]] },
      { key: "eyelids", kind: "chips", name: ["Eyelids", "Párpados"], look: [16, 7, 4], options: [["none", "None", "Ninguno"], ["soft", "Sleepy", "Dormidos"], ["angry", "Angry", "Enojados"]] },
      { key: "drl", also: "daytime", kind: "chips", name: ["LED strips", "Tiras LED"], options: [["none", "None", "Ninguna"], ["line", "Lower line", "Línea baja"], ["brow", "Eyebrow", "Ceja"], ["dots", "Dots", "Puntos"]] },
      { key: "drlColor", kind: "color", name: ["LED color", "Color LED"], from: "light", when: (b) => b.drl !== "none" || b.headType === "angel" },
      { key: "fogs", also: "neblineros niebla", kind: "switch", name: ["Fog lights", "Faros de niebla"], when: (b, c) => c.fog && b.front === "stock" },
      { key: "tailStyle", also: "taillights luces traseras", kind: "chips", name: ["Tail lights", "Calaveras"], look: [196, 9, 4.6], blink: true, options: [["stock", "Stock", "Originales"], ["round", "Round", "Redondas"], ["bar", "Full-width bar", "Barra completa"], ["led", "Sequential LED", "LED secuencial"]] },
      { key: "tails", kind: "chips", name: ["Tail light glass", "Mica de las calaveras"], look: [196, 9, 5], options: [["stock", "Stock", "Originales"], ["smoked", "Smoked", "Ahumadas"], ["clear", "Clear (Altezza)", "Claras (Altezza)"]] },
      { key: "neon", also: "neon luces", kind: "switch2", name: ["Underglow", "Neón inferior"], on: "on", off: "off", look: [50, 14, 7.2] },
      { key: "neonColor", kind: "color", name: ["Underglow color", "Color del neón"], from: "light", when: (b) => b.neon !== "off", look: [50, 14, 7.2] },
    ],
  },
  {
    id: "cabin", name: ["Interior", "Interior"], look: "cabin", show: "doors",
    icon: '<path d="M8 3c3 0 3 3 3 6l1 5h5c3 0 3 4 0 4h-7c-2 0-3-1-3.500-3L5 6c-.5-2 1-3 3-3zM9 18v3M17 18v3"/>',
    groups: [
      { key: "seats", also: "sillas recaro", kind: "chips", name: ["Seats", "Asientos"], options: [["stock", "Stock", "Originales"], ["bucket", "Buckets", "De cubo"], ["carbon", "Carbon buckets", "Cubo de carbono"], ["halo", "Race, halo", "Carreras, halo"]] },
      { key: "fabric", kind: "chips", name: ["Fabric", "Tela"], look: "seats", options: [["plain", "Plain", "Lisa"], ["fade", "Racing fade", "Degradado racing"], ["pepita", "Houndstooth", "Pata de gallo"], ["tartan", "Tartan", "Escocesa"], ["quilt", "Quilted", "Acolchada"], ["camo", "Camo", "Camuflaje"]] },
      { key: "seatColor", kind: "color", name: ["Fabric color", "Color de la tela"], from: "body" },
      { key: "beltColor", also: "belt cinturon", kind: "color", name: ["Harness", "Arnés"], from: "body", when: (b) => b.seats !== "stock" },
      { key: "steering", also: "timon", kind: "chips", name: ["Steering wheel", "Volante"], look: "dash", options: [["stock", "Stock", "Original"], ["race", "Race, suede", "Carreras, gamuza"], ["wood", "Wood", "Madera"]] },
      { key: "shifter", also: "shift lever", kind: "chips", name: ["Gear knob", "Palanca"], look: "dash", options: [["stock", "Stock", "Original"], ["weighted", "Titanium", "Titanio"], ["tall", "Tall, drift", "Alta, drift"], ["pistol", "Pistol grip", "Tipo pistola"]] },
      { key: "hydro", also: "drift", kind: "switch", name: ["Hydraulic handbrake", "Freno de mano hidráulico"], look: "console" },
      { key: "extinguisher", kind: "chips", name: ["Fire extinguisher", "Extintor"], look: "passenger", options: [["none", "None", "Ninguno"], ["red", "Red", "Rojo"], ["white", "White", "Blanco"], ["chrome", "Chrome", "Cromado"]] },
      { key: "pods", kind: "switch", name: ["Extra gauges", "Relojes extra"], look: "dash" },
      { key: "charm", kind: "chips", name: ["On the mirror", "En el retrovisor"], look: "dash", options: [["none", "Nothing", "Nada"], ["tree", "Pine tree", "Pinito"], ["dice", "Dice", "Dados"], ["daruma", "Daruma", "Daruma"]] },
      { key: "cage", also: "rollbar", kind: "chips", name: ["Roll cage", "Jaula"], options: [["none", "None", "Ninguna"], ["half", "Half", "Media"], ["full", "Full", "Completa"]] },
      { key: "cageColor", kind: "color", name: ["Cage color", "Color de la jaula"], from: "body", when: (b) => b.cage !== "none" },
      { key: "cabin", kind: "switch2", name: ["LED inside", "LED interior"], on: "#25c8ff", off: "none" },
      { key: "cabin", kind: "color", name: ["LED color", "Color LED"], from: "light", when: (b) => b.cabin !== "none" },
      { key: "audio", also: "speakers bocinas sonido bass", kind: "switch", name: ["Subwoofers", "Subwoofers"], show: "trunk", look: [165, 24, 4.8] },
    ],
  },
  {
    id: "details", name: ["Details", "Detalles"], look: [30, 14, 6],
    icon: '<path d="M3 7h18v10H3zM7 10.500v3M11 10.500v3M15 10.500h3v3h-3z"/>',
    groups: [
      { key: "tint", also: "glass vidrios", kind: "range", name: ["Window tint", "Polarizado"], look: [70, 10, 5.4], min: 0, max: 3, step: 1, say: (v) => ["0%", "35%", "20%", "5%"][v] },
      { key: "stickers", also: "decals", kind: "chips", name: ["Stickers", "Calcomanías"], look: [62, 9, 5.6], options: [["none", "None", "Ninguna"], ["sponsors", "On the sides", "En los costados"], ["windows", "On the windows", "En los vidrios"], ["bumper", "On the bumper", "En la defensa"], ["all", "Everywhere", "Por todos lados"]] },
      { key: "banner", kind: "text", name: ["Windshield banner", "Banner del parabrisas"], max: 22, look: [10, 16, 4.2] },
      { key: "bannerColor", kind: "color", name: ["Banner color", "Color del banner"], from: "extra", when: (b) => b.banner, look: [10, 16, 4.2] },
      { key: "plate", also: "license matricula", kind: "text", name: ["Plate", "Placa"], max: 8, look: [184, 8, 4] },
      { key: "wakaba", kind: "switch", name: ["Wakaba leaf", "Hoja wakaba"], look: [22, 24, 4] },
    ],
  },
];

// A car as it left the factory
const stockOf = (id) => ({ ...STOCK, color: CARS[id].color, turbo: CARS[id].turbo ?? "none", handleSkin: CARS[id].chromeHandles ? "chrome" : "body", ...CARS[id].stock, car: id });

// Complete builds, from the scenes of Japan and of the USA
const STYLES = [
  ["street", "Street", "Callejero", "Lowered, bronze six spokes, lip", "Bajo, rines bronce, labio", { finish: "metallic", lip: "lip", skirts: "street", diffuser: "lip", wing: "duck", rim: "six", rimColor: "bronze", rimSize: 2, lugs: "long", lugColor: "#1d6fe0", offset: 1, drop: 4, camber: 2, tip: "titanium", filter: "cone", turbo: "single", headType: "projector", tint: 1, visors: true, seats: "bucket", steering: "race" }],
  ["touge", "Touge", "Touge", "Mountain pass, light and simple", "De montaña, ligero y simple", { livery: "touge", color2: "#111111", color: "#f1f1ee", hoodSkin: "carbon", rim: "eight", rimColor: "black", rimSize: 0, dish: 2, drop: 3, camber: 1, tip: "slant", filter: "cone", fogs: true, fogColor: "#ffd34d", headTint: "yellow", eyelids: "soft", fabric: "pepita", seatColor: "#a7abb0", seats: "bucket", steering: "wood", strut: true, charm: "daruma", wakaba: true }],
  ["drift", "Drift", "Drift", "Angle, overfenders and tow strap", "Ángulo, overfenders y correa", { livery: "drift", front: "drift", lip: "chin", skirts: "aero", rear: "sport", diffuser: "fins", fenders: "bolt", hood: "vents", pins: true, wing: "gt", wingSkin: "carbon", rim: "meister", rimColor: "gold", rimSize: 2, dish: 3, offset: 3, drop: 6, camber: 6, tire: "stretch", tip: "cannon", exits: "right", turbo: "big", filter: "cone", tow: "both", oilcooler: false, seats: "bucket", steering: "race", shifter: "tall", cage: "half", pods: true, banner: "全開 LLELO", mirrors: "sport", stickers: "windows", eyelids: "angry", hydro: true, extinguisher: "red", fabric: "fade", seatColor: "#c4161c", lugs: "spike", lugColor: "#c4161c", brakes: "slotted", flame: "orange" }],
  ["attack", "Time attack", "Time attack", "All for the lap time", "Todo por el tiempo de vuelta", { finish: "gloss", livery: "rally", color2: "#c4161c", front: "race", lip: "splitter", canards: true, skirts: "blade", rear: "race", diffuser: "race", fenders: "wide", hood: "louvers", hoodSkin: "carbon", roofSkin: "carbon", kitSkin: "carbon", pins: true, wing: "swan", wingSkin: "carbon", mirrorSkin: "carbon", rim: "twin", rimColor: "white", rimSize: 2, offset: 3, tire: "semi", drop: 5, camber: 3, tip: "titanium", exits: "center", turbo: "big", filter: "carbon", pipes: "titanium", headType: "led", seats: "halo", steering: "race", cage: "full", mirrors: "racing", tow: "strap", strut: true, roofAdd: "fins", brakes: "drilled", stickers: "bumper", extinguisher: "red", lugs: "long", lugColor: "#c4161c", flame: "blue" }],
  ["vip", "VIP (bippu)", "VIP (bippu)", "Black, slammed, a lot of chrome", "Negro, al piso y con cromo", { color: "#0c0d0f", finish: "pearl", lip: "chin", skirts: "aero", diffuser: "lip", wing: "lip", roofWing: "window", rim: "multi", rimColor: "chrome", rimSize: 4, offset: 3, dish: 3, drop: 9, camber: 8, tire: "stretch", tip: "oval", exits: "dual", headType: "angel", tint: 3, fabric: "quilt", seatColor: "#d8cbb0", neon: "off", cabin: "#8a2bff", charm: "tree", tow: "tsuri" }],
  ["bosozoku", "Bosozoku", "Bosozoku", "Pipes to the sky", "Escapes al cielo", { finish: "candy", livery: "panda", color: "#5a2ca0", color2: "#f2b705", lip: "deppa", tailStyle: "round", fenders: "bolt", wing: "whale", rim: "eight", rimColor: "gold", dish: 4, offset: 4, rimSize: -1, drop: 7, camber: 3, tire: "stretch", exits: "bamboo", mirrors: "fender", hood: "scoop", oilcooler: true, tow: "tsuri", headTint: "yellow", banner: "暴走 夜露死苦", louvers: true, steering: "wood" }],
  ["itasha", "Itasha", "Itasha", "Covered in sakura", "Cubierto de sakura", { livery: "itasha", color: "#ffd3e2", color2: "#e8488a", finish: "pearl", front: "aero", lip: "lip", skirts: "aero", diffuser: "fins", wing: "pedestal", rim: "split", rimColor: "white", rimSize: 2, offset: 1, drop: 4, camber: 3, tip: "double", neon: "on", neonColor: "#ff2f7e", cabin: "#ff2f7e", drl: "line", drlColor: "#ff9cc4", headType: "angel", seats: "bucket", seatColor: "#e8488a", banner: "桜 SAKURA", bannerColor: "#e8488a" }],
  ["muscle", "Muscle", "Muscle", "Stripes, shaker and side pipes", "Franjas, shaker y escapes laterales", { livery: "racing", color2: "#0c0d0f", hood: "shaker", pins: true, wing: "gowing", wingSkin: "black", kitSkin: "black", rim: "torque", rimColor: "gun", dish: 2, tire: "letters", rake: 2, exits: "side", tip: "blackout", turbo: "super", filter: "stacks", engineColor: "#ff5a1f", shifter: "pistol", louvers: true, quarter: "louvers", tailStyle: "led", lip: "chin", charm: "dice" }],
  ["dragster", "Drag", "Drag", "Blower, slicks and nitrous", "Blower, slicks y nitro", { livery: "flames", color: "#0c0d0f", color2: "#ff5a1f", hood: "blower", turbo: "super", filter: "stacks", engineColor: "#c4161c", wing: "drag", tire: "drag", rim: "torque", rimColor: "chrome", rake: 4, offset: 3, exits: "side", tip: "slash", cage: "full", seats: "bucket", nitrous: true, lip: "chin", flame: "orange" }],
  ["show", "Tuner 2000", "Tuner 2000", "Neon, candy paint and subwoofers", "Neón, pintura candy y subwoofers", { finish: "chameleon", front: "aero", skirts: "aero", rear: "aero", hood: "twin", roof: "sunroof", wing: "biplane", wingSkin: "body", rim: "star", rimColor: "chrome", rimSize: 4, drop: 6, tip: "cannon", tails: "clear", headType: "angel", drl: "brow", drlColor: "#25c8ff", neon: "on", neonColor: "#39ff14", cabin: "#39ff14", audio: true, nitrous: true, doorStyle: "scissor", tailStyle: "bar", spinner: "blades", grille: "bright", stickers: "windows", tint: 2, livery: "hockey", color2: "#ffffff" }],
];
