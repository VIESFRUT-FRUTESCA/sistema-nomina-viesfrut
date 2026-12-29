/* =====================================================================
   MANUAL DE USO · pasos para operar el sistema. Se muestra desde el
   asistente IA (📖) y es la base de conocimiento que la IA consulta
   para orientar al usuario (herramienta manual_sistema).
   ===================================================================== */
const MANUAL = [
  { id: 'acceso', t: 'Ingreso al sistema', v: '', x: `Enlace único: https://viesfrut-frutesca.github.io/sistema-nomina-viesfrut/ (también desde los accesos del Escritorio).
- Ingrese con su **usuario y contraseña**. Si es la primera vez, el sistema puede pedirle cambiar la contraseña.
- La base está en la nube (Supabase): cada cambio se guarda al instante y los demás equipos lo ven en vivo. El punto junto al ícono 💾 indica si hay cambios por guardar; **Ctrl + S** fuerza el guardado.
- En el celular use «📲 Instalar en el celular» para tenerlo como aplicación.
- Si la base no abre después de varios días sin uso (plan gratuito de Supabase se pausa a los 7 días), el superusuario debe reactivar el proyecto «nomina-viesfrut» en Supabase. Modo de emergencia con la copia de Dropbox: agregar **?dropbox=1** al enlace.
- Los permisos dependen del perfil: cada usuario ve solo los módulos habilitados en Accesos y seguridad.` },
  { id: 'flujo', t: 'Flujo general de la nómina (semana y mes)', v: '', x: `1. **Labores diarias**: Campo, Empaque y Cosecha (y Novedades: permisos, feriados, faltas).
2. **Aprobaciones**: el jefe de área o asistente ingresa → el supervisor del sector aprueba cada día por hacienda/empaque → el analista corrige lo observado → la Gerencia de RRHH aprueba la nómina para pago.
3. **Cierre de semana** (Rol operativo / Cierres y respaldos): se calcula el rol semanal, se aplican las cuotas de préstamos y EPPs y se genera el respaldo de pago (bancos, Cooperco, cheques).
4. **Quincena** (administrativos) y **cierre de mes**: nómina operativa del corte (4–5 semanas; la última se paga en el líquido de fin de mes) y nómina administrativa del mes calendario.
5. **Reportes**: nóminas, IESS, provisiones, asientos contables, archivos de pago, estudio actuarial.
Cortes 2026: ene 1–4, feb 5–8, mar 9–12, abr 13–17, may 18–21, jun 22–25, jul 26–30, ago 31–34, sep 35–39, oct 40–43, nov 44–47, dic 48–52/53 (ver Cierres y respaldos › Calendario de pagos).` },
  { id: 'personal', t: 'Personal: crear, editar y dar de baja', v: 'personal', x: `Menú **Nómina › Personal**. Use los filtros bajo cada encabezado; clic en una fila abre la ficha.
**Crear colaborador** (botón de nuevo colaborador): el asistente va por pasos.
- Paso 1: tipo y número de identificación, apellidos y nombres completos, género, cargo y centro de costo (contratistas: elegir el contratista).
- Paso 2: fecha de nacimiento, fecha de ingreso real, tipo de contrato, sueldo y jornada (horas), décimos/fondos en rol (SI/NO), forma de pago y cuenta.
- **La nómina no se elige**: al seleccionar el sub cargo, la matriz de cargos llena el cargo y la nómina (OPERATIVA o ADMINISTRATIVA) y pone las condiciones de esa nómina para el 13ro y 14to. Una modalidad distinta pide el motivo.
- **⚖ Revisar nómina según matriz**: compara todas las fichas activas con la matriz, muestra las diferencias y aplica solo lo que se marque.
- Al elegir el sub cargo se habilitan los pasos siguientes en cascada. Si faltan datos el sistema avisa y permite guardar.
**Editar**: abra la ficha, cambie y guarde; se recalculan beneficios, nómina y vacaciones de la vista abierta. Los cambios de contrato (eventual → indefinido, sueldo, jornada) quedan en el historial de contratos.
**Salida**: registre la **fecha de salida y el motivo** en la ficha. El acceso al sistema del colaborador se bloquea automáticamente.
**Fechas:** la **fecha del contrato (aviso de entrada al IESS)** es la fecha legal: la usan la planilla IESS, el SUT, décimos, fondos de reserva, vacaciones, roles y el estudio actuarial. La **fecha de ingreso real** es solo una referencia histórica y no aparece en archivos legales. Los periodos anteriores en el grupo (salidas, reingresos, traspasos) van en la pestaña **Historial laboral**.
Datos que conviene tener completos: fecha de nacimiento, género, código de ocupación IESS, forma de pago/cuenta (los usan el SUT, el IESS y el estudio actuarial).` },
  { id: 'campo', t: 'Campo: ingreso de labores', v: 'campo', x: `Menú **Operativa › Campo**. Programa de trabajo diario por cargo.
1. Elija la fecha y la hacienda.
2. El sistema propone al personal de la hacienda en su labor con el hectareaje sugerido (según la frecuencia y el tarifario).
3. Ajuste cantidades, quite o agregue personas y pulse **Registrar**.
- La tarifa sale del tarifario de Parámetros; la labor entra al rol semanal de cada trabajador.
- Una semana **cerrada** no se puede modificar; para corregir hay que reabrirla (administrador, con motivo).` },
  { id: 'empaque', t: 'Empaque: procesos y cajas', v: 'empaque', x: `Menú **Operativa › Empaque**.
1. Empaque y responsables.
2. Fecha, empacadora, empresa, proceso y cajas por tipo (ajustadas a 43 lb).
3. Abrir el proceso: el sistema arma la plantilla con el personal de la cuadrilla (A = Quimí, B = Molina, C = Cruz) según su cargo; ajústela y registre.
- Al cerrar el proceso se generan los pagos por caja de cada persona.
- En Reportes › Resumen de pago semanal se ve el costo por caja y las cajas por cuadrilla.` },
  { id: 'cosecha', t: 'Cosecha', v: 'cosecha', x: `Menú **Operativa › Cosecha**.
- El proceso lo abre el jefe de empaque. El recibidor de fruta (anotadora de cinta) lo toma, elige el contratista, arma las palancas y al terminar registra el **ratio real** y los racimos del día.
- Registro manual (sin proceso de empaque): racimos cosechados por cuadrilla; se reparten en partes iguales y el autorizado se calcula con los racimos por persona/día de Parámetros.
- «Reabrir cosecha» elimina los pagos generados para volver a cerrarla.` },
  { id: 'novedades', t: 'Novedades (permisos, feriados, faltas)', v: 'novedades', x: `Menú **Operativa › Novedades**. Permisos médicos, calamidad doméstica, paternidad, feriados y faltas injustificadas. Se registran como labores administrativas y entran a la nómina del periodo. Las solicitudes pueden requerir aprobación.
**Fondos de reserva** (Nómina › Otros ingresos y descuentos › Ingresos): cargue cada mes el archivo del IESS «Nómina de Solicitud de Acumulación». Con derecho y sin fecha de solicitud se paga en el rol; con fecha, en la planilla del IESS. Revise la vista previa y pulse **Aplicar**.` },
  { id: 'aprob', t: 'Aprobaciones', v: 'aprob', x: `Menú **Control › Aprobaciones** (el número rojo indica pendientes).
El supervisor del sector revisa y aprueba cada día por hacienda/empaque; lo observado vuelve al analista para corregir; la Gerencia de RRHH aprueba la nómina semanal para pago. Una nómina devuelta debe corregirse y cerrarse otra vez.` },
  { id: 'roloper', t: 'Rol operativo: semana y mes', v: 'operativa', x: `Menú **Operativa › Rol operativo**. Pestañas: Pagos semanales, Roles semanales, Resumen, Bancos, Conciliación, Otros ingresos y descuentos, Décimos y beneficios, Personal operativo.
**Cerrar la semana**: revise el rol (ingreso, IESS, préstamos, EPPs, líquido) y pulse **Cerrar semana**. Se aplican las cuotas y se guarda el respaldo de pago. Archivos: Banco Pichincha, Cooperco, cheques.
**Reabrir semana**: solo administrador, indicando el motivo; recuerde volver a cerrarla.
**Cerrar el mes**: en «Resumen/Nómina operativa del mes» pulse **Cerrar mes y guardar respaldo** (avisa si quedan semanas abiertas). La conciliación compara lo calculado con la nómina entregada.` },
  { id: 'roladm', t: 'Rol administrativo', v: 'administrativo', x: `Menú **Administrativo › Rol administrativo** (solo perfiles con acceso a la nómina administrativa). Pestañas: Roles del mes (en proceso), Quincena, Otros ingresos y descuentos, Décimos y beneficios, Personal administrativo.
1. En **Otros ingresos y descuentos** registre los ingresos y descuentos: uno por uno, con la **plantilla de Excel** o cargando el libro de la nómina administrativa. En **Fijos y cuotas** se guardan los que se repiten (subsidios, pensión, préstamos en cuotas) y en **Movilización** la condición de cada cargo o persona: **local** o **provincial** (tarifa por día hábil del corte de pago, sin feriados, vacaciones ni permisos) o **fija mensual**. Los festivos se registran en Parámetros › Calendario de pagos: en el mes pulse **Ver días y festivos** y luego el día para registrar, **trasladar** o quitar un festivo. Los días hábiles cambian al instante y, si la movilización ya estaba incorporada en un mes abierto, el rol se corrige solo; ahí se ve la cuenta de días hábiles del corte. Pulse **Incorporar ahora** para llevarlos al mes: puede repetirlo, no duplica.
2. Genere la **quincena** (anticipo) en la fecha del calendario.
3. Revise los roles y **cierre el mes**: la nómina pasa a Nóminas y se guarda el respaldo.
**Buscar y filtrar** (en todas las pestañas): escriba en 🔍 para buscar en toda la tabla, o pulse el embudo junto al título de una columna para buscar y marcar valores (en columnas de valores: desde / hasta). Los totales, la impresión y el Excel toman solo lo filtrado; el **cierre del mes siempre incluye a todo el personal**. «Quitar filtros» vuelve a mostrar todo.` },
  { id: 'descuentos', t: 'Otros ingresos y descuentos', v: 'descuentos', x: `Menú **Nómina › Otros ingresos y descuentos**. Elija la **nómina** (**Ambas** muestra juntos todos los registros del mes para revisar los totales; o solo administrativa u operativa), el **mes** y si va a registrar **Ingresos** o **Descuentos**. En la **administrativa** el valor entra una vez en el rol del mes; en la **operativa** el valor mensual se **divide para las semanas del corte** (o se aplica completo en una sola semana, si la elige). Quien sale o ingresa a mitad del corte lo lleva solo en sus semanas. Si alguna semana ya está cerrada, la **última semana** descuenta o paga lo pendiente para completar el valor del mes.
**Ingresos**: Registro del mes (uno por uno o con Excel), Por persona, Fijos, Movilización (administrativa) y Fondos de reserva.
**Descuentos**: Registro del mes, Por persona, Fijos y cuotas, Préstamos, y EPPs y uniformes.
**Cargar por Excel** (horas extras y demás): en Registro del mes pulse **Plantilla del mes**, llene los valores **en dólares** y use **Cargar Excel**. Revise la vista previa y pulse **Aplicar**. Puede repetir la carga: el valor nuevo reemplaza al anterior, no se suma. El mismo archivo sirve para las dos nóminas: cada persona entra en su rol.
**Préstamos del BIESS**: en Descuentos › Registro del mes use **BIESS quirografarios** o **BIESS hipotecarios** y elija el archivo tal como se baja (planillaBiess….xls). Las dos planillas son iguales por dentro: el botón define en qué rubro se descuenta. Se busca a cada persona por su cédula y se suman todos sus préstamos. Cargue la planilla de cada empresa por separado.
**Extensión de cónyuge y pensión alimenticia**: si alguien las tuvo en la última nómina guardada y no las tiene este mes, sale un aviso con cuántos son en cada nómina. Pulse **Revisar y traer** para registrarlas con el mismo valor o corregirlo.
**Todo lo de la nómina**: junto a lo registrado salen los valores que calcula el sistema (IESS, quincena, préstamos aprobados, EPPs, décimos mensualizados y fondos de reserva), marcados como «Calculado». La casilla de arriba del resumen los oculta. En los meses ya entregados se ven los valores de esa nómina.
**Resumen por rubro**: pulse una cuenta para ver a la derecha su detalle; **Todos los descuentos** vuelve a la lista completa.
**Por persona**: muestra todas las columnas; pulse una celda para registrar o corregir el valor.
- Los fijos, las cuotas y la movilización se llevan al mes con **Incorporar ahora**.
- **Ingresos y salidas dentro del mes** (administrativa): el sueldo se paga por los días del mes desde el ingreso o hasta la salida, y la movilización por los días hábiles que le corresponden, sea local, provincial, con otra tarifa o fija. Los **ingresos fijos** (subsidio de vivienda, bonificación…) se registran por su valor mensual y se pagan con esa misma proporción, salvo el **subsidio de vivienda**, que va por días del mes sobre 30, igual que el sueldo; los descuentos fijos no se reducen. Quien sale permanece en el rol de su último mes. La fecha de ingreso es la del contrato.
- **Personal administrativo nuevo**: aparece una alerta 🔔 en el Rol administrativo y en Movilización hasta que se le asigne su condición (o «No aplica»).
- Una semana cerrada no admite cambios: reábrala o elija otra semana del corte.
- Las horas extras de la operativa suman en la semana y, desde el corte de diciembre 2026, también en el total del mes.
- Las cuotas de préstamos y EPPs se aplican al **cerrar la semana** (en la administrativa, los préstamos con cuota mensual, al **cerrar el mes**).
- Los anticipos de décimos y utilidades se registran aquí y se descuentan al pagar el beneficio.` },
  { id: 'prestamos', t: 'Préstamos y anticipos', v: 'prestamos', x: `Menú **Nómina › Préstamos y anticipos**.
1. **Nueva solicitud**: elija al colaborador (sus datos salen de la ficha), escriba monto, número de cuotas, primera cuota y motivo, y confirme el jefe inmediato. El sistema da un **código único** (ANT-año-número).
2. **Registrar e imprimir**: sale el formulario VF-GTH-DOC lleno para la firma del colaborador. Lleva el **logo de la empresa** del trabajador (se cambia en Parámetros, en «Empresas del grupo»). Al imprimirlo le llega la alerta al **jefe inmediato** (número rojo en el menú). Si el jefe no tiene usuario, elija «Otro», y cuando firme el papel regístrelo en la solicitud.
3. El jefe pulsa **Doy mi consentimiento** y la solicitud pasa a la **Gerencia de Talento Humano**. En **Para evaluar con Gerencia** está el listado; «Imprimir listado» lo saca para revisarlo con Gerencia General.
4. Al **Aprobar** se confirma monto, cuotas, semana de transferencia y primera cuota. El valor aparece en **Varios** del reporte de pago de esa semana y las cuotas quedan asentadas. Si cambia el monto o las cuotas, imprima otra vez para que firme.
- **Operativa**: cuotas semanales, se descuentan al cerrar la semana. **Administrativa**: cuotas mensuales, se descuentan al cerrar el mes.
- **Préstamos y saldos**: lo que debe cada persona, su cuota, el calendario de pagos y si todavía registra labores.
- **Aprobar las cuotas del mes** (desde la semana 52 de 2026): en Otros ingresos y descuentos › Descuentos › **Préstamos** elija el mes. Salen las cuotas por semana de las dos nóminas; pulse **Aprobar para el rol** o **No descontar este mes**. Lo que no se aprueba no se descuenta, y el rol lo avisa antes de cerrar.
- **Cargar control de préstamos (Excel)**: lee el archivo de control (pendientes, liquidados y lista de descuentos mensuales). Revise la vista previa y la cuota de cada uno y pulse **Cargar al sistema**. Se puede repetir: lo que ya existe se actualiza, no se duplica.
- **Saldo completo a quien ya no trabaja**: al generar el pago de una semana, si la persona no registra labores ni novedades en la semana siguiente (o ya tiene fecha de salida), se le descuenta todo lo que debe, hasta donde alcance su pago. El rol de la semana muestra la lista: si alguien va a volver, pulse **Solo la cuota**. Si su área aún no carga labores de esa semana, queda **Por confirmar** y solo va la cuota.` },
  { id: 'nominas', t: 'Nóminas (consulta de meses cerrados)', v: 'nomina', x: `Menú **Nómina › Nóminas**. Pestañas: Nóminas mensuales (cerradas, operativas y administrativas), Nómina operativa del mes, Detalle semanal, Cálculo mensual y Liquidación de contratistas. Los meses en proceso se trabajan en Rol operativo y Rol administrativo; al cerrarse aparecen aquí.` },
  { id: 'beneficios', t: 'Beneficios sociales (décimos y bonificaciones)', v: 'beneficios', x: `Menú **Nómina › Beneficios sociales**. Pestañas: Décimo tercero, Décimo cuarto, Bonificaciones adicionales, Periodos y estado.
- **Décimo tercero**: 1/12 de lo aportable al IESS de diciembre del año anterior a noviembre; se descuenta lo mensualizado en rol y los anticipos.
- **Décimo cuarto**: SBU × días × jornada ÷ 360, de marzo a febrero (región Costa).
- Proceso: **abrir** (borrador para validar) → revisar → **cerrar**. Al cerrar se guarda un respaldo con código y un ZIP por empresa: archivo SUT, planilla, Banco Pichincha, Cooperco, cheques, resumen y asiento contable. Reabrir anula el cierre.
- Bonificaciones: se generan como movimientos BONIFICACION y salen en la columna BONIFICACION de la nómina.` },
  { id: 'cargas', t: 'Cargas familiares y utilidades', v: 'cargas', x: `Menú **Nómina › Cargas y utilidades**. Registre las cargas familiares (hijos, cónyuge; con fecha de nacimiento y discapacidad). Utilidades: 15% (10% por días trabajados y 5% por días × cargas familiares).` },
  { id: 'reportes', t: 'Reportes de nómina', v: 'reportes', x: `Menú **Nómina › Reportes de nómina**. Elija año, semana o mes rápido, empresa y centro de costo (los filtros aplican a todos los reportes).
- Roles individuales semanal/mensual (PDF o Excel), Nómina operativa, administrativa y consolidada, Archivo de pago bancario, Planilla IESS y provisiones, Nómina contable y asientos (una por empresa), Resumen de pago semanal, Resumen por centro de costo.
- **Estudio actuarial**: un Excel por empresa con la plantilla del actuario (jubilación patronal y desahucio). Corte por meses (normalmente 1 de enero a 31 de diciembre). Toma las nóminas **cerradas**; los meses aún abiertos (p. ej. diciembre) se proyectan con el promedio de cada persona y el archivo sale PRELIMINAR; al cerrar el mes, descárguelo otra vez y sale DEFINITIVO. Está en la pestaña **📐 Estudio actuarial** (arriba, junto a «Reportes de nómina»): elija Desde/Hasta (mes), población y descargue por empresa o todas en ZIP. Registre una vez el RUC de cada empresa en esa pestaña y revise la hoja OBSERVACIONES (fichas sin fecha de nacimiento o sexo, más de 20 años de servicio).` },
  { id: 'cierres', t: 'Cierres y respaldos (calendario de pagos)', v: 'cierres', x: `Menú **Nómina › Cierres y respaldos**. Siga el calendario: cierre cada semana (anticipo semanal), genere la quincena y cierre el fin de mes. Cada cierre guarda un **respaldo** con el detalle de pago para consultarlo o descargarlo después. Un respaldo reemplazado o anulado queda en el historial. «Reabrir mes» permite corregir y volver a cerrar.` },
  { id: 'param', t: 'Parámetros', v: 'param', x: `Menú **Sistema › Parámetros** (administrador). Tarifarios de campo y contratistas, esquemas autorizados (FLA), labores por cargo, matriz de cargos, administradores por lote, calendario, configuración (SBU, % IESS, días de mes completo, etc.). Los cambios se aplican a los registros nuevos y a los cálculos.
- **Configuración de campo** (antes en Campo › Configuración): Esquema autorizado (FLA), Programa de campo, Labores por cargo y Administradores por sector están en pestañas de Parámetros (los lotes y sus hectáreas, en Lotes y áreas de producción). La asignación de responsables por lote (lotero, deshojador, etc.) se hace en Campo › Asignación de lotes. En Campo quedan Programa del día, Asignación de lotes, Lotes y áreas, Equipos y labores y Reportes.
- **Rubros de nómina**: en qué nómina se usa cada ingreso o descuento, rubros propios para detallar los «otros» y movilización por sub cargo.
- **Configuración › Empresas del grupo**: registro general de cada empresa (razón social, RUC o cédula del empleador doméstico, tipo de empleador, aplicación en el sistema y empresa en la que se contabiliza). *Activa* opera en personal, nómina y reportes; *Histórica* se mantiene para historial y nóminas cerradas; *No aplica* queda solo registrada. Con **＋ Incorporar empresa** se añade una nueva y aparece en todas las listas del sistema. El RUC registrado aquí es el que usan el estudio actuarial y los archivos legales. **Representantes legales**: en las sociedades se registran el gerente general y el presidente; en personas naturales y empleadores domésticos el representante es su titular. Solo en la empresa que representan no perciben décimos ni utilidades y aportan al IESS como directivos; afiliados en otra empresa del grupo se calculan como cualquier trabajador.
- **Lotes y áreas de producción**: matriz oficial de haciendas, lotes y hectáreas (área total, renovación, virosis y productiva), base de presupuestos y de la cobertura de labores y asignaciones. Se importa desde el Excel «LOTES DE FINCA CON SUS ÁREAS DE PRODUCCIÓN» con vista previa de diferencias; los responsables por lote se conservan. En **Campo › Lotes y áreas** cada usuario la consulta según su alcance (todas, por sector o por hacienda; el administrador de campo solo su hacienda) y en **Campo › Equipos y labores** ve las labores por cargo y por trabajador de la hacienda.
- **Zonas y sectores**: las **zonas** (ZONA I, II, III; antes «sectores») reparten el hectareaje total de la empresa entre las haciendas; se ven y se asignan en el cuadro «Zonas de la empresa» de Lotes y áreas de producción (o en Accesos › Zonas de supervisión). Los **sectores** (A, B, C) solo dividen una hacienda que tiene más de un administrador: en **Administradores por sector** cada administrador es un sector con sus lotes; con un solo administrador toda la hacienda es Sector A. El personal operativo se asigna por lotes. Todo cambio de zona o de división pide desde qué corte rige (inicio de mes o de año): los periodos anteriores conservan la estructura con que se trabajaron y los cambios futuros se muestran como «programados».` },
  { id: 'datos', t: 'Datos y reportes (importar / exportar)', v: 'datos', x: `Menú **Sistema › Datos y reportes**. Consulta de todas las labores (formato de 21 columnas de los archivos de ingreso), salidas a Excel, importación de archivos (paquetes de labores y nóminas entregadas) y respaldo del sistema.` },
  { id: 'accesos', t: 'Accesos y seguridad', v: 'accesos', x: `Menú **Sistema › Accesos y seguridad** (superusuario). Usuarios (solo para colaboradores activos del personal), perfiles y permisos por módulo (ver / editar / exportar), llave de empresa y auditoría de cambios. Al procesar la salida de un colaborador su acceso se bloquea. Siempre debe quedar al menos un superusuario activo.` },
  { id: 'ia', t: 'Asistente IA', v: '', x: `Botón de la nube (esquina inferior derecha). Responde preguntas sobre **cómo usar el sistema** (usa este manual) y **consulta datos ingresados**: personal y fichas, labores por semana/hacienda/labor, roles semanales, nóminas mensuales e historial, préstamos y descuentos, estado de cierres, décimos y estudio actuarial.
- Solo lee información: no modifica datos. Para cambios indica la pantalla donde hacerlo.
- Respeta los permisos del usuario: quien no tiene acceso a la nómina administrativa no recibe esos datos.
- Ejemplos: «¿Cuánto se pagó la semana 49 por hacienda?», «¿Qué semanas de diciembre faltan cerrar?», «Ficha de Aguilera Byron», «¿Cómo cierro la quincena?».` },
  { id: 'problemas', t: 'Problemas frecuentes', v: '', x: `- **No me deja editar labores de una semana**: la semana está cerrada; un administrador debe reabrirla (con motivo) y luego volver a cerrarla.
- **La nómina del mes no cuadra con la entregada**: revise Rol operativo › Conciliación (lista las diferencias por persona).
- **Falta una persona en el rol**: verifique que su ficha esté activa, con fecha de ingreso y en la empresa/centro de costo correctos, y que tenga labores registradas en la semana.
- **El sistema no carga / “sin sesión”**: vuelva a ingresar; si persiste, el proyecto de Supabase puede estar pausado.
- **Un usuario no ve un módulo**: revise su perfil en Accesos y seguridad.` }
];
function manualBuscar(q) {
  const w = norm(q || '').split(/\s+/).filter(x => x.length > 2);
  const sc = s => { const t = norm(s.t + ' ' + s.x); return w.reduce((a, x) => a + (norm(s.t).includes(x) ? 5 : 0) + (t.split(x).length - 1), 0); };
  const R = MANUAL.map(s => ({ s, p: sc(s) })).filter(x => !w.length || x.p > 0).sort((a, b) => b.p - a.p).slice(0, w.length ? 3 : MANUAL.length);
  return R.map(({ s }) => ({ seccion: s.t, pantalla: s.v || null, contenido: s.x }));
}
function manualHTML() { return MANUAL.map(s => `<section id="mn-${s.id}" style="margin-bottom:14px"><h3 style="margin:6px 0">${esc(s.t)}</h3><div class="small">${iaMd(s.x)}</div></section>`).join(''); }
function verManual(id) {
  modal(`<h3>📖 Manual de uso del sistema</h3><div class="row" style="gap:6px;flex-wrap:wrap;margin-bottom:8px">${MANUAL.map(s => `<button class="btn sm" data-mn="${s.id}">${esc(s.t)}</button>`).join('')}</div>
   <div id="mnBody" style="max-height:60vh;overflow:auto;padding-right:6px">${manualHTML()}</div>
   <div class="row" style="margin-top:10px;justify-content:flex-end;gap:6px"><button class="btn" id="mnPr">Imprimir / PDF</button><button class="btn pri" id="mnX">Cerrar</button></div>`, B => {
    $('#mnX').onclick = closeModal;
    $$('[data-mn]', B).forEach(b => b.onclick = () => $('#mn-' + b.dataset.mn)?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    $('#mnPr').onclick = async () => { const w = await ventanaImpresion('Manual del sistema de nómina'); if (!w) return; w.document.write(`<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Manual del Sistema de Nómina</title><style>body{font:12px system-ui,Segoe UI,sans-serif;margin:24px;max-width:820px}h1{font-size:20px}h3{border-bottom:1px solid #ccc;padding-bottom:3px}ul{margin:4px 0 4px 18px}</style></head><body><h1>${esc(DB.config.empresa || 'VIESFRUT')} · Manual de uso del Sistema de Nómina</h1><p>Actualizado ${fmtDate(todayIso())}</p>${manualHTML()}<script>setTimeout(()=>window.print(),400)<\/script></body></html>`); w.document.close(); };
    if (id) setTimeout(() => $('#mn-' + id)?.scrollIntoView({ block: 'start' }), 50);
  });
}
