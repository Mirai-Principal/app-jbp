import { Routes } from '@angular/router';
import { Login } from './features/login/login';
import { DirectorioTelefonico } from './features/directorio-telefonico/directorio-telefonico';
import { DescargasApps } from './features/descargas-apps/descargas-apps';
import { AuthGuard } from './core/guards/auth.guard';
import { noAuthGuard } from './core/guards/no-auth.guard';
import { ticsGuard } from './core/guards/tics.guard';
import { Dashboard } from './features/dashboard/dashboard';
import { Error } from './features/error/error';
import { UpdateNumFacturaExportacion } from './features/ventas/update-num-factura-exportacion/update-num-factura-exportacion';
import { EntregasUrbano } from './features/ventas/entregas-urbano/entregas-urbano';
import { HojaRuta } from './features/ventas/hoja-ruta/hoja-ruta';
import { ParticipantesPuntos } from './features/ventas/participantes-puntos/participantes-puntos';
import { NotasCreditoComponent } from './features/ventas/notas-credito/notas-credito';
import { GenerarQrUbicaciones } from './features/bodega/generar-qr-ubicaciones/generar-qr-ubicaciones';
import { ConsultarUbicacion } from './features/bodega/consultar-ubicacion/consultar-ubicacion';
import { ReaccionesReporte } from './features/reacciones-reporte/reacciones-reporte';
import { EnvioRetenciones } from './features/envio-retenciones/envio-retenciones';
import { ConsultaLote } from './features/bodega/consulta-lote/consulta-lote';
import { GestionarParticipantes } from './features/ventas/gestionar-participantes/gestionar-participantes';
import { GenerarPesajeCampania } from './features/bodega/gestion-campanias/components/generar-pesaje-campania/generar-pesaje-campania';
import { GestionCampanias } from './features/bodega/gestion-campanias/gestion-campanias';
import { ReporteFraccionamientoPesaje } from './features/bodega/reporte-fraccionamiento-pesaje/reporte-fraccionamiento-pesaje';
import { Unauthorized } from './features/unauthorized/unauthorized';
import { Usuarios } from './features/sap/usuarios/usuarios';
import { UnlockUser } from './features/sap/unlock-user/unlock-user';
import { ListaMateriales } from './features/asuntos-regulatorios/lista-materiales/lista-materiales';
import { MiCuenta } from './features/sap/mi-cuenta/mi-cuenta';
import { ClaveImpresora } from './features/sap/clave-impresora/clave-impresora';
import { GestionApiKeys } from './features/settings/gestion-api-keys/gestion-api-keys';
import { Inicio } from './features/inicio/inicio';

export const routes: Routes = [
    { path: '', component: Login, title: 'Login', canActivate: [noAuthGuard] },
    { path: 'login', component: Login, title: 'Login', canActivate: [noAuthGuard] },
    { path: 'bodega-ventas-apps', component: DescargasApps, title: 'Descarga de Aplicaciones Móviles' },
    { path: 'directorio', component: DirectorioTelefonico, title: 'Directorio' },
    { path: 'inicio', component: Inicio, title: 'Inicio', canActivate: [AuthGuard] },
    { path: 'dashboard', component: Dashboard, title: 'Dashboard', canActivate: [AuthGuard] },
    { path: 'actualizar-numero-factura-exportacion', component: UpdateNumFacturaExportacion, title: 'Actualizar número de factura de exportación', canActivate: [AuthGuard] },
    { path: 'entregas-urbano', component: EntregasUrbano, title: 'Entregas Urbano', canActivate: [AuthGuard] },
    { path: 'hoja-de-ruta', component: HojaRuta, title: 'Hoja de Ruta', canActivate: [AuthGuard] },
    { path: 'informacion-participantes', component: ParticipantesPuntos, title: 'Información de Participantes Puntos', canActivate: [AuthGuard] },
    { path: 'gestionar-participantes', component: GestionarParticipantes, title: 'Gestionar Participantes', canActivate: [AuthGuard] },
    { path: 'notas-credito', component: NotasCreditoComponent, title: 'Notas de Crédito', canActivate: [AuthGuard] },
    { path: 'generar-qr-ubicaciones', component: GenerarQrUbicaciones, title: 'Generar QR de Ubicaciones', canActivate: [AuthGuard] },
    { path: 'consultaUbicacion', component: ConsultarUbicacion, title: 'Consultar Ubicación' },
    { path: 'consultaLote', component: ConsultaLote, title: 'Consulta Lote' },
    { path: 'reacciones', component: ReaccionesReporte, title: 'Reporte de Reacciones', canActivate: [AuthGuard] },
    { path: 'envio-retenciones', component: EnvioRetenciones, title: 'Envio de Retenciones', canActivate: [AuthGuard] },
    { path: 'generar-pesaje-campania', component: GenerarPesajeCampania, title: 'Generar Pesaje Campaña', canActivate: [AuthGuard] },
    { path: 'gestion-campanias', component: GestionCampanias, title: 'Gestión de Campañas', canActivate: [AuthGuard] },
    { path: 'reporte-fraccionamiento-pesaje', component: ReporteFraccionamientoPesaje, title: 'Reporte de Fraccionamiento Pesaje', canActivate: [AuthGuard] },
    { path: 'sap/usuarios', component: Usuarios, title: 'Usuarios SAP', canActivate: [AuthGuard] },
    { path: 'sap/desbloquear-usuario', component: UnlockUser, title: 'Desbloquear Usuario SAP', canActivate: [AuthGuard] },
    { path: 'lista-de-materiales', component: ListaMateriales, title: 'Lista de Materiales', canActivate: [AuthGuard] },
    { path: 'mi-cuenta', component: MiCuenta, title: 'Mi Cuenta', canActivate: [AuthGuard] },
    { path: 'sap/claves-impresoras', component: ClaveImpresora, title: 'Claves de Impresoras', canActivate: [AuthGuard, ticsGuard] },
    { path: 'configuracion/api-keys', component: GestionApiKeys, title: 'Gestión de API Keys', canActivate: [AuthGuard, ticsGuard] },
    { path: 'unauthorized', component: Unauthorized, title: 'No Autorizado', canActivate: [AuthGuard] },

    // Ruta para manejar páginas no encontradas
    { path: '**', component: Error }
];
