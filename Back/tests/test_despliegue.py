import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import Mock, patch

from fastapi.testclient import TestClient

from Back.despliegue import crear_portal


class DespliegueTests(unittest.TestCase):
    def setUp(self):
        self.dist = Path(self.enterContext(TemporaryDirectory()))
        (self.dist / 'assets').mkdir()
        (self.dist / 'assets/portal.js').write_text('export const portal = true;', encoding='utf-8')
        (self.dist / 'index.html').write_text('<html><title>Biblioteca</title></html>', encoding='utf-8')
        (self.dist / '.env').write_text('dato-de-prueba', encoding='utf-8')
        self.detener = Mock()
        self.hilo = Mock()
        self.iniciar_procesador = self.enterContext(patch('Back.main.iniciar_procesador', return_value=(self.detener, self.hilo)))

    def test_sirve_el_portal_y_las_rutas_directas_con_revalidacion(self):
        with TestClient(crear_portal(self.dist)) as cliente:
            for ruta in ('/', '/mi-perfil', '/auth/retorno?flujo=confirmacion'):
                respuesta = cliente.get(ruta)
                self.assertEqual(respuesta.status_code, 200)
                self.assertTrue(respuesta.headers['content-type'].startswith('text/html'))
                self.assertIn('<title>Biblioteca</title>', respuesta.text)
                self.assertEqual(respuesta.headers['cache-control'], 'no-cache')
            revalidada = cliente.get('/mi-perfil', headers={'If-None-Match': respuesta.headers['etag']})
            self.assertEqual(revalidada.status_code, 304)
            self.assertEqual(revalidada.headers['cache-control'], 'no-cache')
            self.assertEqual(cliente.head('/mi-perfil').content, b'')

    def test_conserva_api_y_ciclo_de_vida(self):
        with TestClient(crear_portal(self.dist)) as cliente:
            self.iniciar_procesador.assert_called_once_with()
            self.assertEqual(cliente.get('/api/salud').json(), {'estado': 'disponible'})
            for ruta in ('/api', '/api/no-existe'):
                respuesta = cliente.get(ruta)
                self.assertEqual(respuesta.status_code, 404)
                self.assertEqual(respuesta.json(), {'detail': 'Not Found'})
            self.assertIn('/api/openapi.json', cliente.get('/api/docs').text)
            self.detener.set.assert_not_called()
        self.detener.set.assert_called_once_with()
        self.hilo.join.assert_called_once_with(timeout=25)

    def test_respeta_archivos_estaticos_y_rechaza_rutas_invalidas(self):
        with TestClient(crear_portal(self.dist)) as cliente:
            respuesta = cliente.get('/assets/portal.js')
            self.assertEqual(respuesta.status_code, 200)
            self.assertIn(respuesta.headers['content-type'].split(';')[0], ('text/javascript', 'application/javascript'))
            self.assertIn('export const portal', respuesta.text)
            for ruta in ('/assets/faltante', '/assets/faltante.js', '/faltante.png', '/.env', '/assets/%2E%2E/index.html', '/assets/%5Cindex.html'):
                self.assertEqual(cliente.get(ruta).status_code, 404, ruta)
            self.assertEqual(cliente.post('/mi-perfil').status_code, 405)

    def test_falla_al_arrancar_si_no_existe_la_compilacion(self):
        with self.assertRaisesRegex(RuntimeError, 'npm run build'):
            with TestClient(crear_portal(self.dist / 'sin-compilacion')):
                pass
        self.iniciar_procesador.assert_not_called()
