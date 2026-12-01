"""Sirve la compilación del portal y FastAPI en un mismo origen."""

from contextlib import asynccontextmanager
import os
from pathlib import Path

from starlette.applications import Starlette
from starlette.exceptions import HTTPException
from starlette.responses import JSONResponse
from starlette.routing import Mount
from starlette.staticfiles import StaticFiles

from Back.main import app as api


class PortalEstatico(StaticFiles):
    def get_path(self, scope):
        camino = scope['path']
        if '\\' in camino or '\x00' in camino or any(pieza.startswith('.') for pieza in camino.split('/')):
            raise HTTPException(404)
        return super().get_path(scope)

    async def get_response(self, path, scope):
        if path == 'api':
            return JSONResponse({'detail': 'Not Found'}, status_code=404)
        try:
            return await super().get_response(path, scope)
        except HTTPException as error:
            partes = Path(path).parts
            if error.status_code != 404 or Path(path).suffix or partes[:1] == ('assets',):
                raise
            return await super().get_response('index.html', scope)

    def file_response(self, full_path, stat_result, scope, status_code=200):
        respuesta = super().file_response(full_path, stat_result, scope, status_code)
        if Path(full_path).name == 'index.html':
            respuesta.headers['Cache-Control'] = 'no-cache'
        return respuesta


def crear_portal(directorio: Path | None = None) -> Starlette:
    raiz = Path(__file__).resolve().parent.parent
    dist = (raiz / (directorio or os.environ.get('PORTAL_DIST', 'Front/dist'))).resolve()
    estaticos = PortalEstatico(directory=dist, check_dir=False)

    @asynccontextmanager
    async def ciclo(_app):
        indice = dist / 'index.html'
        if not indice.is_file() or not indice.resolve().is_relative_to(dist):
            raise RuntimeError(f'No se encontró una compilación válida del portal en {dist}. Ejecuta npm run build en Front.')
        async with api.router.lifespan_context(api) as estado:
            yield estado

    return Starlette(routes=[Mount('/api', app=api), Mount('/', app=estaticos)], lifespan=ciclo)


app = crear_portal()
