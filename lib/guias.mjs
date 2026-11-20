// ============================================================
// lib/guias.mjs — Blog de guías de la tienda (/blog/<guia>/).
// Una página por grupo de productos, como glosario: qué es cada producto,
// para qué sirve, precio y link a su ficha, con links a los servicios de
// optimuscars.cl. Los productos se asignan solos a su guía (panel /admin).
// ============================================================

const M = 'https://optimuscars.cl';

/** Definiciones por tipo de producto: [patrón en el nombre, término, definición]. */
export const GLOSARIO = [
  [/calce perfecto|pisos? 5d/i, 'Pisos Calce Perfecto 5D', 'Alfombra de piso termoformada a la medida exacta de cada modelo, con bordes elevados (5D) que retienen agua, barro y arena y protegen la alfombra original. Se lava con agua y no se desplaza al pisar los pedales.'],
  [/cubre piso/i, 'Cubre piso', 'Cubre alfombra universal que protege el piso del vehículo del desgaste diario, la humedad y la suciedad.'],
  [/protector de cabina/i, 'Protector de cabina', 'Pieza que se instala en la tolva, contra la cabina de la camioneta, para evitar golpes, rayas y humedad al cargar.'],
  [/tapa plegable|trifold/i, 'Tapa plegable (trifold)', 'Cubierta rígida para la tolva que se pliega en tres secciones: protege la carga de la lluvia y del robo y se abre sin herramientas.'],
  [/tapa retractil/i, 'Tapa retráctil', 'Cubierta de tolva que se enrolla dentro de un cajón junto a la cabina; se abre y cierra deslizándola, como una cortina.'],
  [/lona maritima flash|cubre pick/i, 'Lona marítima / cubre pick-up', 'Cubierta flexible e impermeable que se tensa sobre la tolva para proteger la carga del agua, el polvo y las miradas.'],
  [/ganchos? de lona|punta de lona/i, 'Repuestos de lona', 'Ganchos y puntas para fijar o reemplazar los anclajes de la lona marítima en la tolva.'],
  [/cubre bordes/i, 'Cubre bordes', 'Perfiles que protegen los bordes superiores de la tolva de rayas y golpes al cargar y descargar.'],
  [/barra safari/i, 'Barra safari', 'Barra de tolva estilo safari, más alta y robusta, con soportes para focos o amarres; da un look 4x4 a la camioneta.'],
  [/barra antivuelco/i, 'Barra antivuelco', 'Estructura tubular que se instala sobre la tolva detrás de la cabina. Aporta estética 4x4 y sirve de soporte para focos y amarres de carga (es un accesorio, no una jaula antivuelco certificada).'],
  [/alzadores de barra/i, 'Alzadores de barra', 'Soportes que elevan la barra para ganar altura o espacio de carga.'],
  [/tercera luz de freno/i, 'Tercera luz de freno', 'Luz de freno adicional que se monta en la barra para que el frenado se vea mejor desde atrás.'],
  [/pisadera electrica/i, 'Pisadera eléctrica', 'Estribo que se despliega automáticamente al abrir la puerta y se retrae al cerrarla; facilita el acceso en camionetas altas.'],
  [/pisadera/i, 'Pisadera (estribo)', 'Estribo lateral que se instala bajo las puertas para subir y bajar con facilidad y proteger los zócalos de piedras y golpes.'],
  [/defensa/i, 'Defensa', 'Barra de protección delantera o trasera, de acero o poliuretano, que protege el parachoques de golpes menores y permite montar focos o huinche.'],
  [/parachoque/i, 'Parachoques', 'Pieza delantera o trasera de la carrocería que absorbe impactos; se reemplaza cuando está dañada o para cambiar la estética.'],
  [/mascara/i, 'Máscara frontal', 'Parrilla frontal de reemplazo que cambia la estética del frente del vehículo (por ejemplo, estilo Raptor).'],
  [/fanguera/i, 'Fangueras', 'Ensanches o guardabarros que cubren el contorno de las ruedas y evitan que el barro y las piedras dañen la carrocería.'],
  [/deflector/i, 'Deflector', 'Visera acrílica para el capó o las ventanas que desvía el viento, los insectos y la lluvia.'],
  [/bota ?agua/i, 'Bota agua', 'Protector que evita que el agua y el barro salpiquen hacia la carrocería y los vehículos de atrás.'],
  [/retrovisor/i, 'Retrovisor', 'Espejo de reemplazo o accesorio para mejorar la visión trasera o lateral.'],
  [/neblinero/i, 'Neblineros', 'Focos bajos de haz ancho que iluminan el camino con neblina o lluvia sin encandilar a otros conductores.'],
  [/led/i, 'Iluminación LED', 'Luces LED de alto rendimiento y bajo consumo que mejoran la visibilidad en ruta o fuera de camino y duran más que las halógenas.'],
  [/foco/i, 'Foco', 'Luz de reemplazo o adicional para el vehículo.'],
  [/radio con pantalla/i, 'Radio con pantalla', 'Radio multimedia con pantalla táctil, Bluetooth y USB; según el modelo permite conectar el celular y una cámara de retroceso.'],
  [/radio de un din/i, 'Radio de 1 DIN', 'Radio de formato estándar de una ranura (1 DIN) con Bluetooth, USB y radio FM en un equipo compacto.'],
  [/subwoofer/i, 'Subwoofer', 'Parlante especializado en bajos; los amplificados traen su propio amplificador y se instalan sin equipos adicionales.'],
  [/parlante/i, 'Parlantes', 'Altavoces de reemplazo para puertas o bandeja trasera que mejoran la claridad y potencia del sonido.'],
  [/amplificador/i, 'Amplificador', 'Equipo que aumenta la potencia de la señal de audio para alimentar parlantes y subwoofers.'],
  [/cabeceras? de pantalla/i, 'Cabeceras con pantalla', 'Apoyacabezas con pantalla integrada para el entretenimiento de los pasajeros de atrás.'],
  [/camara/i, 'Cámara de retroceso', 'Cámara que muestra en pantalla lo que hay detrás del vehículo para estacionar y retroceder con seguridad.'],
  [/sensores? de retroceso/i, 'Sensores de retroceso', 'Sensores en el parachoques trasero que avisan con un sonido la distancia a los obstáculos al retroceder.'],
  [/alarma/i, 'Alarma', 'Sistema que detecta aperturas o movimientos no autorizados y activa una sirena; se arma y desarma con control remoto.'],
  [/gps/i, 'GPS tracker', 'Localizador GPS que permite ver la ubicación del vehículo en tiempo real desde el celular y recibir alertas.'],
  [/chapa de seguridad|cilindro de seguridad/i, 'Chapa / cilindro de seguridad', 'Cerradura o cilindro de alta seguridad que reemplaza al original y dificulta la apertura forzada.'],
  [/grabado de patente/i, 'Grabado de patente', 'Grabado del número de patente en los vidrios del vehículo: disuade el robo y la reventa de piezas.'],
  [/inmovilizador/i, 'Inmovilizador', 'Dispositivo antirrobo que impide que el motor arranque si no se identifica al conductor.'],
  [/lamina de seguridad/i, 'Lámina de seguridad', 'Película transparente que se adhiere a los vidrios para que no se rompan en pedazos ante golpes o intentos de robo.'],
  [/llave/i, 'Llave con chip', 'Copia o programación de llaves con transponder (chip), que el vehículo debe reconocer para permitir el arranque.'],
  [/boton de encendido/i, 'Botón de encendido', 'Sistema de encendido por botón (start/stop) que reemplaza el arranque con llave.'],
  [/cierre centralizado/i, 'Cierre centralizado', 'Sistema que abre y cierra todas las puertas (o el portalón) al mismo tiempo desde el control o la llave.'],
  [/alza ?vidrio/i, 'Alzavidrios eléctrico', 'Mecanismo eléctrico que sube y baja los vidrios de las puertas con un botón.'],
  [/traba/i, 'Traba de seguridad', 'Accesorio de seguridad para el vehículo y sus ocupantes.'],
  [/cadena de nieve/i, 'Cadenas para nieve', 'Cadenas que se montan en los neumáticos para ganar tracción en nieve y hielo; se exigen en algunos pasos cordilleranos.'],
  [/cadena/i, 'Cadena de seguridad', 'Cadena de acero para asegurar la carga o un remolque.'],
  [/tiro de arrastre|brazo agricola/i, 'Tiro de arrastre', 'Enganche que se instala en el chasis trasero para remolcar carros, botes o casas rodantes.'],
  [/mano acople/i, 'Mano acople', 'Pieza de enganche (bola) que se monta en el tiro de arrastre para conectar el carro.'],
  [/rack de carga/i, 'Rack de carga', 'Estructura sobre la tolva o el techo para transportar carga larga, como escaleras o tablas.'],
  [/parrilla/i, 'Parrilla de techo', 'Canasto metálico que se instala sobre las barras de techo para llevar equipaje o carga.'],
  [/barra de techo/i, 'Barras de techo', 'Barras transversales sobre el techo que sirven de base para parrillas, cajas o porta bicicletas.'],
  [/caja porta equipaje/i, 'Caja porta equipaje', 'Cofre cerrado que se instala en el techo para llevar equipaje protegido de la lluvia.'],
  [/caja de herramienta/i, 'Caja de herramientas', 'Caja metálica con llave que se instala en la tolva para guardar herramientas.'],
  [/porta bici/i, 'Porta bicicletas', 'Soporte para transportar bicicletas en el techo, la tolva o el enganche.'],
  [/gancho/i, 'Ganchos de amarre', 'Puntos de anclaje para asegurar la carga con cuerdas o eslingas.'],
  [/minero/i, 'Equipamiento minero', 'Kit de elementos de seguridad que se exige para ingresar vehículos a faenas mineras.'],
  [/llanta/i, 'Llantas de aluminio', 'Llantas de aleación, más livianas que las de acero, que mejoran la estética y ayudan a disipar el calor de los frenos.'],
  [/neumatico/i, 'Neumáticos', 'Cubiertas de la rueda que se eligen según la medida, el uso (ciudad, mixto o todo terreno) y la carga.'],
  [/bateria/i, 'Batería', 'Acumulador de 12 V que entrega la energía para arrancar el motor y alimentar el sistema eléctrico.'],
  [/bocina/i, 'Bocina', 'Bocina eléctrica de reemplazo; las de doble corneta suenan más fuerte que la original.'],
  [/carga de aire/i, 'Carga de aire acondicionado', 'Recarga del gas refrigerante del aire acondicionado para que vuelva a enfriar.'],
  [/compresor/i, 'Compresor de aire acondicionado', 'Componente que comprime el gas refrigerante; si falla, el aire acondicionado no enfría.'],
  [/parabri|vidrio|luneta/i, 'Parabrisas y vidrios', 'Vidrio delantero, laterales, luneta (trasero) y aletas; se reemplazan cuando están trizados o rotos.'],
  [/plumilla/i, 'Plumillas', 'Escobillas limpiaparabrisas; se cambian cuando dejan rayas, saltan o hacen ruido.'],
];

const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
export const terminoDe = p => GLOSARIO.find(([re]) => re.test(norm(p.name))) || null;

/** Guías del blog, en orden: cada producto va a la PRIMERA guía que lo acepta (la última recibe el resto). */
export const GUIAS = [
  {
    slug: 'pisos-calce-perfecto-5d',
    titulo: 'Pisos Calce Perfecto 5D: qué son, modelos y precios',
    corto: 'Pisos Calce Perfecto 5D',
    descripcion: 'Qué son los pisos Calce Perfecto 5D, cómo protegen tu auto y todos los modelos 2026 disponibles con precio. Guía de Tienda Optimus Cars.',
    intro: [
      'Los pisos Calce Perfecto 5D son alfombras termoformadas hechas a la medida de cada modelo. A diferencia de una alfombra universal, cubren todo el piso con bordes elevados, así el agua, el barro o la arena no llegan a la alfombra original.',
      'Se fabrican para cada auto específico (5 o 7 asientos), no se mueven al pisar los pedales y se limpian con agua en minutos. Son la forma más simple de mantener el interior como nuevo y cuidar el valor de reventa.',
    ],
    acepta: p => p.categories.includes('pisos-calce-perfecto-5d') || /calce perfecto|cubre piso/i.test(p.name),
    links: [
      [`${M}/productos`, 'Alfombras 5D Ultra en optimuscars.cl'],
      [`${M}/limpieza-de-tapiz`, 'Limpieza de tapiz'],
      [`${M}/extraccion-de-humedad`, 'Extracción de humedad y secado de alfombra'],
      [`${M}/estetica-interior`, 'Estética interior'],
    ],
  },
  {
    slug: 'proteccion-de-tolva',
    titulo: 'Protección de tolva: protectores de cabina, tapas y lonas',
    corto: 'Protección de tolva',
    descripcion: 'Protectores de cabina, tapas plegables y retráctiles, lonas marítimas y cubre bordes para la tolva de tu camioneta: qué es cada uno y precios.',
    intro: [
      'La tolva es la parte de la camioneta que más sufre: golpes al cargar, rayas, sol y lluvia. Estos productos la protegen y, en el caso de las tapas, además mantienen la carga seca y fuera de la vista.',
      'Si usas la camioneta para trabajo, un protector de cabina evita daños contra la cabina; si llevas equipaje o herramientas, una tapa rígida o una lona marítima es la mejor opción.',
    ],
    acepta: p => ['protectores-de-cabina', 'cubre-pick-up', 'tapas-plegables', 'tapa-retractil'].some(c => p.categories.includes(c)) || /lona|cubre pick|cubre bordes/i.test(p.name),
    links: [
      [`${M}/wrapping`, 'Wrapping y vinilos protectores'],
      [`${M}/carroceria`, 'Carrocería'],
      [`${M}/servicio-a-domicilio`, 'Instalación a domicilio'],
    ],
  },
  {
    slug: 'barras-antivuelco-y-safari',
    titulo: 'Barras antivuelco y barras safari para camionetas',
    corto: 'Barras antivuelco y safari',
    descripcion: 'Barras antivuelco, barras safari, alzadores y tercera luz de freno para tu camioneta: diferencias, para qué sirven y precios.',
    intro: [
      'Las barras de tolva son el accesorio más reconocible de una camioneta 4x4. Además de la estética, sirven como punto de amarre para la carga y soporte para focos o una tercera luz de freno.',
      'Las barras antivuelco son tubulares y se instalan detrás de la cabina; las barras safari son más altas y robustas. Ambas son accesorios estéticos y de carga, no una jaula antivuelco certificada.',
    ],
    acepta: p => /barra antivuelco|barra safari|alzadores de barra|tercera luz de freno/i.test(p.name),
    links: [
      [`${M}/carroceria`, 'Carrocería'],
      [`${M}/paneles-led`, 'Instalación de luces LED'],
      [`${M}/servicio-a-domicilio`, 'Servicio a domicilio'],
    ],
  },
  {
    slug: 'pisaderas',
    titulo: 'Pisaderas (estribos) para camionetas: tipos y precios',
    corto: 'Pisaderas',
    descripcion: 'Pisaderas de tubo, planas de aluminio, bicolor, TRD, Raptor y eléctricas: qué es una pisadera, cuál elegir y precios en Tienda Optimus Cars.',
    intro: [
      'La pisadera o estribo es el escalón lateral que se instala bajo las puertas. Facilita subir y bajar de vehículos altos, sobre todo a niños y adultos mayores, y protege los zócalos de piedras y golpes.',
      'Hay pisaderas de tubo (redondo u ovalado), planas de aluminio, bicolor y eléctricas, que se despliegan solas al abrir la puerta. La elección depende del modelo de camioneta y del estilo que buscas.',
    ],
    acepta: p => /pisadera/i.test(p.name),
    links: [
      [`${M}/carroceria`, 'Carrocería'],
      [`${M}/detailing`, 'Detailing'],
      [`${M}/servicio-a-domicilio`, 'Instalación a domicilio'],
    ],
  },
  {
    slug: 'defensas-y-carroceria',
    titulo: 'Defensas, parachoques y accesorios de carrocería',
    corto: 'Defensas y carrocería',
    descripcion: 'Defensas de acero y poliuretano, parachoques, máscaras, fangueras y deflectores: qué es cada accesorio de carrocería y precios.',
    intro: [
      'Los accesorios de carrocería protegen el exterior del vehículo y cambian su estética. Las defensas resguardan el parachoques en ciudad y en caminos de tierra; las fangueras y bota aguas evitan que el barro dañe la pintura.',
      'También encontrarás parachoques de reemplazo, máscaras frontales y deflectores para capó y ventanas.',
    ],
    acepta: p => p.categories.includes('defensas') || /parachoque|mascara|fanguera|deflector|bota ?agua|retrovisor/i.test(p.name),
    links: [
      [`${M}/carroceria`, 'Carrocería'],
      [`${M}/desabolladura-y-pintura`, 'Desabolladura y pintura'],
      [`${M}/pulido-de-autos`, 'Pulido de autos'],
    ],
  },
  {
    slug: 'iluminacion-led',
    titulo: 'Iluminación LED y neblineros para tu vehículo',
    corto: 'Iluminación LED',
    descripcion: 'Barras LED, luces LED, luces Raptor, neblineros y focos: qué es cada tipo de iluminación para autos y camionetas, y precios.',
    intro: [
      'Una buena iluminación es seguridad: ves antes y te ven antes. La tecnología LED consume menos, ilumina más y dura más que las ampolletas halógenas.',
      'Las barras LED son ideales para caminos rurales y faenas; los neblineros, para neblina y lluvia; y las luces tipo Raptor, para darle personalidad al frontal.',
    ],
    acepta: p => p.categories.includes('iluminacion') || /led|neblinero|foco/i.test(p.name),
    links: [
      [`${M}/paneles-led`, 'Paneles LED'],
      [`${M}/pulido-de-focos`, 'Pulido de focos'],
    ],
  },
  {
    slug: 'audio-y-multimedia',
    titulo: 'Audio y multimedia: radios, parlantes y subwoofers',
    corto: 'Audio y multimedia',
    descripcion: 'Radios con pantalla, radios de 1 DIN, parlantes, subwoofers y amplificadores: qué es cada equipo de audio para auto y precios.',
    intro: [
      'Mejorar el audio cambia la experiencia de manejo. Una radio con pantalla suma Bluetooth, conexión al celular y cámara de retroceso; un buen par de parlantes y un subwoofer completan el sonido.',
      'Las radios de 1 DIN son la opción compacta para autos con espacio estándar; las de pantalla requieren un espacio doble o un marco adaptador.',
    ],
    acepta: p => p.categories[0] === 'sistemas-de-audio' || /subwoofer|parlante|radio|amplificador|cabecera/i.test(p.name),
    links: [
      [`${M}/estetica-interior`, 'Estética interior'],
      [`${M}/servicio-a-domicilio`, 'Servicio a domicilio'],
      [`${M}/contacto`, 'Cotiza la instalación'],
    ],
  },
  {
    slug: 'camaras-y-sensores',
    titulo: 'Cámaras y sensores de retroceso',
    corto: 'Cámaras y sensores',
    descripcion: 'Cámaras de retroceso y de espejo y sensores de estacionamiento: cómo funcionan y precios en Tienda Optimus Cars.',
    intro: [
      'Las cámaras y sensores de retroceso hacen más fácil y seguro estacionar, sobre todo en camionetas y SUV donde la visibilidad trasera es limitada.',
      'Los sensores avisan con un sonido la distancia a los obstáculos; la cámara muestra la imagen en la pantalla de la radio o en el espejo.',
    ],
    acepta: p => p.categories[0] === 'sistemas-video' || /camara|sensores? de retroceso/i.test(p.name),
    links: [
      [`${M}/mecanica-ligera`, 'Mecánica ligera'],
      [`${M}/servicio-a-domicilio`, 'Servicio a domicilio'],
    ],
  },
  {
    slug: 'seguridad-y-antirrobo',
    titulo: 'Seguridad y antirrobo: alarmas, GPS, chapas y más',
    corto: 'Seguridad y antirrobo',
    descripcion: 'Alarmas, GPS tracker, inmovilizadores, chapas de seguridad, grabado de patente y láminas de seguridad: qué es cada uno y precios.',
    intro: [
      'Proteger el vehículo contra el robo se hace por capas: disuadir (grabado de patente, lámina de seguridad), detectar (alarma), impedir que arranque (inmovilizador) y recuperarlo (GPS tracker).',
      'Combinar dos o tres de estas medidas reduce mucho el riesgo. Aquí encontrarás cada solución con su definición y precio.',
    ],
    acepta: p => p.categories[0] === 'sistemas-de-seguridad' || /alarma|gps|chapa|cilindro|grabado|inmovilizador|lamina|llave|boton de encendido|cierre centralizado|traba|alza ?vidrio|cadena de seguridad/i.test(p.name),
    links: [
      [`${M}/laminas-de-seguridad`, 'Láminas de seguridad'],
      [`${M}/polarizado`, 'Polarizado'],
      [`${M}/vidrios-y-parabrisas`, 'Vidrios y parabrisas'],
    ],
  },
  {
    slug: 'carga-y-remolque',
    titulo: 'Carga y remolque: tiros de arrastre, racks y parrillas',
    corto: 'Carga y remolque',
    descripcion: 'Tiros de arrastre, mano acople, racks de carga, parrillas, barras de techo, cajas y porta bicicletas: qué es cada uno y precios.',
    intro: [
      'Si usas tu vehículo para trabajo, viajes o deporte, estos accesorios multiplican su capacidad: remolcar un carro, llevar escaleras o tablas en un rack, o equipaje y bicicletas en el techo.',
      'Antes de elegir, revisa la capacidad de carga del vehículo y del accesorio, y que el tiro de arrastre sea compatible con tu modelo.',
    ],
    acepta: p => /tiro de arrastre|mano acople|brazo agricola|rack|parrilla|barra de techo|caja|porta bici|gancho|cadena de nieve|minero/i.test(p.name),
    links: [
      [`${M}/mecanica-ligera`, 'Mecánica ligera'],
      [`${M}/servicio-a-domicilio`, 'Servicio a domicilio'],
    ],
  },
  {
    slug: 'llantas-y-neumaticos',
    titulo: 'Llantas de aluminio y neumáticos',
    corto: 'Llantas y neumáticos',
    descripcion: 'Llantas de aleación de aluminio y neumáticos: diferencias, cómo elegir y precios en Tienda Optimus Cars.',
    intro: [
      'Las llantas y los neumáticos son lo único que toca el camino. Unas llantas de aluminio bajan el peso no suspendido y cambian por completo la estética; los neumáticos correctos dan agarre, frenado y comodidad.',
      'Elige según la medida que indica tu vehículo y el uso que le das: ciudad, mixto o todo terreno.',
    ],
    acepta: p => /llanta|neumatico/i.test(p.name),
    links: [
      [`${M}/pintura-de-llantas`, 'Pintura de llantas'],
      [`${M}/mecanica-ligera`, 'Mecánica ligera'],
    ],
  },
  {
    slug: 'mantencion-y-climatizacion',
    titulo: 'Mantención, aire acondicionado y vidrios',
    corto: 'Mantención y climatización',
    descripcion: 'Baterías, bocinas, plumillas, carga y compresores de aire acondicionado, parabrisas y vidrios: qué es cada producto o servicio y precios.',
    intro: [
      'Estos son los productos y servicios del día a día: lo que mantiene el vehículo funcionando bien y seguro, como la batería, las plumillas o el aire acondicionado.',
      'Muchos de ellos los realizamos en el taller de Optimus Cars en Santiago o a domicilio.',
    ],
    acepta: () => true,
    links: [
      [`${M}/aire-acondicionado`, 'Aire acondicionado'],
      [`${M}/cambio-de-parabrisas`, 'Cambio de parabrisas'],
      [`${M}/vidrios-y-parabrisas`, 'Vidrios y parabrisas'],
      [`${M}/mecanica-ligera`, 'Mecánica ligera'],
    ],
  },
];

/** Reparte los productos en sus guías (cada producto en una sola). */
export function repartir(products) {
  const grupos = new Map(GUIAS.map(g => [g.slug, []]));
  for (const p of products) {
    const g = GUIAS.find(x => x.acepta({ ...p, name: norm(p.name) }));
    grupos.get(g.slug).push(p);
  }
  return grupos;
}
export const guiaDe = (products, id) => {
  for (const [slug, ps] of repartir(products)) if (ps.some(p => p.id === id)) return GUIAS.find(g => g.slug === slug);
  return null;
};
