"""T-127. Mide el servidor del portal mediante conexiones locales y datos ficticios."""

import argparse
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
import csv
import ctypes
from datetime import UTC, datetime
from http.client import HTTPConnection, HTTPException
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import math
import os
from pathlib import Path
import platform
import re
from statistics import median
import subprocess
import sys
from tempfile import mkdtemp
from threading import Event, Thread
from time import perf_counter, sleep
from urllib.parse import urlsplit


RAIZ = Path(__file__).resolve().parents[1]
HOST = '127.0.0.1'
NIVELES = (1, 5, 10, 20)
RETARDO_AGENDA_MS = 15
ACTIVIDADES = 12
AGENDA = '/api/actividades/publicas?limite=12'
SALUD = '/api/salud'
MIB = 1024 ** 2


def agenda_ficticia():
    actividades = []
    for numero in range(1, ACTIVIDADES + 1):
        actividades.append({
            'folio': f'AC-{numero:04d}', 'slug': f'taller-prueba-{numero}',
            'nombre': f'Taller ficticio de lectura {numero}', 'tipo': 'Taller',
            'descripcion': ('Actividad ficticia para el ensayo de participación de la biblioteca. ' * 4).strip(),
            'publico': 'Público general', 'materiales': '', 'responsable': '', 'inscripcion': True,
            'estado': 'publicada', 'fecha': '2026-11-30', 'inicio': '10:00', 'fin': '11:00',
            'espacio': 'Sala de lectura', 'cupo': '20', 'actualizado': '2026-11-01T00:00:00Z',
            'publicadaEl': '2026-11-01T00:00:00Z', 'sesiones': [{
                'id': f'00000000-0000-4000-8000-{numero:012d}', 'fecha': '2026-11-30',
                'inicio': '10:00', 'fin': '11:00', 'espacio': 'Sala de lectura', 'cupo': 20,
                'estado': 'programada', 'registroAbierto': True,
            }],
        })
    return json.dumps({'total': ACTIVIDADES, 'actividades': actividades, 'pagina': 0}, ensure_ascii=False).encode()


class DatosLocales(BaseHTTPRequestHandler):
    agenda = agenda_ficticia()

    def responder(self, cuerpo):
        self.send_response(200)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(cuerpo)))
        self.end_headers()
        self.wfile.write(cuerpo)

    def do_GET(self):
        if urlsplit(self.path).path == '/rest/v1/actividad':
            self.responder(b'[{"id":"00000000-0000-4000-8000-000000000001"}]')
        else:
            self.send_error(404)

    def do_POST(self):
        if self.path != '/rest/v1/rpc/agenda_publica':
            self.send_error(404)
            return
        self.rfile.read(int(self.headers.get('Content-Length', '0')))
        sleep(RETARDO_AGENDA_MS / 1000)
        self.responder(self.agenda)

    def log_message(self, _formato, *_argumentos):
        pass


class RecursosProceso:
    """Muestrea el proceso de Uvicorn, sin incluir el cliente ni PostgREST ficticio."""

    def __enter__(self):
        if os.name == 'nt':
            self._windows()
        return self

    def __exit__(self, *_error):
        if os.name == 'nt':
            self.kernel.CloseHandle(self.handle)

    def __init__(self, pid):
        self.pid = pid

    def _windows(self):
        from ctypes import wintypes

        class Memoria(ctypes.Structure):
            _fields_ = [('cb', wintypes.DWORD), ('fallos', wintypes.DWORD), ('pico', ctypes.c_size_t),
                        ('rss', ctypes.c_size_t), ('paginada_pico', ctypes.c_size_t), ('paginada', ctypes.c_size_t),
                        ('no_paginada_pico', ctypes.c_size_t), ('no_paginada', ctypes.c_size_t),
                        ('pagina_actual', ctypes.c_size_t), ('pagina_pico', ctypes.c_size_t)]

        self.memoria = Memoria
        self.filetime = wintypes.FILETIME
        self.kernel = ctypes.WinDLL('kernel32', use_last_error=True)
        self.kernel.OpenProcess.argtypes = (wintypes.DWORD, wintypes.BOOL, wintypes.DWORD)
        self.kernel.OpenProcess.restype = wintypes.HANDLE
        self.kernel.GetProcessTimes.argtypes = (wintypes.HANDLE,) + (ctypes.POINTER(self.filetime),) * 4
        self.kernel.GetProcessTimes.restype = wintypes.BOOL
        self.kernel.K32GetProcessMemoryInfo.argtypes = (wintypes.HANDLE, ctypes.POINTER(Memoria), wintypes.DWORD)
        self.kernel.K32GetProcessMemoryInfo.restype = wintypes.BOOL
        self.kernel.CloseHandle.argtypes = (wintypes.HANDLE,)
        self.handle = self.kernel.OpenProcess(0x1000, False, self.pid)
        if not self.handle:
            raise ctypes.WinError(ctypes.get_last_error())

    def leer(self):
        if os.name == 'nt':
            tiempos = [self.filetime() for _ in range(4)]
            memoria = self.memoria()
            memoria.cb = ctypes.sizeof(memoria)
            if not self.kernel.GetProcessTimes(self.handle, *(ctypes.byref(valor) for valor in tiempos)):
                raise ctypes.WinError(ctypes.get_last_error())
            if not self.kernel.K32GetProcessMemoryInfo(self.handle, ctypes.byref(memoria), memoria.cb):
                raise ctypes.WinError(ctypes.get_last_error())
            cpu = sum(t.dwHighDateTime * 2 ** 32 + t.dwLowDateTime for t in tiempos[2:]) / 10_000_000
            return cpu, memoria.rss / MIB
        proc = Path('/proc') / str(self.pid) / 'stat'
        if proc.is_file():
            campos = proc.read_text().rsplit(')', 1)[1].split()
            cpu = (int(campos[11]) + int(campos[12])) / os.sysconf('SC_CLK_TCK')
            return cpu, int(campos[21]) * os.sysconf('SC_PAGE_SIZE') / MIB
        return None, None


def obtener(conexion, ruta):
    conexion.request('GET', ruta)
    respuesta = conexion.getresponse()
    return respuesta.status, respuesta.read()


def comprobar(portal):
    conexion = HTTPConnection(HOST, portal, timeout=5)
    try:
        estado, indice = obtener(conexion, '/')
        hallado = re.search(rb'''\bsrc=["'](/assets/[^"']+\.js)["']''', indice)
        if estado != 200 or not hallado:
            raise RuntimeError('La compilación no devuelve un índice con un JavaScript principal.')
        estado, cuerpo = obtener(conexion, AGENDA)
        if estado != 200 or json.loads(cuerpo)['total'] != ACTIVIDADES:
            raise RuntimeError('La agenda no responde con el conjunto ficticio.')
        if obtener(conexion, '/api/salud/bd')[0] != 200:
            raise RuntimeError('La comprobación de la base ficticia falló.')
        activo = hallado.group(1).decode()
        if obtener(conexion, activo)[0] != 200:
            raise RuntimeError('El archivo principal de la compilación no responde.')
        return activo
    finally:
        conexion.close()


def resumen(muestras):
    tiempos = sorted(float(m['latencia_ms']) for m in muestras)
    codigos = Counter(m['resultado'] for m in muestras)
    return {
        'solicitudes': len(tiempos), 'errores': len(tiempos) - codigos.get(200, 0),
        'p50_ms': round(median(tiempos), 2), 'p95_ms': round(tiempos[math.ceil(len(tiempos) * .95) - 1], 2),
        'bytes_cuerpo': sum(m['bytes_cuerpo'] for m in muestras),
        'resultados': dict(sorted((str(codigo), n) for codigo, n in codigos.items())),
    }


def medir(nivel, segundos, portal, recursos, rutas):
    inicio = limite = 0.0
    salida = Event()

    def cliente(turno):
        conexion = HTTPConnection(HOST, portal, timeout=5)
        filas = []
        salida.wait()
        try:
            while perf_counter() < limite:
                ruta = rutas[turno % len(rutas)]
                turno += 1
                antes = perf_counter()
                try:
                    codigo, cuerpo = obtener(conexion, ruta)
                except (OSError, HTTPException) as error:
                    codigo, cuerpo = type(error).__name__, b''
                    conexion.close()
                filas.append({'concurrencia': nivel, 'ruta': ruta, 'resultado': codigo,
                              'latencia_ms': round((perf_counter() - antes) * 1000, 3), 'bytes_cuerpo': len(cuerpo)})
        finally:
            conexion.close()
        return filas

    with ThreadPoolExecutor(max_workers=nivel) as grupo:
        pendientes = [grupo.submit(cliente, n) for n in range(nivel)]
        cpu_inicial, memoria = recursos.leer()
        memoria_pico = memoria
        inicio = perf_counter()
        limite = inicio + segundos
        salida.set()
        while not all(prueba.done() for prueba in pendientes):
            _, memoria = recursos.leer()
            if memoria is not None:
                memoria_pico = max(memoria_pico, memoria)
            sleep(.05)
        transcurrido = perf_counter() - inicio
        cpu_final, memoria = recursos.leer()
        if memoria is not None:
            memoria_pico = max(memoria_pico, memoria)
        filas = [fila for prueba in pendientes for fila in prueba.result()]

    datos = resumen(filas)
    datos.update({
        'concurrencia': nivel, 'segundos_observados': round(transcurrido, 3),
        'por_segundo': round(len(filas) / transcurrido, 2),
        'cpu_un_nucleo_pct': round(100 * (cpu_final - cpu_inicial) / transcurrido, 2) if cpu_final is not None else None,
        'rss_pico_mib': round(memoria_pico, 2) if memoria_pico is not None else None,
        'por_ruta': {ruta: resumen(grupo_ruta) for ruta in sorted(set(rutas))
                     if (grupo_ruta := [fila for fila in filas if fila['ruta'] == ruta])},
    })
    return datos, filas


def servidor():
    from uvicorn import Config, Server

    if urlsplit(os.environ.get('SUPABASE_URL', '')).hostname != HOST:
        raise RuntimeError('La prueba requiere un PostgREST local.')
    os.environ['PYTHON_DOTENV_DISABLED'] = '1'
    for variable in ('SUPABASE_SECRET_KEY', 'BREVO_SMTP_USER', 'BREVO_SMTP_KEY', 'BREVO_SENDER_EMAIL'):
        os.environ.pop(variable, None)
    proceso = Server(Config('Back.despliegue:app', host=HOST, port=0, access_log=False))

    def esperar_cierre():
        sys.stdin.read(1)
        proceso.should_exit = True

    Thread(target=esperar_cierre, daemon=True).start()
    proceso.run()


def servidor_iniciado(proceso, log):
    limite = perf_counter() + 20
    while proceso.poll() is None and perf_counter() < limite:
        registro = log.read_text(encoding='utf-8')
        puerto = re.search(r'Uvicorn running on http://127\.0\.0\.1:(\d+)', registro)
        pid = re.search(r'Started server process \[(\d+)\]', registro)
        if puerto and pid:
            return int(puerto.group(1)), int(pid.group(1))
        sleep(.05)
    raise RuntimeError(f'Uvicorn no abrió un puerto. Revisa {log}.')


def ejecutar(dist, segundos):
    salida = Path(mkdtemp(prefix='codex-t127-servidor-'))
    log = salida / 'uvicorn.log'
    with ThreadingHTTPServer((HOST, 0), DatosLocales) as datos:
        productor = Thread(target=datos.serve_forever, daemon=True)
        productor.start()
        # El hijo solo recibe las variables básicas de Windows y la configuración ficticia.
        permitidas = {'PATH', 'SYSTEMROOT', 'WINDIR', 'SYSTEMDRIVE', 'HOME', 'USERPROFILE', 'TEMP', 'TMP', 'LANG', 'LC_ALL'}
        entorno = {k: v for k, v in os.environ.items() if k.upper() in permitidas}
        entorno.update({
            'PYTHON_DOTENV_DISABLED': '1', 'PYTHONUTF8': '1', 'PORTAL_DIST': str(dist),
            'SUPABASE_URL': f'http://{HOST}:{datos.server_port}', 'SUPABASE_PUBLISHABLE_KEY': 'sb_publishable_prueba_local',
            'NO_PROXY': HOST,
        })
        try:
            with log.open('wb') as archivo, subprocess.Popen(
                [sys.executable, str(Path(__file__).resolve()), '--servidor'], cwd=RAIZ, env=entorno,
                stdin=subprocess.PIPE, stdout=archivo, stderr=subprocess.STDOUT,
            ) as proceso:
                try:
                    portal, pid_servidor = servidor_iniciado(proceso, log)
                    activo = comprobar(portal)
                    rutas = (AGENDA, '/', AGENDA, activo, AGENDA, SALUD)
                    grupos, muestras = [], []
                    # En Windows, python.exe del entorno virtual puede ser un lanzador aparte.
                    with RecursosProceso(pid_servidor) as recursos:
                        medir(1, 1, portal, recursos, rutas)
                        _, rss_reposo = recursos.leer()
                        for nivel in NIVELES:
                            informe, filas = medir(nivel, segundos, portal, recursos, rutas)
                            grupos.append(informe)
                            muestras.extend(filas)
                finally:
                    proceso.stdin.close()
                    try:
                        proceso.wait(timeout=8)
                    except subprocess.TimeoutExpired:
                        proceso.kill()
                        proceso.wait()
        finally:
            datos.shutdown()
            productor.join()

    evidencia = {
        'medido_utc': datetime.now(UTC).isoformat(), 'sistema': platform.platform(), 'python': platform.python_version(),
        'procesadores_logicos': os.cpu_count(), 'procesador': platform.processor(),
        'periodo_objetivo_s': segundos, 'servidor': 'Uvicorn HTTP/1.1 en loopback con Back.despliegue:app',
        'base': f'PostgREST ficticio HTTP local, {ACTIVIDADES} actividades y {RETARDO_AGENDA_MS} ms de demora deliberada',
        'secuencia_por_cliente': list(rutas), 'pid_servidor': pid_servidor,
        'rss_reposo_mib': round(rss_reposo, 2) if rss_reposo is not None else None,
        'perfiles': grupos,
    }
    (salida / 'resumen.json').write_text(json.dumps(evidencia, ensure_ascii=False, indent=2), encoding='utf-8')
    with (salida / 'solicitudes.csv').open('w', newline='', encoding='utf-8') as archivo:
        escritor = csv.DictWriter(archivo, fieldnames=list(muestras[0]))
        escritor.writeheader()
        escritor.writerows(muestras)
    print(f'Evidencia: {salida}')
    print(json.dumps(evidencia, ensure_ascii=False, indent=2))


def main():
    opciones = argparse.ArgumentParser(description=__doc__)
    opciones.add_argument('--dist', type=Path, default=RAIZ / 'Front/dist', help='Frontend compilado con npm run build')
    opciones.add_argument('--segundos', type=int, choices=range(2, 9), default=4, help='Segundos por nivel de concurrencia')
    args = opciones.parse_args()
    dist = args.dist.resolve()
    if not (dist / 'index.html').is_file():
        opciones.error('Compila el frontend antes del ensayo, o indica su carpeta mediante --dist.')
    ejecutar(dist, args.segundos)


if __name__ == '__main__':
    if sys.argv[1:] == ['--servidor']:
        sys.path.insert(0, str(RAIZ))
        servidor()
    else:
        main()
