// Uso: node scripts/generar-lote2.mjs
// Agrega al final de data/calculadoras.json las 25 calculadoras del lote 2 (idempotente: omite slugs existentes).
// Los ejemplos se calculan con los motores reales de src/lib/engines.js para evitar errores de transcripción.
import { readFileSync, writeFileSync } from 'node:fs';
import { engines } from '../src/lib/engines.js';
import { format } from '../src/lib/format.js';

const RUTA = new URL('../data/calculadoras.json', import.meta.url);
const datos = JSON.parse(readFileSync(RUTA, 'utf8'));

const FIN = 'Finanzas e Inversiones';
const AR = 'Finanzas y Laboral Argentina';
const MX = 'Laboral y Finanzas México y España';
const HOGAR = 'Hogar, Construcción y Movilidad';
const SALUD = 'Salud, Deporte y Utilidad Diaria';

const num = (id, label, min, max, step, def, fmt, suffix) => ({ id, label, min, max, step, default: def, fmt, ...(suffix ? { suffix } : {}) });
const sel = (id, label, def, options) => ({
  id, label, min: Math.min(...options.map((o) => o[0])), max: Math.max(...options.map((o) => o[0])), step: 1e-6, default: def, fmt: 'int',
  options: options.map(([value, lab]) => ({ value, label: lab })),
});

const L = []; // definiciones; cada una recibe `r` (resultado con los valores por defecto) y `S(i)` (resumen formateado)

L.push({
  slug: 'calculadora-interes-simple-vs-compuesto', engine: 'interes-simple-vs-compuesto', categoria: FIN, appCategory: 'FinanceApplication',
  nombre: 'Calculadora de Interés Simple vs Compuesto',
  titulo: 'Interés Simple vs Compuesto | Comparativa con Gráfico y Tabla',
  descripcion: 'Compara cuánto rinde tu dinero con interés simple y con interés compuesto. Gráfico de ambas curvas y tabla año a año. Gratis y sin registro.',
  resumen: 'Compara el crecimiento de un capital con interés simple y con interés compuesto.',
  inputs: [
    num('capital', 'Capital inicial', 0, 1000000, 500, 10000, 'money'),
    num('tasa', 'Tasa de interés anual', 0, 100, 0.1, 10, 'pct'),
    num('anios', 'Plazo', 1, 50, 1, 20, 'int', 'años'),
    sel('frecuencia', 'Capitalización del interés compuesto', 12, [[1, 'Anual'], [2, 'Semestral'], [4, 'Trimestral'], [12, 'Mensual'], [365, 'Diaria']]),
  ],
  comoFunciona: [
    'En el interés simple los intereses se calculan siempre sobre el capital inicial: cada año ganás lo mismo y el crecimiento es una recta. En el interés compuesto los intereses se suman al capital y a su vez generan nuevos intereses, por lo que el crecimiento es exponencial.',
    'La calculadora aplica ambas fórmulas con la misma tasa nominal anual y el mismo plazo. En el compuesto podés elegir cuántas veces al año se capitaliza el interés (anual, mensual, diaria…): cuanto más frecuente, mayor es la tasa efectiva.',
    'La diferencia es chica en los primeros años y se vuelve enorme con plazos largos. El gráfico muestra cómo se separan las dos curvas y la tabla detalla, año por año, el monto de cada método y la ventaja del compuesto.',
  ],
  formula: { texto: 'Simple: M = C × (1 + i × t)\nCompuesto: M = C × (1 + i ÷ n)^(n × t)', variables: ['C = capital inicial', 'i = tasa nominal anual en decimal', 't = años; n = capitalizaciones por año'] },
  ejemplo: (r, S) => [`Con un capital de $ 10.000 al 10 % anual durante 20 años, el interés simple llega a ${S(1)}, mientras que el compuesto con capitalización mensual llega a ${S(2)}.`, `La ventaja del interés compuesto es de ${S(0)} y la tasa efectiva anual equivale a ${S(5)}.`],
  faq: [
    { q: '¿Cuál conviene, interés simple o compuesto?', a: 'Para quien invierte conviene el compuesto, porque los intereses se reinvierten. Para quien debe, el compuesto es más caro. Los préstamos y la mayoría de las inversiones usan capitalización compuesta; el simple se ve en algunos pagarés y depósitos cortos.' },
    { q: '¿Por qué la diferencia crece tanto con el tiempo?', a: 'Porque en el compuesto el capital sobre el que se calculan los intereses aumenta cada período, mientras que en el simple permanece fijo. El efecto se acumula y se nota sobre todo a partir de los 10 años.' },
    { q: '¿Los resultados incluyen inflación o impuestos?', a: 'No. Son proyecciones teóricas con una tasa constante y no descuentan inflación, comisiones ni impuestos. Sirven para comparar métodos, no como promesa de rendimiento.' },
  ],
  relacionadas: ['interes-compuesto', 'conversor-tna-a-tea', 'calculadora-ahorro-programado-meta', 'retorno-de-inversion-roi'],
});

L.push({
  slug: 'calculadora-amortizacion-anticipada-prestamo', engine: 'amortizacion-anticipada', categoria: FIN, appCategory: 'FinanceApplication',
  nombre: 'Calculadora de Amortización Anticipada de Préstamo',
  titulo: 'Amortización Anticipada de Préstamo | Ahorro en Intereses y Plazo',
  descripcion: 'Calcula cuánto ahorrás en intereses y cuántas cuotas te sacás de encima si hacés un pago anticipado a tu préstamo. Reducí plazo o cuota. Gratis.',
  resumen: 'Calcula el ahorro en intereses y la reducción de plazo o cuota al adelantar capital de un préstamo.',
  inputs: [
    num('saldo', 'Saldo pendiente del préstamo', 1000, 5000000, 1000, 100000, 'money'),
    num('tna', 'Tasa nominal anual (TNA)', 0, 100, 0.1, 12, 'pct'),
    num('cuotas', 'Cuotas restantes', 2, 360, 1, 120, 'int', 'cuotas'),
    num('pago', 'Pago anticipado de capital', 0, 5000000, 500, 20000, 'money'),
    sel('modo', 'Qué querés reducir', 1, [[1, 'Reducir el plazo (misma cuota)'], [2, 'Reducir la cuota (mismo plazo)']]),
  ],
  comoFunciona: [
    'En un préstamo de sistema francés la cuota es constante, pero al principio la mayor parte son intereses. Si adelantás capital, el saldo baja de inmediato y los intereses futuros se calculan sobre un monto menor.',
    'Podés usar el pago anticipado de dos formas: mantener la cuota y terminar de pagar antes (reduce el plazo, el mayor ahorro de intereses) o mantener el plazo y bajar la cuota (alivia el flujo mensual con menos ahorro).',
    'La calculadora simula mes a mes el préstamo original y el nuevo, y compara intereses totales, cuotas restantes y evolución del saldo en una tabla y un gráfico.',
  ],
  formula: { texto: 'Cuota = Saldo × i ÷ (1 − (1 + i)^−n)\nAhorro = Intereses originales − Intereses con pago anticipado', variables: ['i = TNA ÷ 12', 'n = cuotas restantes', 'Saldo nuevo = Saldo − Pago anticipado'] },
  ejemplo: (r, S) => [`Un saldo de $ 100.000 al 12 % de TNA con 120 cuotas tiene una cuota de ${S(1)}. Si adelantás $ 20.000 y mantenés la cuota, te quedan ${S(3)} cuotas.`, `El ahorro total en intereses es de ${S(0)}: pasás de ${S(5)} a ${S(6)} de intereses.`],
  faq: [
    { q: '¿Conviene reducir el plazo o la cuota?', a: 'Reducir el plazo ahorra más intereses porque seguís pagando la misma cuota sobre un saldo menor. Reducir la cuota conviene si necesitás aliviar el presupuesto mensual. Esta calculadora muestra ambos resultados.' },
    { q: '¿Hay comisiones por cancelación anticipada?', a: 'Muchos prestamistas cobran una comisión o un porcentaje sobre el capital adelantado. Esta calculadora no la incluye: restala del ahorro para obtener el beneficio real. Consultá las condiciones de tu contrato.' },
    { q: '¿Sirve para préstamos con tasa variable o ajustables por UVA?', a: 'Es una estimación para cuota constante y tasa fija. En préstamos ajustables el ahorro real cambia con la tasa o el índice, por lo que el resultado es solo orientativo.' },
  ],
  relacionadas: ['prestamo-sistema-frances', 'hipoteca-tipo-fijo-vs-variable', 'conversor-tna-a-tea', 'interes-compuesto'],
});

L.push({
  slug: 'simulador-dca-inversion-periodica', engine: 'simulador-dca', categoria: FIN, appCategory: 'FinanceApplication',
  nombre: 'Simulador DCA (Dollar Cost Averaging)',
  titulo: 'Simulador DCA: Inversión Periódica Mensual | Dollar Cost Averaging',
  descripcion: 'Simula una inversión periódica mensual (DCA) con precio cambiante y compárala con invertir todo el primer día. Gráfico, precio promedio y tabla.',
  resumen: 'Simula aportes mensuales (DCA) con un precio que sube y oscila y compáralo con una inversión única.',
  inputs: [
    num('aporte', 'Aporte mensual', 1, 50000, 10, 200, 'money'),
    num('anios', 'Plazo', 1, 40, 1, 10, 'int', 'años'),
    num('precio', 'Precio inicial del activo', 1, 100000, 0.5, 100, 'money'),
    num('crecimiento', 'Crecimiento anual esperado del precio', -50, 100, 0.5, 8, 'pct'),
    num('oscilacion', 'Oscilación del precio durante el año', 0, 60, 1, 20, 'pct'),
  ],
  comoFunciona: [
    'El DCA (Dollar Cost Averaging) consiste en invertir un monto fijo cada mes sin importar el precio. Cuando el precio baja comprás más unidades y cuando sube, menos, por lo que tu precio promedio de compra suaviza la volatilidad.',
    'El simulador modela el precio como una tendencia de crecimiento anual más una oscilación periódica durante el año. Compra una vez por mes al precio de ese momento y acumula unidades.',
    'Como referencia calcula qué habría pasado si hubieras invertido el total de los aportes el primer día. Con un activo que sube, la inversión única suele ganar; con alta oscilación o caídas, el DCA reduce el riesgo de entrar en un mal momento.',
  ],
  formula: { texto: 'Unidades = Σ (Aporte ÷ Precio del mes)\nPrecio promedio = Total invertido ÷ Unidades\nValor final = Unidades × Precio final', variables: ['Precio(t) = P0 × (1 + g)^(t/12) × (1 + oscilación × sen(2πt/12))', 'g = crecimiento anual esperado', 't = mes de la compra'] },
  ejemplo: (r, S) => [`Con aportes de $ 200 por mes durante 10 años, un activo que parte de $ 100 y crece 8 % anual con una oscilación del 20 %, invertís ${S(1)} en total y tu cartera vale ${S(0)}.`, `Tu precio promedio de compra es ${S(4)} frente a un precio final de ${S(5)}. Invertir todo el primer día habría dado ${S(6)}.`],
  faq: [
    { q: '¿El DCA siempre da mejor resultado?', a: 'No. Si el activo sube de forma sostenida, invertir todo al principio suele rendir más. El DCA no busca maximizar el retorno sino reducir el riesgo de elegir un mal momento y facilitar el hábito de invertir.' },
    { q: '¿Qué significa la oscilación del precio?', a: 'Es la amplitud con la que el precio se aleja de su tendencia a lo largo de cada año. A mayor oscilación, mayor la ventaja del DCA para bajar el precio promedio de compra.' },
    { q: '¿Es una proyección de rendimiento real?', a: 'No. Es un modelo simplificado con una tendencia constante y un ciclo regular. Los mercados reales son impredecibles; no es una recomendación de inversión ni incluye comisiones ni impuestos.' },
  ],
  relacionadas: ['interes-compuesto', 'calculadora-ahorro-programado-meta', 'retorno-de-inversion-roi', 'inflacion-acumulada'],
});

L.push({
  slug: 'calculadora-dividendos-yield-anual', engine: 'dividendos-yield', categoria: FIN, appCategory: 'FinanceApplication',
  nombre: 'Calculadora de Dividendos y Yield Anual',
  titulo: 'Calculadora de Dividendos y Yield Anual | Con Reinversión',
  descripcion: 'Calcula el yield por dividendos, el ingreso anual y mensual neto de retenciones y proyecta tu cartera con crecimiento y reinversión de dividendos.',
  resumen: 'Calcula el yield por dividendos, el ingreso neto y la proyección de la cartera con reinversión.',
  inputs: [
    num('acciones', 'Cantidad de acciones', 1, 1000000, 1, 100, 'int', 'acciones'),
    num('precio', 'Precio por acción', 0.5, 100000, 0.5, 50, 'money2'),
    num('dividendo', 'Dividendo anual por acción', 0, 10000, 0.05, 2, 'money2'),
    num('crecDiv', 'Crecimiento anual del dividendo', -20, 50, 0.5, 5, 'pct'),
    num('crecPrecio', 'Crecimiento anual del precio', -20, 50, 0.5, 4, 'pct'),
    num('retencion', 'Retención de impuestos sobre dividendos', 0, 50, 0.5, 15, 'pct'),
    num('anios', 'Plazo de proyección', 1, 40, 1, 10, 'int', 'años'),
    sel('reinvertir', 'Reinvertir los dividendos', 1, [[1, 'Sí, comprar más acciones'], [0, 'No, cobrarlos']]),
  ],
  comoFunciona: [
    'El yield por dividendos es el dividendo anual por acción dividido por su precio. Mide qué porcentaje del valor de la acción recibís cada año en efectivo, sin contar la variación del precio.',
    'La calculadora descuenta la retención de impuestos para obtener el dividendo neto y proyecta año a año cómo crecen el dividendo y el precio. Si elegís reinvertir, el dividendo neto se usa para comprar más acciones al precio de ese año.',
    'También informa el yield sobre costo, que compara el dividendo cobrado en el último año con lo que pagaste originalmente: es el indicador clásico de las empresas que aumentan su dividendo con los años.',
  ],
  formula: { texto: 'Yield = Dividendo anual ÷ Precio × 100\nDividendo neto = Acciones × Dividendo × (1 − Retención)\nAcciones nuevas = Dividendo neto ÷ Precio', variables: ['Dividendo(año n) = Dividendo × (1 + crecimiento)^(n−1)', 'Retención = % de impuestos sobre el dividendo', 'Yield sobre costo = Dividendo bruto ÷ Inversión inicial'] },
  ejemplo: (r, S) => [`Con 100 acciones a $ 50 que pagan $ 2 al año, el yield es de ${S(0)}. Cobrás ${S(1)} brutos y ${S(2)} netos el primer año, unos ${S(3)} por mes.`, `Al reinvertir durante 10 años terminás con ${S(5)} acciones, una cartera de ${S(6)} y un yield sobre costo del ${S(7)}.`],
  faq: [
    { q: '¿Un yield alto es siempre mejor?', a: 'No. Un yield muy alto puede indicar que el precio cayó por riesgos de la empresa o que el dividendo no es sostenible. Conviene mirar la historia de pagos y la generación de caja.' },
    { q: '¿Cuánto es la retención de impuestos sobre dividendos?', a: 'Depende del país, del tipo de cuenta y de los convenios vigentes. Por eso es un campo editable: ingresá la retención que te corresponde según tu situación.' },
    { q: '¿Garantiza que cobraré esos dividendos?', a: 'No. Las empresas pueden reducir o suspender dividendos. La proyección usa tasas de crecimiento constantes y es solo una estimación educativa, no asesoramiento financiero.' },
  ],
  relacionadas: ['retorno-de-inversion-roi', 'interes-compuesto', 'simulador-dca-inversion-periodica', 'calculadora-ahorro-programado-meta'],
});

L.push({
  slug: 'calculadora-punto-de-equilibrio-break-even', engine: 'punto-equilibrio', categoria: FIN, appCategory: 'FinanceApplication',
  nombre: 'Calculadora de Punto de Equilibrio (Break-Even)',
  titulo: 'Punto de Equilibrio (Break-Even) para Negocios | Gráfico',
  descripcion: 'Calcula el punto de equilibrio de tu negocio en unidades y en ventas, el margen de seguridad y las unidades para una utilidad objetivo, con gráfico.',
  resumen: 'Calcula cuántas unidades y ventas necesitás para cubrir costos y alcanzar una utilidad objetivo.',
  inputs: [
    num('costosFijos', 'Costos fijos del período', 0, 10000000, 100, 5000, 'money'),
    num('precio', 'Precio de venta por unidad', 0.01, 1000000, 0.5, 50, 'money2'),
    num('costoVariable', 'Costo variable por unidad', 0, 1000000, 0.5, 30, 'money2'),
    num('unidades', 'Unidades que esperás vender', 1, 1000000, 10, 400, 'int', 'unidades'),
    num('utilidadObjetivo', 'Utilidad objetivo', 0, 10000000, 100, 2000, 'money'),
  ],
  comoFunciona: [
    'El punto de equilibrio es el nivel de ventas en el que los ingresos igualan a los costos totales: ni ganás ni perdés. Se calcula dividiendo los costos fijos por el margen de contribución de cada unidad, que es el precio menos el costo variable.',
    'Por encima de ese punto cada unidad adicional aporta ganancia; por debajo, el negocio pierde. El margen de seguridad indica cuánto pueden caer tus ventas esperadas antes de entrar en pérdida.',
    'También podés calcular cuántas unidades necesitás vender para alcanzar una utilidad objetivo. El gráfico cruza la línea de ingresos con la de costos totales, y la intersección es el equilibrio.',
  ],
  formula: { texto: 'Punto de equilibrio = Costos fijos ÷ (Precio − Costo variable)\nMargen de seguridad = (Ventas esperadas − Equilibrio) ÷ Ventas esperadas', variables: ['Precio − Costo variable = margen de contribución unitario', 'Unidades objetivo = (Costos fijos + Utilidad objetivo) ÷ Margen unitario', 'Si el margen es cero o negativo no hay equilibrio posible'] },
  ejemplo: (r, S) => [`Con costos fijos de $ 5.000, un precio de $ 50 y un costo variable de $ 30, cada unidad aporta ${S(2)} y el punto de equilibrio es de ${S(0)} unidades, equivalentes a ${S(1)} en ventas.`, `Si esperás vender 400 unidades, tu resultado es de ${S(4)} con un margen de seguridad del ${S(5)}. Para ganar $ 2.000 necesitás ${S(6)} unidades.`],
  faq: [
    { q: '¿Qué son costos fijos y variables?', a: 'Los fijos no dependen del volumen (alquiler, sueldos, suscripciones). Los variables aumentan con cada unidad producida o vendida (materia prima, comisiones, packaging).' },
    { q: '¿Qué hago si mi precio es menor que el costo variable?', a: 'Entonces cada venta pierde dinero y no existe punto de equilibrio. Hay que subir el precio o bajar el costo variable. La calculadora lo muestra como no calculable.' },
    { q: '¿Sirve para servicios?', a: 'Sí: tomá como unidad una hora, un cliente o un contrato. Es un modelo simplificado con precio y costos constantes; en un negocio real conviene revisarlo cada período.' },
  ],
  relacionadas: ['retorno-de-inversion-roi', 'calculadora-porcentaje-descuento-e-iva', 'calculadora-cuota-autonomos-espana', 'calculadora-regla-de-tres-simple-y-compuesta'],
});

L.push({
  slug: 'simulador-recategorizacion-monotributo-argentina', engine: 'recategorizacion-monotributo', categoria: AR, appCategory: 'FinanceApplication',
  nombre: 'Simulador de Recategorización de Monotributo Argentina',
  titulo: 'Simulador de Recategorización de Monotributo Argentina | Escala',
  descripcion: 'Simula en qué categoría de Monotributo quedás según tu facturación de 12 meses, cuánto margen te queda y qué pasaría con tu proyección. Escala editable.',
  resumen: 'Simula tu categoría de Monotributo según la facturación de 12 meses y proyecta si vas a subir.',
  inputs: [
    num('facturacion', 'Facturación de los últimos 12 meses', 0, 300000000, 10000, 14000000, 'money'),
    sel('tipo', 'Tipo de actividad', 1, [[1, 'Servicios'], [2, 'Venta de bienes']]),
    sel('categoriaActual', 'Tu categoría actual', 1, [[1, 'A'], [2, 'B'], [3, 'C'], [4, 'D'], [5, 'E'], [6, 'F'], [7, 'G'], [8, 'H'], [9, 'I'], [10, 'J'], [11, 'K']]),
    num('topeK', 'Tope anual vigente de la categoría K', 1000000, 1000000000, 1000, 126610838.75, 'money2'),
    num('crecimiento', 'Crecimiento mensual de tu facturación', -10, 30, 0.1, 2, 'pct'),
    num('cuotaActual', 'Cuota mensual de tu categoría actual (opcional)', 0, 5000000, 100, 0, 'money'),
    num('cuotaNueva', 'Cuota mensual de la nueva categoría (opcional)', 0, 5000000, 100, 0, 'money'),
  ],
  comoFunciona: [
    'El Monotributo ubica a cada contribuyente en una categoría de la A a la K según sus ingresos brutos de los últimos 12 meses. Los servicios llegan hasta la categoría H y la venta de bienes hasta la K; si superás el tope, pasás al régimen general.',
    'La escala se actualiza periódicamente aplicando el mismo porcentaje a todas las categorías. Por eso la calculadora toma como parámetro editable el tope vigente de la categoría K y reescala las demás: actualizalo cuando ARCA publique una nueva escala.',
    'Además proyecta tu facturación de los próximos 12 meses con un crecimiento mensual, te dice si vas a cambiar de categoría y, si cargás las cuotas de ambas categorías, cuánto cambia tu pago anual.',
  ],
  formula: { texto: 'Categoría = primera con Tope ≥ Facturación de 12 meses\nTope(cat) = Tope base(cat) × Tope K vigente ÷ Tope K base\nProyección = Σ (Facturación ÷ 12) × (1 + g)^k, k = 1…12', variables: ['g = crecimiento mensual de la facturación', 'Servicios: categorías A a H; Bienes: A a K', 'Diferencia anual = (Cuota nueva − Cuota actual) × 12'] },
  ejemplo: (r, S) => [`Con una facturación de $ 14.000.000 como prestador de servicios y un tope K de $ 126.610.838,75, te corresponde la ${S(0)}. ${S(1)}.`, `El tope de esa categoría es ${S(2)}, así que te quedan ${S(3)} de margen. Con un crecimiento mensual del 2 % proyectás ${S(4)} en 12 meses (${S(5)}).`],
  faq: [
    { q: '¿Con qué frecuencia se recategoriza?', a: 'La recategorización es semestral y se evalúa con los ingresos de los últimos 12 meses. Además de los ingresos, también influyen la superficie afectada, la energía consumida y los alquileres devengados, que esta calculadora no considera.' },
    { q: '¿Los valores de la escala están actualizados?', a: 'Los topes se calculan reescalando la escala de referencia con el tope de la categoría K que cargues. Los montos oficiales los publica ARCA y se actualizan periódicamente: verificá siempre la escala vigente en arca.gob.ar antes de decidir.' },
    { q: '¿Qué pasa si supero el tope de mi categoría?', a: 'Debés pasar a la categoría que corresponda a tus ingresos y, si superás el máximo (H para servicios, K para bienes), salir del Monotributo hacia el régimen general. Es una estimación orientativa, no asesoramiento fiscal: consultá con un contador.' },
  ],
  relacionadas: ['calculadora-impuesto-ganancias-cuarta-categoria', 'calculadora-aguinaldo-sac-argentina', 'calculadora-cuota-autonomos-espana', 'inflacion-acumulada'],
});

L.push({
  slug: 'calculadora-cuotas-sin-interes-vs-contado-argentina', engine: 'cuotas-vs-contado', categoria: AR, appCategory: 'FinanceApplication',
  nombre: 'Calculadora de Cuotas sin Interés vs Pago al Contado con Inflación',
  titulo: 'Cuotas sin Interés vs Contado con Inflación | Argentina',
  descripcion: 'Descubrí si te conviene pagar en cuotas sin interés o al contado con descuento teniendo en cuenta la inflación o el rendimiento de tu dinero.',
  resumen: 'Compara cuotas sin interés contra pago de contado con descuento, descontando la inflación mensual.',
  inputs: [
    num('precio', 'Precio de lista', 1000, 100000000, 1000, 300000, 'money'),
    num('cuotas', 'Cantidad de cuotas sin interés', 1, 60, 1, 12, 'int', 'cuotas'),
    num('descuento', 'Descuento por pagar de contado', 0, 60, 0.5, 10, 'pct'),
    num('tasaMensual', 'Inflación mensual (o rendimiento mensual de tu dinero)', 0, 30, 0.1, 3, 'pct'),
    sel('primerPago', 'Cuándo pagás la primera cuota', 1, [[0, 'En el momento de la compra'], [1, 'Al mes siguiente (resumen de tarjeta)']]),
  ],
  comoFunciona: [
    'Con inflación, pagar $ 100 dentro de seis meses cuesta menos que pagar $ 100 hoy. Por eso las cuotas sin interés tienen un costo real menor al precio de lista: cada cuota se licúa por el aumento de precios o por lo que podrías ganar invirtiendo ese dinero.',
    'La calculadora lleva cada cuota a valor presente, dividiéndola por (1 + tasa mensual) elevado al mes en que se paga, y suma todo. Ese total es el costo real del pago en cuotas.',
    'Lo compara con el precio de contado: si el costo real de las cuotas es menor, conviene financiar; si es mayor, conviene pagar de contado. También te muestra el descuento de contado que hace que ambas opciones sean equivalentes.',
  ],
  formula: { texto: 'Valor presente = Σ [ (Precio ÷ n) ÷ (1 + t)^(k + p) ]\nPrecio de contado = Precio × (1 − Descuento)', variables: ['n = cantidad de cuotas; k = 0…n−1', 't = inflación o rendimiento mensual', 'p = 0 si la primera cuota es en el momento, 1 si es al mes siguiente'] },
  ejemplo: (r, S) => [`Un producto de $ 300.000 en 12 cuotas sin interés con una inflación mensual del 3 % tiene un costo real de ${S(1)}, frente a ${S(2)} de contado con 10 % de descuento.`, `Resultado: ${S(0)}, con una ventaja de ${S(3)}. El descuento de contado que lo igualaría es del ${S(4)}.`],
  faq: [
    { q: '¿Qué tasa debo poner?', a: 'La inflación mensual esperada o, si es mayor, lo que rinde tu dinero invertido (plazo fijo, billetera, dólar). Es lo que podrías ganar o lo que perderías por esperar para pagar.' },
    { q: '¿Y si el comercio sube el precio de lista en cuotas?', a: 'Cargá el precio de lista como el valor total de las cuotas y el contado con su descuento. Si el precio financiado es mayor al de contado sin descuento, ya no son cuotas "sin interés" reales.' },
    { q: '¿Es una recomendación de compra?', a: 'No. Es una estimación que supone una tasa mensual constante, sin considerar costos de la tarjeta, promociones ni riesgos. Sirve para entender el orden de magnitud de la decisión.' },
  ],
  relacionadas: ['inflacion-acumulada', 'plazo-fijo-vs-dolar', 'calculadora-porcentaje-descuento-e-iva', 'simulador-plazo-fijo-uva'],
});

L.push({
  slug: 'calculadora-vacaciones-proporcionales-argentina', engine: 'vacaciones-proporcionales', categoria: AR, appCategory: 'FinanceApplication',
  nombre: 'Calculadora de Vacaciones Proporcionales Argentina (LCT)',
  titulo: 'Vacaciones Proporcionales Argentina | Cálculo según LCT',
  descripcion: 'Calculá los días y el importe de tus vacaciones proporcionales en Argentina según antigüedad y días trabajados, con la Ley de Contrato de Trabajo.',
  resumen: 'Calcula los días de vacaciones que te corresponden y su importe según la LCT argentina.',
  inputs: [
    num('sueldo', 'Sueldo bruto mensual', 0, 50000000, 10000, 1200000, 'money'),
    num('antiguedad', 'Antigüedad al 31 de diciembre', 0, 50, 0.5, 4, 'num', 'años'),
    num('diasTrabajados', 'Días trabajados en el año', 0, 365, 1, 200, 'int', 'días'),
    num('gozados', 'Días de vacaciones ya gozados', 0, 35, 0.5, 0, 'num', 'días'),
    sel('modo', 'Situación', 1, [[1, 'Egreso: liquidación final (art. 156)'], [2, 'Goce durante el año (art. 151)']]),
  ],
  comoFunciona: [
    'La Ley de Contrato de Trabajo fija los días de vacaciones según la antigüedad: 14 días corridos hasta 5 años, 21 hasta 10, 28 hasta 20 y 35 si supera los 20 años (art. 150).',
    'Si el vínculo termina, las vacaciones del año se pagan en proporción al tiempo trabajado (art. 156). Para gozarlas durante el año, se exige haber trabajado al menos la mitad de los días del año; si no, corresponde 1 día cada 20 trabajados (art. 151).',
    'Cada día se paga a razón de sueldo ÷ 25 (art. 155). La calculadora descuenta los días ya gozados, calcula el importe pendiente y el SAC que se devenga sobre ese concepto.',
  ],
  formula: { texto: 'Días (egreso) = Días del año completo × Días trabajados ÷ 365\nImporte = Días pendientes × (Sueldo ÷ 25)\nSAC sobre vacaciones = Importe ÷ 12', variables: ['Días del año completo: 14 / 21 / 28 / 35 según antigüedad', 'Días pendientes = Días que corresponden − Días gozados', 'Sueldo = remuneración mensual normal y habitual'] },
  ejemplo: (r, S) => [`Con una antigüedad de 4 años, un sueldo de $ 1.200.000 y 200 días trabajados en el año, un egreso te da ${S(1)} días proporcionales sobre 14 de un año completo.`, `Cada día vale ${S(3)}, por lo que las vacaciones a liquidar son ${S(0)} y, con el SAC, ${S(6)}.`],
  faq: [
    { q: '¿Por qué se divide el sueldo por 25 y no por 30?', a: 'Porque el art. 155 de la LCT establece que el valor del día de vacaciones se obtiene dividiendo el sueldo mensual por 25 para trabajadores mensualizados. Por eso el día de vacaciones vale más que el día de trabajo.' },
    { q: '¿Los días son corridos o hábiles?', a: 'Los días de vacaciones de la LCT son corridos. Para el requisito de trabajar la mitad del año, la norma habla de días hábiles; esta calculadora lo aproxima con días corridos, por lo que es una estimación.' },
    { q: '¿Incluye sueldos variables o convenios especiales?', a: 'No. Si cobrás comisiones, horas extra habituales o tenés un convenio con más días, el importe cambia. Es una estimación orientativa y no reemplaza la liquidación de un contador o abogado laboralista.' },
  ],
  relacionadas: ['calculadora-aguinaldo-sac-argentina', 'calculadora-liquidacion-final-despido-argentina', 'calculadora-indemnizacion-despido-art-245-tope-argentina', 'calculadora-horas-trabajadas-horas-extra'],
});

L.push({
  slug: 'calculadora-indemnizacion-despido-art-245-tope-argentina', engine: 'indemnizacion-art-245', categoria: AR, appCategory: 'FinanceApplication',
  nombre: 'Calculadora de Indemnización por Despido sin Causa Art. 245 con Tope',
  titulo: 'Indemnización por Despido Art. 245 con Tope | Argentina',
  descripcion: 'Calculá la indemnización por antigüedad del art. 245 LCT aplicando el tope del convenio y el piso del 67 %. Parámetros editables. Estimación orientativa.',
  resumen: 'Calcula la indemnización del art. 245 LCT con tope de convenio y piso editables.',
  inputs: [
    num('mejorSueldo', 'Mejor remuneración mensual normal y habitual', 0, 100000000, 10000, 2500000, 'money'),
    num('anios', 'Años de antigüedad', 0, 45, 1, 6, 'int', 'años'),
    num('meses', 'Meses adicionales', 0, 11, 1, 5, 'int', 'meses'),
    num('promedioConvenio', 'Promedio de remuneraciones del convenio', 0, 50000000, 10000, 600000, 'money'),
    num('multiplicador', 'Multiplicador del tope', 1, 5, 0.5, 3, 'num', 'veces'),
    sel('aplicarTope', 'Aplicar tope de convenio', 1, [[1, 'Sí'], [0, 'No']]),
    num('pisoPct', 'Piso de la base (% de la mejor remuneración)', 0, 100, 1, 67, 'pct'),
  ],
  comoFunciona: [
    'El art. 245 de la LCT fija la indemnización por despido sin causa en una remuneración mensual por cada año de servicio o fracción mayor a tres meses. La base es la mejor remuneración mensual normal y habitual del último año.',
    'La ley limita esa base a tres veces el promedio de las remuneraciones del convenio colectivo aplicable. Una jurisprudencia muy citada (Vizzoti) considera confiscatorio que el tope reduzca la base por debajo del 67 % de la mejor remuneración, por eso incluimos un piso editable.',
    'La calculadora te deja cargar el promedio de convenio, el multiplicador y el piso, aplicar o no el tope y comparar el resultado con el cálculo sin tope. No incluye preaviso, integración ni vacaciones: para eso usá la liquidación final.',
  ],
  formula: { texto: 'Tope = Promedio del convenio × Multiplicador\nBase = máx( mín(Mejor sueldo; Tope); Piso × Mejor sueldo )\nIndemnización = Base × Años computables', variables: ['Años computables = años + 1 si la fracción supera 3 meses (mínimo 1)', 'Piso = % de la mejor remuneración (67 % por defecto)', 'Promedio del convenio: dato oficial que debés cargar'] },
  ejemplo: (r, S) => [`Con una mejor remuneración de $ 2.500.000, 6 años y 5 meses de antigüedad (${S(3)} años computables) y un promedio de convenio de $ 600.000, el tope es de ${S(2)}.`, `La base aplicada es ${S(1)} (${S(4)} de la mejor remuneración) y la indemnización llega a ${S(0)}, ${S(5)} menos que sin tope.`],
  faq: [
    { q: '¿De dónde saco el promedio de remuneraciones del convenio?', a: 'Lo publica el Ministerio de Capital Humano para cada convenio colectivo y se actualiza periódicamente. Es el dato oficial que debés cargar; por eso es un campo editable y no un valor fijo.' },
    { q: '¿Rige el tope hoy?', a: 'El tope está previsto en el art. 245, pero su aplicación fue limitada por la jurisprudencia y puede verse afectada por reformas laborales o medidas judiciales recientes. Verificá la normativa vigente: esta calculadora es solo orientativa.' },
    { q: '¿Qué otros conceptos se suman al despedir sin causa?', a: 'Preaviso omitido, integración del mes de despido, vacaciones y SAC proporcionales, entre otros. Esta herramienta calcula solo el rubro del art. 245; usá la calculadora de liquidación final para el resto. No constituye asesoramiento legal.' },
  ],
  relacionadas: ['calculadora-liquidacion-final-despido-argentina', 'calculadora-vacaciones-proporcionales-argentina', 'calculadora-aguinaldo-sac-argentina', 'calculadora-impuesto-ganancias-cuarta-categoria'],
});

L.push({
  slug: 'calculadora-dolar-tarjeta-percepciones-argentina', engine: 'dolar-tarjeta', categoria: AR, appCategory: 'FinanceApplication',
  nombre: 'Calculadora de Dólar Tarjeta y Percepciones Argentina',
  titulo: 'Dólar Tarjeta y Percepciones Argentina | Cuánto Pagás de Verdad',
  descripcion: 'Calculá cuánto pagás en pesos por un consumo en dólares con tarjeta, con IVA, percepción de Ganancias y otros impuestos. Alícuotas editables.',
  resumen: 'Calcula el costo en pesos de un consumo en dólares con tarjeta, con impuestos y percepciones editables.',
  inputs: [
    num('usd', 'Consumo en dólares', 1, 1000000, 1, 100, 'usd', 'US$'),
    num('cotizacion', 'Cotización oficial de referencia ($ por US$)', 1, 100000, 1, 1450, 'money'),
    num('iva', 'IVA sobre servicios digitales del exterior (0 si no aplica)', 0, 50, 0.5, 21, 'pct'),
    num('percGanancias', 'Percepción a cuenta de Ganancias / Bienes Personales', 0, 100, 0.5, 30, 'pct'),
    num('otros', 'Otros impuestos o percepciones', 0, 50, 0.5, 0, 'pct'),
  ],
  comoFunciona: [
    'Cuando pagás con tarjeta un consumo en dólares, el resumen en pesos se calcula con la cotización oficial del banco más impuestos y percepciones. La suma de esos recargos define tu "dólar tarjeta" efectivo.',
    'Los recargos habituales son el IVA sobre servicios digitales contratados en el exterior y una percepción a cuenta de Ganancias o Bienes Personales sobre consumos en moneda extranjera. Las alícuotas cambian por normativa, por eso aquí son campos editables.',
    'La calculadora arma el desglose, te dice el dólar efectivo que terminás pagando y cuánto de lo abonado es una percepción potencialmente recuperable al presentar tus declaraciones, según tu situación impositiva.',
  ],
  formula: { texto: 'Total = Consumo × Cotización × (1 + IVA + Percepción + Otros)\nDólar efectivo = Total ÷ Consumo en US$', variables: ['IVA aplica a servicios digitales del exterior', 'Percepción: anticipo de Ganancias o Bienes Personales', 'Alícuotas expresadas como % sobre el consumo en pesos'] },
  ejemplo: (r, S) => [`Un consumo de US$ 100 con una cotización de $ 1.450, IVA del 21 % y percepción del 30 % cuesta ${S(0)} en pesos.`, `Eso equivale a un dólar efectivo de ${S(1)}, un recargo del ${S(2)}. De ese total, ${S(4)} es una percepción potencialmente recuperable.`],
  faq: [
    { q: '¿Qué cotización debo usar?', a: 'La cotización que usa tu banco para convertir los consumos de tarjeta, que suele ser el dólar oficial vendedor del día del cierre. Cargala a mano porque cambia todos los días.' },
    { q: '¿Las alícuotas son las vigentes?', a: 'Los valores iniciales son de referencia y pueden no coincidir con la normativa actual de ARCA. Verificá las alícuotas que figuran en tu resumen y editá los campos. Esta herramienta no reemplaza el asesoramiento de un contador.' },
    { q: '¿Cómo se recupera la percepción?', a: 'Si sos contribuyente de Ganancias o Bienes Personales, la percepción funciona como pago a cuenta y se computa en tu declaración jurada. Si no tributás esos impuestos, puede ser un costo definitivo o requerir un trámite de devolución.' },
  ],
  relacionadas: ['plazo-fijo-vs-dolar', 'inflacion-acumulada', 'calculadora-porcentaje-descuento-e-iva', 'calculadora-cuotas-sin-interes-vs-contado-argentina'],
});

L.push({
  slug: 'calculadora-isr-mensual-mexico', engine: 'isr-mensual-mexico', categoria: MX, appCategory: 'FinanceApplication',
  nombre: 'Calculadora de ISR Mensual México',
  titulo: 'Calculadora de ISR Mensual México | Tarifa y Subsidio al Empleo',
  descripcion: 'Calcula el ISR mensual de sueldos en México con la tarifa del artículo 96 de la LISR y el subsidio al empleo. Tramos y subsidio configurables.',
  resumen: 'Calcula la retención mensual de ISR sobre sueldos con tarifa por tramos y subsidio al empleo.',
  inputs: [
    num('ingreso', 'Ingreso mensual gravable', 0, 1000000, 100, 25000, 'money2'),
    num('actualizacion', 'Actualización de la tarifa respecto de la base', -20, 50, 0.1, 0, 'pct'),
    num('subsidioMonto', 'Subsidio mensual al empleo', 0, 5000, 0.01, 536.22, 'money2'),
    num('subsidioLimite', 'Ingreso máximo para recibir el subsidio', 0, 100000, 0.01, 11492.66, 'money2'),
    sel('aplicarSubsidio', 'Aplicar subsidio al empleo', 1, [[1, 'Sí'], [0, 'No']]),
  ],
  comoFunciona: [
    'El ISR mensual de los sueldos se calcula con la tarifa del artículo 96 de la Ley del ISR: se ubica el ingreso en un tramo, se le resta el límite inferior, se aplica la tasa sobre ese excedente y se suma la cuota fija del tramo.',
    'Si el ingreso no supera el límite establecido, el patrón aplica además el subsidio para el empleo, que reduce el impuesto a retener. Si el subsidio supera al ISR, la diferencia queda a favor del trabajador.',
    'Los límites, las cuotas fijas y el subsidio se actualizan por inflación y por decreto. La tarifa base de la calculadora se puede ajustar con un porcentaje de actualización y el subsidio es editable: cargá los valores del Anexo 8 de la Resolución Miscelánea Fiscal vigente.',
  ],
  formula: { texto: 'ISR causado = Cuota fija + (Ingreso − Límite inferior) × Tasa\nISR a retener = máx(0; ISR causado − Subsidio)', variables: ['Límite inferior, cuota fija y tasa: tramo de la tarifa mensual', 'Subsidio: monto mensual si el ingreso no excede el límite', 'No incluye cuotas obrero-patronales del IMSS'] },
  ejemplo: (r, S) => [`Con un ingreso mensual gravable de $ 25.000 caés en un tramo con tasa marginal del ${S(6)}: el ISR causado es de ${S(1)}.`, `Como supera el límite del subsidio, la retención del mes es de ${S(0)}, una tasa efectiva del ${S(5)}, y tu ingreso neto antes de IMSS es de ${S(4)}.`],
  faq: [
    { q: '¿Las tablas están actualizadas a este año?', a: 'La tarifa incorporada es una base de referencia. Las tarifas oficiales las publica el SAT y los montos del subsidio los fija el Ejecutivo: verificá el Anexo 8 de la RMF vigente y usá los campos de actualización y subsidio. No pudimos validar cifras oficiales de este ejercicio.' },
    { q: '¿Qué ingresos se consideran gravables?', a: 'El sueldo ordinario y prestaciones gravadas, descontando exentos como parte del aguinaldo, prima vacacional o PTU según los límites legales. Esta calculadora asume que ya cargás el monto gravable.' },
    { q: '¿Es el ISR definitivo de mi año?', a: 'No. Es el cálculo de la retención mensual. El impuesto anual se determina en la declaración con deducciones personales y otros ingresos. Es una estimación orientativa, no asesoría fiscal.' },
  ],
  relacionadas: ['calculadora-aguinaldo-mexico', 'calculadora-finiquito-mexico', 'simulador-pension-imss-mexico', 'calculadora-salario-neto-espana-irpf'],
});

L.push({
  slug: 'simulador-pension-imss-mexico', engine: 'pension-imss', categoria: MX, appCategory: 'FinanceApplication',
  nombre: 'Simulador de Pensión IMSS México (Ley 73)',
  titulo: 'Simulador de Pensión IMSS México Ley 73 | Estimación Orientativa',
  descripcion: 'Estima tu pensión mensual IMSS bajo la Ley 73 según semanas cotizadas, edad y salario promedio, con asignaciones familiares. Cálculo orientativo.',
  resumen: 'Estima la pensión IMSS Ley 73 por cesantía en edad avanzada o vejez según semanas, edad y salario.',
  inputs: [
    sel('edad', 'Edad de retiro', 65, [[60, '60 años (75 %)'], [61, '61 años (80 %)'], [62, '62 años (85 %)'], [63, '63 años (90 %)'], [64, '64 años (95 %)'], [65, '65 años o más (100 %)']]),
    num('semanas', 'Semanas cotizadas', 0, 3000, 1, 1250, 'int', 'semanas'),
    num('salario', 'Salario promedio diario de las últimas 250 semanas', 50, 10000, 1, 600, 'money2'),
    num('uma', 'Valor diario de la UMA', 50, 500, 0.01, 117.31, 'money2'),
    sel('conyuge', 'Cónyuge o concubina a cargo', 0, [[0, 'No'], [1, 'Sí (15 %)']]),
    num('hijos', 'Hijos con derecho a asignación (10 % cada uno)', 0, 3, 1, 0, 'int', 'hijos'),
  ],
  comoFunciona: [
    'La Ley 73 del IMSS rige para quienes comenzaron a cotizar antes del 1.º de julio de 1997. La pensión por cesantía en edad avanzada (60 a 64 años) o vejez (65 años) exige al menos 500 semanas cotizadas.',
    'Se calcula un porcentaje compuesto por una cuantía básica, que depende del salario promedio expresado en veces la UMA, más incrementos por cada año de cotización después de las primeras 500 semanas. Ese porcentaje se multiplica por el salario y por el factor de la edad: 75 % a los 60 años hasta 100 % a los 65.',
    'A la pensión base se pueden sumar asignaciones familiares (15 % por cónyuge y 10 % por cada hijo). El resultado es una estimación: el monto oficial lo determina el IMSS con tu historial exacto.',
  ],
  formula: { texto: 'Porcentaje = Cuantía básica + Incremento anual × Años excedentes\nPensión = Salario diario × 30,4 × Porcentaje × Factor de edad\nTotal = Pensión × (1 + asignaciones)', variables: ['Cuantía básica e incremento: tabla por veces UMA (art. 167 LSS 1973)', 'Años excedentes = años cotizados sobre 500 semanas', 'Factor de edad: 75 % (60 años) a 100 % (65 años)'] },
  ejemplo: (r, S) => [`Con 1.250 semanas, 65 años, un salario promedio de $ 600 diarios y una UMA de $ 117,31, sumás ${S(5)} años excedentes y obtenés una pensión base de ${S(1)} al mes.`, `Equivale al ${S(4)} del salario mensual. El aguinaldo anual de pensionado es de ${S(3)}.`],
  faq: [
    { q: '¿Aplica a todos los trabajadores?', a: 'No. Solo a quienes cotizaron antes del 1 de julio de 1997 y eligen el régimen de Ley 73. Quienes empezaron después se rigen por la Ley 97 (cuentas individuales AFORE), con otro cálculo.' },
    { q: '¿Qué pasa si tengo menos de 500 semanas?', a: 'No alcanzás la pensión por cesantía o vejez; podés seguir cotizando voluntariamente (Modalidad 40) o consultar otras opciones en el IMSS. La calculadora muestra una pensión de cero y lo indica.' },
    { q: '¿Es el monto exacto que pagará el IMSS?', a: 'No. Es una estimación orientativa: el salario base, las tablas de la ley, la UMA y las asignaciones oficiales pueden variar. Consultá tu estado de cuenta en el IMSS para el cálculo definitivo.' },
  ],
  relacionadas: ['calculadora-isr-mensual-mexico', 'calculadora-aguinaldo-mexico', 'calculadora-finiquito-mexico', 'calculadora-ahorro-programado-meta'],
});

L.push({
  slug: 'calculadora-pagas-extras-prorrateadas-espana', engine: 'pagas-extras-espana', categoria: MX, appCategory: 'FinanceApplication',
  nombre: 'Calculadora de Pagas Extras Prorrateadas España',
  titulo: 'Pagas Extras Prorrateadas España | Salario con 12, 14 o 15 Pagas',
  descripcion: 'Compara tu sueldo mensual con pagas extras prorrateadas y sin prorratear en España. Neto estimado mes a mes con IRPF y Seguridad Social editables.',
  resumen: 'Compara tu sueldo mensual con las pagas extras prorrateadas y sin prorratear en España.',
  inputs: [
    num('brutoAnual', 'Salario bruto anual', 6000, 500000, 100, 28000, 'eur'),
    sel('pagas', 'Número de pagas del contrato', 14, [[12, '12 pagas'], [13, '13 pagas'], [14, '14 pagas'], [15, '15 pagas']]),
    num('irpf', 'Retención de IRPF', 0, 47, 0.5, 15, 'pct'),
    num('ss', 'Cotización del trabajador a la Seguridad Social', 0, 10, 0.05, 6.5, 'pct'),
  ],
  comoFunciona: [
    'En España el salario anual se puede repartir en 12, 14 o más pagas. Si las pagas extras están prorrateadas, se cobra la misma cantidad cada mes; si no, hay 12 pagas ordinarias y las extras llegan en meses concretos, normalmente junio y diciembre.',
    'El sueldo anual es el mismo en los dos casos. Lo que cambia es el reparto: sin prorrata la nómina ordinaria es más baja y se cobran dos pagas en los meses de extra; con prorrata la nómina es mayor y constante.',
    'La calculadora muestra el bruto mensual de cada modalidad y estima el neto mensual aplicando una retención de IRPF y la cotización del trabajador, ambos editables. El neto anual es igual en ambas opciones.',
  ],
  formula: { texto: 'Bruto mensual prorrateado = Bruto anual ÷ 12\nPaga ordinaria = Bruto anual ÷ Número de pagas\nNeto = Bruto × (1 − IRPF − Seguridad Social)', variables: ['Pagas extras = Número de pagas − 12', 'Cotización del trabajador: contingencias comunes, desempleo, formación y MEI (aprox. 6,5 %)', 'IRPF: retención media de tu nómina'] },
  ejemplo: (r, S) => [`Con un bruto anual de 28.000 € y 14 pagas, la paga ordinaria es de ${S(1)} brutos y cada paga extra de ${S(2)}. Con las extras prorrateadas cobrás ${S(0)} brutos al mes.`, `Netos estimados: ${S(3)} al mes con prorrata, ${S(4)} en un mes ordinario sin prorrata y ${S(5)} en los meses con paga extra. El neto anual es de ${S(6)}.`],
  faq: [
    { q: '¿Me conviene cobrar las extras prorrateadas?', a: 'El dinero anual es el mismo. Prorratear da una nómina mensual más alta y estable; no hacerlo da un ahorro forzoso en junio y diciembre. La elección depende de tu forma de organizar el presupuesto.' },
    { q: '¿Cambia el IRPF según la modalidad?', a: 'La retención anual media es la misma, aunque la retención de los meses con paga extra puede variar según cómo calcule la empresa. Esta calculadora aplica un porcentaje fijo; tu nómina real puede diferir.' },
    { q: '¿Es una nómina exacta?', a: 'No. Es una estimación orientativa: la retención real depende de tu situación familiar, la comunidad autónoma, el contrato y las cotizaciones vigentes. No constituye asesoramiento laboral ni fiscal.' },
  ],
  relacionadas: ['calculadora-salario-neto-espana-irpf', 'calculadora-cuota-autonomos-espana', 'hipoteca-tipo-fijo-vs-variable', 'simulador-hipoteca-periodo-carencia-espana'],
});

L.push({
  slug: 'simulador-hipoteca-periodo-carencia-espana', engine: 'hipoteca-carencia', categoria: MX, appCategory: 'FinanceApplication',
  nombre: 'Simulador de Hipoteca con Período de Carencia España',
  titulo: 'Hipoteca con Período de Carencia España | Cuota y Sobrecoste',
  descripcion: 'Simula una hipoteca con carencia de capital: cuota solo de intereses, cuota posterior, intereses totales y sobrecoste frente a una hipoteca sin carencia.',
  resumen: 'Simula una hipoteca con meses de carencia de capital y compara su coste con una sin carencia.',
  inputs: [
    num('capital', 'Capital del préstamo', 10000, 2000000, 5000, 200000, 'eur'),
    num('anios', 'Plazo', 5, 40, 1, 25, 'int', 'años'),
    num('tipo', 'Tipo de interés anual', 0, 12, 0.05, 3, 'pct'),
    num('carencia', 'Meses de carencia de capital', 0, 120, 1, 24, 'int', 'meses'),
  ],
  comoFunciona: [
    'En una hipoteca con período de carencia pagás solo los intereses durante los primeros meses y no amortizás capital. La cuota es baja al principio, útil para obras, mudanzas o ingresos que crecerán.',
    'Terminada la carencia, el capital completo se reparte en el plazo restante con el sistema francés. Como el plazo de amortización es más corto, la cuota posterior es más alta que la de una hipoteca sin carencia.',
    'El simulador calcula mes a mes las dos etapas y compara los intereses totales con los de una hipoteca equivalente sin carencia. Ese sobrecoste es el precio de pagar menos al principio.',
  ],
  formula: { texto: 'Cuota en carencia = Capital × i\nCuota posterior = Capital × i ÷ (1 − (1 + i)^−(n − c))\nSobrecoste = Total pagado con carencia − Total pagado sin carencia', variables: ['i = tipo anual ÷ 12', 'n = meses totales; c = meses de carencia', 'Se asume tipo fijo y sin comisiones ni seguros'] },
  ejemplo: (r, S) => [`Una hipoteca de 200.000 € a 25 años al 3 % con 24 meses de carencia tiene una cuota de ${S(0)} durante la carencia y de ${S(1)} después, frente a ${S(2)} sin carencia.`, `Pagás ${S(3)} más al mes tras la carencia y el sobrecoste total en intereses es de ${S(6)}.`],
  faq: [
    { q: '¿Qué es la carencia de capital?', a: 'Es un período inicial en el que solo pagás intereses y no devolvés capital. Existe también la carencia total, donde ni siquiera se pagan los intereses y estos se capitalizan; aquí se modela la carencia de capital.' },
    { q: '¿Cuándo conviene una carencia?', a: 'Cuando prevés ingresos mayores en el futuro o necesitás liquidez inicial, por ejemplo durante una reforma. El costo es pagar más intereses totales y una cuota más alta después.' },
    { q: '¿Incluye comisiones, seguros o Euríbor variable?', a: 'No. Asume tipo fijo constante y no incluye gastos, seguros ni comisiones. Es una simulación orientativa; la oferta vinculante de tu banco prevalece.' },
  ],
  relacionadas: ['hipoteca-tipo-fijo-vs-variable', 'prestamo-sistema-frances', 'calculadora-amortizacion-anticipada-prestamo', 'calculadora-rentabilidad-alquiler-yield-espana'],
});

L.push({
  slug: 'calculadora-rentabilidad-alquiler-yield-espana', engine: 'rentabilidad-alquiler', categoria: MX, appCategory: 'FinanceApplication',
  nombre: 'Calculadora de Rentabilidad Neta de Alquiler (Yield Bruto y Neto)',
  titulo: 'Rentabilidad de Alquiler: Yield Bruto y Neto | Calculadora',
  descripcion: 'Calcula la rentabilidad bruta y neta de un inmueble en alquiler con gastos de compra, reforma, vacío y gastos anuales. Incluye impuestos y retorno.',
  resumen: 'Calcula el yield bruto y neto de una propiedad en alquiler y los años para recuperar la inversión.',
  inputs: [
    num('precio', 'Precio de compra', 10000, 5000000, 1000, 180000, 'eur'),
    num('gastosCompra', 'Gastos de compra (impuestos, notaría, registro)', 0, 20, 0.5, 10, 'pct'),
    num('reforma', 'Reforma y mobiliario', 0, 1000000, 500, 10000, 'eur'),
    num('alquiler', 'Alquiler mensual', 0, 20000, 10, 850, 'eur'),
    num('mesesVacio', 'Meses vacío al año', 0, 12, 0.5, 1, 'num', 'meses'),
    num('gastosAnuales', 'Gastos anuales (IBI, comunidad, seguro, mantenimiento)', 0, 50000, 50, 1800, 'eur'),
    num('impuesto', 'Impuesto estimado sobre el beneficio', 0, 47, 1, 20, 'pct'),
  ],
  comoFunciona: [
    'La rentabilidad bruta (yield bruto) compara el alquiler anual con el precio de compra y es la medida rápida para comparar inmuebles. No refleja los gastos reales.',
    'La rentabilidad neta resta al alquiler efectivamente cobrado (descontando los meses vacíos) los gastos anuales y divide el resultado por la inversión total: precio, gastos de compra y reforma. Es la cifra que realmente rinde tu dinero.',
    'La calculadora agrega el impuesto sobre el beneficio como un porcentaje editable y estima los años que tardás en recuperar lo invertido. La carga fiscal real depende de tu situación y de las reducciones aplicables.',
  ],
  formula: { texto: 'Yield bruto = Alquiler anual ÷ Precio de compra\nYield neto = (Alquiler cobrado − Gastos anuales) ÷ Inversión total\nInversión total = Precio × (1 + Gastos de compra) + Reforma', variables: ['Alquiler cobrado = Alquiler mensual × (12 − meses vacío)', 'Gastos anuales: IBI, comunidad, seguros, mantenimiento', 'Retorno = Inversión total ÷ Beneficio neto anual'] },
  ejemplo: (r, S) => [`Un piso de 180.000 € con alquiler de 850 € al mes tiene un yield bruto del ${S(1)}. Con gastos de compra del 10 %, 10.000 € de reforma, 1 mes vacío y 1.800 € de gastos anuales, la inversión total es de ${S(3)}.`, `El beneficio neto anual es de ${S(4)} y el yield neto del ${S(0)} (${S(2)} después de impuestos). Recuperás la inversión en ${S(5)} años.`],
  faq: [
    { q: '¿Cuál es una buena rentabilidad por alquiler?', a: 'Depende de la zona y del riesgo. Muchos inversores buscan un yield neto superior a la inflación y a lo que rinden alternativas sin riesgo, pero ningún número es bueno en abstracto. Compará siempre contra otras opciones.' },
    { q: '¿Por qué el yield neto es menor que el bruto?', a: 'Porque descuenta meses vacíos, gastos de compra y reforma en la inversión, y gastos anuales en el alquiler. Por eso es el indicador más realista.' },
    { q: '¿Incluye la revalorización del inmueble?', a: 'No. Solo mide el rendimiento por alquiler. Tampoco incluye la financiación hipotecaria ni la fiscalidad exacta: es una estimación orientativa, no asesoramiento financiero ni fiscal.' },
  ],
  relacionadas: ['simulador-hipoteca-periodo-carencia-espana', 'hipoteca-tipo-fijo-vs-variable', 'retorno-de-inversion-roi', 'calculadora-alquileres-icl'],
});

L.push({
  slug: 'calculadora-materiales-ladrillos-cemento-arena-m2', engine: 'materiales-muro', categoria: HOGAR, appCategory: 'UtilitiesApplication',
  nombre: 'Calculadora de Materiales por m² (Ladrillos, Cemento y Arena)',
  titulo: 'Calculadora de Ladrillos, Cemento y Arena por m² de Pared',
  descripcion: 'Calculá cuántos ladrillos, bolsas de cemento y metros cúbicos de arena necesitás para levantar una pared, con juntas, proporción de mezcla y desperdicio.',
  resumen: 'Calcula ladrillos, bolsas de cemento y arena para un muro según medidas, juntas y desperdicio.',
  inputs: [
    num('area', 'Superficie de pared', 1, 5000, 1, 20, 'num', 'm²'),
    num('largo', 'Largo del ladrillo', 5, 60, 0.5, 25, 'num', 'cm'),
    num('alto', 'Alto del ladrillo (cara a la vista)', 3, 30, 0.5, 5.5, 'num', 'cm'),
    num('espesor', 'Espesor del muro (ancho del ladrillo)', 5, 40, 0.5, 12, 'num', 'cm'),
    num('junta', 'Espesor de la junta de mortero', 0.5, 3, 0.1, 1.5, 'num', 'cm'),
    num('arena', 'Partes de arena por 1 de cemento', 1, 6, 0.5, 3, 'num', 'partes'),
    num('desperdicio', 'Desperdicio y roturas', 0, 20, 1, 5, 'pct'),
  ],
  comoFunciona: [
    'La cantidad de ladrillos por metro cuadrado surge de dividir 1 m² por la superficie que ocupa cada ladrillo más su junta, sumando el espesor del mortero en el largo y el alto.',
    'El mortero de asiento es el volumen del muro menos el volumen de los ladrillos. Como al mezclarse los materiales secos se compactan, se aplica un factor de 1,3 de volumen seco por volumen de mortero y se reparte entre cemento y arena según la proporción elegida.',
    'El cemento se convierte a bolsas de 50 kg con una densidad aparente de 1.440 kg/m³. Todos los resultados incluyen el porcentaje de desperdicio y se redondean hacia arriba para ladrillos y bolsas.',
  ],
  formula: { texto: 'Ladrillos por m² = 1 ÷ [(L + j) × (A + j)]\nMortero = Espesor − Ladrillos por m² × (L × A × E)\nVolumen seco = Mortero × 1,3', variables: ['L = largo, A = alto, E = espesor del ladrillo; j = junta (en metros)', 'Cemento = Volumen seco ÷ (1 + partes de arena); Arena = el resto', 'Cemento en bolsas = kg ÷ 50 (1.440 kg/m³)'] },
  ejemplo: (r, S) => [`Para 20 m² de pared con ladrillo común de 25 × 5,5 × 12 cm, junta de 1,5 cm y 5 % de desperdicio necesitás ${S(0)} ladrillos (${S(5)} por m²).`, `Con mezcla 1:3 hacen falta ${S(1)} bolsas de cemento de 50 kg (${S(4)}) y ${S(2)} de arena para ${S(3)} de mortero.`],
  faq: [
    { q: '¿Sirve para ladrillo hueco o bloques?', a: 'Sí: ingresá las medidas de la cara a la vista (largo y alto) y el espesor del muro. Para un ladrillo hueco de 18 × 18 × 33 cm cargá largo 33, alto 18 y espesor 18.' },
    { q: '¿La proporción 1:3 es la correcta?', a: 'Es una mezcla habitual de asiento, pero depende del tipo de obra y de la normativa local. Podés cambiar las partes de arena. Consultá a tu maestro mayor o profesional de obra para decisiones estructurales.' },
    { q: '¿Incluye revoque, hierros o cal?', a: 'No. Solo el mortero de asiento (cemento y arena) y los ladrillos. El revoque, la cal y otros materiales deben calcularse aparte. Es una estimación: conviene comprar un excedente.' },
  ],
  relacionadas: ['calculadora-litros-pintura-m2-manos', 'calculadora-frigorias-btu-aire-acondicionado', 'calculadora-regla-de-tres-simple-y-compuesta', 'calculadora-proporcion-aurea-y-escalas'],
});

L.push({
  slug: 'calculadora-litros-pintura-m2-manos', engine: 'litros-pintura', categoria: HOGAR, appCategory: 'UtilitiesApplication',
  nombre: 'Calculadora de Litros de Pintura por m² y Manos',
  titulo: 'Calculadora de Pintura: Litros por m² y Cantidad de Manos',
  descripcion: 'Calculá cuántos litros y latas de pintura necesitás para una habitación según medidas, aberturas, manos y rendimiento. Con costo estimado y sobrante.',
  resumen: 'Calcula litros y latas de pintura para una habitación según superficie, manos y rendimiento.',
  inputs: [
    num('largo', 'Largo de la habitación', 1, 50, 0.1, 4, 'num', 'm'),
    num('ancho', 'Ancho de la habitación', 1, 50, 0.1, 3.5, 'num', 'm'),
    num('alto', 'Altura de las paredes', 1.5, 8, 0.05, 2.6, 'num', 'm'),
    num('aberturas', 'Superficie de puertas y ventanas', 0, 100, 0.5, 4, 'num', 'm²'),
    sel('techo', 'Pintar el techo', 1, [[1, 'Sí'], [0, 'No']]),
    num('manos', 'Cantidad de manos', 1, 5, 1, 2, 'int', 'manos'),
    num('rendimiento', 'Rendimiento de la pintura por mano', 4, 16, 0.5, 10, 'num', 'm²/L'),
    num('desperdicio', 'Desperdicio y retoques', 0, 30, 1, 10, 'pct'),
    sel('lata', 'Tamaño de la lata', 4, [[1, '1 litro'], [4, '4 litros'], [10, '10 litros'], [20, '20 litros']]),
    num('precio', 'Precio por litro (opcional)', 0, 100000, 100, 8000, 'money'),
  ],
  comoFunciona: [
    'La superficie de las paredes es el perímetro de la habitación multiplicado por la altura, menos lo que ocupan puertas y ventanas. Si pintás el techo, se suma el largo por el ancho.',
    'La pintura necesaria por mano es esa superficie dividida por el rendimiento del producto, que figura en la lata en metros cuadrados por litro. Se multiplica por la cantidad de manos y se agrega un margen por desperdicio y retoques.',
    'Con el tamaño de lata elegido, la calculadora indica cuántas latas comprar (siempre redondeando hacia arriba), cuánta pintura sobra y cuánto cuesta aproximadamente.',
  ],
  formula: { texto: 'Paredes = 2 × (Largo + Ancho) × Altura − Aberturas\nLitros = Superficie × Manos ÷ Rendimiento × (1 + Desperdicio)', variables: ['Superficie = Paredes + Techo (si se pinta)', 'Rendimiento: m² por litro y por mano según el fabricante', 'Latas = Litros ÷ tamaño de lata, redondeado hacia arriba'] },
  ejemplo: (r, S) => [`Una habitación de 4 × 3,5 m con paredes de 2,6 m, 4 m² de aberturas y techo suma ${S(2)} a pintar. Con 2 manos y un rendimiento de 10 m²/L necesitás ${S(0)}.`, `Eso son ${S(1)} latas de 4 litros, con ${S(4)} sobrantes, y un costo estimado de ${S(5)}.`],
  faq: [
    { q: '¿De dónde saco el rendimiento?', a: 'Figura en la etiqueta de la lata, normalmente entre 8 y 14 m²/L por mano según el producto y la superficie. Las paredes rugosas o sin preparar rinden menos.' },
    { q: '¿Cuántas manos conviene dar?', a: 'Dos manos es lo habitual. Si cambiás de un color oscuro a uno claro o la pared es nueva, puede hacer falta una mano de fijador o una tercera mano.' },
    { q: '¿Incluye sellador o fijador?', a: 'No. Si usás fijador o enduido, calculá esos materiales aparte con su propio rendimiento. El resultado es orientativo.' },
  ],
  relacionadas: ['calculadora-materiales-ladrillos-cemento-arena-m2', 'calculadora-frigorias-btu-aire-acondicionado', 'calculadora-regla-de-tres-simple-y-compuesta', 'calculadora-proporcion-aurea-y-escalas'],
});

L.push({
  slug: 'calculadora-frigorias-btu-aire-acondicionado', engine: 'frigorias-btu', categoria: HOGAR, appCategory: 'UtilitiesApplication',
  nombre: 'Calculadora de Frigorías y BTU para Aire Acondicionado',
  titulo: 'Calculadora de Frigorías y BTU para Aire Acondicionado',
  descripcion: 'Calculá las frigorías y los BTU que necesita tu ambiente según volumen, clima, sol, personas y equipos, y elegí el aire acondicionado correcto.',
  resumen: 'Calcula las frigorías y BTU necesarios para un ambiente y la capacidad comercial sugerida.',
  inputs: [
    num('largo', 'Largo del ambiente', 1, 30, 0.1, 4, 'num', 'm'),
    num('ancho', 'Ancho del ambiente', 1, 30, 0.1, 3.5, 'num', 'm'),
    num('alto', 'Altura del techo', 2, 6, 0.05, 2.6, 'num', 'm'),
    sel('clima', 'Clima de la zona', 50, [[40, 'Templado (40 fg/h por m³)'], [50, 'Cálido (50 fg/h por m³)'], [60, 'Muy cálido (60 fg/h por m³)']]),
    sel('sol', 'Exposición al sol', 1.1, [[1, 'Interior o a la sombra'], [1.1, 'Ventana con sol'], [1.2, 'Sol directo o último piso']]),
    num('personas', 'Personas que usan el ambiente', 1, 20, 1, 3, 'int', 'personas'),
    num('equipos', 'Potencia de equipos eléctricos', 0, 5000, 50, 300, 'num', 'W'),
  ],
  comoFunciona: [
    'Una regla práctica para dimensionar un aire acondicionado es multiplicar el volumen del ambiente por un factor según el clima: 40, 50 o 60 frigorías por hora por metro cúbico. Ese factor ya contempla a dos personas en el ambiente.',
    'Se aplica un recargo si el ambiente recibe sol directo, se suman 125 frigorías por cada persona adicional y la energía que disipan los equipos eléctricos (1 W equivale a 0,86 frigorías por hora).',
    'El resultado se convierte a BTU por hora (1 frigoría = 3,968 BTU) y a kW, y se sugiere la capacidad comercial inmediata superior entre los modelos habituales.',
  ],
  formula: { texto: 'Frigorías/h = Volumen × Factor de clima × Factor de sol + (Personas − 2) × 125 + Watts × 0,86\nBTU/h = Frigorías/h × 3,968', variables: ['Volumen = largo × ancho × alto', 'Factor de clima: 40 / 50 / 60 fg/h por m³', 'Factor de sol: 1 / 1,1 / 1,2'] },
  ejemplo: (r, S) => [`Un ambiente de 4 × 3,5 × 2,6 m (${S(5)}) en clima cálido con sol, 3 personas y 300 W de equipos necesita ${S(0)}, unos ${S(1)}.`, `La capacidad comercial sugerida es de ${S(3)} (${S(4)}) y la potencia térmica de ${S(2)}.`],
  faq: [
    { q: '¿Qué es una frigoría?', a: 'Es la cantidad de calor que debe extraer un equipo para enfriar: 1 frigoría equivale a 1 kilocaloría y a 3,968 BTU. Los aires en Argentina suelen venderse en frigorías por hora (por ejemplo 3000 fg).' },
    { q: '¿Es mejor un equipo más grande de lo calculado?', a: 'No. Uno sobredimensionado enfría rápido pero se apaga y prende seguido, consume más y deshumidifica mal. Uno chico no alcanza la temperatura. Elegí la capacidad más cercana por encima de la calculada.' },
    { q: '¿Es un cálculo térmico profesional?', a: 'No. Es una estimación simplificada que no considera aislación, orientación, vidrios ni cargas latentes en detalle. Para instalaciones grandes consultá a un técnico matriculado.' },
  ],
  relacionadas: ['calculadora-consumo-electrico-kwh-costo', 'dimensionador-paneles-solares-baterias', 'calculadora-litros-pintura-m2-manos', 'calculadora-materiales-ladrillos-cemento-arena-m2'],
});

L.push({
  slug: 'calculadora-consumo-combustible-costo-viaje', engine: 'combustible-viaje', categoria: HOGAR, appCategory: 'UtilitiesApplication',
  nombre: 'Calculadora de Consumo de Combustible y Costo de Viaje',
  titulo: 'Consumo de Combustible y Costo de Viaje | Calculadora por Km',
  descripcion: 'Calculá cuántos litros de combustible gastás en un viaje y cuánto cuesta en total con peajes. Dividilo entre pasajeros y mirá el costo por kilómetro.',
  resumen: 'Calcula litros, costo total, costo por persona y por kilómetro de un viaje en auto.',
  inputs: [
    num('distancia', 'Distancia de un tramo', 1, 10000, 1, 250, 'int', 'km'),
    sel('tramos', 'Tipo de viaje', 2, [[1, 'Solo ida'], [2, 'Ida y vuelta']]),
    num('consumo', 'Consumo del vehículo', 2, 30, 0.1, 8, 'num', 'L/100 km'),
    num('precio', 'Precio del combustible por litro', 1, 5000, 10, 1200, 'money'),
    num('peajes', 'Peajes y estacionamiento por tramo', 0, 1000000, 100, 6000, 'money'),
    num('personas', 'Personas que comparten los gastos', 1, 9, 1, 2, 'int', 'personas'),
    num('viajes', 'Viajes iguales por mes', 1, 60, 1, 1, 'int', 'viajes'),
  ],
  comoFunciona: [
    'El combustible necesario es la distancia total por el consumo del vehículo dividido 100. Si el consumo es de 8 litros cada 100 km y recorrés 500 km, usás 40 litros.',
    'Multiplicando los litros por el precio del combustible obtenés el gasto en nafta o gasoil, al que se suman los peajes y el estacionamiento de cada tramo.',
    'Con el costo total se calcula cuánto le toca a cada persona, el costo por kilómetro y el gasto mensual si repetís el viaje varias veces, útil para decidir entre ir en auto, compartir gastos o usar otro transporte.',
  ],
  formula: { texto: 'Litros = Distancia total × Consumo ÷ 100\nCosto total = Litros × Precio + Peajes × Tramos\nCosto por km = Costo total ÷ Distancia total', variables: ['Consumo en L/100 km (dato del fabricante o medido)', 'Distancia total = distancia de un tramo × tramos', 'No incluye desgaste, seguro ni mantenimiento'] },
  ejemplo: (r, S) => [`Un viaje de ida y vuelta de 250 km por tramo con un consumo de 8 L/100 km necesita ${S(1)} de combustible, que cuestan ${S(2)} a $ 1.200 el litro.`, `Con $ 6.000 de peajes por tramo el costo total es de ${S(0)}, ${S(3)} por persona entre dos y ${S(4)} por kilómetro.`],
  faq: [
    { q: '¿Cómo averiguo el consumo real de mi vehículo?', a: 'Llená el tanque, anotá los kilómetros, recorré una distancia normal y volvé a llenar: los litros cargados divididos por los km y multiplicados por 100 dan tu consumo en L/100 km. Varía con la ruta y la carga.' },
    { q: '¿Incluye el desgaste del auto?', a: 'No. Solo combustible y peajes. Si querés un costo total de uso, sumá un valor por km para neumáticos, mantenimiento y depreciación.' },
    { q: '¿Sirve para motos o camiones?', a: 'Sí, ingresando el consumo del vehículo en L/100 km. Para vehículos eléctricos tiene más sentido la calculadora de consumo eléctrico en kWh.' },
  ],
  relacionadas: ['calculadora-consumo-electrico-kwh-costo', 'calculadora-regla-de-tres-simple-y-compuesta', 'calculadora-porcentaje-descuento-e-iva', 'dimensionador-paneles-solares-baterias'],
});

L.push({
  slug: 'dimensionador-paneles-solares-baterias', engine: 'dimensionador-solar', categoria: HOGAR, appCategory: 'UtilitiesApplication',
  nombre: 'Dimensionador Básico de Paneles Solares y Baterías',
  titulo: 'Dimensionador de Paneles Solares y Baterías | Cálculo Básico',
  descripcion: 'Estimá cuántos paneles solares, baterías e inversor necesitás según tu consumo mensual, horas de sol pico y autonomía deseada. Cálculo básico.',
  resumen: 'Estima paneles, baterías e inversor para un sistema solar según consumo, sol y autonomía.',
  inputs: [
    num('consumoMensual', 'Consumo eléctrico mensual', 10, 5000, 10, 300, 'num', 'kWh'),
    num('hsp', 'Horas de sol pico por día', 2, 7, 0.1, 4.5, 'num', 'h/día'),
    num('rendimiento', 'Rendimiento global del sistema', 50, 90, 1, 75, 'pct'),
    num('panelW', 'Potencia de cada panel', 200, 700, 5, 550, 'num', 'W'),
    num('autonomia', 'Autonomía deseada con baterías', 0.5, 5, 0.5, 1, 'num', 'días'),
    num('dod', 'Profundidad de descarga permitida', 30, 95, 1, 80, 'pct'),
    num('bateriaKwh', 'Capacidad de cada batería', 1, 20, 0.5, 5, 'num', 'kWh'),
    num('picoKw', 'Potencia máxima simultánea de tus equipos', 0.5, 20, 0.5, 3, 'num', 'kW'),
  ],
  comoFunciona: [
    'La energía diaria que necesitás es tu consumo mensual dividido 30. La potencia de paneles surge de dividir esa energía por las horas de sol pico de tu zona y por el rendimiento global, que contempla pérdidas por temperatura, cableado, suciedad e inversor.',
    'La cantidad de paneles es esa potencia dividida por la de cada panel, redondeada hacia arriba. Con ella se estima la generación mensual y qué porcentaje de tu consumo se cubre.',
    'Para las baterías se multiplica el consumo diario por los días de autonomía y se divide por la profundidad de descarga permitida. El inversor se sugiere con 25 % de margen sobre la potencia simultánea máxima.',
  ],
  formula: { texto: 'kWp = Consumo diario ÷ (HSP × Rendimiento)\nPaneles = kWp × 1000 ÷ Potencia del panel\nBanco = Consumo diario × Días de autonomía ÷ DoD', variables: ['HSP = horas de sol pico (kWh/m²/día) de tu ubicación', 'Rendimiento global típico: 70 a 80 %', 'DoD = profundidad de descarga (80 % en litio, 50 % en plomo-ácido)'] },
  ejemplo: (r, S) => [`Para un consumo de 300 kWh al mes con 4,5 horas de sol pico y un rendimiento del 75 % necesitás ${S(0)} paneles de 550 W (${S(1)}), que generan ${S(2)} al mes y cubren el ${S(3)} del consumo.`, `Con 1 día de autonomía y 80 % de descarga el banco debe ser de ${S(5)}, es decir ${S(4)} baterías de 5 kWh, con un inversor de ${S(6)}.`],
  faq: [
    { q: '¿De dónde saco las horas de sol pico?', a: 'Dependen de tu ubicación e inclinación. Son 3 a 6 horas en la mayoría de las regiones; podés consultar mapas de irradiación o herramientas oficiales de tu país. Con menos sol necesitás más paneles.' },
    { q: '¿Sirve para un sistema conectado a la red?', a: 'Sí para estimar la cantidad de paneles; en sistemas on-grid no necesitás baterías, así que podés ignorar ese resultado. Las condiciones de inyección dependen de la normativa de tu distribuidora.' },
    { q: '¿Reemplaza a un proyecto de ingeniería?', a: 'No. Es un dimensionamiento básico: no considera sombras, orientación, picos de arranque ni normativas de instalación. Antes de comprar, pedí un proyecto a un instalador calificado.' },
  ],
  relacionadas: ['calculadora-consumo-electrico-kwh-costo', 'calculadora-frigorias-btu-aire-acondicionado', 'retorno-de-inversion-roi', 'calculadora-consumo-combustible-costo-viaje'],
});

L.push({
  slug: 'calculadora-frecuencia-cardiaca-zonas-karvonen', engine: 'karvonen-zonas', categoria: SALUD, appCategory: 'HealthApplication',
  nombre: 'Calculadora de Frecuencia Cardíaca por Zonas (Karvonen)',
  titulo: 'Zonas de Frecuencia Cardíaca con la Fórmula de Karvonen',
  descripcion: 'Calculá tus 5 zonas de entrenamiento por frecuencia cardíaca con la fórmula de Karvonen según edad y pulso en reposo. Con gráfico y tabla en lpm.',
  resumen: 'Calcula tus zonas de entrenamiento con la fórmula de Karvonen según edad y pulso en reposo.',
  inputs: [
    num('edad', 'Edad', 15, 90, 1, 35, 'int', 'años'),
    num('reposo', 'Frecuencia cardíaca en reposo', 30, 100, 1, 60, 'int', 'lpm'),
    sel('formula', 'Fórmula de la FC máxima', 1, [[1, '220 − edad (clásica)'], [2, 'Tanaka: 208 − 0,7 × edad']]),
    num('fcMaxMedida', 'FC máxima medida (0 para estimarla)', 0, 230, 1, 0, 'int', 'lpm'),
  ],
  comoFunciona: [
    'La fórmula de Karvonen calcula la frecuencia cardíaca objetivo usando la reserva cardíaca, que es la diferencia entre la frecuencia máxima y la de reposo. Así las zonas se ajustan a tu nivel de condición física.',
    'Cada zona se define como un porcentaje de la reserva sumado al pulso de reposo: 50–60 % recuperación, 60–70 % base aeróbica, 70–80 % aeróbica intensa, 80–90 % umbral y 90–100 % esfuerzo máximo.',
    'Si no medís tu frecuencia máxima en una prueba, se estima con 220 − edad o con la fórmula de Tanaka, que suele ser más precisa en adultos. Si conocés tu valor real, ingresalo para anular la estimación.',
  ],
  formula: { texto: 'FC objetivo = (FC máx − FC reposo) × % de intensidad + FC reposo\nFC máx = 220 − edad  (o 208 − 0,7 × edad)', variables: ['FC máx − FC reposo = reserva cardíaca', '% de intensidad: 50 a 100 % según la zona', 'FC reposo: medida al despertar, antes de levantarte'] },
  ejemplo: (r, S) => [`Una persona de 35 años con un pulso en reposo de 60 lpm tiene una frecuencia máxima estimada de ${S(0)} y una reserva de ${S(1)}.`, `Su zona 2 de base aeróbica va de ${S(2)} a ${S(3)} y su zona 4 de umbral de ${S(4)} a ${S(5)}.`],
  faq: [
    { q: '¿Qué zona sirve para quemar grasa?', a: 'Las zonas 1 y 2 (50 a 70 % de la reserva) son las más usadas para trabajo aeróbico largo y fácil. La zona 2 es la base de la mayoría de los planes de resistencia.' },
    { q: '¿Qué tan exacta es la FC máxima estimada?', a: 'Las fórmulas tienen un error de ±10 lpm o más entre personas. Una prueba de esfuerzo supervisada da el valor real. Si usás una medida, ingresala en el último campo.' },
    { q: '¿Reemplaza una indicación médica?', a: 'No. Si tenés una condición cardiovascular, tomás medicación o sentís síntomas al entrenar, consultá con un médico antes de seguir zonas de frecuencia cardíaca. Es una estimación educativa.' },
  ],
  relacionadas: ['calculadora-ritmo-carrera-pace-5k-10k-21k-42k', 'calculadora-calorias-diarias-tdee-macros', 'calculadora-agua-diaria-hidratacion', 'calculadora-imc-indice-masa-corporal'],
});

L.push({
  slug: 'calculadora-agua-diaria-hidratacion', engine: 'hidratacion-diaria', categoria: SALUD, appCategory: 'HealthApplication',
  nombre: 'Calculadora de Agua Diaria Recomendada (Hidratación)',
  titulo: 'Calculadora de Agua Diaria Recomendada | Hidratación por Peso',
  descripcion: 'Calculá cuántos litros de agua tomar por día según tu peso, el ejercicio y el clima. Incluye vasos, botellas y un reparto por franjas del día.',
  resumen: 'Calcula los litros de agua diarios según tu peso, el ejercicio y el clima.',
  inputs: [
    num('peso', 'Peso corporal', 30, 200, 0.5, 70, 'num', 'kg'),
    num('minutos', 'Minutos de ejercicio por día', 0, 300, 5, 45, 'int', 'min'),
    sel('clima', 'Clima', 1, [[1, 'Templado'], [1.1, 'Caluroso'], [1.2, 'Muy caluroso o gran altura']]),
  ],
  comoFunciona: [
    'La necesidad de agua depende sobre todo del peso corporal. Una regla práctica es de 35 ml de agua por kilo, ajustada por el clima: más calor significa más pérdidas por sudor.',
    'Al valor base se suman unos 12 ml por cada minuto de ejercicio para reponer lo que perdés al transpirar. El resultado es el total diario de líquidos de bebida; parte del agua que necesitás también llega con los alimentos.',
    'La calculadora lo traduce a vasos de 250 ml y botellas de 500 ml y sugiere cómo repartirlo en tres franjas del día, para que no tengas que tomar todo de golpe.',
  ],
  formula: { texto: 'Agua base = Peso × 35 ml × Factor de clima\nExtra por ejercicio = Minutos × 12 ml\nTotal = Agua base + Extra por ejercicio', variables: ['Factor de clima: 1,0 / 1,1 / 1,2', '35 ml por kg: referencia general para adultos sanos', '12 ml por minuto: reposición aproximada al transpirar'] },
  ejemplo: (r, S) => [`Una persona de 70 kg en clima templado que entrena 45 minutos por día necesita ${S(0)} de agua: ${S(1)} de base y ${S(2)} extra por ejercicio.`, `Equivale a ${S(3)} vasos de 250 ml o ${S(4)} botellas de 500 ml, unos ${S(5)} ml por hora despierto.`],
  faq: [
    { q: '¿Tengo que tomar exactamente esa cantidad?', a: 'No. Es una referencia general. Las necesidades varían con la dieta, la salud, el embarazo o la lactancia y la medicación. Una señal práctica es que la orina sea de color amarillo claro.' },
    { q: '¿Cuentan el café, el mate o los alimentos?', a: 'Las infusiones y buena parte de los alimentos aportan agua, por lo que la necesidad de beber agua pura puede ser algo menor. Esta calculadora estima el total de líquidos a ingerir.' },
    { q: '¿Se puede tomar demasiada agua?', a: 'Sí, en exceso puede causar hiponatremia. Distribuí la ingesta durante el día. Si tenés enfermedades renales o cardíacas, seguí la indicación de tu médico: esta herramienta no es consejo médico.' },
  ],
  relacionadas: ['calculadora-calorias-diarias-tdee-macros', 'calculadora-imc-indice-masa-corporal', 'calculadora-frecuencia-cardiaca-zonas-karvonen', 'calculadora-ritmo-carrera-pace-5k-10k-21k-42k'],
});

L.push({
  slug: 'calculadora-ritmo-carrera-pace-5k-10k-21k-42k', engine: 'ritmo-carrera', categoria: SALUD, appCategory: 'HealthApplication',
  nombre: 'Calculadora de Ritmo de Carrera (Pace) y Proyección 5K, 10K, 21K y 42K',
  titulo: 'Calculadora de Ritmo de Carrera (Pace) y Proyección 5K a 42K',
  descripcion: 'Calculá tu pace en min/km y la velocidad media, y proyectá tus tiempos de 5K, 10K, media maratón y maratón con ritmo constante y fórmula de Riegel.',
  resumen: 'Calcula tu ritmo por kilómetro y proyecta tus tiempos de 5K, 10K, 21K y 42K.',
  inputs: [
    num('distancia', 'Distancia recorrida', 0.5, 100, 0.1, 5, 'num', 'km'),
    num('horas', 'Tiempo: horas', 0, 10, 1, 0, 'int', 'h'),
    num('minutos', 'Tiempo: minutos', 0, 59, 1, 27, 'int', 'min'),
    num('segundos', 'Tiempo: segundos', 0, 59, 1, 30, 'int', 's'),
  ],
  comoFunciona: [
    'El ritmo o pace es el tiempo que tardás en recorrer un kilómetro. Se calcula dividiendo el tiempo total por la distancia. La velocidad media en km/h es la inversa: la distancia dividida por el tiempo en horas.',
    'Para proyectar otras distancias hay dos enfoques. A ritmo constante se multiplica el pace por la distancia, lo cual es optimista en distancias largas. La fórmula de Riegel incorpora la fatiga: el tiempo crece con la distancia elevada a 1,06.',
    'La tabla compara ambas proyecciones para 5K, 10K, media maratón (21,0975 km) y maratón (42,195 km), y el gráfico muestra la diferencia en minutos. Úsalo como referencia para fijar objetivos, no como promesa.',
  ],
  formula: { texto: 'Pace = Tiempo ÷ Distancia\nVelocidad = Distancia ÷ Tiempo (en horas)\nRiegel: T2 = T1 × (D2 ÷ D1)^1,06', variables: ['T1, D1 = tiempo y distancia de tu marca', 'T2, D2 = tiempo y distancia a proyectar', 'Exponente de Riegel 1,06 (corredores entrenados)'] },
  ejemplo: (r, S) => [`Correr 5 km en 27 minutos y 30 segundos equivale a un ritmo de ${S(0)} por km y una velocidad media de ${S(1)}.`, `A ritmo constante, un 10K sería ${S(4)}, una media maratón ${S(5)} y un maratón ${S(6)}; con la fatiga de Riegel, la media maratón pasa a ${r.rows[2].riegel} y el maratón a ${r.rows[3].riegel}.`],
  faq: [
    { q: '¿La proyección de maratón es confiable?', a: 'Es una referencia. Para el maratón influye mucho el entrenamiento específico, la nutrición y las condiciones. Riegel funciona mejor para distancias cercanas a tu marca.' },
    { q: '¿Cómo paso de min/km a km/h?', a: 'Dividí 60 por el pace en minutos: un ritmo de 5:30 min/km equivale a 60 ÷ 5,5 = 10,9 km/h. La calculadora lo hace por vos.' },
    { q: '¿Sirve para caminar o andar en bicicleta?', a: 'Sí para el pace y la velocidad, pero las proyecciones de Riegel están pensadas para carrera a pie. En otras disciplinas la fatiga se comporta diferente.' },
  ],
  relacionadas: ['calculadora-frecuencia-cardiaca-zonas-karvonen', 'calculadora-calorias-diarias-tdee-macros', 'calculadora-agua-diaria-hidratacion', 'calculadora-regla-de-tres-simple-y-compuesta'],
});

L.push({
  slug: 'calculadora-horas-trabajadas-horas-extra', engine: 'horas-extra', categoria: SALUD, appCategory: 'UtilitiesApplication',
  nombre: 'Calculadora de Horas Trabajadas y Horas Extra (50 % y 100 %)',
  titulo: 'Calculadora de Horas Extra al 50 % y 100 % | Horas Trabajadas',
  descripcion: 'Calculá el valor de tu hora, el importe de las horas extra al 50 % y al 100 % y tu remuneración bruta total del mes. Recargos y divisor editables.',
  resumen: 'Calcula el valor de la hora, las horas extra al 50 % y 100 % y la remuneración bruta del mes.',
  inputs: [
    num('sueldo', 'Sueldo bruto mensual', 0, 50000000, 10000, 1000000, 'money'),
    num('divisor', 'Divisor para el valor de la hora', 100, 250, 1, 200, 'int', 'horas'),
    num('dias', 'Días trabajados en el mes', 1, 31, 1, 22, 'int', 'días'),
    num('horasDia', 'Horas normales por día', 1, 12, 0.5, 8, 'num', 'h'),
    num('he50', 'Horas extra con el recargo menor', 0, 200, 0.5, 10, 'num', 'h'),
    num('he100', 'Horas extra con el recargo mayor', 0, 200, 0.5, 4, 'num', 'h'),
    num('rec50', 'Recargo menor', 0, 200, 1, 50, 'pct'),
    num('rec100', 'Recargo mayor', 0, 200, 1, 100, 'pct'),
  ],
  comoFunciona: [
    'El valor de la hora normal se obtiene dividiendo el sueldo mensual por un divisor de horas. En Argentina se suele usar 200 para trabajadores mensualizados (jornada de 48 horas semanales); en otros países y convenios el divisor es distinto, por eso es editable.',
    'Las horas extra se pagan con un recargo sobre el valor de la hora normal: 50 % en días hábiles y 100 % en sábados después de las 13 h, domingos y feriados en la normativa argentina. Los recargos también son editables para adaptarlos a tu país o convenio.',
    'La calculadora suma el sueldo base y el importe de las horas extra, y calcula las horas totales trabajadas. Es una estimación bruta: no descuenta aportes ni impuestos.',
  ],
  formula: { texto: 'Valor hora = Sueldo ÷ Divisor\nHora extra = Valor hora × (1 + Recargo)\nTotal = Sueldo + Horas extra × Valor de la hora extra', variables: ['Divisor: 200 para mensualizados en Argentina (editable)', 'Recargo: 50 % o 100 % según el día y el convenio', 'Resultado bruto, antes de aportes e impuestos'] },
  ejemplo: (r, S) => [`Con un sueldo de $ 1.000.000 y un divisor de 200, la hora normal vale ${S(1)}. Una hora extra al 50 % vale ${S(2)} y al 100 %, ${S(3)}.`, `Con 10 horas al 50 % y 4 al 100 % cobrás ${S(4)} extra y tu remuneración bruta total es de ${S(0)}, con ${S(5)} trabajadas.`],
  faq: [
    { q: '¿Cuándo corresponde el 50 % y cuándo el 100 %?', a: 'En Argentina, el 50 % rige para horas extra en días hábiles y el 100 % para sábados después de las 13 h, domingos y feriados. Otros países y convenios fijan reglas distintas: ajustá los recargos y el divisor.' },
    { q: '¿Hay un límite de horas extra?', a: 'Sí, la normativa laboral limita las horas extra diarias, mensuales y anuales. Consultá los límites aplicables a tu convenio: esta calculadora no los controla.' },
    { q: '¿Es el monto neto que voy a cobrar?', a: 'No. Es el bruto: sobre ese importe se descuentan aportes y, si corresponde, impuestos. Es una estimación y no reemplaza al recibo de sueldo.' },
  ],
  relacionadas: ['calculadora-vacaciones-proporcionales-argentina', 'calculadora-aguinaldo-sac-argentina', 'calculadora-impuesto-ganancias-cuarta-categoria', 'calculadora-salario-neto-espana-irpf'],
});

L.push({
  slug: 'calculadora-nota-necesaria-promedio-ponderado', engine: 'nota-necesaria', categoria: SALUD, appCategory: 'UtilitiesApplication',
  nombre: 'Calculadora de Nota Necesaria para Aprobar (Promedio Ponderado)',
  titulo: 'Nota Necesaria para Aprobar | Calculadora de Promedio Ponderado',
  descripcion: 'Calculá qué nota necesitás en el examen final o la evaluación que falta para aprobar, con promedio ponderado, pesos y nota mínima configurables.',
  resumen: 'Calcula la nota que necesitás en lo que falta para aprobar con un promedio ponderado.',
  inputs: [
    num('n1', 'Nota de la evaluación 1', 0, 100, 0.1, 7, 'num'),
    num('p1', 'Peso de la evaluación 1', 0, 100, 1, 30, 'pct'),
    num('n2', 'Nota de la evaluación 2', 0, 100, 0.1, 5, 'num'),
    num('p2', 'Peso de la evaluación 2', 0, 100, 1, 30, 'pct'),
    num('n3', 'Nota de la evaluación 3', 0, 100, 0.1, 0, 'num'),
    num('p3', 'Peso de la evaluación 3', 0, 100, 1, 0, 'pct'),
    num('aprobar', 'Nota mínima para aprobar', 0, 100, 0.1, 6, 'num'),
    num('maxNota', 'Nota máxima de la escala', 1, 100, 1, 10, 'num'),
  ],
  comoFunciona: [
    'En un promedio ponderado cada evaluación aporta a la nota final según su peso. Si un parcial pesa 30 % y sacaste 7, aporta 2,1 puntos a la nota final.',
    'La calculadora suma los puntos que ya acumulaste y calcula la nota que necesitás en el peso restante para llegar al mínimo de aprobación: es la diferencia entre lo que necesitás y lo que tenés, dividida por el peso que falta.',
    'Te avisa si ya estás aprobado, si es posible aprobar o si la nota necesaria supera el máximo de la escala. La tabla muestra qué nota necesitarías para otras notas finales objetivo.',
  ],
  formula: { texto: 'Nota necesaria = (Nota objetivo − Σ nota × peso) ÷ Peso restante\nPeso restante = 100 % − Σ pesos', variables: ['Σ nota × peso = puntos ya acumulados', 'Nota objetivo = mínimo para aprobar', 'Peso restante = lo que falta evaluar'] },
  ejemplo: (r, S) => [`Con un 7 en una evaluación del 30 % y un 5 en otra del 30 %, acumulás ${S(4)} puntos y quedan ${S(3)} por evaluar.`, `Para llegar a un 6 necesitás sacar ${S(0)} en lo que falta: ${S(1).toLowerCase()}. Tu promedio ponderado actual es ${S(2)}.`],
  faq: [
    { q: '¿Cómo cargo evaluaciones con distinto peso?', a: 'Ingresá cada nota con su porcentaje. Si tenés más de tres evaluaciones, agrupalas: cargá el promedio de un grupo con la suma de sus pesos. Los pesos totales no deben superar el 100 %.' },
    { q: '¿Y si mi escala no es de 0 a 10?', a: 'Cambiá la nota máxima y la nota mínima de aprobación (por ejemplo 0 a 20 con 10, o 0 a 100 con 60). La calculadora funciona con cualquier escala.' },
    { q: '¿Se redondea la nota final?', a: 'Cada institución redondea de forma distinta. Esta calculadora no redondea: si tu escuela redondea hacia arriba, podrías aprobar con una décima menos. Consultá el reglamento.' },
  ],
  relacionadas: ['calculadora-regla-de-tres-simple-y-compuesta', 'calculadora-porcentaje-descuento-e-iva', 'calculadora-edad-exacta-en-dias', 'calculadora-ahorro-programado-meta'],
});

// ---------- ensamblado ----------
const slugs = new Set(datos.map((c) => c.slug));
let agregadas = 0;
for (const def of L) {
  if (slugs.has(def.slug)) continue;
  const valores = Object.fromEntries(def.inputs.map((i) => [i.id, i.default]));
  const r = engines[def.engine](valores);
  const S = (k) => format(r.summary[k].value, r.summary[k].fmt);
  const { ejemplo, ...resto } = def;
  datos.push({ ...resto, ejemplo: ejemplo(r, S) });
  agregadas++;
}
for (const c of datos) for (const s of c.relacionadas ?? []) if (!datos.some((x) => x.slug === s)) throw new Error(`Relacionada inexistente: ${c.slug} -> ${s}`);
writeFileSync(RUTA, JSON.stringify(datos, null, 2) + '\n', 'utf8');
console.log(`Agregadas ${agregadas}; total ${datos.length}`);
