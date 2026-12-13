// Uso: node scripts/generar-lote3.mjs
// Agrega las 6 calculadoras financieras del lote 3 a data/calculadoras.json y enlaza hacia ellas desde las existentes
// (idempotente). Los ejemplos se calculan con los motores reales de src/lib/engines.js.
import { readFileSync, writeFileSync } from 'node:fs';
import { engines } from '../src/lib/engines.js';
import { format } from '../src/lib/format.js';

const RUTA = new URL('../data/calculadoras.json', import.meta.url);
const datos = JSON.parse(readFileSync(RUTA, 'utf8'));

const FIN = 'Finanzas e Inversiones';
const AR = 'Finanzas y Laboral Argentina';

const num = (id, label, min, max, step, def, fmt, suffix) => ({ id, label, min, max, step, default: def, fmt, ...(suffix ? { suffix } : {}) });
const sel = (id, label, def, options) => ({
  id, label, min: Math.min(...options.map((o) => o[0])), max: Math.max(...options.map((o) => o[0])), step: 1e-6, default: def, fmt: 'int',
  options: options.map(([value, lab]) => ({ value, label: lab })),
});

const L = []; // `ejemplos`: valores que pisan los defaults + texto(S), con S(i) = resumen formateado.

L.push({
  slug: 'plazo-fijo-uva-vs-tradicional', engine: 'uva-vs-tradicional', categoria: AR, appCategory: 'FinanceApplication',
  nombre: 'Plazo Fijo UVA vs Tradicional: ¿Cuál Conviene?',
  titulo: 'Plazo Fijo UVA vs Tradicional: ¿Cuál Conviene a 90 o 180 Días?',
  descripcion: 'Compará plazo fijo UVA y tradicional a 90 o 180 días: ganancia real contra la inflación, diferencia neta y la inflación mensual que los empata.',
  resumen: 'Descubrí cuál gana según la inflación que esperás: diferencia neta, ganancia real y punto de empate.',
  inputs: [
    num('monto', 'Monto a invertir', 10000, 100000000, 10000, 1000000, 'money'),
    sel('dias', 'Plazo de la comparación', 180, [[90, '90 días'], [180, '180 días']]),
    num('inflacion', 'Inflación mensual estimada', 0, 20, 0.1, 2, 'pct'),
    num('tasaUva', 'Tasa adicional anual del UVA', 0, 10, 0.1, 1, 'pct'),
    num('tna', 'TNA del plazo fijo tradicional', 0, 150, 0.25, 22, 'pct'),
  ],
  comoFunciona: [
    'Paso 1: en el plazo fijo tradicional la tasa es fija y conocida. La calculadora supone que lo renovás cada 30 días reinvirtiendo capital e intereses, a la misma TNA, hasta completar el plazo elegido.',
    'Paso 2: en el plazo fijo UVA tu capital se actualiza por el coeficiente CER (que sigue a la inflación) y sobre ese capital ajustado se suma una tasa adicional anual.',
    'Paso 3: para saber si ganaste de verdad, cada monto final se divide por la inflación acumulada del período. Lo que queda por encima de tu inversión inicial es ganancia real; si es negativo, perdiste poder de compra.',
    'Paso 4: se calcula la inflación mensual de empate. Si creés que los precios van a subir más que ese número, conviene el UVA; si creés que van a subir menos, conviene el tradicional. La tabla prueba distintos escenarios de inflación.',
  ],
  formula: {
    texto: 'Tradicional = Monto × (1 + TNA × 30 ÷ 365)^(días ÷ 30)\nUVA = Monto × (1 + inflación)^(días ÷ 30) × (1 + tasa UVA × días ÷ 365)\nGanancia real = Final ÷ (1 + inflación)^(días ÷ 30) − Monto',
    variables: ['TNA = tasa nominal anual del plazo fijo tradicional', 'inflación = inflación mensual estimada (decimal)', 'tasa UVA = tasa adicional anual que paga el banco sobre el capital ajustado'],
  },
  ejemplos: [
    { valores: {}, texto: (S) => `Ejemplo 1: $ 1.000.000 a 180 días con 2 % de inflación mensual, UVA + 1 % y TNA 22 %. El UVA termina en ${S(2)} y el tradicional en ${S(3)}: diferencia de ${S(1)}. Para empatar, la inflación debería ser de ${S(6)} mensual.` },
    { valores: { monto: 500000, dias: 90, inflacion: 1.2, tna: 24 }, texto: (S) => `Ejemplo 2: $ 500.000 a 90 días con inflación baja (1,2 % mensual) y TNA 24 %. Conviene: ${S(0).toLowerCase()}. El UVA llega a ${S(2)} y el tradicional a ${S(3)}; la ganancia real del tradicional es de ${S(5)}.` },
  ],
  faq: [
    { q: '¿Cuál es el plazo mínimo de un plazo fijo UVA?', a: 'La Comunicación A 8246 del BCRA (2025) fija 90 días de mínimo para los depósitos UVA con opción de cancelación anticipada de personas humanas. Algunas modalidades y bancos exigen plazos mayores: revisá las condiciones antes de invertir.' },
    { q: '¿Qué pasa si precancelo el plazo fijo UVA?', a: 'En las modalidades precancelables se puede pedir a partir de los 30 días, pero perdés el ajuste por inflación y cobrás una tasa fija que define el banco, normalmente menor a la de un plazo fijo tradicional.' },
    { q: '¿El plazo fijo UVA siempre le gana a la inflación?', a: 'Acompaña al índice CER, que refleja la inflación con algunas semanas de rezago. Si la inflación se acelera, el ajuste llega tarde; si se desacelera, puede rendir por encima del IPC del período.' },
    { q: '¿La comparación incluye impuestos?', a: 'No. Muestra montos brutos con los supuestos que cargues. El tratamiento impositivo de los plazos fijos depende de tu situación y puede cambiar, así que consultá la norma vigente o a tu contador.' },
  ],
  relacionadas: ['simulador-plazo-fijo-uva', 'cuotas-sin-interes-vs-contado', 'rendimiento-ahorro-dolares', 'plazo-fijo-vs-dolar'],
});

L.push({
  slug: 'interes-compuesto-aportes', engine: 'interes-aportes', categoria: FIN, appCategory: 'FinanceApplication',
  nombre: 'Interés Compuesto con Aportes y Capitalización',
  titulo: 'Interés Compuesto con Aportes: Capitalización Diaria, Mensual o Anual',
  descripcion: 'Simulá capital inicial más aportes mensuales eligiendo la capitalización. Mirá cuánto aportaste, cuánto son intereses y la tabla año por año.',
  resumen: 'Proyectá aportes mensuales eligiendo capitalización diaria, mensual, trimestral, semestral o anual.',
  inputs: [
    num('capital', 'Capital inicial', 0, 100000000, 1000, 100000, 'money'),
    num('aporte', 'Aporte mensual', 0, 5000000, 1000, 20000, 'money'),
    num('tasa', 'Tasa de interés anual (nominal)', 0, 100, 0.1, 10, 'pct'),
    num('anios', 'Plazo', 1, 50, 1, 15, 'int', 'años'),
    sel('frecuencia', 'Frecuencia de capitalización', 12, [[365, 'Diaria'], [12, 'Mensual'], [4, 'Trimestral'], [2, 'Semestral'], [1, 'Anual']]),
    sel('momento', 'Cuándo hacés el aporte', 0, [[0, 'A fin de mes'], [1, 'Al inicio del mes']]),
  ],
  comoFunciona: [
    'Paso 1: la tasa nominal anual se convierte en tasa efectiva anual (TEA) según cada cuánto se capitalizan los intereses. Cuanto más frecuente es la capitalización, mayor es la TEA.',
    'Paso 2: la TEA se lleva a su equivalente mensual, para poder combinarla con un aporte que hacés una vez por mes.',
    'Paso 3: mes a mes se suman el interés sobre el saldo y tu aporte, antes o después del interés según cuándo lo deposites.',
    'Paso 4: al final de cada año se separa lo que salió de tu bolsillo de lo que generaron los intereses. El resumen indica en qué año los intereses anuales empiezan a superar a tus aportes anuales.',
  ],
  formula: {
    texto: 'TEA = (1 + tasa ÷ f)^f − 1\ni = (1 + TEA)^(1 ÷ 12) − 1\nSaldo = C × (1 + i)^n + A × [((1 + i)^n − 1) ÷ i]   (el término de A × (1 + i) si aportás al inicio)',
    variables: ['C = capital inicial; A = aporte mensual', 'f = capitalizaciones por año', 'n = meses = años × 12'],
  },
  ejemplos: [
    { valores: {}, texto: (S) => `Ejemplo 1 (pesos): $ 100.000 iniciales más $ 20.000 por mes durante 15 años al 10 % anual con capitalización mensual dan ${S(0)}. Aportaste ${S(1)} y los intereses suman ${S(2)}.` },
    { valores: { capital: 5000, aporte: 200, tasa: 7, anios: 25, frecuencia: 1 }, texto: (S) => `Ejemplo 2 (dólares): US$ 5.000 iniciales y US$ 200 por mes durante 25 años al 7 % con capitalización anual terminan en ${S(0).replace('$', 'US$')}, de los cuales ${S(2).replace('$', 'US$')} son intereses (${S(3)} del total).` },
  ],
  faq: [
    { q: '¿Qué capitalización conviene más, diaria o mensual?', a: 'Para ahorrar, cuanto más frecuente mejor, aunque la diferencia entre diaria y mensual es chica: con 10 % nominal la TEA pasa de 10,47 % a 10,52 %. Para una deuda ocurre al revés.' },
    { q: '¿Qué diferencia hay entre TNA y TEA?', a: 'La TNA es la tasa anual sin contar la reinversión de intereses. La TEA sí la incluye y es la que permite comparar productos con distinta frecuencia de capitalización.' },
    { q: '¿Cambia mucho aportar al inicio o a fin de mes?', a: 'Aportando al inicio cada depósito trabaja un mes más, así que el resultado de tus aportes crece en una proporción igual a la tasa mensual. En plazos largos puede sumar una cifra relevante.' },
    { q: '¿El resultado descuenta inflación e impuestos?', a: 'No. Es una proyección nominal y bruta con tasa constante. Para estimar el poder de compra futuro podés usar la tasa real (tasa menos inflación) o nuestra calculadora de inflación acumulada.' },
  ],
  relacionadas: ['interes-compuesto', 'rendimiento-ahorro-dolares', 'calculadora-interes-simple-vs-compuesto', 'conversor-tna-a-tea'],
});

L.push({
  slug: 'cuotas-sin-interes-vs-contado', engine: 'cuotas-comparador', categoria: AR, appCategory: 'FinanceApplication',
  nombre: '¿En Cuántas Cuotas Conviene? 3, 6, 12 o 18 vs Contado',
  titulo: '3, 6, 12 o 18 Cuotas vs Contado: ¿Qué Conviene con Inflación?',
  descripcion: 'Compará a la vez contado con descuento contra 3, 6, 12 y 18 cuotas fijas, con o sin recargo, traídas a pesos de hoy según la inflación estimada.',
  resumen: 'Compará todos los planes de cuotas a la vez, con su recargo, contra el pago contado con descuento.',
  inputs: [
    num('precio', 'Precio de lista', 1000, 100000000, 1000, 600000, 'money'),
    num('descuento', 'Descuento por pago contado', 0, 60, 0.5, 15, 'pct'),
    num('inflacion', 'Inflación mensual estimada', 0, 20, 0.1, 2, 'pct'),
    num('recargo3', 'Recargo total en 3 cuotas (0 = sin interés)', 0, 300, 0.5, 0, 'pct'),
    num('recargo6', 'Recargo total en 6 cuotas', 0, 300, 0.5, 0, 'pct'),
    num('recargo12', 'Recargo total en 12 cuotas', 0, 300, 0.5, 15, 'pct'),
    num('recargo18', 'Recargo total en 18 cuotas', 0, 300, 0.5, 35, 'pct'),
    sel('primerPago', 'Cuándo pagás la primera cuota', 1, [[0, 'En el momento de la compra'], [1, 'Con el próximo resumen']]),
  ],
  comoFunciona: [
    'Paso 1: para cada plan se calcula la cuota fija: precio de lista más el recargo, dividido por la cantidad de cuotas.',
    'Paso 2: cada cuota futura se descuenta por la inflación acumulada hasta el mes en que la pagás. Así se obtiene su valor presente: cuánto representa en pesos de hoy.',
    'Paso 3: se suman los valores presentes de cada plan y se comparan con el precio de contado ya rebajado. Gana la opción con menor costo real.',
    'Paso 4: la tabla muestra la inflación mensual de empate de cada plan, es decir, desde qué inflación ese plan pasa a ser más barato que pagar de contado.',
  ],
  formula: {
    texto: 'Cuota = Precio × (1 + recargo) ÷ n\nValor presente = Σ Cuota ÷ (1 + inflación)^k\nConviene la opción con menor valor presente',
    variables: ['n = cantidad de cuotas (3, 6, 12 o 18)', 'k = meses hasta pagar cada cuota', 'contado = precio × (1 − descuento)'],
  },
  ejemplos: [
    { valores: {}, texto: (S) => `Ejemplo 1: un producto de $ 600.000 con 15 % de descuento de contado, inflación del 2 % mensual, 3 y 6 cuotas sin interés, 12 cuotas con 15 % de recargo y 18 con 35 %. Resultado: ${S(0).toLowerCase()} (${S(3)}): con ese descuento, ningún plan de cuotas, ni siquiera los sin interés, queda más barato en pesos de hoy.` },
    { valores: { precio: 1200000, descuento: 5, inflacion: 3, recargo12: 0, recargo18: 20 }, texto: (S) => `Ejemplo 2: una heladera de $ 1.200.000 con solo 5 % de descuento, 3 % de inflación mensual, 12 cuotas sin interés y 18 con 20 %. Resultado: ${S(0).toLowerCase()} de ${S(4)}; en pesos de hoy ahorrás ${S(2)} frente al contado.` },
  ],
  faq: [
    { q: '¿Cuotas sin interés o descuento de contado?', a: 'Depende de la inflación y del tamaño del descuento. Con descuentos altos e inflación baja suele ganar el contado; con inflación alta y varias cuotas sin interés, las cuotas. Probá tus números y mirá la inflación de empate.' },
    { q: '¿Qué es el recargo de un plan de cuotas?', a: 'Es cuánto más pagás en total respecto del precio de lista. Si un producto de $ 100.000 queda en 12 cuotas de $ 10.000, pagás $ 120.000: el recargo es del 20 %.' },
    { q: '¿Qué pasa si tengo la plata para pagar de contado?', a: 'Podés pagar en cuotas y dejar el dinero invertido. En ese caso usá en el campo de inflación el rendimiento mensual que obtenés, siempre que lo puedas mantener durante todo el plan.' },
    { q: '¿Las cuotas sin interés tienen costos ocultos?', a: 'A veces el precio de lista ya incluye el costo financiero, o la tarjeta cobra cargos e impuestos. Compará siempre contra el mejor precio de contado que consigas y revisá el costo financiero total (CFT).' },
  ],
  relacionadas: ['calculadora-cuotas-sin-interes-vs-contado-argentina', 'pago-minimo-tarjeta-credito', 'plazo-fijo-uva-vs-tradicional', 'calculadora-porcentaje-descuento-e-iva'],
});

L.push({
  slug: 'pago-minimo-tarjeta-credito', engine: 'pago-minimo-tarjeta', categoria: FIN, appCategory: 'FinanceApplication',
  nombre: 'Calculadora de Pago Mínimo de Tarjeta de Crédito',
  titulo: 'Pago Mínimo de Tarjeta de Crédito: Cuánto Cuesta (Argentina y México)',
  descripcion: 'Cuánto tardás en saldar tu tarjeta pagando el mínimo o un monto fijo, cuánto pagás de intereses e IVA y qué cuota te libra de la deuda en un año.',
  resumen: 'Mirá cuánto tiempo y dinero cuesta pagar solo el mínimo de la tarjeta, y cómo salir antes.',
  inputs: [
    sel('modo', 'Cómo vas a pagar', 1, [[1, 'Mínimo como % del saldo (Argentina)'], [2, 'Pago mínimo de México (regla Banxico)'], [3, 'Un monto fijo todos los meses']]),
    num('deuda', 'Deuda actual de la tarjeta', 1000, 10000000, 1000, 500000, 'money'),
    num('tna', 'Tasa de interés anual (sin IVA)', 0, 250, 0.5, 80, 'pct'),
    num('iva', 'IVA sobre intereses (AR 21 %, MX 16 %)', 0, 27, 0.5, 21, 'pct'),
    num('pctMin', 'Porcentaje mínimo del saldo (modo %)', 1, 30, 0.5, 5, 'pct'),
    num('piso', 'Pago mínimo nunca menor a (modo %)', 0, 500000, 500, 10000, 'money'),
    num('limite', 'Límite de crédito (modo México)', 1000, 10000000, 1000, 800000, 'money'),
    num('pagoFijo', 'Monto fijo mensual (modo fijo)', 100, 5000000, 100, 60000, 'money'),
    num('cargos', 'Seguros y comisiones por mes', 0, 100000, 100, 0, 'money'),
  ],
  comoFunciona: [
    'Paso 1: cada mes se calcula el interés sobre el saldo (tasa anual ÷ 12), se le agrega el IVA y los cargos fijos que indiques.',
    'Paso 2: se determina el pago. En el modo de porcentaje es ese porcentaje del saldo más intereses, IVA y cargos, con un piso mínimo. En el modo México es el mayor entre 1,5 % del saldo más intereses e IVA, y 1,25 % del límite de crédito (Circular 13/2011 de Banxico). En el modo fijo pagás siempre lo mismo.',
    'Paso 3: lo que queda del pago después de intereses, IVA y cargos es lo único que reduce la deuda. El proceso se repite hasta llegar a cero, sin sumar compras nuevas.',
    'Paso 4: como referencia se calcula la cuota fija que dejaría la deuda en cero en 12 meses.',
  ],
  formula: {
    texto: 'Interés = Saldo × tasa ÷ 12        IVA = Interés × tasa de IVA\nSaldo nuevo = Saldo + Interés + IVA + Cargos − Pago\nCuota a 12 meses = Deuda × r ÷ (1 − (1 + r)^−12) + Cargos',
    variables: ['r = tasa anual ÷ 12 × (1 + IVA)', 'Pago mínimo MX = máx(1,5 % del saldo + interés + IVA ; 1,25 % del límite)', 'No se suman compras nuevas ni cargos por mora'],
  },
  ejemplos: [
    { valores: {}, texto: (S) => `Ejemplo 1 (Argentina): una deuda de $ 500.000 con tasa del 80 % anual más IVA, pagando 5 % del saldo más intereses (nunca menos de $ 10.000). Tardás ${S(0)} y pagás ${S(4)} en total, con ${S(2)} de intereses. La cuota para salir en 12 meses es de ${S(7)}.` },
    { valores: { modo: 2, deuda: 20000, tna: 60, iva: 16, limite: 30000 }, texto: (S) => `Ejemplo 2 (México): deuda de $ 20.000 MXN, límite de $ 30.000 y tasa anual del 60 % más IVA, pagando solo el mínimo. Empezás pagando ${S(1)}, tardás ${S(0)} y terminás pagando ${S(4)}.` },
  ],
  faq: [
    { q: '¿Qué pasa si pago solo el mínimo de la tarjeta?', a: 'No entrás en mora, pero el saldo impago genera intereses e IVA todos los meses. Buena parte del pago se va en costo financiero y la deuda baja muy lentamente.' },
    { q: '¿Cómo se calcula el pago mínimo en México?', a: 'Banxico fija como piso el mayor entre: 1,5 % del saldo revolvente al corte más intereses e IVA, o 1,25 % del límite de crédito. El emisor puede pedir un monto mayor; verificá tu estado de cuenta.' },
    { q: '¿Cómo se calcula el pago mínimo en Argentina?', a: 'No hay un porcentaje único: cada entidad define el método y lo informa en el resumen y el contrato. Usá el modo de porcentaje y ajustalo hasta que el primer pago coincida con tu resumen.' },
    { q: '¿La tasa de interés es lo mismo que el CFT o el CAT?', a: 'No. El CFT (Argentina) y el CAT (México) incluyen además comisiones, seguros e impuestos. Cargá la tasa de interés en su campo y los cargos mensuales aparte.' },
  ],
  relacionadas: ['cuotas-sin-interes-vs-contado', 'prestamo-sistema-frances', 'conversor-tna-a-tea', 'interes-compuesto-aportes'],
});

L.push({
  slug: 'rendimiento-ahorro-dolares', engine: 'ahorro-dolares', categoria: FIN, appCategory: 'FinanceApplication',
  nombre: 'Calculadora de Rendimiento de Ahorro en Dólares y USDT',
  titulo: 'Rendimiento de Ahorro en Dólares y Stablecoins (USDT) | Calculadora',
  descripcion: 'Proyectá tus ahorros en USD o USDT: compará dinero quieto contra cuenta remunerada o staking, con aportes mensuales y efecto de la inflación.',
  resumen: 'Compará tus dólares quietos contra un rendimiento anual en cuenta remunerada o stablecoins.',
  inputs: [
    num('inicial', 'Ahorro inicial', 0, 1000000, 100, 3000, 'usd', 'US$'),
    num('aporte', 'Aporte mensual', 0, 50000, 10, 100, 'usd', 'US$'),
    num('apyCuenta', 'Rendimiento anual (APY) cuenta remunerada', 0, 20, 0.1, 3.5, 'pct'),
    num('apyStaking', 'Rendimiento anual (APY) alternativa / staking', 0, 30, 0.1, 6, 'pct'),
    num('anios', 'Plazo', 1, 30, 1, 5, 'int', 'años'),
    num('inflacionUsd', 'Inflación anual en dólares estimada', 0, 15, 0.1, 3, 'pct'),
  ],
  comoFunciona: [
    'Paso 1: partís de tu ahorro inicial y sumás el aporte al final de cada mes en los tres escenarios.',
    'Paso 2: el APY es un rendimiento anual efectivo, así que se convierte a su equivalente mensual antes de aplicarlo al saldo.',
    'Paso 3: el escenario quieto no genera nada; los otros dos reinvierten lo ganado. La diferencia con el quieto es lo que dejás de ganar por no mover el dinero.',
    'Paso 4: se descuenta la inflación en dólares para mostrar el poder de compra. Los APY son supuestos editables: no son una oferta ni están garantizados.',
  ],
  formula: {
    texto: 'i = (1 + APY)^(1 ÷ 12) − 1\nSaldo del mes = Saldo anterior × (1 + i) + Aporte\nPoder de compra = Saldo ÷ (1 + inflación USD)^años',
    variables: ['APY = rendimiento anual efectivo', 'Escenario quieto: APY = 0 %', 'No incluye comisiones de compra, retiro ni impuestos'],
  },
  ejemplos: [
    { valores: {}, texto: (S) => `Ejemplo 1: US$ 3.000 iniciales y US$ 100 por mes durante 5 años. Quietos son ${S(2)}; al 3,5 % anual, ${S(1)}; al 6 %, ${S(0)}. La inflación deja el dinero quieto con un poder de compra de ${S(5)}.` },
    { valores: { inicial: 10000, aporte: 0, apyCuenta: 4, apyStaking: 8, anios: 3 }, texto: (S) => `Ejemplo 2: US$ 10.000 sin aportes durante 3 años. Al 4 % llegás a ${S(1)} y al 8 % a ${S(0)}, contra ${S(2)} guardados sin rendimiento.` },
  ],
  faq: [
    { q: '¿Es seguro generar rendimiento con USDT?', a: 'No equivale a un depósito bancario. Hay riesgo de la plataforma, del emisor de la moneda estable (puede perder la paridad) y de cambios de tasa, y no suele existir seguro de depósitos. No pongas dinero que no puedas arriesgar.' },
    { q: '¿Qué diferencia hay entre APY y APR?', a: 'El APR es la tasa anual sin reinversión; el APY incluye el interés compuesto. Si una plataforma informa APR, el rendimiento efectivo con reinversión mensual es levemente mayor.' },
    { q: '¿Cuánto rinden los dólares quietos?', a: 'Nada en términos nominales, y pierden poder de compra al ritmo de la inflación en dólares. Con 3 % anual, US$ 1.000 compran en cinco años lo que hoy compran unos US$ 863.' },
    { q: '¿Tengo que pagar impuestos por los rendimientos?', a: 'Puede corresponder, según tu país y tu situación (por ejemplo, ante ARCA en Argentina o el SAT en México). La calculadora muestra valores brutos: consultá con un contador.' },
  ],
  relacionadas: ['plazo-fijo-vs-dolar', 'interes-compuesto-aportes', 'simulador-dca-inversion-periodica', 'plazo-fijo-uva-vs-tradicional'],
});

L.push({
  slug: 'punto-de-equilibrio-negocio', engine: 'equilibrio-negocio', categoria: FIN, appCategory: 'FinanceApplication',
  nombre: 'Punto de Equilibrio para Emprendedores',
  titulo: 'Punto de Equilibrio de tu Negocio: Cuánto Vender al Mes y por Día',
  descripcion: 'Sumá alquiler, sueldos y servicios, descontá comisiones y descubrí cuántas unidades vender por mes y por día para cubrir costos y ganar.',
  resumen: 'Para emprendedores: gastos detallados, comisiones de cobro y cuánto vender por día.',
  inputs: [
    num('alquiler', 'Alquiler mensual', 0, 50000000, 1000, 400000, 'money'),
    num('sueldos', 'Sueldos y cargas', 0, 100000000, 1000, 900000, 'money'),
    num('servicios', 'Servicios (luz, internet, software)', 0, 20000000, 1000, 150000, 'money'),
    num('otros', 'Otros costos fijos', 0, 50000000, 1000, 100000, 'money'),
    num('precio', 'Precio de venta por unidad', 1, 10000000, 1, 8000, 'money'),
    num('costoVariable', 'Costo variable por unidad', 0, 10000000, 1, 3200, 'money'),
    num('comision', 'Comisiones e impuestos sobre la venta', 0, 60, 0.1, 8, 'pct'),
    num('dias', 'Días de venta por mes', 1, 31, 1, 26, 'int', 'días'),
    num('ganancia', 'Ganancia mensual que querés obtener', 0, 100000000, 1000, 800000, 'money'),
  ],
  comoFunciona: [
    'Paso 1: se suman los costos fijos, los que pagás aunque no vendas nada: alquiler, sueldos, servicios y otros.',
    'Paso 2: se calcula el margen de contribución: lo que deja cada venta después de restar su costo variable y las comisiones o impuestos proporcionales a la venta.',
    'Paso 3: dividiendo los costos fijos por ese margen se obtiene la cantidad mínima de unidades, redondeada hacia arriba. Multiplicada por el precio da la facturación mínima.',
    'Paso 4: se reparte entre tus días de venta para tener una meta diaria y se repite el cálculo sumando la ganancia que querés obtener.',
  ],
  formula: {
    texto: 'Margen de contribución = Precio × (1 − comisión) − Costo variable\nUnidades de equilibrio = Costos fijos ÷ Margen de contribución\nUnidades objetivo = (Costos fijos + Ganancia) ÷ Margen de contribución',
    variables: ['Costos fijos = alquiler + sueldos + servicios + otros', 'comisión = % de la venta que se llevan medios de pago, plataformas e impuestos', 'Se asume un solo producto o un ticket promedio'],
  },
  ejemplos: [
    { valores: {}, texto: (S) => `Ejemplo 1 (cafetería en Argentina): costos fijos de ${S(3)}, ticket de $ 8.000, costo variable de $ 3.200 y 8 % de comisiones. Cada venta deja ${S(4)}; necesitás ${S(0)} ventas al mes (${S(1)}). Para ganar $ 800.000 hacen falta ${S(6)} ventas.` },
    { valores: { alquiler: 12000, sueldos: 30000, servicios: 3000, otros: 2000, precio: 250, costoVariable: 90, comision: 4, dias: 30, ganancia: 20000 }, texto: (S) => `Ejemplo 2 (taquería en México): costos fijos de $ 47.000 MXN, orden de $ 250 con costo de $ 90 y 4 % de comisión. El equilibrio es de ${S(0)} órdenes al mes (${S(1)}); para ganar $ 20.000 necesitás ${S(6)} órdenes.` },
  ],
  faq: [
    { q: '¿Qué es un costo fijo y qué es un costo variable?', a: 'El fijo se paga aunque no vendas (alquiler, sueldos fijos, abonos). El variable aparece con cada venta (materia prima, envase, envío, comisión por cobro).' },
    { q: '¿Cómo calculo el punto de equilibrio si vendo muchos productos?', a: 'Usá el ticket promedio como precio y el costo promedio por ticket como costo variable. La estimación es razonable mientras la mezcla de productos no cambie demasiado.' },
    { q: '¿Tengo que incluir mi propio sueldo?', a: 'Sí. Si trabajás en el negocio, sumá a los costos fijos lo que necesitás cobrar; si no, el equilibrio va a parecer más fácil de alcanzar de lo que es.' },
    { q: '¿Qué hago si el margen de contribución es negativo?', a: 'Significa que perdés dinero en cada venta y vender más empeora el resultado. Tenés que subir el precio, bajar el costo variable o reducir las comisiones.' },
  ],
  relacionadas: ['calculadora-punto-de-equilibrio-break-even', 'retorno-de-inversion-roi', 'prestamo-sistema-frances', 'pago-minimo-tarjeta-credito'],
});

// ---------- ensamblado ----------
for (const def of L) {
  const { ejemplos, ...resto } = def;
  const base = Object.fromEntries(def.inputs.map((i) => [i.id, i.default]));
  const ejemplo = ejemplos.map(({ valores, texto }) => {
    const r = engines[def.engine]({ ...base, ...valores });
    return texto((k) => format(r.summary[k].value, r.summary[k].fmt));
  });
  const nueva = { ...resto, ejemplo };
  const pos = datos.findIndex((c) => c.slug === def.slug);
  if (pos === -1) datos.push(nueva);
  else datos[pos] = nueva;
}

// Enlaces entrantes desde las calculadoras ya existentes: cada una suma un enlace a una del lote 3 (ocupa el último lugar).
const ENTRANTES = {
  'interes-compuesto': 'interes-compuesto-aportes',
  'inflacion-acumulada': 'cuotas-sin-interes-vs-contado',
  'plazo-fijo-vs-dolar': 'rendimiento-ahorro-dolares',
  'prestamo-sistema-frances': 'pago-minimo-tarjeta-credito',
  'retorno-de-inversion-roi': 'punto-de-equilibrio-negocio',
  'simulador-plazo-fijo-uva': 'plazo-fijo-uva-vs-tradicional',
  'conversor-tna-a-tea': 'pago-minimo-tarjeta-credito',
  'simulador-dca-inversion-periodica': 'rendimiento-ahorro-dolares',
  'calculadora-ahorro-programado-meta': 'interes-compuesto-aportes',
  'calculadora-punto-de-equilibrio-break-even': 'punto-de-equilibrio-negocio',
  'calculadora-cuotas-sin-interes-vs-contado-argentina': 'cuotas-sin-interes-vs-contado',
};
for (const [slug, destino] of Object.entries(ENTRANTES)) {
  const c = datos.find((x) => x.slug === slug);
  // Sin lista propia se muestran las de su misma categoría: se parte de esas.
  const actuales = c.relacionadas ?? datos.filter((x) => x.slug !== slug && x.categoria === c.categoria).map((x) => x.slug).slice(0, 4);
  if (!actuales.includes(destino)) c.relacionadas = [...actuales.slice(0, 3), destino];
}

for (const c of datos) for (const s of c.relacionadas ?? []) if (!datos.some((x) => x.slug === s)) throw new Error(`Relacionada inexistente: ${c.slug} -> ${s}`);
writeFileSync(RUTA, JSON.stringify(datos, null, 2) + '\n', 'utf8');
console.log(`Total ${datos.length}`);
