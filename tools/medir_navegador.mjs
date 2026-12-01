// T-127. Mide el frontend compilado, en Chrome aislado y con datos locales.
import assert from 'node:assert/strict';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { extname, relative, resolve } from 'node:path';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.T127_PLAYWRIGHT_DIR || 'playwright-core');
const compilacion = resolve(process.argv[2] || 'Front/dist');
const muestras = Number(process.argv[3] ?? 3);
assert(Number.isInteger(muestras) && muestras >= 1 && muestras <= 7, 'Usa entre 1 y 7 muestras por escenario.');
assert((await stat(resolve(compilacion, 'index.html'))).isFile(), 'Primero compila el frontend.');

const TIPOS = {
    '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
    '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg', '.avif': 'image/avif', '.ico': 'image/x-icon', '.woff2': 'font/woff2',
};
const ESCENARIOS = [
    { ruta: '/', nombre: 'inicio', titulo: /Biblioteca Solón Argüello/ },
    { ruta: '/eventos', nombre: 'agenda', titulo: /Participa en lo que viene/, actividad: 'Taller local de lectura 1' },
];
const PERFILES = [
    { nombre: 'escritorio', viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1, cpu: 1 },
    { nombre: 'movil_emulado', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, cpu: 4,
        isMobile: true, hasTouch: true, red: { latency: 80, downloadThroughput: 500_000, uploadThroughput: 125_000 } },
];

// El reloj solo decide que las actividades sigan siendo visibles en otra fecha de ejecución.
const fecha = new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 10);
const actividades = Array.from({ length: 6 }, (_, i) => {
    const orden = i + 1;
    return {
        nombre: `Taller local de lectura ${orden}`, tipo: ['Taller', 'Club', 'Visita guiada'][i % 3],
        descripcion: 'Actividad ficticia para medir la carga y el filtrado de la agenda de la biblioteca.',
        fecha, inicio: '10:00', fin: '11:30', espacio: 'Sala de lectura', cupo: '20', inscripcion: true,
        publico: 'Público general', responsable: '', materiales: '', folio: `AC-00000${orden}`,
        slug: `taller-local-${orden}`, estado: 'publicada', actualizado: fecha, publicadaEl: fecha,
        sesiones: [{ id: `sesion-${orden}`, fecha, inicio: '10:00', fin: '11:30', espacio: 'Sala de lectura',
            cupo: 20, estado: 'programada', registroAbierto: true }],
    };
});

function responderJson(respuesta, estado, datos) {
    respuesta.writeHead(estado, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    respuesta.end(JSON.stringify(datos));
}

const servidor = createServer(async (solicitud, respuesta) => {
    try {
        const url = new URL(solicitud.url, origen);
        const ruta = decodeURIComponent(url.pathname);
        if (solicitud.method !== 'GET') {
            responderJson(respuesta, 405, { detail: 'Solo lectura de prueba.' });
            return;
        }
        if (ruta === '/api/cuentas/configuracion') {
            responderJson(respuesta, 200, { url: origen, clavePublicable: 'sb_publishable_t127_ficticia' });
            return;
        }
        if (ruta === '/api/actividades/publicas') {
            responderJson(respuesta, 200, { total: actividades.length, pagina: 0, actividades });
            return;
        }
        if (ruta === '/api/contenidos/publicos') {
            responderJson(respuesta, 200, []);
            return;
        }
        if (ruta === '/api/instagram/publicaciones') {
            responderJson(respuesta, 200, { publicaciones: [], desactualizado: false });
            return;
        }
        if (ruta.startsWith('/api/')) {
            responderJson(respuesta, 404, { detail: 'Ruta sin datos ficticios.' });
            return;
        }

        const extension = extname(ruta);
        const archivo = extension ? resolve(compilacion, `.${ruta}`) : resolve(compilacion, 'index.html');
        const recorrido = relative(compilacion, archivo);
        if (recorrido.startsWith('..') || ruta.includes('\\') || ruta.split('/').some(pieza => pieza.startsWith('.'))) {
            respuesta.writeHead(404).end();
            return;
        }
        const ficha = await stat(archivo);
        if (!ficha.isFile()) {
            respuesta.writeHead(404).end();
            return;
        }
        const etag = `"${ficha.size}-${ficha.mtimeMs}"`;
        const cabeceras = { 'Content-Type': TIPOS[extname(archivo)] ?? 'application/octet-stream',
            ETag: etag, 'Last-Modified': ficha.mtime.toUTCString() };
        if (archivo.endsWith('index.html')) cabeceras['Cache-Control'] = 'no-cache';
        const vigente = solicitud.headers['if-none-match']
            ? solicitud.headers['if-none-match'] === etag
            : solicitud.headers['if-modified-since'] === cabeceras['Last-Modified'];
        if (vigente) {
            respuesta.writeHead(304, cabeceras).end();
            return;
        }
        respuesta.writeHead(200, { ...cabeceras, 'Content-Length': ficha.size });
        createReadStream(archivo).pipe(respuesta);
    } catch (error) {
        respuesta.writeHead(error.code === 'ENOENT' ? 404 : 500).end();
    }
});

// Chrome usa este proxy para destinos externos. El servidor rechaza todo sin reenviar.
const proxy = createServer((_solicitud, respuesta) => respuesta.writeHead(403).end());
proxy.on('connect', (_solicitud, cliente) => cliente.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n'));

function escucharLocal(servidorLocal) {
    return new Promise((resolver, rechazar) => {
        servidorLocal.once('error', rechazar);
        servidorLocal.listen(0, '127.0.0.1', () => resolver(`http://127.0.0.1:${servidorLocal.address().port}`));
    });
}

function cerrarServidor(servidorLocal) {
    return new Promise(resolver => servidorLocal.close(resolver));
}

async function prepararMedicion(contexto, pagina, perfil) {
    await pagina.addInitScript(() => {
        window.lcpT127 = null;
        new PerformanceObserver(lista => {
            const entradas = lista.getEntries();
            if (entradas.length) window.lcpT127 = entradas.at(-1).startTime;
        }).observe({ type: 'largest-contentful-paint', buffered: true });
    });
    const medicion = await contexto.newCDPSession(pagina);
    await medicion.send('Performance.enable');
    if (perfil.cpu !== 1) await medicion.send('Emulation.setCPUThrottlingRate', { rate: perfil.cpu });
    if (perfil.red) {
        await medicion.send('Network.enable');
        await medicion.send('Network.emulateNetworkConditionsByRule', { offline: false, matchedNetworkConditions: [
            { urlPattern: '', ...perfil.red },
        ] });
    }
    return medicion;
}

async function metricas(medicion) {
    return Object.fromEntries((await medicion.send('Performance.getMetrics')).metrics.map(({ name, value }) => [name, value]));
}

const redondear = valor => Math.round(valor * 10) / 10;
function cpuMs(inicio, fin, nombre) {
    if (!Number.isFinite(fin[nombre])) return null;
    return redondear(1_000 * (fin[nombre] - (fin[nombre] >= inicio[nombre] ? inicio[nombre] : 0)));
}

async function medirVisita(pagina, medicion, escenario, carga) {
    const errores = [];
    const erroresJs = [];
    const solicitudesExternas = new Set();
    const alResponder = respuesta => {
        if (respuesta.url().startsWith(origen + '/') && respuesta.status() >= 400) {
            errores.push(`${respuesta.status()} ${new URL(respuesta.url()).pathname}`);
        }
    };
    const alFallarJs = error => erroresJs.push(error.message);
    const alPedir = solicitud => {
        if (/^https?:/.test(solicitud.url()) && !solicitud.url().startsWith(origen + '/')) {
            solicitudesExternas.add(new URL(solicitud.url()).host);
        }
    };
    pagina.on('response', alResponder);
    pagina.on('pageerror', alFallarJs);
    pagina.on('request', alPedir);
    try {
        const antes = await metricas(medicion);
        const respuesta = carga === 'fria'
            ? await pagina.goto(origen + escenario.ruta, { waitUntil: 'load' })
            : await pagina.reload({ waitUntil: 'load' });
        assert.equal(respuesta?.status(), 200, `La página ${escenario.ruta} debe cargar.`);
        await pagina.getByRole('heading', { level: 1, name: escenario.titulo }).waitFor({ state: 'visible' });
        if (escenario.actividad) await pagina.getByText(escenario.actividad, { exact: true }).first().waitFor({ state: 'visible' });
        await pagina.waitForLoadState('networkidle');
        await pagina.waitForFunction(() => Number.isFinite(window.lcpT127)
            && performance.getEntriesByName('first-contentful-paint').length > 0, undefined, { timeout: 5_000 });
        const datos = await pagina.evaluate(urlLocal => {
            const navegacion = performance.getEntriesByType('navigation')[0];
            const recursos = performance.getEntriesByType('resource').filter(recurso => recurso.name.startsWith(urlLocal + '/'));
            const fcp = performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? null;
            const recursosMayores = recursos.filter(recurso => recurso.transferSize > 0)
                .toSorted((a, b) => b.transferSize - a.transferSize).slice(0, 5)
                .map(recurso => ({ ruta: new URL(recurso.name).pathname, bytes: recurso.transferSize }));
            return {
                ttfbMs: navegacion.responseStart, cargaMs: navegacion.loadEventEnd,
                fcpMs: fcp, lcpMs: window.lcpT127, recursos: recursos.length + 1,
                bytes: [navegacion, ...recursos].reduce((suma, recurso) => suma + recurso.transferSize, 0),
                agenteUsuario: navigator.userAgent, recursosMayores,
            };
        }, origen);
        const despues = await metricas(medicion);
        assert.deepEqual(erroresJs, [], 'No se esperaban errores JS durante la visita.');
        assert.deepEqual(errores, [], 'Falta resolver una respuesta local de la página.');
        return { ...datos, erroresHttp: errores.length, erroresJs: erroresJs.length,
            cpuPrincipalMs: cpuMs(antes, despues, 'TaskDuration'), cpuJsMs: cpuMs(antes, despues, 'ScriptDuration'),
            heapJsBytes: despues.JSHeapUsedSize ?? null, destinosExternosRechazados: [...solicitudesExternas].sort() };
    } finally {
        pagina.off('response', alResponder);
        pagina.off('pageerror', alFallarJs);
        pagina.off('request', alPedir);
    }
}

function mediana(valores) {
    const finitos = valores.filter(Number.isFinite).toSorted((a, b) => a - b);
    if (!finitos.length) return null;
    return redondear((finitos[Math.floor((finitos.length - 1) / 2)] + finitos[Math.floor(finitos.length / 2)]) / 2);
}

let origen;
let navegador;
try {
    origen = await escucharLocal(servidor);
    const proxyLocal = await escucharLocal(proxy);
    navegador = await chromium.launch({ executablePath: process.env.T127_CHROME, headless: true,
        proxy: { server: proxyLocal, bypass: 'localhost,127.0.0.1' } });
    const ensayos = [];
    for (const perfil of PERFILES) {
        const { nombre, cpu, red, ...configuracion } = perfil;
        for (const escenario of ESCENARIOS) {
            for (let numero = 1; numero <= muestras; numero += 1) {
                const contexto = await navegador.newContext(configuracion);
                try {
                    const pagina = await contexto.newPage();
                    await pagina.bringToFront();
                    const medicion = await prepararMedicion(contexto, pagina, perfil);
                    for (const carga of ['fria', 'recarga']) {
                        ensayos.push({ perfil: nombre, pagina: escenario.nombre, carga, numero,
                            ...await medirVisita(pagina, medicion, escenario, carga) });
                    }
                } finally {
                    await contexto.close();
                }
            }
        }
    }
    const resumen = [];
    for (const { nombre: perfil } of PERFILES) {
        for (const { nombre: pagina } of ESCENARIOS) {
            for (const carga of ['fria', 'recarga']) {
                const grupo = ensayos.filter(ensayo => ensayo.perfil === perfil && ensayo.pagina === pagina && ensayo.carga === carga);
                const variables = ['ttfbMs', 'cargaMs', 'fcpMs', 'lcpMs', 'recursos', 'bytes', 'cpuPrincipalMs', 'cpuJsMs', 'heapJsBytes'];
                resumen.push({ perfil, pagina, carga, ...Object.fromEntries(variables.map(clave => [clave, mediana(grupo.map(e => e[clave]))])) });
            }
        }
    }
    console.log(JSON.stringify({ chrome: navegador.version(), muestras, compilacion, perfiles: PERFILES, resumen, ensayos }, null, 2));
} finally {
    try { await navegador?.close(); }
    finally { await Promise.all([cerrarServidor(servidor), cerrarServidor(proxy)]); }
}
