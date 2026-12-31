// Contratos de src/ui/ (ADR 0001, secciones 2 y 3). exports: nombre -> aridad o "valor"; importa: rutas de src/ sin .js
/** Base común (estado, navegación y util-dom). NO la usa paso2-config: el ADR no le permite navegacion. */
const conBase = (...otros) => ['ui/estado', 'ui/navegacion', 'ui/util-dom', ...otros];
const PERFILES = 'perfiles/perfiles';
const VISOR = 'ui/visor';
const FORMATO = 'ui/formato';
const MOTOR = 'motor/motor';

/** @type {Record<string, {exports: Record<string, number|'valor'>, importa: string[]}>} */
export const CONTRATOS = {
    'ui/util-dom': { exports: { $: 1, escapar: 1 }, importa: [] },
    'ui/estado': {
        exports: {
            estado: 'valor',
            matrizModelo: 0,
            crearPieza: 1,
            piezaActiva: 0,
            matrizPieza: 1,
            copiasTotales: 0,
            piezasParaMotor: 0,
            valoresActuales: 0,
            guardarPreferencias: 0,
            guardarPropias: 0,
            cargarPreferencias: 0,
        },
        importa: [PERFILES, 'almacen', 'motor/transformar', 'motor/tipos-linea', 'ui/avanzado'],
    },
    'ui/navegacion': {
        exports: {
            iniciarNavegacion: 0,
            mostrar: 1,
            irA: 1,
            abrirHoja: 1,
            cerrarHojas: 0,
            alMostrarPaso: 1,
            irAPaso1: 0,
        },
        importa: ['ui/estado', 'ui/util-dom'],
    },
    'ui/paso1-modelo': {
        exports: { iniciarPaso1: 0, alCambiarImpresora: 0, elegirOtroModelo: 0, mostrarRecientes: 0 },
        importa: conBase(
            VISOR,
            'ui/litofania',
            'ui/torres',
            'ui/placa-qr',
            'ui/llavero',
            MOTOR,
            PERFILES,
            'almacen',
            'ui/recientes',
            'ui/ajuste-modelo',
            'ui/piezas-ui',
        ),
    },
    'ui/acomodo': {
        exports: { acomodarPiezas: 1 },
        importa: ['config', 'motor/piezas', 'motor/transformar', PERFILES, 'ui/estado'],
    },
    'ui/ajuste-modelo': {
        exports: { crearAjuste: 1 },
        importa: ['ui/estado', 'ui/util-dom', FORMATO, 'motor/transformar', PERFILES, 'config'],
    },
    'ui/piezas-ui': {
        exports: { crearPiezas: 1 },
        importa: ['ui/estado', 'ui/util-dom', 'config', 'motor/piezas', 'ui/acomodo', 'ui/copias-ui'],
    },
    'ui/copias-ui': {
        exports: { crearCopias: 1 },
        importa: ['ui/estado', 'ui/util-dom', 'config', 'motor/piezas'],
    },
    'ui/torres': {
        exports: { prepararTorre: 1 },
        importa: ['perfiles/torres', PERFILES, MOTOR, 'ui/util-dom', FORMATO],
    },
    'ui/placa-qr': {
        exports: { prepararPlaca: 1, nombrePlaca: 1 },
        importa: [MOTOR, 'motor/placa-medidas', 'ui/util-dom', 'ui/placa-imagen'], // placa-imagen con import() dinámico
    },
    'ui/llavero': {
        exports: { prepararLlavero: 1, nombreLlavero: 1 },
        importa: [
            MOTOR,
            'motor/llavero',
            'motor/llavero-medidas',
            'motor/placa-medidas',
            'ui/llavero-imagen',
            'ui/llavero-colores',
            'ui/util-dom',
            FORMATO,
        ],
    },
    'ui/llavero-imagen': { exports: { analizarDibujo: 1 }, importa: ['ui/llavero-colores'] },
    'ui/llavero-colores': {
        exports: { separarColores: 2, nivelesDeColor: 2, aHex: 1, MAXIMO_COLORES: 'valor' },
        importa: [],
    },
    'ui/placa-imagen': {
        exports: { luminancias: 1, buscarQr: 1, esDestacado: 1, analizarLamina: 1 },
        importa: [],
    },
    'ui/recientes': {
        exports: { iniciarRecientes: 1, mostrarRecientes: 0, programarGuardado: 0, guardarPendiente: 0 },
        importa: ['almacen', 'ui/estado', 'ui/navegacion', 'ui/util-dom', FORMATO],
    },
    'ui/impresoras': {
        exports: { iniciarImpresoras: 1, dibujarImpresoraElegida: 0 },
        importa: conBase(PERFILES, 'ui/formulario-impresora'),
    },
    'ui/formulario-impresora': {
        exports: { iniciarFormularioImpresora: 1 },
        importa: conBase(PERFILES, 'perfiles/generico'),
    },
    'ui/paso2-config': {
        exports: { iniciarPaso2: 0, dibujarOpciones: 0, resumenPersonal: 1 },
        importa: [
            'ui/estado',
            'ui/acomodo',
            'ui/util-dom',
            'ui/impresoras',
            'ui/avanzado',
            'ui/cambios',
            'ui/materiales',
            'ui/iconos-relleno',
            PERFILES,
            'perfiles/torres',
        ],
    },
    'ui/cambios': {
        exports: { crearCambios: 1, resumenCambios: 1 },
        importa: ['perfiles/cambios', 'ui/util-dom'],
    },
    'ui/vista-capas': {
        exports: { iniciarVistaCapas: 0, armarVistaPrevia: 0 },
        importa: conBase(VISOR, FORMATO, MOTOR, 'motor/tipos-linea', PERFILES, 'config', 'ui/pausas-ui'),
    },
    'ui/pausas-ui': {
        exports: { conectarPausas: 1, dibujarPausas: 0, ponerPausasEnAlturas: 2 },
        importa: ['ui/estado', 'ui/util-dom', FORMATO, 'motor/tipos-linea', PERFILES],
    },
    'ui/paso3-laminar': {
        exports: { iniciarPaso3: 1 },
        importa: conBase(MOTOR, PERFILES, 'perfiles/cambios', 'perfiles/torres', 'config', 'ui/acomodo'),
    },
    'ui/paso4-resultado': {
        exports: { iniciarPaso4: 1, mostrarResultado: 0 },
        importa: conBase(
            'ui/vista-capas',
            'ui/paso2-config',
            FORMATO,
            'ui/materiales',
            'motor/pausas',
            PERFILES,
            'perfiles/cambios',
        ),
    },
    'ui/visor-cara': { exports: { crearSelectorCara: 1 }, importa: [] },
    'ui/visor-recorridos': { exports: { crearRecorridos: 1 }, importa: ['motor/tipos-linea'] },
    'ui/visor-cama': { exports: { reemplazarCama: 3 }, importa: [] },
    'ui/visor': { exports: { crearVisor: 1 }, importa: ['ui/visor-cara', 'ui/visor-recorridos', 'ui/visor-cama'] },
    'ui/actualizacion': { exports: { registrarServiceWorker: 0 }, importa: ['ui/util-dom'] },
};
